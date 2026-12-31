//! The few things asked of Windows itself: where the pointer is, which buttons are down, how far the
//! wheel turned, and where the monitors lie. No key is ever read except whether Ctrl is held; that
//! something was typed is only known from the time of the last input.
use serde::Serialize;
use std::{
    ptr::{null, null_mut},
    sync::{
        atomic::{AtomicBool, AtomicI32, AtomicU32, AtomicU8, Ordering::Relaxed},
        Mutex,
    },
};
use windows_sys::Win32::{
    Foundation::{
        GetLastError, BOOL, ERROR_ALREADY_EXISTS, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM,
    },
    Graphics::Gdi::{
        EnumDisplayMonitors, GetMonitorInfoW, MonitorFromPoint, HDC, HMONITOR, MONITORINFO,
        MONITOR_DEFAULTTONEAREST,
    },
    System::{
        LibraryLoader::GetModuleHandleW,
        SystemInformation::GetTickCount,
        Threading::{CreateMutexW, GetCurrentProcessId},
    },
    UI::{
        Input::KeyboardAndMouse::{
            GetAsyncKeyState, GetLastInputInfo, RegisterHotKey, LASTINPUTINFO, MOD_ALT, MOD_CONTROL,
            MOD_NOREPEAT, MOD_SHIFT, VK_CONTROL, VK_LBUTTON, VK_MBUTTON, VK_RBUTTON,
        },
        WindowsAndMessaging::*,
    },
};

/// Physical pixels, measured from the corner of the window.
#[derive(Serialize)]
pub struct Sample {
    x: i32,
    y: i32,
    left: i32,
    right: i32,
    buttons: u8,
    ctrl: bool,
    wheel: [f64; 2],
    own: bool,
    /// Buttons that have gone down on something of ours since the last call.
    taken: u8,
    /// Each monitor as left, top, right, bottom, then the same without the taskbar. The main one first.
    monitors: Vec<[i32; 8]>,
    /// The pointer shows that a program is opening.
    starting: bool,
    volume: u32,
    typed: bool,
    toggled: bool,
}

static WHEEL_X: AtomicI32 = AtomicI32::new(0);
static WHEEL_Y: AtomicI32 = AtomicI32::new(0);
static CALLS: AtomicU32 = AtomicU32::new(0);
/// Times are those of GetTickCount: milliseconds, starting anew every 49 days.
static MOUSE_AT: AtomicU32 = AtomicU32::new(0);
static TYPED_AT: AtomicU32 = AtomicU32::new(0);
static TOGGLED: AtomicBool = AtomicBool::new(false);
static MONITORS: Mutex<Vec<[i32; 8]>> = Mutex::new(Vec::new());

/// The next click is for something of ours. True only for a moment and near where the pointer was: if
/// the page stops drawing, the mouse must not stay without its buttons.
static GRAB: AtomicBool = AtomicBool::new(false);
static GRAB_AT: AtomicU32 = AtomicU32::new(0);
static GRAB_X: AtomicI32 = AtomicI32::new(0);
static GRAB_Y: AtomicI32 = AtomicI32::new(0);
/// Buttons kept from the other programs that are still down, and those that have gone down.
static HELD: AtomicU8 = AtomicU8::new(0);
static TAKEN: AtomicU8 = AtomicU8::new(0);

/// False when Cat Cursor is running already.
pub fn first_instance() -> bool {
    let name: Vec<u16> = "CatCursorForWindows\0".encode_utf16().collect();
    // The handle stays open for as long as the program runs.
    unsafe {
        let mutex = CreateMutexW(null(), 0, name.as_ptr());
        !(!mutex.is_null() && GetLastError() == ERROR_ALREADY_EXISTS)
    }
}

/// All monitors together. One row short, so that Windows does not take it for a full-screen program
/// and put the taskbar behind it.
fn everything() -> RECT {
    unsafe {
        let (x, y) = (GetSystemMetrics(SM_XVIRTUALSCREEN), GetSystemMetrics(SM_YVIRTUALSCREEN));
        RECT {
            left: x,
            top: y,
            right: x + GetSystemMetrics(SM_CXVIRTUALSCREEN),
            bottom: y + GetSystemMetrics(SM_CYVIRTUALSCREEN) - 1,
        }
    }
}

fn place(hwnd: HWND, r: &RECT) {
    unsafe {
        SetWindowPos(
            hwnd, HWND_TOPMOST, r.left, r.top, r.right - r.left, r.bottom - r.top,
            SWP_NOACTIVATE | SWP_NOOWNERZORDER,
        );
    }
}

/// Never in the foreground, never in Alt+Tab, never under a click. The window library writes these
/// styles anew whenever it shows or changes the window, so this is looked after for as long as it lives.
fn stay_out_of_the_way(hwnd: HWND) {
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let want = style | (WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT) as isize;
        if want != style {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, want);
        }
    }
}

unsafe extern "system" fn on_monitor(monitor: HMONITOR, _: HDC, _: *mut RECT, all: LPARAM) -> BOOL {
    let mut info: MONITORINFO = std::mem::zeroed();
    info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
    if GetMonitorInfoW(monitor, &mut info) != 0 {
        let (m, w) = (info.rcMonitor, info.rcWork);
        let one = [m.left, m.top, m.right, m.bottom, w.left, w.top, w.right, w.bottom];
        let all = &mut *(all as *mut Vec<[i32; 8]>);
        if info.dwFlags & MONITORINFOF_PRIMARY != 0 { all.insert(0, one) } else { all.push(one) }
    }
    1
}

/// All monitors, measured from the corner of the window.
unsafe fn monitors(corner: &RECT) -> Vec<[i32; 8]> {
    let mut all: Vec<[i32; 8]> = Vec::new();
    EnumDisplayMonitors(null_mut(), null(), Some(on_monitor), &mut all as *mut _ as LPARAM);
    for m in &mut all {
        for (i, v) in m.iter_mut().enumerate() {
            *v -= if i % 2 == 0 { corner.left } else { corner.top };
        }
    }
    all
}

/// Whether the pointer is over another window of ours: the studio, or the open tray menu.
unsafe fn over_our_own(overlay: HWND, p: POINT) -> bool {
    let root = GetAncestor(WindowFromPoint(p), GA_ROOT);
    let mut process = 0;
    GetWindowThreadProcessId(root, &mut process);
    root != overlay && process == GetCurrentProcessId()
}

/// A key was pressed since the last call: there was input that did not come from the mouse. Which key is not known.
unsafe fn typed() -> bool {
    let mut last = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    if GetLastInputInfo(&mut last) == 0 || TYPED_AT.swap(last.dwTime, Relaxed) == last.dwTime {
        return false;
    }
    last.dwTime.wrapping_sub(MOUSE_AT.load(Relaxed)) as i32 > 30
}

unsafe fn starting() -> bool {
    let mut info: CURSORINFO = std::mem::zeroed();
    info.cbSize = std::mem::size_of::<CURSORINFO>() as u32;
    GetCursorInfo(&mut info) != 0
        && !info.hCursor.is_null()
        && (info.hCursor == LoadCursorW(null_mut(), IDC_APPSTARTING)
            || info.hCursor == LoadCursorW(null_mut(), IDC_WAIT))
}

/// grab: what the pointer is on belongs to us, so the next click is not for the programs below.
pub fn sample(hwnd: HWND, grab: bool) -> Sample {
    unsafe {
        let want = everything();
        let mut is: RECT = std::mem::zeroed();
        GetWindowRect(hwnd, &mut is);
        let moved = (is.left, is.top, is.right, is.bottom)
            != (want.left, want.top, want.right, want.bottom);
        // Monitors come and go, and other windows climb to the top.
        if moved || CALLS.fetch_add(1, Relaxed) % 120 == 0 {
            stay_out_of_the_way(hwnd);
            place(hwnd, &want);
            *MONITORS.lock().unwrap() = monitors(&want);
        }

        let mut p = POINT { x: 0, y: 0 };
        GetCursorPos(&mut p);
        GRAB_X.store(p.x, Relaxed);
        GRAB_Y.store(p.y, Relaxed);
        GRAB_AT.store(GetTickCount(), Relaxed);
        GRAB.store(grab, Relaxed);
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        GetMonitorInfoW(MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST), &mut info);

        // Asked by the physical button: a mouse set up for the left hand has them swapped.
        let down = |key: u16| (GetAsyncKeyState(key as i32) as u16) & 0x8001 != 0;
        let (mut first, mut second) = (down(VK_LBUTTON), down(VK_RBUTTON));
        if GetSystemMetrics(SM_SWAPBUTTON) != 0 {
            std::mem::swap(&mut first, &mut second);
        }
        // What was kept from the others is not in the state of the keys.
        let taken = TAKEN.swap(0, Relaxed);
        let ours = HELD.load(Relaxed) | taken;
        Sample {
            x: p.x - want.left,
            y: p.y - want.top,
            left: info.rcMonitor.left - want.left,
            right: info.rcMonitor.right - want.left,
            buttons: first as u8 | (second as u8) << 1 | (down(VK_MBUTTON) as u8) << 2 | ours,
            ctrl: GetAsyncKeyState(VK_CONTROL as i32) < 0,
            // 120 is one notch of the wheel, about 48 pixels of a page
            wheel: [&WHEEL_X, &WHEEL_Y].map(|w| w.swap(0, Relaxed) as f64 * 0.4),
            own: over_our_own(hwnd, p),
            taken,
            monitors: MONITORS.lock().unwrap().clone(),
            starting: starting(),
            volume: crate::volume::changes(),
            typed: typed(),
            toggled: TOGGLED.swap(false, Relaxed),
        }
    }
}

unsafe fn mine(p: POINT) -> bool {
    GRAB.load(Relaxed)
        && GetTickCount().wrapping_sub(GRAB_AT.load(Relaxed)) < 200
        && (p.x - GRAB_X.load(Relaxed)).abs() < 24
        && (p.y - GRAB_Y.load(Relaxed)).abs() < 24
}

unsafe extern "system" fn on_mouse(code: i32, message: WPARAM, data: LPARAM) -> LRESULT {
    if code >= 0 {
        let event = &*(data as *const MSLLHOOKSTRUCT);
        let turned = (event.mouseData >> 16) as u16 as i16 as i32;
        MOUSE_AT.store(GetTickCount(), Relaxed);
        let (button, down) = match message as u32 {
            WM_LBUTTONDOWN => (1, true),
            WM_RBUTTONDOWN => (2, true),
            WM_LBUTTONUP => (1, false),
            WM_RBUTTONUP => (2, false),
            _ => (0, false),
        };
        match message as u32 {
            WM_MOUSEWHEEL => { WHEEL_Y.fetch_add(turned, Relaxed); }
            WM_MOUSEHWHEEL => { WHEEL_X.fetch_sub(turned, Relaxed); }
            _ => {}
        }
        if button != 0 && down && mine(event.pt) {
            HELD.fetch_or(button, Relaxed);
            TAKEN.fetch_or(button, Relaxed);
            return 1; // nobody else hears of it
        }
        if button != 0 && !down && HELD.fetch_and(!button, Relaxed) & button != 0 {
            return 1;
        }
    }
    CallNextHookEx(null_mut(), code, message, data)
}

/// The wheel cannot be asked for, only listened to, and clicks on the animals are taken here. On a thread
/// of its own, so that drawing never holds up the mouse. The shortcut Ctrl+Alt+Shift+C arrives here too.
pub fn watch() {
    std::thread::spawn(|| unsafe {
        let hook = SetWindowsHookExW(WH_MOUSE_LL, Some(on_mouse), GetModuleHandleW(null()), 0);
        RegisterHotKey(null_mut(), 1, MOD_CONTROL | MOD_ALT | MOD_SHIFT | MOD_NOREPEAT, 'C' as u32);
        let mut message: MSG = std::mem::zeroed();
        while GetMessageW(&mut message, null_mut(), 0, 0) > 0 {
            if message.message == WM_HOTKEY {
                TOGGLED.store(true, Relaxed);
            }
        }
        if !hook.is_null() {
            UnhookWindowsHookEx(hook);
        }
    });
}

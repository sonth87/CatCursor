//! The few things asked of Windows itself: where the pointer is, which buttons are down, how far the
//! wheel turned, and where the monitors lie. No key is ever read except whether Ctrl is held.
use serde::Serialize;
use std::{
    ptr::null,
    sync::atomic::{AtomicI32, AtomicU32, Ordering::Relaxed},
};
use windows_sys::Win32::{
    Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM},
    Graphics::Gdi::{GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST},
    System::{
        LibraryLoader::GetModuleHandleW,
        Threading::{CreateMutexW, GetCurrentProcessId},
    },
    UI::{
        Input::KeyboardAndMouse::{
            GetAsyncKeyState, VK_CONTROL, VK_LBUTTON, VK_MBUTTON, VK_RBUTTON,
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
}

static WHEEL_X: AtomicI32 = AtomicI32::new(0);
static WHEEL_Y: AtomicI32 = AtomicI32::new(0);
static CALLS: AtomicU32 = AtomicU32::new(0);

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

/// Whether the pointer is over another window of ours: the studio, or the open tray menu.
unsafe fn over_our_own(overlay: HWND, p: POINT) -> bool {
    let root = GetAncestor(WindowFromPoint(p), GA_ROOT);
    let mut process = 0;
    GetWindowThreadProcessId(root, &mut process);
    root != overlay && process == GetCurrentProcessId()
}

pub fn sample(hwnd: HWND) -> Sample {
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
        }

        let mut p = POINT { x: 0, y: 0 };
        GetCursorPos(&mut p);
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        GetMonitorInfoW(MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST), &mut info);

        // Asked by the physical button: a mouse set up for the left hand has them swapped.
        let down = |key: u16| (GetAsyncKeyState(key as i32) as u16) & 0x8001 != 0;
        let (mut first, mut second) = (down(VK_LBUTTON), down(VK_RBUTTON));
        if GetSystemMetrics(SM_SWAPBUTTON) != 0 {
            std::mem::swap(&mut first, &mut second);
        }
        Sample {
            x: p.x - want.left,
            y: p.y - want.top,
            left: info.rcMonitor.left - want.left,
            right: info.rcMonitor.right - want.left,
            buttons: first as u8 | (second as u8) << 1 | (down(VK_MBUTTON) as u8) << 2,
            ctrl: GetAsyncKeyState(VK_CONTROL as i32) < 0,
            // 120 is one notch of the wheel, about 48 pixels of a page
            wheel: [&WHEEL_X, &WHEEL_Y].map(|w| w.swap(0, Relaxed) as f64 * 0.4),
            own: over_our_own(hwnd, p),
        }
    }
}

unsafe extern "system" fn on_mouse(code: i32, message: WPARAM, data: LPARAM) -> LRESULT {
    if code >= 0 {
        let turned = |d: LPARAM| ((*(d as *const MSLLHOOKSTRUCT)).mouseData >> 16) as u16 as i16 as i32;
        match message as u32 {
            WM_MOUSEWHEEL => { WHEEL_Y.fetch_add(turned(data), Relaxed); }
            WM_MOUSEHWHEEL => { WHEEL_X.fetch_sub(turned(data), Relaxed); }
            _ => {}
        }
    }
    CallNextHookEx(std::ptr::null_mut(), code, message, data)
}

/// The wheel cannot be asked for, only listened to. On a thread of its own, so that drawing never holds up the mouse.
pub fn watch_wheel() {
    std::thread::spawn(|| unsafe {
        let hook = SetWindowsHookExW(WH_MOUSE_LL, Some(on_mouse), GetModuleHandleW(null()), 0);
        if hook.is_null() {
            return;
        }
        let mut message: MSG = std::mem::zeroed();
        while GetMessageW(&mut message, std::ptr::null_mut(), 0, 0) > 0 {}
        UnhookWindowsHookEx(hook);
    });
}

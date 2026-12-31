//! Cat Cursor for Windows: one see-through window over all monitors that no click ever lands on.
//! The page inside draws the animals; this side knows the pointer, the tray and the other windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(not(windows))]
compile_error!("This is the Windows app. The Mac app is built with scripts/build.sh.");

mod desktop;
mod system;
mod volume;

use serde::Deserialize;
use std::{
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{
    menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, RunEvent, WebviewWindow,
    WebviewWindowBuilder, WindowEvent, Wry,
};

/// One line of the tray menu, as the page describes it. The text "-" is a separator.
#[derive(Deserialize)]
struct Entry {
    id: String,
    text: String,
    checked: Option<bool>,
    /// Only there to be read.
    #[serde(default)]
    off: bool,
    #[serde(default)]
    items: Vec<Entry>,
}

fn lines(app: &AppHandle, entries: &[Entry]) -> tauri::Result<Vec<Box<dyn IsMenuItem<Wry>>>> {
    let mut all: Vec<Box<dyn IsMenuItem<Wry>>> = Vec::new();
    for e in entries {
        if e.text == "-" {
            all.push(Box::new(PredefinedMenuItem::separator(app)?));
        } else if !e.items.is_empty() {
            let sub = Submenu::with_id(app, e.id.as_str(), &e.text, true)?;
            for item in lines(app, &e.items)? {
                sub.append(item.as_ref())?;
            }
            all.push(Box::new(sub));
        } else if let Some(checked) = e.checked {
            all.push(Box::new(CheckMenuItem::with_id(
                app, e.id.as_str(), &e.text, true, checked, None::<&str>,
            )?));
        } else {
            all.push(Box::new(MenuItem::with_id(
                app, e.id.as_str(), &e.text, !e.off, None::<&str>,
            )?));
        }
    }
    Ok(all)
}

#[tauri::command]
fn set_menu(app: AppHandle, items: Vec<Entry>) -> Result<(), String> {
    let build = || -> tauri::Result<()> {
        let menu = Menu::new(&app)?;
        for item in lines(&app, &items)? {
            menu.append(item.as_ref())?;
        }
        if let Some(tray) = app.tray_by_id("main") {
            tray.set_menu(Some(menu))?;
        }
        Ok(())
    };
    build().map_err(|e| e.to_string())
}

/// Asked for by the page before every frame. Keeps the window in its place on the way.
#[tauri::command]
fn sample(window: WebviewWindow, grab: bool) -> Result<desktop::Sample, String> {
    let hwnd = window.hwnd().map_err(|e| e.to_string())?;
    Ok(desktop::sample(hwnd.0 as _, grab))
}

#[tauri::command(async)]
fn set_pointers(files: Option<Vec<system::Pointer>>) -> Result<(), String> {
    system::set_pointers(files)
}

#[tauri::command]
fn login(on: Option<bool>) -> Result<bool, String> {
    system::login(on)
}

#[tauri::command]
fn open_link(address: String) -> Result<(), String> {
    system::open_link(&address)
}

#[tauri::command]
fn studio(app: AppHandle) {
    open_window(&app, "studio");
}

#[tauri::command]
fn close_menu(app: AppHandle) {
    if let Some(window) = app.get_webview_window("menu") {
        let _ = window.hide();
    }
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// Makes a window from tauri.conf.json, because all windows must start the browser with the same arguments,
/// or brings it back to the front. On a thread of its own, because on Windows making a window inside an
/// event handler never returns.
fn open_window(app: &AppHandle, label: &'static str) {
    let app = app.clone();
    std::thread::spawn(move || {
        let open = || -> tauri::Result<()> {
            if let Some(window) = app.get_webview_window(label) {
                window.unminimize()?;
                window.show()?;
                return window.set_focus();
            }
            let windows = &app.config().app.windows;
            let one = windows.iter().find(|w| w.label == label).expect("a window of tauri.conf.json");
            let window = WebviewWindowBuilder::from_config(&app, one)?.build()?;
            // The menu shows itself once it knows how large it is.
            if label == "menu" { Ok(()) } else { window.set_focus() }
        };
        if let Err(e) = open() {
            eprintln!("The window {label} did not open: {e}");
        }
    });
}

/// The menu at the icon in the tray.
#[derive(Default)]
struct Popover {
    /// The middle of the upper edge of the icon.
    anchor: Option<(f64, f64)>,
    closed: Option<Instant>,
    /// It was asked for and has not been shown yet.
    wanted: bool,
}

/// Above the icon, or wherever there is room beside it: the taskbar may be at any edge.
fn place_menu(window: &WebviewWindow, (x, y): (f64, f64)) -> tauri::Result<()> {
    let size = window.outer_size()?;
    let (w, h) = (size.width as f64, size.height as f64);
    let (mut left, mut top) = (x - w / 2.0, y - h - 8.0);
    if let Some(monitor) = window.monitor_from_point(x, y)?.or(window.primary_monitor()?) {
        let area = monitor.work_area();
        let (l, t) = (area.position.x as f64 + 8.0, area.position.y as f64 + 8.0);
        let r = area.position.x as f64 + area.size.width as f64 - 8.0;
        let b = area.position.y as f64 + area.size.height as f64 - 8.0;
        left = left.min(r - w).max(l);
        top = top.min(b - h).max(t);
    }
    window.set_position(PhysicalPosition::new(left, top))
}

/// The page of the menu tells how large it is, in pixels of the page.
#[tauri::command(async)]
fn fit_menu(app: AppHandle, width: f64, height: f64) -> Result<(), String> {
    let fit = || -> tauri::Result<()> {
        let Some(window) = app.get_webview_window("menu") else { return Ok(()) };
        window.set_size(LogicalSize::new(width, height))?;
        let (anchor, wanted) = {
            let state = app.state::<Mutex<Popover>>();
            let mut p = state.lock().unwrap();
            (p.anchor, std::mem::take(&mut p.wanted))
        };
        if let Some(anchor) = anchor {
            place_menu(&window, anchor)?;
        }
        if wanted {
            window.show()?;
            window.set_focus()?;
        }
        Ok(())
    };
    fit().map_err(|e| e.to_string())
}

fn click_on_tray(app: &AppHandle, anchor: (f64, f64)) {
    let state = app.state::<Mutex<Popover>>();
    let mut p = state.lock().unwrap();
    // The click that closed it, because it took the focus away, must not open it again.
    if p.closed.is_some_and(|t| t.elapsed() < Duration::from_millis(400)) {
        return;
    }
    p.anchor = Some(anchor);
    let Some(window) = app.get_webview_window("menu") else {
        p.wanted = true;
        drop(p);
        return open_window(app, "menu");
    };
    if p.wanted {
        return; // still being made
    }
    drop(p);
    let _ = place_menu(&window, anchor);
    let _ = window.show();
    let _ = window.set_focus();
}

fn main() {
    if !desktop::first_instance() {
        return;
    }
    // If the app was killed, its pointers are still there.
    system::restore_pointers();
    std::panic::set_hook(Box::new(|what| {
        system::restore_pointers();
        eprintln!("{what}");
    }));
    tauri::Builder::default()
        .manage(Mutex::new(Popover::default()))
        .invoke_handler(tauri::generate_handler![
            set_menu, sample, set_pointers, login, open_link, studio, quit, fit_menu, close_menu
        ])
        .on_window_event(|window, event| {
            if window.label() == "menu" {
                if let WindowEvent::Focused(false) = event {
                    let _ = window.hide();
                    let state = window.state::<Mutex<Popover>>();
                    state.lock().unwrap().closed = Some(Instant::now());
                }
            }
        })
        .setup(|app| {
            let window = app.get_webview_window("main").expect("the window of tauri.conf.json");
            window.set_ignore_cursor_events(true)?;
            window.show()?;
            desktop::sample(window.hwnd()?.0 as _, false); // puts it in its place
            desktop::watch();
            volume::watch();

            // Until the page has loaded there is at least a way out.
            let menu = Menu::with_items(
                app,
                &[&MenuItem::with_id(app, "quit", "Quit Cat Cursor", true, None::<&str>)?],
            )?;
            let mut tray = TrayIconBuilder::with_id("main")
                .tooltip("Cat Cursor")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        rect,
                        ..
                    } = event
                    {
                        let (at, size) =
                            (rect.position.to_physical::<f64>(1.0), rect.size.to_physical::<f64>(1.0));
                        click_on_tray(tray.app_handle(), (at.x + size.width / 2.0, at.y));
                    }
                })
                .on_menu_event(|app, event| {
                    let id: &str = event.id().as_ref();
                    match id {
                        "quit" => app.exit(0),
                        "studio" => open_window(app, "studio"),
                        _ => {
                            let _ = app.emit("menu", id.to_string());
                        }
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Cat Cursor could not start")
        .run(|_, event| {
            if let RunEvent::Exit = event {
                system::restore_pointers();
            }
        });
}

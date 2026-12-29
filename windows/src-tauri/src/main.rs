//! Cat Cursor for Windows: one see-through window over all monitors that no click ever lands on.
//! The page inside draws the animal; this side knows the pointer and the tray.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(not(windows))]
compile_error!("This is the Windows app. The Mac app is built with scripts/build.sh.");

mod desktop;

use serde::Deserialize;
use tauri::{
    menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, WebviewWindow, WebviewWindowBuilder, Wry,
};

/// One line of the tray menu, as the page describes it. The text "-" is a separator.
#[derive(Deserialize)]
struct Entry {
    id: String,
    text: String,
    checked: Option<bool>,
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
                app, e.id.as_str(), &e.text, true, None::<&str>,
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
fn sample(window: WebviewWindow) -> Result<desktop::Sample, String> {
    let hwnd = window.hwnd().map_err(|e| e.to_string())?;
    Ok(desktop::sample(hwnd.0 as _))
}

/// Opens the studio, or brings it back to the front. It is made from tauri.conf.json, because all windows
/// must start the browser with the same arguments, and on a thread of its own, because on Windows making
/// a window inside an event handler never returns.
fn open_studio(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        let open = || -> tauri::Result<()> {
            if let Some(window) = app.get_webview_window("studio") {
                window.unminimize()?;
                window.show()?;
                return window.set_focus();
            }
            let windows = &app.config().app.windows;
            let studio = windows.iter().find(|w| w.label == "studio").expect("the studio of tauri.conf.json");
            WebviewWindowBuilder::from_config(&app, studio)?.build()?.set_focus()
        };
        if let Err(e) = open() {
            eprintln!("The studio did not open: {e}");
        }
    });
}

fn main() {
    if !desktop::first_instance() {
        return;
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![set_menu, sample])
        .setup(|app| {
            let window = app.get_webview_window("main").expect("the window of tauri.conf.json");
            window.set_ignore_cursor_events(true)?;
            window.show()?;
            desktop::sample(window.hwnd()?.0 as _); // puts it in its place
            desktop::watch_wheel();

            // Until the page has loaded there is at least a way out.
            let menu = Menu::with_items(
                app,
                &[&MenuItem::with_id(app, "quit", "Quit Cat Cursor", true, None::<&str>)?],
            )?;
            let mut tray = TrayIconBuilder::with_id("main")
                .tooltip("Cat Cursor")
                .menu(&menu)
                .show_menu_on_left_click(true)
                .on_menu_event(|app, event| {
                    let id: &str = event.id().as_ref();
                    match id {
                        "quit" => app.exit(0),
                        "studio" => open_studio(app),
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
        .run(tauri::generate_context!())
        .expect("Cat Cursor could not start");
}

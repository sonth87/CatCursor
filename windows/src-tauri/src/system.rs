//! What the app changes in Windows, all of it on the wish of the user and all of it undone again: the
//! pointers, and whether the app opens when the user signs in.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Deserialize;
use std::{
    ptr::{null, null_mut},
    sync::Mutex,
};
use windows_sys::Win32::{
    System::Registry::{
        RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_SZ,
    },
    UI::{
        Shell::ShellExecuteW,
        WindowsAndMessaging::{
            LoadImageW, SetSystemCursor, SystemParametersInfoW, HCURSOR, IMAGE_CURSOR,
            LR_LOADFROMFILE, SPI_SETCURSORS, SW_SHOWNORMAL,
        },
    },
};

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

/// One pointer as the page has drawn it.
#[derive(Deserialize)]
pub struct Pointer {
    /// What Windows calls it, such as 32512 for the arrow.
    id: u32,
    moving: bool,
    width: i32,
    height: i32,
    /// A .cur file, or .ani for one that moves, in base64.
    file: String,
}

static BUSY: Mutex<()> = Mutex::new(());

/// Gives the user back the pointers chosen in the settings of Windows.
pub fn restore_pointers() {
    unsafe {
        SystemParametersInfoW(SPI_SETCURSORS, 0, null_mut(), 0);
    }
}

pub fn set_pointers(files: Option<Vec<Pointer>>) -> Result<(), String> {
    let _one_at_a_time = BUSY.lock().unwrap_or_else(|e| e.into_inner());
    restore_pointers(); // those that are not among the new ones
    let Some(files) = files else { return Ok(()) };
    // Windows makes moving pointers of any depth only from a file.
    let folder = std::env::temp_dir().join("cat-cursor");
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    for p in files {
        let path = folder.join(format!("{}.{}", p.id, if p.moving { "ani" } else { "cur" }));
        let bytes = STANDARD.decode(&p.file).map_err(|e| e.to_string())?;
        std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
        let name = wide(&path.to_string_lossy());
        unsafe {
            let made: HCURSOR = LoadImageW(
                null_mut(), name.as_ptr(), IMAGE_CURSOR, p.width, p.height, LR_LOADFROMFILE,
            ) as _;
            // Windows owns it from here on.
            if made.is_null() || SetSystemCursor(made, p.id) == 0 {
                let _ = std::fs::remove_file(&path);
                restore_pointers();
                return Err(format!("Windows does not take the pointer {}", p.id));
            }
        }
        let _ = std::fs::remove_file(&path);
    }
    Ok(())
}

const RUN: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const NAME: &str = "Cat Cursor";

/// Whether the app opens when the user signs in. Changes it first, when asked to.
pub fn login(on: Option<bool>) -> Result<bool, String> {
    let (key, name) = (wide(RUN), wide(NAME));
    unsafe {
        match on {
            Some(true) => {
                let program = std::env::current_exe().map_err(|e| e.to_string())?;
                let line = wide(&format!("\"{}\"", program.display()));
                let result = RegSetKeyValueW(
                    HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), REG_SZ,
                    line.as_ptr() as *const _, (line.len() * 2) as u32,
                );
                if result != 0 {
                    return Err(format!("Windows does not note it down: error {result}"));
                }
            }
            Some(false) => {
                RegDeleteKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr());
            }
            None => {}
        }
        let found = RegGetValueW(
            HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), RRF_RT_REG_SZ,
            null_mut(), null_mut(), null_mut(),
        );
        Ok(found == 0)
    }
}

/// Opens a page of the web in the browser of the user.
pub fn open_link(address: &str) -> Result<(), String> {
    if !address.starts_with("https://") {
        return Err("Only pages of the web are opened".into());
    }
    let (verb, address) = (wide("open"), wide(address));
    let result = unsafe {
        ShellExecuteW(null_mut(), verb.as_ptr(), address.as_ptr(), null(), null(), SW_SHOWNORMAL)
    };
    if result as isize > 32 { Ok(()) } else { Err("No browser opened".into()) }
}

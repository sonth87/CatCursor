//! Notices when the volume of the computer is changed. Nothing is heard or recorded.
use std::{
    sync::atomic::{AtomicU32, Ordering::Relaxed},
    time::Duration,
};
use windows::Win32::{
    Media::Audio::{
        eMultimedia, eRender, Endpoints::IAudioEndpointVolume, IMMDevice, IMMDeviceEnumerator,
        MMDeviceEnumerator,
    },
    System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_MULTITHREADED,
    },
};

static CHANGES: AtomicU32 = AtomicU32::new(0);

/// How often it has changed so far.
pub fn changes() -> u32 {
    CHANGES.load(Relaxed)
}

unsafe fn name(device: &IMMDevice) -> windows::core::Result<String> {
    let id = device.GetId()?;
    let text = id.to_string().unwrap_or_default();
    CoTaskMemFree(Some(id.0 as *const _));
    Ok(text)
}

/// The loudspeaker of the moment, how loud it is, and whether it is muted.
unsafe fn now(all: &IMMDeviceEnumerator) -> windows::core::Result<(String, i32, bool)> {
    let device = all.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
    let volume: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None)?;
    let level = (volume.GetMasterVolumeLevelScalar()? * 100.0).round() as i32;
    Ok((name(&device)?, level, volume.GetMute()?.as_bool()))
}

pub fn watch() {
    std::thread::spawn(|| unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let made: windows::core::Result<IMMDeviceEnumerator> =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL);
        let Ok(all) = made else { return };
        let mut before: Option<(String, i32, bool)> = None;
        loop {
            let found = now(&all).ok();
            if let (Some(a), Some(b)) = (&before, &found) {
                // Another loudspeaker has a volume of its own: that is no change.
                if a.0 == b.0 && a != b {
                    CHANGES.fetch_add(1, Relaxed);
                }
            }
            before = found;
            std::thread::sleep(Duration::from_millis(250));
        }
    });
}

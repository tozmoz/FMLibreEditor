//! The app's window. `tauri.conf.json` describes it with `"create": false`, so that the app builds it here instead of
//! Tauri: as described on Windows and macOS, and with two settings of its own under Wine (Linux, Steam's Proton), where
//! WebView2 does not work without them (issue #197).

use tauri::utils::config::WindowConfig;
use tauri::{AppHandle, WebviewWindowBuilder};

/// WebView2's arguments under Wine. They take the place of the ones wry gives it, so the last two repeat wry's own (see
/// `additional_browser_args` in its `src/webview2/mod.rs`; compare them when wry is updated). Chromium's sandbox does
/// not work under Wine, and leaves the window blank; drawing with the GPU, clicks land below what the window shows.
const WINE_BROWSER_ARGS: &str = "--no-sandbox --disable-gpu \
    --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required";

/// Creates the window `tauri.conf.json` describes.
pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let wine = under_wine();
    for config in app.config().app.windows.iter().filter(|config| !config.create) {
        let config = if wine { for_wine(config.clone()) } else { config.clone() };
        WebviewWindowBuilder::from_config(app, &config)?.build()?;
    }
    Ok(())
}

/// The window as it is under Wine. Without Tauri's handler of dropped files, which the app does not use, wry leaves the
/// drop targets of WebView2's windows alone: those belong to another process, and Wine's `RevokeDragDrop` crashes on
/// them. Only under Wine, as without the handler a file dropped on the window could open in place of the app.
fn for_wine(config: WindowConfig) -> WindowConfig {
    WindowConfig { drag_drop_enabled: false, additional_browser_args: Some(WINE_BROWSER_ARGS.to_owned()), ..config }
}

/// Whether the app runs under Wine, whose `ntdll.dll` has a function that Windows' does not.
#[cfg(windows)]
fn under_wine() -> bool {
    use windows_sys::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};

    // SAFETY: a C string; ntdll.dll is loaded in every process, and stays so.
    let ntdll = unsafe { GetModuleHandleA(c"ntdll.dll".as_ptr().cast()) };
    // SAFETY: a module of this process and a C string. The function is only looked up, not called.
    !ntdll.is_null() && unsafe { GetProcAddress(ntdll, c"wine_get_version".as_ptr().cast()) }.is_some()
}

#[cfg(not(windows))]
fn under_wine() -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The windows of `tauri.conf.json`.
    fn windows() -> Vec<WindowConfig> {
        let config: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).expect("JSON");
        serde_json::from_value(config["app"]["windows"].clone()).expect("windows")
    }

    /// Tauri creates a window without `"create": false` itself, before the app can change it for Wine.
    #[test]
    fn the_app_creates_its_one_window() {
        let windows = windows();
        assert_eq!(windows.len(), 1);
        assert_eq!(windows[0].label, "main");
        assert!(!windows[0].create);
    }

    #[test]
    fn wine_changes_two_settings_of_the_window() {
        let window = windows().remove(0);
        let wine = for_wine(window.clone());
        assert!(!wine.drag_drop_enabled);
        let args: Vec<&str> = wine.additional_browser_args.as_deref().expect("arguments").split(' ').collect();
        assert_eq!(
            args,
            [
                "--no-sandbox",
                "--disable-gpu",
                "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection",
                "--autoplay-policy=no-user-gesture-required",
            ]
        );
        let rest = WindowConfig {
            drag_drop_enabled: window.drag_drop_enabled,
            additional_browser_args: window.additional_browser_args.clone(),
            ..wine
        };
        assert_eq!(rest, window);
    }
}

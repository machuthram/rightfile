// RightFile's desktop and Android app: the same web app (../web) in a native window.

/// Tells the web app the system and chip this build runs on. Webviews don't always say (Android's never give the
/// chip). Windows is left to its webview, which reports the real chip even when the x64 build runs on ARM.
fn device_script() -> String {
    let os = match std::env::consts::OS { "macos" => "macos", "linux" => "linux", "android" => "android", _ => return String::new() };
    let arch = match std::env::consts::ARCH { "x86_64" => "x64", "aarch64" => "arm64", "arm" => "arm", "x86" => "x86", _ => return String::new() };
    format!("window.__RIGHTFILE_DEVICE__ = {{ os: '{os}', arch: '{arch}' }};")
}

fn device_plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("device").js_init_script(device_script()).build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init()) // links to other sites open in the system browser (web/src/native.js)
        .plugin(device_plugin())
        .run(tauri::generate_context!())
        .expect("error while running RightFile");
}

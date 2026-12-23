//! The Android app: the web app in the system's web view.

/// Runs until Android closes the app.
///
/// # Panics
///
/// When the web view does not start, because nothing can be shown then.
#[tauri::mobile_entry_point]
pub fn run() {
    tauri::Builder::default()
        // Opens links to other sites in the browser.
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("the web view starts");
}

pub mod commands;
pub mod curl;
pub mod http_client;
pub mod models;
pub mod storage;
pub mod variables;

use commands::{cancel_request, load_workspace, parse_curl, save_workspace, send_request};
use http_client::RequestManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(RequestManager::default())
        .invoke_handler(tauri::generate_handler![
            send_request,
            cancel_request,
            parse_curl,
            load_workspace,
            save_workspace,
        ])
        .run(tauri::generate_context!())
        .expect("error while running PingBox");
}

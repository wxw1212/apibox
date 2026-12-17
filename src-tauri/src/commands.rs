use tauri::{AppHandle, Manager, State};

use crate::curl::parse_curl_command;
use crate::http_client::{execute_request, RequestManager};
use crate::models::{HttpRequestPayload, HttpResponsePayload, ParsedCurl};
use crate::storage::{read_workspace_json, write_workspace_json};

#[tauri::command]
pub async fn send_request(
    payload: HttpRequestPayload,
    manager: State<'_, RequestManager>,
) -> Result<HttpResponsePayload, String> {
    execute_request(payload, &manager).await
}

#[tauri::command]
pub fn cancel_request(request_id: String, manager: State<'_, RequestManager>) -> Result<bool, String> {
    Ok(manager.cancel(&request_id))
}

#[tauri::command]
pub fn parse_curl(command: String) -> Result<ParsedCurl, String> {
    parse_curl_command(&command)
}

#[tauri::command]
pub fn load_workspace(app: AppHandle) -> Result<Option<String>, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("获取应用数据目录失败: {e}"))?;
    read_workspace_json(&dir)
}

#[tauri::command]
pub fn save_workspace(app: AppHandle, data: String) -> Result<(), String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("获取应用数据目录失败: {e}"))?;
    write_workspace_json(&dir, &data)
}

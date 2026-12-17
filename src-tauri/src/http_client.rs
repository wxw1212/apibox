use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use reqwest::multipart::{Form, Part};
use reqwest::{Client, Method};
use tokio::task::AbortHandle;
use url::Url;

use crate::models::{AuthConfig, BodyConfig, HttpRequestPayload, HttpResponsePayload, KeyValue};
use crate::variables::resolve_template;

#[derive(Default)]
pub struct RequestManager {
    active: Mutex<HashMap<String, AbortHandle>>,
}

impl RequestManager {
    pub fn register(&self, id: String, handle: AbortHandle) {
        if let Ok(mut map) = self.active.lock() {
            if let Some(old) = map.insert(id, handle) {
                old.abort();
            }
        }
    }

    pub fn remove(&self, id: &str) {
        if let Ok(mut map) = self.active.lock() {
            map.remove(id);
        }
    }

    pub fn cancel(&self, id: &str) -> bool {
        if let Ok(mut map) = self.active.lock() {
            if let Some(handle) = map.remove(id) {
                handle.abort();
                return true;
            }
        }
        false
    }
}

pub async fn execute_request(
    payload: HttpRequestPayload,
    manager: &RequestManager,
) -> Result<HttpResponsePayload, String> {
    let request_id = payload.request_id.clone();

    let handle = tokio::spawn(async move { run_http(payload).await });
    manager.register(request_id.clone(), handle.abort_handle());

    let join_res = handle.await;
    manager.remove(&request_id);

    match join_res {
        Ok(res) => res,
        Err(join_err) if join_err.is_cancelled() => Err("请求已取消".to_string()),
        Err(join_err) => Err(format!("请求任务异常: {join_err}")),
    }
}

async fn run_http(payload: HttpRequestPayload) -> Result<HttpResponsePayload, String> {
    let vars = &payload.env_vars;
    let mut raw_url = resolve_template(payload.url.trim(), vars);
    if raw_url.is_empty() {
        return Err("请输入请求 URL".to_string());
    }
    if !raw_url.starts_with("http://") && !raw_url.starts_with("https://") {
        raw_url = format!("http://{raw_url}");
    }

    let mut parsed_url = Url::parse(&raw_url).map_err(|e| format!("URL 格式无效: {e}"))?;

    // Use payload.params as the single source of truth when present (avoids duplicating synced URL query params)
    if !payload.params.is_empty() {
        parsed_url.set_query(None);
    }

    // Append enabled query parameters
    {
        let mut pairs = parsed_url.query_pairs_mut();
        for p in payload.params.iter().filter(|p| p.enabled && !p.key.trim().is_empty()) {
            let k = resolve_template(&p.key, vars);
            let v = resolve_template(&p.value, vars);
            pairs.append_pair(&k, &v);
        }
        if let AuthConfig::ApiKey { key, value, add_to } = &payload.auth {
            if add_to == "query" && !key.trim().is_empty() {
                pairs.append_pair(&resolve_template(key, vars), &resolve_template(value, vars));
            }
        }
    }
    // Remove trailing '?' if query string ended up empty
    if parsed_url.query() == Some("") {
        parsed_url.set_query(None);
    }

    let method = Method::from_bytes(payload.method.trim().to_uppercase().as_bytes())
        .map_err(|e| format!("不支持的 HTTP 方法: {e}"))?;

    let client = Client::builder()
        .danger_accept_invalid_certs(payload.ignore_ssl)
        .timeout(Duration::from_millis(payload.timeout_ms.max(500)))
        .build()
        .map_err(|e| format!("初始化 HTTP 客户端失败: {e}"))?;

    let mut header_map = HeaderMap::new();
    for h in payload.headers.iter().filter(|h| h.enabled && !h.key.trim().is_empty()) {
        let k = resolve_template(h.key.trim(), vars);
        let v = resolve_template(&h.value, vars);
        if let (Ok(name), Ok(val)) = (
            HeaderName::from_bytes(k.as_bytes()),
            HeaderValue::from_str(&v),
        ) {
            header_map.insert(name, val);
        }
    }

    // Apply authentication
    match &payload.auth {
        AuthConfig::None => {}
        AuthConfig::Bearer { token } => {
            let resolved = resolve_template(token.trim(), vars);
            if !resolved.is_empty() {
                if let Ok(val) = HeaderValue::from_str(&format!("Bearer {resolved}")) {
                    header_map.insert(reqwest::header::AUTHORIZATION, val);
                }
            }
        }
        AuthConfig::Basic { username, password } => {
            let u = resolve_template(username, vars);
            let p = resolve_template(password, vars);
            let encoded = BASE64.encode(format!("{u}:{p}"));
            if let Ok(val) = HeaderValue::from_str(&format!("Basic {encoded}")) {
                header_map.insert(reqwest::header::AUTHORIZATION, val);
            }
        }
        AuthConfig::ApiKey { key, value, add_to } => {
            if add_to == "header" && !key.trim().is_empty() {
                let k = resolve_template(key.trim(), vars);
                let v = resolve_template(value, vars);
                if let (Ok(name), Ok(val)) = (
                    HeaderName::from_bytes(k.as_bytes()),
                    HeaderValue::from_str(&v),
                ) {
                    header_map.insert(name, val);
                }
            }
        }
    }

    let mut req = client.request(method, parsed_url).headers(header_map.clone());

    match &payload.body {
        BodyConfig::None => {}
        BodyConfig::Json { content } => {
            let body = resolve_template(content, vars);
            if !header_map.contains_key(reqwest::header::CONTENT_TYPE) {
                req = req.header(reqwest::header::CONTENT_TYPE, "application/json");
            }
            req = req.body(body);
        }
        BodyConfig::Raw {
            content,
            content_type,
        } => {
            let body = resolve_template(content, vars);
            if !header_map.contains_key(reqwest::header::CONTENT_TYPE) && !content_type.is_empty() {
                req = req.header(reqwest::header::CONTENT_TYPE, content_type.as_str());
            }
            req = req.body(body);
        }
        BodyConfig::FormUrlEncoded { fields } => {
            let pairs: Vec<(String, String)> = fields
                .iter()
                .filter(|f| f.enabled && !f.key.trim().is_empty())
                .map(|f| (resolve_template(&f.key, vars), resolve_template(&f.value, vars)))
                .collect();
            req = req.form(&pairs);
        }
        BodyConfig::Multipart { fields } => {
            let mut form = Form::new();
            for field in fields.iter().filter(|f| f.enabled && !f.key.trim().is_empty()) {
                let k = resolve_template(&field.key, vars);
                let v = resolve_template(&field.value, vars);
                if field.field_type == "file" {
                    let path = Path::new(&v);
                    let bytes = tokio::fs::read(path)
                        .await
                        .map_err(|e| format!("读取上传文件失败 ({v}): {e}"))?;
                    let filename = path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("file")
                        .to_string();
                    let part = Part::bytes(bytes).file_name(filename);
                    form = form.part(k, part);
                } else {
                    form = form.text(k, v);
                }
            }
            req = req.multipart(form);
        }
    }

    let started = Instant::now();
    let response = req.send().await.map_err(|e| format!("请求失败: {e}"))?;

    let status = response.status().as_u16();
    let status_text = response
        .status()
        .canonical_reason()
        .unwrap_or("")
        .to_string();

    let mut resp_headers = Vec::new();
    let mut content_type = String::new();
    for (idx, (k, v)) in response.headers().iter().enumerate() {
        let val = v.to_str().unwrap_or("<binary>").to_string();
        if k.as_str().eq_ignore_ascii_case("content-type") {
            content_type = val.clone();
        }
        resp_headers.push(KeyValue {
            id: format!("rh-{idx}"),
            key: k.to_string(),
            value: val,
            enabled: true,
        });
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("读取响应体失败: {e}"))?;
    let duration_ms = started.elapsed().as_millis() as u64;
    let size_bytes = bytes.len();
    let body = String::from_utf8_lossy(&bytes).to_string();

    Ok(HttpResponsePayload {
        status,
        status_text,
        duration_ms,
        size_bytes,
        headers: resp_headers,
        body,
        content_type,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn sends_real_http_request_with_env_vars() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        tokio::spawn(async move {
            if let Ok((mut socket, _)) = listener.accept().await {
                let mut buf = [0u8; 2048];
                let n = socket.read(&mut buf).await.unwrap_or(0);
                let req_str = String::from_utf8_lossy(&buf[..n]).to_string();
                assert!(req_str.contains("GET /hello?foo=bar"));
                assert!(req_str.to_lowercase().contains("x-custom: pingbox"));

                let body = r#"{"ok":true}"#;
                let resp = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = socket.write_all(resp.as_bytes()).await;
            }
        });

        let mut env_vars = HashMap::new();
        env_vars.insert("base".to_string(), format!("http://{addr}"));

        let payload = HttpRequestPayload {
            request_id: "test-1".to_string(),
            method: "GET".to_string(),
            url: "{{base}}/hello".to_string(),
            params: vec![KeyValue {
                id: "1".to_string(),
                key: "foo".to_string(),
                value: "bar".to_string(),
                enabled: true,
            }],
            headers: vec![KeyValue {
                id: "2".to_string(),
                key: "X-Custom".to_string(),
                value: "pingbox".to_string(),
                enabled: true,
            }],
            auth: AuthConfig::None,
            body: BodyConfig::None,
            timeout_ms: 5000,
            ignore_ssl: false,
            env_vars,
        };

        let manager = RequestManager::default();
        let res = execute_request(payload, &manager).await.unwrap();
        assert_eq!(res.status, 200);
        assert_eq!(res.body, r#"{"ok":true}"#);
    }

    #[tokio::test]
    async fn avoids_duplicate_query_params_when_url_already_synced() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        tokio::spawn(async move {
            if let Ok((mut socket, _)) = listener.accept().await {
                let mut buf = [0u8; 2048];
                let n = socket.read(&mut buf).await.unwrap_or(0);
                let req_str = String::from_utf8_lossy(&buf[..n]).to_string();
                assert!(req_str.contains("GET /search?q=rust HTTP/"));
                assert!(!req_str.contains("q=rust&q=rust"));

                let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok";
                let _ = socket.write_all(resp.as_bytes()).await;
            }
        });

        let mut env_vars = HashMap::new();
        env_vars.insert("base".to_string(), format!("http://{addr}"));

        let payload = HttpRequestPayload {
            request_id: "test-dedup".to_string(),
            method: "GET".to_string(),
            url: "{{base}}/search?q=rust".to_string(),
            params: vec![KeyValue {
                id: "1".to_string(),
                key: "q".to_string(),
                value: "rust".to_string(),
                enabled: true,
            }],
            headers: vec![],
            auth: AuthConfig::None,
            body: BodyConfig::None,
            timeout_ms: 5000,
            ignore_ssl: false,
            env_vars,
        };

        let manager = RequestManager::default();
        let res = execute_request(payload, &manager).await.unwrap();
        assert_eq!(res.status, 200);
        assert_eq!(res.body, "ok");
    }
}

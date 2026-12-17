use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use url::Url;

use crate::models::{AuthConfig, BodyConfig, FormDataField, KeyValue, ParsedCurl};

/// Parses a cURL command (Bash/POSIX or Windows CMD) copied from browser DevTools,
/// Swagger/OpenAPI, or documentation into structured PingBox request fields.
pub fn parse_curl_command(input: &str) -> Result<ParsedCurl, String> {
    let tokens = tokenize_shell(input);
    if tokens.is_empty() {
        return Err("cURL 命令为空".to_string());
    }

    let mut method: Option<String> = None;
    let mut url: Option<String> = None;
    let mut headers: Vec<KeyValue> = Vec::new();
    let mut data_parts: Vec<String> = Vec::new();
    let mut form_fields: Vec<FormDataField> = Vec::new();
    let mut auth: Option<AuthConfig> = None;
    let mut force_get = false;
    let mut used_urlencoded_flag = false;

    let mut i = 0;
    if tokens[0].eq_ignore_ascii_case("curl") || tokens[0].eq_ignore_ascii_case("curl.exe") {
        i = 1;
    }

    while i < tokens.len() {
        let tok = &tokens[i];
        match tok.as_str() {
            "-X" | "--request" => {
                if i + 1 < tokens.len() {
                    method = Some(tokens[i + 1].to_uppercase());
                    i += 2;
                    continue;
                }
            }
            "-I" | "--head" => {
                method = Some("HEAD".to_string());
                i += 1;
                continue;
            }
            "-G" | "--get" => {
                force_get = true;
                i += 1;
                continue;
            }
            "-H" | "--header" => {
                if i + 1 < tokens.len() {
                    push_header(&mut headers, &tokens[i + 1]);
                    i += 2;
                    continue;
                }
            }
            "-b" | "--cookie" => {
                if i + 1 < tokens.len() {
                    headers.push(KeyValue {
                        id: format!("ch-{}", headers.len()),
                        key: "Cookie".to_string(),
                        value: tokens[i + 1].clone(),
                        enabled: true,
                    });
                    i += 2;
                    continue;
                }
            }
            "-A" | "--user-agent" => {
                if i + 1 < tokens.len() {
                    headers.push(KeyValue {
                        id: format!("ch-{}", headers.len()),
                        key: "User-Agent".to_string(),
                        value: tokens[i + 1].clone(),
                        enabled: true,
                    });
                    i += 2;
                    continue;
                }
            }
            "-e" | "--referer" => {
                if i + 1 < tokens.len() {
                    headers.push(KeyValue {
                        id: format!("ch-{}", headers.len()),
                        key: "Referer".to_string(),
                        value: tokens[i + 1].clone(),
                        enabled: true,
                    });
                    i += 2;
                    continue;
                }
            }
            "-d" | "--data" | "--data-raw" | "--data-binary" | "--data-ascii" => {
                if i + 1 < tokens.len() {
                    data_parts.push(tokens[i + 1].clone());
                    i += 2;
                    continue;
                }
            }
            "--data-urlencode" => {
                if i + 1 < tokens.len() {
                    used_urlencoded_flag = true;
                    data_parts.push(tokens[i + 1].clone());
                    i += 2;
                    continue;
                }
            }
            "-F" | "--form" | "--form-string" => {
                if i + 1 < tokens.len() {
                    if let Some((k, v)) = tokens[i + 1].split_once('=') {
                        let key = k.trim().to_string();
                        let val = v.trim();
                        let (field_type, value) = if let Some(file_path) = val.strip_prefix('@') {
                            ("file".to_string(), file_path.trim().to_string())
                        } else {
                            ("text".to_string(), val.to_string())
                        };
                        form_fields.push(FormDataField {
                            id: format!("cf-{}", form_fields.len()),
                            key,
                            value,
                            field_type,
                            enabled: true,
                        });
                    }
                    i += 2;
                    continue;
                }
            }
            "-u" | "--user" => {
                if i + 1 < tokens.len() {
                    let (u, p) = tokens[i + 1]
                        .split_once(':')
                        .unwrap_or((&tokens[i + 1], ""));
                    auth = Some(AuthConfig::Basic {
                        username: u.to_string(),
                        password: p.to_string(),
                    });
                    i += 2;
                    continue;
                }
            }
            "--url" => {
                if i + 1 < tokens.len() {
                    url = Some(tokens[i + 1].clone());
                    i += 2;
                    continue;
                }
            }
            "--compressed" | "-s" | "--silent" | "-i" | "--include" | "-k" | "--insecure"
            | "-L" | "--location" | "-v" | "--verbose" | "--http1.1" | "--http2" => {
                i += 1;
                continue;
            }
            _ => {
                // Handle attached short flags like -XPOST, -H"Accept: */*", -d'{"a":1}'
                if let Some(rest) = tok.strip_prefix("-X") {
                    if !rest.is_empty() {
                        method = Some(rest.to_uppercase());
                        i += 1;
                        continue;
                    }
                } else if let Some(rest) = tok.strip_prefix("-H") {
                    if !rest.is_empty() {
                        push_header(&mut headers, rest);
                        i += 1;
                        continue;
                    }
                } else if let Some(rest) = tok.strip_prefix("-d") {
                    if !rest.is_empty() {
                        data_parts.push(rest.to_string());
                        i += 1;
                        continue;
                    }
                } else if tok.starts_with("http://") || tok.starts_with("https://") {
                    url = Some(tok.clone());
                } else if !tok.starts_with('-') && url.is_none() && tok.contains('.') {
                    url = Some(tok.clone());
                }
            }
        }
        i += 1;
    }

    let mut final_url = url.ok_or_else(|| "未能从 cURL 命令中识别出 URL".to_string())?;

    // Extract Authorization header into structured AuthConfig (Bearer / Basic) if not already set via -u
    if auth.is_none() {
        let mut extracted_idx: Option<usize> = None;
        for (idx, h) in headers.iter().enumerate() {
            if h.key.eq_ignore_ascii_case("authorization") {
                let val = h.value.trim();
                if let Some(tok) = val
                    .strip_prefix("Bearer ")
                    .or_else(|| val.strip_prefix("bearer "))
                {
                    auth = Some(AuthConfig::Bearer {
                        token: tok.trim().to_string(),
                    });
                    extracted_idx = Some(idx);
                    break;
                } else if let Some(b64) = val
                    .strip_prefix("Basic ")
                    .or_else(|| val.strip_prefix("basic "))
                {
                    if let Ok(decoded_bytes) = BASE64.decode(b64.trim()) {
                        if let Ok(decoded) = String::from_utf8(decoded_bytes) {
                            if let Some((u, p)) = decoded.split_once(':') {
                                auth = Some(AuthConfig::Basic {
                                    username: u.to_string(),
                                    password: p.to_string(),
                                });
                                extracted_idx = Some(idx);
                                break;
                            }
                        }
                    }
                }
            }
        }
        if let Some(idx) = extracted_idx {
            headers.remove(idx);
        }
    }

    // Detect Content-Type header for body classification
    let content_type_header = headers
        .iter()
        .find(|h| h.key.eq_ignore_ascii_case("content-type"))
        .map(|h| h.value.clone())
        .unwrap_or_default();
    let content_type_lower = content_type_header.to_lowercase();

    let body = if !form_fields.is_empty() {
        BodyConfig::Multipart {
            fields: form_fields,
        }
    } else if !data_parts.is_empty() {
        let joined = data_parts.join("&");
        if force_get {
            final_url = append_query_to_url(&final_url, &joined);
            BodyConfig::None
        } else if content_type_lower.contains("application/x-www-form-urlencoded")
            || (used_urlencoded_flag && !looks_like_json(&joined))
        {
            BodyConfig::FormUrlEncoded {
                fields: parse_form_urlencoded(&joined),
            }
        } else if content_type_lower.contains("json") || looks_like_json(&joined) {
            let formatted = serde_json::from_str::<serde_json::Value>(&joined)
                .and_then(|v| serde_json::to_string_pretty(&v))
                .unwrap_or(joined);
            BodyConfig::Json { content: formatted }
        } else {
            BodyConfig::Raw {
                content: joined,
                content_type: if content_type_header.is_empty() {
                    "text/plain".to_string()
                } else {
                    content_type_header
                },
            }
        }
    } else {
        BodyConfig::None
    };

    let has_body = !matches!(body, BodyConfig::None);
    let final_method = if force_get {
        "GET".to_string()
    } else {
        method.unwrap_or_else(|| {
            if has_body {
                "POST".to_string()
            } else {
                "GET".to_string()
            }
        })
    };

    let suggested_name = derive_name_from_url(&final_url);

    Ok(ParsedCurl {
        method: final_method,
        url: final_url,
        headers,
        auth: auth.unwrap_or(AuthConfig::None),
        body,
        suggested_name,
    })
}

fn push_header(headers: &mut Vec<KeyValue>, raw: &str) {
    if let Some((k, v)) = raw.split_once(':') {
        headers.push(KeyValue {
            id: format!("ch-{}", headers.len()),
            key: k.trim().to_string(),
            value: v.trim().to_string(),
            enabled: true,
        });
    }
}

fn looks_like_json(s: &str) -> bool {
    let t = s.trim();
    (t.starts_with('{') && t.ends_with('}')) || (t.starts_with('[') && t.ends_with(']'))
}

fn parse_form_urlencoded(raw: &str) -> Vec<KeyValue> {
    raw.split('&')
        .filter(|part| !part.is_empty())
        .enumerate()
        .map(|(idx, part)| {
            let (k, v) = part.split_once('=').unwrap_or((part, ""));
            KeyValue {
                id: format!("cf-{idx}"),
                key: percent_decode_form(k),
                value: percent_decode_form(v),
                enabled: true,
            }
        })
        .collect()
}

fn percent_decode_form(s: &str) -> String {
    let plus_space = s.replace('+', " ");
    url::form_urlencoded::parse(plus_space.as_bytes())
        .next()
        .map(|(k, v)| {
            if v.is_empty() && !plus_space.contains('=') {
                k.into_owned()
            } else {
                plus_space.clone()
            }
        })
        .unwrap_or(plus_space)
}

fn append_query_to_url(raw_url: &str, query_fragment: &str) -> String {
    if let Ok(mut u) = Url::parse(raw_url) {
        {
            let mut pairs = u.query_pairs_mut();
            for kv in parse_form_urlencoded(query_fragment) {
                pairs.append_pair(&kv.key, &kv.value);
            }
        }
        return u.to_string();
    }
    if raw_url.contains('?') {
        format!("{raw_url}&{query_fragment}")
    } else {
        format!("{raw_url}?{query_fragment}")
    }
}

fn derive_name_from_url(raw_url: &str) -> String {
    if let Ok(u) = Url::parse(raw_url) {
        let path = u.path().trim_end_matches('/');
        if !path.is_empty() && path != "/" {
            let segments: Vec<&str> = path.split('/').filter(|s| !s.is_empty()).collect();
            if segments.len() >= 2 {
                return format!("/{}/{}", segments[segments.len() - 2], segments[segments.len() - 1]);
            }
            return path.to_string();
        }
        if let Some(host) = u.host_str() {
            return host.to_string();
        }
    }
    "cURL 导入接口".to_string()
}

fn tokenize_shell(input: &str) -> Vec<String> {
    // Normalize line continuations (`\` for Bash/POSIX, `^` for Windows CMD)
    let cleaned = input
        .replace("\\\r\n", " ")
        .replace("\\\n", " ")
        .replace("^\r\n", " ")
        .replace("^\n", " ");

    let mut tokens = Vec::new();
    let mut current = String::new();
    let mut quote: Option<char> = None;
    let mut ansi_c_quote = false;
    let mut cmd_quoted = false;
    let mut chars = cleaned.chars().peekable();

    while let Some(c) = chars.next() {
        match quote {
            Some(q) => {
                if cmd_quoted && c == '^' && chars.peek() == Some(&'"') {
                    chars.next();
                    quote = None;
                    cmd_quoted = false;
                } else if !cmd_quoted && c == q {
                    quote = None;
                    ansi_c_quote = false;
                } else if c == '\\' && (q == '"' || ansi_c_quote) {
                    if let Some(&next) = chars.peek() {
                        match next {
                            'n' if ansi_c_quote => {
                                chars.next();
                                current.push('\n');
                                continue;
                            }
                            'r' if ansi_c_quote => {
                                chars.next();
                                current.push('\r');
                                continue;
                            }
                            't' if ansi_c_quote => {
                                chars.next();
                                current.push('\t');
                                continue;
                            }
                            '"' | '\'' | '\\' => {
                                current.push(chars.next().unwrap());
                                continue;
                            }
                            _ => {}
                        }
                    }
                    current.push(c);
                } else if c == '^' && q == '"' {
                    // Windows CMD escapes inside double-quoted strings (e.g. ^\" ^{ ^} ^& ^%)
                    if let Some(&next) = chars.peek() {
                        if next == '\\' && cmd_quoted {
                            continue;
                        }
                        if matches!(next, '"' | '^' | '{' | '}' | '&' | '%' | '<' | '>' | '|') {
                            current.push(chars.next().unwrap());
                            continue;
                        }
                    }
                    current.push(c);
                } else {
                    current.push(c);
                }
            }
            None => {
                if c == '$' && chars.peek() == Some(&'\'') && current.is_empty() {
                    chars.next();
                    quote = Some('\'');
                    ansi_c_quote = true;
                    cmd_quoted = false;
                } else if c == '^' && chars.peek() == Some(&'"') {
                    chars.next();
                    quote = Some('"');
                    ansi_c_quote = false;
                    cmd_quoted = true;
                } else if c == '\'' || c == '"' {
                    quote = Some(c);
                    ansi_c_quote = false;
                    cmd_quoted = false;
                } else if c == '^' {
                    // Windows CMD unquoted caret escape
                    if let Some(next) = chars.next() {
                        current.push(next);
                    }
                } else if c.is_whitespace() {
                    if !current.is_empty() {
                        tokens.push(std::mem::take(&mut current));
                    }
                } else {
                    current.push(c);
                }
            }
        }
    }

    if !current.is_empty() {
        tokens.push(current);
    }
    tokens
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_post_json_and_extracts_bearer_auth() {
        let cmd = r#"curl -X POST 'https://api.example.com/v1/items' \
            -H 'Content-Type: application/json' \
            -H 'Authorization: Bearer tok123' \
            --data-raw '{"name":"pingbox"}'"#;

        let parsed = parse_curl_command(cmd).unwrap();
        assert_eq!(parsed.method, "POST");
        assert_eq!(parsed.url, "https://api.example.com/v1/items");
        assert_eq!(parsed.suggested_name, "/v1/items");
        // Authorization header is extracted into AuthConfig::Bearer
        assert_eq!(parsed.headers.len(), 1);
        assert!(matches!(
            parsed.auth,
            AuthConfig::Bearer { ref token } if token == "tok123"
        ));
        assert!(matches!(
            parsed.body,
            BodyConfig::Json { ref content } if content.contains("\"name\": \"pingbox\"")
        ));
    }

    #[test]
    fn parses_windows_cmd_curl_with_caret_escapes() {
        let cmd = "curl ^\"https://api.example.com/login^\" ^\r\n  -H ^\"Content-Type: application/json^\" ^\r\n  --data-raw ^\"^{^\\\"user^\\\":^\\\"demo^\\\"^}^\"";
        let parsed = parse_curl_command(cmd).unwrap();
        assert_eq!(parsed.method, "POST");
        assert_eq!(parsed.url, "https://api.example.com/login");
        assert!(matches!(
            parsed.body,
            BodyConfig::Json { ref content } if content.contains("\"user\": \"demo\"")
        ));
    }

    #[test]
    fn parses_cookie_user_agent_referer_and_ansi_c_quoting() {
        let cmd = r#"curl 'https://example.com/me' -b 'sid=abc; theme=dark' -A 'PingBox/0.1' -e 'https://example.com' -H $'X-Note: hi\tthere'"#;
        let parsed = parse_curl_command(cmd).unwrap();
        assert_eq!(parsed.method, "GET");
        assert!(parsed.headers.iter().any(|h| h.key == "Cookie" && h.value == "sid=abc; theme=dark"));
        assert!(parsed.headers.iter().any(|h| h.key == "User-Agent" && h.value == "PingBox/0.1"));
        assert!(parsed.headers.iter().any(|h| h.key == "Referer" && h.value == "https://example.com"));
        assert!(parsed.headers.iter().any(|h| h.key == "X-Note" && h.value == "hi\tthere"));
    }

    #[test]
    fn parses_urlencoded_form_body() {
        let cmd = r#"curl -X POST https://auth.example.com/token -H 'Content-Type: application/x-www-form-urlencoded' -d 'grant_type=client_credentials&scope=read'"#;
        let parsed = parse_curl_command(cmd).unwrap();
        assert_eq!(parsed.method, "POST");
        match parsed.body {
            BodyConfig::FormUrlEncoded { fields } => {
                assert_eq!(fields.len(), 2);
                assert_eq!(fields[0].key, "grant_type");
                assert_eq!(fields[0].value, "client_credentials");
                assert_eq!(fields[1].key, "scope");
                assert_eq!(fields[1].value, "read");
            }
            other => panic!("expected FormUrlEncoded, got {other:?}"),
        }
    }

    #[test]
    fn parses_multipart_form_with_file_and_text() {
        let cmd = r#"curl -F 'title=avatar' -F 'file=@C:\tmp\photo.png' https://upload.example.com/files"#;
        let parsed = parse_curl_command(cmd).unwrap();
        assert_eq!(parsed.method, "POST");
        match parsed.body {
            BodyConfig::Multipart { fields } => {
                assert_eq!(fields.len(), 2);
                assert_eq!(fields[0].field_type, "text");
                assert_eq!(fields[0].value, "avatar");
                assert_eq!(fields[1].field_type, "file");
                assert_eq!(fields[1].value, r"C:\tmp\photo.png");
            }
            other => panic!("expected Multipart, got {other:?}"),
        }
    }

    #[test]
    fn parses_get_flag_with_data_into_query_params() {
        let cmd = r#"curl -G https://api.example.com/search -d 'q=rust' -d 'page=2'"#;
        let parsed = parse_curl_command(cmd).unwrap();
        assert_eq!(parsed.method, "GET");
        assert_eq!(parsed.url, "https://api.example.com/search?q=rust&page=2");
        assert!(matches!(parsed.body, BodyConfig::None));
    }

    #[test]
    fn parses_basic_auth_and_defaults_to_get() {
        let cmd = r#"curl -u admin:secret https://httpbin.org/basic-auth/admin/secret"#;
        let parsed = parse_curl_command(cmd).unwrap();
        assert_eq!(parsed.method, "GET");
        assert!(matches!(
            parsed.auth,
            AuthConfig::Basic { ref username, ref password } if username == "admin" && password == "secret"
        ));
    }
}

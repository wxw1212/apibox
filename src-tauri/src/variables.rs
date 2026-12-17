use std::collections::HashMap;

/// Replaces `{{key}}` placeholders with values from `vars`.
/// Whitespace inside braces (e.g. `{{ baseUrl }}`) is trimmed.
/// Unmatched placeholders are kept intact so users can spot typos.
pub fn resolve_template(input: &str, vars: &HashMap<String, String>) -> String {
    if !input.contains("{{") {
        return input.to_string();
    }

    let mut out = String::with_capacity(input.len());
    let mut rest = input;

    while let Some(start) = rest.find("{{") {
        out.push_str(&rest[..start]);
        let after_open = &rest[start + 2..];
        if let Some(end) = after_open.find("}}") {
            let key = after_open[..end].trim();
            if let Some(val) = vars.get(key) {
                out.push_str(val);
            } else {
                out.push_str(&rest[start..start + 2 + end + 2]);
            }
            rest = &after_open[end + 2..];
        } else {
            out.push_str("{{");
            rest = after_open;
        }
    }

    out.push_str(rest);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_single_and_multiple_vars() {
        let mut vars = HashMap::new();
        vars.insert("baseUrl".to_string(), "https://api.example.com".to_string());
        vars.insert("version".to_string(), "v2".to_string());

        assert_eq!(
            resolve_template("{{baseUrl}}/{{ version }}/users", &vars),
            "https://api.example.com/v2/users"
        );
    }

    #[test]
    fn preserves_unmatched_and_unclosed_placeholders() {
        let mut vars = HashMap::new();
        vars.insert("host".to_string(), "localhost".to_string());

        assert_eq!(
            resolve_template("http://{{host}}/{{missing}}/{{unclosed", &vars),
            "http://localhost/{{missing}}/{{unclosed"
        );
    }
}

use std::fs;
use std::path::Path;

const WORKSPACE_FILE: &str = "workspace.json";

pub fn read_workspace_json(dir: &Path) -> Result<Option<String>, String> {
    let path = dir.join(WORKSPACE_FILE);
    if !path.exists() {
        return Ok(None);
    }
    fs::read_to_string(&path)
        .map(Some)
        .map_err(|e| format!("读取工作区数据失败: {e}"))
}

pub fn write_workspace_json(dir: &Path, json: &str) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| format!("创建数据目录失败: {e}"))?;
    let tmp = dir.join("workspace.json.tmp");
    let target = dir.join(WORKSPACE_FILE);
    fs::write(&tmp, json).map_err(|e| format!("写入临时文件失败: {e}"))?;
    if target.exists() {
        let _ = fs::remove_file(&target);
    }
    fs::rename(&tmp, &target).map_err(|e| format!("保存工作区数据失败: {e}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn roundtrip_atomic_workspace_storage() {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("pingbox_store_test_{nanos}"));

        assert_eq!(read_workspace_json(&dir).unwrap(), None);
        let sample = r#"{"collections":[],"environments":[]}"#;
        write_workspace_json(&dir, sample).unwrap();
        assert_eq!(read_workspace_json(&dir).unwrap().as_deref(), Some(sample));

        fs::remove_dir_all(&dir).unwrap();
    }
}

# PingBox

> **Lightweight, local-first API debugging desktop client.**  
> 轻量级、纯本地、免登录的桌面端 API 接口调试工具（基于 Tauri 2.0 + Rust + React）。

---

## Features

- **极简轻量**：无需登录账号，数据纯本地存储，Rust 原生发送 HTTP 请求，无浏览器 CORS 限制。
- **多标签工作台**：支持 `GET` / `POST` / `PUT` / `PATCH` / `DELETE` / `HEAD` / `OPTIONS`，支持 **上下分栏 / 左右分栏** 一键切换。
- **URL ↔ Query Params 双向同步**：修改 URL 自动更新参数表，编辑参数表实时拼接 URL（保留 `{{var}}` 占位符）。
- **完整 Body & Auth 支持**：
  - Auth：`None` / `Bearer Token` / `Basic Auth` / `API Key`
  - Body：`none`、`JSON`（一键格式化 + 语法检查）、`x-www-form-urlencoded`、`multipart/form-data`（本地文件上传）、`raw`
- **环境变量**：支持多套环境切换与 `{{baseUrl}}`、`{{token}}` 模板替换。
- **效率工具**：地址栏直接粘贴或弹窗导入 **cURL**（兼容 Bash 与 Windows CMD）即可自动识别并回填 Method / URL / Params / Headers / Auth / Body；支持一键生成 `cURL` / `fetch` / `Python requests` 代码片段、导入 **Postman Collection v2.1** 与导出 PingBox JSON。

---

## Download

前往 [GitHub Releases](https://github.com/wxw1212/pingbox/releases) 下载 Windows 安装包（`.msi` / `.exe`）。

---

## Shortcuts

- `Ctrl + Enter`：发送请求
- `Ctrl + S`：保存当前接口到集合
- `Ctrl + T`：新建请求标签页
- `Ctrl + W`：关闭当前标签页

---

## Development

```bash
npm install
npm run tauri dev
```

### Build Installer
```bash
npm run tauri build
```

### Run Rust Tests
```bash
cd src-tauri
cargo test
```

---

## License

[MIT](./LICENSE)

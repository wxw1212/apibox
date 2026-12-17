<div align="center">
  <img src="./src-tauri/icons/128x128.png" alt="ApiBox Logo" width="84" height="84" />
  <h1>ApiBox</h1>
  <p>
    <strong>轻量级、纯本地、免登录的现代桌面端 API 接口调试工具</strong><br />
    <em>Lightweight, local-first API debugging desktop client built with Tauri 2.0 + Rust + React.</em>
  </p>

  <p>
    <a href="https://github.com/wxw1212/apibox/releases/latest">
      <img src="https://img.shields.io/github/v/release/wxw1212/apibox?style=flat-square&color=6366f1&label=Release" alt="Latest Release" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20(Apple%20Silicon%20%26%20Intel)-0ea5e9?style=flat-square" alt="Platform Windows & macOS" />
    <img src="https://img.shields.io/badge/Stack-Tauri%202%20%2B%20Rust%20%2B%20React-f97316?style=flat-square" alt="Tech Stack" />
  </p>

  <p>
    <a href="#-为什么选择-apibox">为什么选择 ApiBox</a> •
    <a href="#-界面与核心功能">界面与功能</a> •
    <a href="#-保姆级使用指南">使用指南</a> •
    <a href="#-下载与安装">下载安装</a> •
    <a href="#-本地开发">本地开发</a>
  </p>

  <img src="./docs/screenshots/hero-dark.png" alt="ApiBox 主界面（深色模式）" width="100%" />
</div>

---

## ✨ 为什么选择 ApiBox？

日常开发调试接口时，我们往往只需要一个**打开即用、不占内存、不强制登录**的工具。**ApiBox** 参考了 [EasyPostman](https://github.com/lakernote/easy-postman) 的本地优先理念，并使用 **Tauri 2.0 + Rust (`reqwest`)** 重新打造：

| 对比维度 | **ApiBox** | Postman | EasyPostman |
| :--- | :--- | :--- | :--- |
| **底层架构** | **Tauri 2.0 + Rust + React** | Electron (Node + Chromium) | Java 17 + Swing |
| **安装包体积** | **~5–10 MB** | ~150+ MB | ~80+ MB（含 JRE） |
| **账号登录** | **完全免登录，零云端绑定** | 强制登录 / 同步限制 | 免登录 |
| **数据隐私** | **100% 本地 `workspace.json` 存储** | 默认同步云端 | 本地存储 |
| **跨域限制** | **Rust 原生发请求，无 CORS 限制** | 无 CORS 限制 | 无 CORS 限制 |
| **分栏布局** | **上下 / 左右分栏一键切换** | 上下 / 左右分栏 | 固定布局 |

---

## 🖥️ 界面与核心功能

### 1. 上下 / 左右双分栏 + 深浅色主题
宽屏显示器推荐使用**左右分栏**，左侧编辑请求、右侧实时对照响应；笔记本屏幕可一键切回经典的**上下分栏**，同时支持深色 / 浅色主题记忆。

<p align="center">
  <img src="./docs/screenshots/split-light.png" alt="ApiBox 左右分栏与浅色模式" width="100%" />
</p>

---

### 2. cURL 自动识别与一键回填
从 Chrome / Edge DevTools（`Copy as cURL (bash)` 或 `Copy as cURL (cmd)`）、Swagger 或接口文档复制的 cURL 命令，支持**两种无缝导入方式**：
- **方式一（最快）**：直接粘贴到 URL 地址栏，自动拦截解析并回填当前标签页（Method、URL、Query Params、Headers、Auth、Body）。
- **方式二（带实时预览）**：点击顶部 **「导入 cURL」**，粘贴后 200ms 实时预览识别结果，自由选择「回填到当前标签页」或「新建标签页导入」。

<p align="center">
  <img src="./docs/screenshots/curl-import.png" alt="ApiBox cURL 自动识别回填弹窗" width="90%" />
</p>

---

### 3. 多环境变量与 `{{var}}` 模板引擎
支持管理多套环境（如 `Dev` / `Staging` / `Prod`），在 URL、Query 参数、Headers、Auth Token 与 JSON Body 中使用 `{{baseUrl}}`、`{{token}}` 等占位符，切换环境即可一键切换整套接口目标。

<p align="center">
  <img src="./docs/screenshots/env-manager.png" alt="ApiBox 环境变量管理" width="90%" />
</p>

---

### 4. 一键生成多语言代码 & Postman 迁移
调试通过的接口可一键导出为 **`cURL`**、**`JavaScript fetch`** 或 **`Python requests`** 代码片段，同时支持导入 **Postman Collection v2.1 JSON** 与导出 ApiBox JSON。

<p align="center">
  <img src="./docs/screenshots/code-snippet.png" alt="ApiBox 生成多语言请求代码片段" width="90%" />
</p>

---

## 📖 保姆级使用指南

### 第一步：下载与安装
1. 前往 **[GitHub Releases](https://github.com/wxw1212/apibox/releases/latest)** 下载对应系统安装包：
   - **Windows**：
     - `ApiBox_0.1.2_x64-setup.exe`（推荐，轻量向导安装）
     - `ApiBox_0.1.2_x64_en-US.msi`（企业/静默部署常用）
   - **macOS**：
     - `ApiBox_0.1.2_aarch64.dmg`（Apple Silicon：M1 / M2 / M3 / M4）
     - `ApiBox_0.1.2_x64.dmg`（Intel Mac）
     - > **macOS 首次打开提示“已损坏/无法验证开发者”时**：将 `ApiBox.app` 拖入「应用程序」后，在终端执行一次：
       > ```bash
       > xattr -cr /Applications/ApiBox.app
       > ```
2. 安装并启动后，左侧已内置 **「快速上手示例」** 集合与示例环境变量，无需登录即可直接调试。

### 第二步：发起第一个接口请求
1. 在左侧集合点击 **「获取文章示例 (GET)」** 或按 `Ctrl + T` 新建标签页。
2. 选择请求方法（`GET` / `POST` / `PUT` / `PATCH` / `DELETE` / `HEAD` / `OPTIONS`），输入 URL。
3. 在 **Params** 标签页增删参数时，URL 地址栏会**双向实时同步**（同时保留 `{{var}}` 变量不被误编码）。
4. 按 **`Ctrl + Enter`** 或点击 **「发送」**；请求进行中可随时点击 **「取消」** 中断。

### 第三步：用 cURL 快速调试线上/浏览器接口
1. 在 Chrome DevTools → Network 中右键任意请求 → **Copy → Copy as cURL (bash / cmd)**。
2. 切回 ApiBox，直接把内容 **`Ctrl + V` 粘贴到地址栏**，或点击顶部 **「导入 cURL」**。
3. ApiBox 会自动完成以下识别与归位：
   - `Authorization: Bearer ...` / `-u user:pass` → 自动提取到 **Auth** 标签页
   - `-b` Cookie / `-A` User-Agent / `-e` Referer / `-H` → 自动归入 **Headers**
   - JSON Body → 自动识别并格式化缩进
   - `-F` / `x-www-form-urlencoded` → 自动填充对应表单表格

### 第四步：从 Postman 迁移集合
1. 在 Postman 中将 Collection 导出为 **Collection v2.1 (JSON)**。
2. 在 ApiBox 顶部点击 **「导入 / 导出」** → 粘贴 JSON → 点击 **「确认导入」**，即可完整还原文件夹目录、请求参数、Header、Auth 与 Body。

---

## 🛠️ 支持能力一览

- **HTTP 方法**：`GET`、`POST`、`PUT`、`PATCH`、`DELETE`、`HEAD`、`OPTIONS`
- **认证方式（Auth）**：`None`、`Bearer Token`、`Basic Auth`、`API Key`（支持添加到 Header 或 Query）
- **请求体（Body）**：`none`、`JSON`（一键格式化 + 实时语法错误提示）、`x-www-form-urlencoded`、`multipart/form-data`（支持本地文件上传）、`raw`
- **响应查看（Response）**：状态码徽章、精准耗时（ms）、响应体积、`Pretty`（JSON 格式化）/ `Raw` / `Headers` 视图、响应内关键词过滤、一键复制
- **请求控制**：自定义超时时间（默认 30s）、忽略自签名 SSL 证书校验（本地 HTTPS 调试必备）

---

## ⌨️ 全局快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `Ctrl / ⌘ + Enter` | 发送当前请求 |
| `Ctrl / ⌘ + S` | 保存当前接口到左侧集合 |
| `Ctrl / ⌘ + T` | 新建空白请求标签页 |
| `Ctrl / ⌘ + W` | 关闭当前标签页 |

---

## 🏗️ 技术架构

```mermaid
flowchart LR
    subgraph UI["Frontend (React 19 + TypeScript + Tailwind v4)"]
        Top["TopBar / 分栏与主题切换"]
        Side["Sidebar / 集合树 & 历史记录"]
        Req["RequestPane / cURL 自动回填"]
        Resp["ResponsePane / Pretty & Headers"]
    end

    subgraph Core["Backend (Tauri 2.0 + Rust)"]
        Cmd["Tauri IPC Commands"]
        Curl["curl.rs (Bash & CMD 解析器)"]
        Vars["variables.rs ({{var}} 模板替换)"]
        Http["http_client.rs (reqwest + tokio)"]
        Store["storage.rs (AppData 原子持久化)"]
    end

    UI <-->|invoke| Cmd
    Cmd --> Curl
    Cmd --> Http
    Http --> Vars
    Cmd --> Store
```

---

## 💻 本地开发

### 环境要求
- [Node.js](https://nodejs.org/) v20+
- [Rust](https://rustup.rs/) stable 工具链
- macOS：Xcode Command Line Tools（`xcode-select --install`）
- Windows：Visual Studio C++ Build Tools（桌面 C++ 开发工作负载）

### 启动与构建
```bash
# 安装前端依赖
npm install

# 启动桌面端开发模式（支持热重载）
npm run tauri dev

# 构建生产安装包 (.msi / .exe)
npm run tauri build

# 运行 Rust 核心单元测试（cURL 解析、变量替换、本地存储、回环 HTTP 请求）
cd src-tauri
cargo test
```

---

## 🗺️ Roadmap

- [x] `v0.1.0`：多标签请求工作台、双分栏/深浅色切换、cURL 自动识别回填、多环境变量、Postman v2.1 导入、Windows 安装包自动发布
- [x] `v0.1.1`：新增 **macOS（Apple Silicon `aarch64` & Intel `x86_64` `.dmg`）** 原生构建与快捷键提示适配
- [x] `v0.1.2`：正式更名为 **ApiBox**，品牌与仓库全面统一
- [ ] `v0.2.0`：支持 WebSocket / SSE 流式响应调试、拖拽调整分栏宽度
- [ ] `v0.3.0`：本地文件夹工作区模式（方便团队直接 Git 同步接口）、Linux AppImage/deb 构建

---

## 📄 License

本项目基于 [MIT](./LICENSE) 协议开源。如果 **ApiBox** 对你的日常开发有帮助，欢迎点一个 **Star ⭐** 支持！

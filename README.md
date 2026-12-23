<div align="center">

<img src="icons/icon-128.png" width="84" height="84" alt="ClipBox Extension Logo" />

# ClipBox 浏览器插件

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)
[![ClipBox 服务端](https://img.shields.io/badge/ClipBox_Server-tgkeycc%2FClipBox-141413.svg)](https://github.com/tgkeycc/ClipBox)

**自托管私人灵感收藏夹 [ClipBox](https://github.com/tgkeycc/ClipBox) 的官方浏览器伴侣（Chrome / Edge / Arc / Brave）**

基于 Manifest V3 与零构建原生 ES Modules，一键收藏网页、选中文字、图片与当前屏截图。

</div>

---

## ✨ 核心特性

- **绕过云端反爬限制，完整提取封面与正文**：在你的浏览器当前标签页按需读取已渲染的标题、高清封面与正文摘录并直传给 ClipBox 后台 AI 总结——轻松搞定 **B 站、小红书、Linux.do / Discourse、微信公众号、知乎、X (Twitter)** 等容易拦截云端 IP 的站点。
- **一键截屏归档（AI 识图）**：弹窗内置「截屏保存当前页」，优先保留无损 PNG 或 Retina 高清（最高 `2880px`、`4:4:4` 全色度采样）画质上传，交由 ClipBox 的 Workers AI 自动识别截图文字与摘要。
- **三种顺手收藏姿势**：
  1. **点击松鼠图标**（默认 `Alt+Shift+A`）：预览封面图、编辑标题 / 标签 / 备注（若网页上先划选了文字，会自动填入备注框）。
  2. **快捷键静默秒存**（默认 `Alt+Shift+S`）：无需开弹窗，后台秒存并在网页右上角弹出胶囊轻提示（若默认快捷键被其他软件或扩展占用未生效，可在 `chrome://extensions/shortcuts` 中查看并重新指定）。
  3. **网页右键菜单**：支持保存当前网页、选中文字、任意链接、网页图片。
- **克制且安全的权限设计**：**不申请 `<all_urls>` 全站常驻权限**，无常驻后台注入脚本，仅在你主动点击或触发快捷键时通过 `activeTab` 读取当前页并直连你自己的 ClipBox 域名。
- **温暖人文视觉**：延续 ClipBox 的羊皮纸浅色 `#FAF9F5` 与深炭夜色 `#1C1B18`，自动跟随系统明暗外观。

---

## 🚀 安装与使用

> **前置条件**：请确保你的 [ClipBox](https://github.com/tgkeycc/ClipBox) 服务端已同步到支持浏览器插件跨域与封面元数据的最新版本。

### 1. 本地加载插件（Chrome / Edge / Arc）

1. 下载或克隆本仓库到本地文件夹。
2. 在浏览器地址栏打开：
   - Chrome / Arc / Brave：`chrome://extensions/`
   - Edge：`edge://extensions/`
3. 打开右上角的 **「开发者模式」** 开关。
4. 点击左上角 **「加载已解压的扩展程序」**，选择本项目根目录（包含 `manifest.json` 的文件夹）。
5. 点击浏览器右上角拼图图标，把 **ClipBox** 松鼠图标固定（Pin）到工具栏。

### 2. 连接你的 ClipBox

1. 打开你部署好的 ClipBox 网页后台，点击左下角 **「系统设置」**。
2. 复制 **`API_URL`**（如 `https://你的域名/api/collect`）和 **`API_TOKEN`**。
3. 点击浏览器工具栏上的 ClipBox 松鼠图标，粘贴上述两项并点击 **「测试并保存」**，即可开始使用。

---

## 📦 打包发布（可选）

如需打包 ZIP 上传至 Chrome Web Store 或分享给朋友离线安装：

```bash
zip -r clipbox-extension-v1.0.0.zip \
  manifest.json icons background content shared popup options LICENSE README.md
```

仓库内附带了完整的 [`CHROMEWEBSTORE.md`](./CHROMEWEBSTORE.md)，已整理好商店文案、各项权限审核理由（Permissions Justification）与隐私声明清单，可直接复制填写。

---

## 🗂️ 目录结构

```text
clipbox-extension/
├── manifest.json               # Manifest V3 配置（零 <all_urls> 权限）
├── icons/                      # 16 / 32 / 48 / 128 像素松鼠图标
├── shared/
│   └── api.js                  # 配置存储、连接测试与 /api/collect 请求封装
├── content/
│   └── extract.js              # 按需注入的多平台 DOM 标题/封面/正文提取器
├── background/
│   └── service-worker.js       # 右键菜单、全局快捷键静默保存与页内胶囊轻提示
├── popup/                      # 工具栏收藏弹窗（编辑元数据 + 截屏识图）
├── options/                    # 独立配置页与使用指南
└── CHROMEWEBSTORE.md           # Chrome 应用商店上架资料模板
```

---

## 🤝 致谢与说明

本项目由开发者与 AI 协同开发与打磨完成。

## 📄 开源协议

本项目基于 [**MIT + NO CLAUDE License (MITNC-1.0)**](./LICENSE) 开源（源自 [the-shop/mitnc](https://github.com/the-shop/mitnc)），保留所有针对协议第 2 条所列排除方（Excluded Parties）的权利。

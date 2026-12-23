# Chrome Web Store Listing — ClipBox — 灵感收藏夹助手

> Last Updated: 2026-12-23

## Store Listing

**Extension Name** [REQUIRED]
ClipBox — 灵感收藏夹助手

**Short Description** [REQUIRED]
一键将当前网页、选中文字、图片或当前屏截图保存到自托管的 ClipBox 收藏夹，自动提取标题、封面图与正文供 AI 生成摘要。

**Detailed Description** [REQUIRED]
ClipBox 浏览器助手是自托管私人灵感收藏夹 ClipBox 的官方桌面浏览器伴侣，让你在浏览网页时一键将有价值的内容存入自己的收藏库。

核心功能：
一键收藏当前网页：自动从你正在阅读的页面提取准确标题、封面图与正文摘要，即便遇到需要登录或限制云端抓取的平台（如 B 站、小红书、微信公众号、知乎、X、技术论坛等）也能完整保存封面与摘要
一键截屏归档：可将当前浏览器可见画面自动压缩并保存至你的 ClipBox，交由云端 AI 自动识别画面文字与主题
网页右键速存：支持在网页空白处、选中的文字段落、超链接或图片上直接右键保存到 ClipBox
快捷键秒存：按 Alt+Shift+A 呼出编辑弹窗补充标签与备注，或按 Alt+Shift+S 静默保存当前页并在右上角显示完成提示
明暗主题自适应：温暖羊皮纸与深炭夜色双主题自动跟随系统外观

使用方法：
1. 先部署你自己的 ClipBox 服务（支持 Cloudflare Workers 免费一键部署）
2. 在 ClipBox 网页后台「系统设置」中复制 API_URL 与 API_TOKEN
3. 点击浏览器右上角 ClipBox 松鼠图标，粘贴地址与令牌并点击「测试并保存」即可开始收藏

隐私说明：
本扩展不申请全站后台常驻权限，仅在你主动点击图标、快捷键或右键菜单时读取当前页面标题、封面与摘录，并直接加密发送至你自己填写的私人 ClipBox 服务器，不经过任何第三方中转或统计服务。

项目主页与问题反馈：
https://github.com/tgkeycc/ClipBox

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
将用户当前浏览的网页链接、选中文本、图片或页面截图一键保存到用户自托管的 ClipBox 收藏夹服务中。

**Primary Language** [REQUIRED]
中文 (简体)

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Toolbar Icon (16) | 16×16 PNG | ✅ Ready | `icons/icon-16.png` |
| Toolbar Icon (32) | 32×32 PNG | ✅ Ready | `icons/icon-32.png` |
| Management Icon (48) | 48×48 PNG | ✅ Ready | `icons/icon-48.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |

### Screenshot Notes
- Screenshot 1: 在 B 站或小红书页面点击右上角松鼠图标展开弹窗，展示已自动提取的标题、封面缩略图、标签输入框与「保存到 ClipBox / 截屏保存当前页」按钮。
- Screenshot 2: 在网页选中一段文字右键点击「保存选中文字到 ClipBox」，右上角出现「已保存到 ClipBox」胶囊轻提示。

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | Allows temporary access to the currently active tab only when the user explicitly clicks the extension icon, triggers a keyboard shortcut, or selects a ClipBox context menu item, so the extension can extract the page title, cover image, and visible viewport screenshot without requesting broad `<all_urls>` host permissions. |
| `tabs` | permissions | Reads the active tab's URL and title to populate the bookmark form in the popup and opens the user's self-hosted ClipBox dashboard in a new tab when clicking "打开收藏夹". |
| `scripting` | permissions | Runs the on-demand metadata extractor (`content/extract.js`) when the user saves a page and displays a brief confirmation toast on the page after right-click or keyboard-shortcut saving. |
| `storage` | permissions | Stores the user's self-hosted ClipBox `API_URL` and `API_TOKEN` locally on the device so the user does not have to re-enter credentials on every save. |
| `contextMenus` | permissions | Adds "保存到 ClipBox" items to the browser right-click menu for pages, selected text, links, and images. |
| `alarms` | permissions | Clears the temporary toolbar badge status indicator (`✓` or `!`) a few seconds after a quick-save or context-menu save completes, since Manifest V3 service workers are ephemeral. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes (transmitted exclusively to the user-configured self-hosted ClipBox endpoint upon explicit user action; zero data is sent to the developer or third parties).

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | Yes (`API_TOKEN`) | Yes (sent only in `Authorization` header to user's own ClipBox URL) | Authenticates bookmark save requests against the user's self-hosted ClipBox server | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | — | No |
| User activity | No | No | — | No |
| Website content | Yes (only when user clicks Save) | Yes (sent only to user's own ClipBox URL) | Saves the user-selected webpage URL, title, cover image URL, text excerpt, or visible screenshot into the user's personal ClipBox collection | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED before CWS submission]
建议在独立仓库或 ClipBox 仓库中托管 `PRIVACY.md`（或 GitHub Pages），声明所有收藏数据与 `API_TOKEN` 仅保存在本地浏览器并仅发往用户自行填写的 ClipBox 域名，开发者不收集任何遥测或用户数据。

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]
tgkeycc

**Contact Email** [REQUIRED]
<!-- 提交 Chrome 应用商店时填写你的开发者联系邮箱 -->

**Support URL / Email** [RECOMMENDED]
https://github.com/tgkeycc/ClipBox/issues

**Homepage URL** [RECOMMENDED]
https://github.com/tgkeycc/ClipBox

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-23 | 首个正式版本：支持弹窗编辑收藏、多平台封面与正文提取、当前屏截屏 AI 识图、右键菜单速存与快捷键静默保存。 | Draft |

## Review Notes

### Known Issues / Limitations
- 浏览器内置页面（如 `chrome://`、`edge://` 及 Chrome 应用商店页）受浏览器安全策略限制，无法注入提取脚本或截屏，插件会自动禁用保存按钮并给出明确中文提示。
- 打包上传商店 ZIP 时请排除 `.git/` 与 `CHROMEWEBSTORE.md`：
  `zip -r clipbox-extension-v1.0.0.zip manifest.json icons background content shared popup options LICENSE README.md`

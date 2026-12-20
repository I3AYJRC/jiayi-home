# 版本记录

本项目保留三轮有记录、有依据的功能迭代，分别对应 Git 标签 `v0.1.0`、`v0.2.0`、`v1.0.0`；课程提交前另有一次 `v1.0.1` 部署修复。

## v1.0.1 — 2026-12-20

- 为 Cloudflare Worker `jiayi-ai-relay` 绑定自定义域名 `ai.jiayicsj.site`，保留 `jiayi-ai-relay.jiayihome.workers.dev` 作为原有入口。
- 依据实际分享安装包后的反馈（`workers.dev` 在部分网络不可达，AI 面板提示“无法连接 AI 服务”）把应用默认中转地址改为 `https://ai.jiayicsj.site/v1/chat`；安装包不再依赖默认 `workers.dev` 域名。
- 版本升至 1.0.1；重新生成安装包、GitHub Release、最终界面截图与课程文档。
- 在默认配置只指向自定义域名的 v1.0.1 打包资源中，通过自定义域名复验 AI 找物、记账、提醒、物品草稿、图片识别和失败提示。

## v1.0.0 — 2026-12-16

- 完成最终版核心功能与最终验收：安装、首次引导、AI 找物（真实中转）、AI 记账/提醒/物品、3D 定位、2D/3D 户型、提醒调度、托盘与单实例。
- 安装包文件名改为 ASCII（`Jiayi-Setup-<版本>.exe`），安装界面设为简体中文（NSIS LCID 2052）。
- 依据作者安装反馈排查 NSIS `Error writing temporary file`：确认安装包放在过深目录时会失败，复制到桌面/下载目录等短路径后可正常安装；在 README 与已知限制中补充说明。
- 补充 AI 服务隐私说明：明确 AI 请求会发送哪些本地上下文，以及中转服务不存储请求内容的边界。
- 增加 3D/2D 功能结构图、AI 流程图、最终界面截图；发布 v1.0.0 Release 与课程提交文档。

## v0.2.0 — 2026-12-16

- 接入 Cloudflare Workers AI 中转服务：DeepSeek Key 保存在 Worker secret，客户端通过 `/v1/chat` 调用 `deepseek-flash`。
- 增加 KV 限流（每日 300 次、单 IP 每分钟 20 次）和 `/health` 健康检查。
- 配置 GitHub 更新检查；接入 electron-builder NSIS 打包与 Windows 构建兼容补丁。
- 用真实 DeepSeek 请求验证找物、记账、提醒、物品登记、图片识别和失败提示；补充单实例、托盘与提醒调度测试。
- 修正 3D 房间标签、账本 Y 轴、侧栏和户型面板等界面问题。

## v0.1.0 — 2026-12-16

- 建立 Electron + React + 本地 SQLite 的 Windows 桌面应用基础。
- 完成家庭账本、提醒中心、物品清单与 3D 房屋、2D/3D 户型编辑器、管理中心和首次引导。
- 完成 AI 家庭管家原型：找物、记账、提醒、物品登记和图片识别的意图与草稿流程。
- 完成本地数据种子、错误/空状态与基本测试。

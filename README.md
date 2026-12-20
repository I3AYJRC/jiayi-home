# 家忆 · 家庭记忆管家

> 家里的每一件事，都有迹可循。

“家忆”是一个 Windows 桌面应用，面向和父母、长辈同住的家庭。它把**家庭账本、自定义提醒、3D 物品清单**放在同一个本地应用里，并用 AI 家庭管家“小忆”连接三条主线：用一句话找东西、记账、设提醒，或者拍一张照片登记新物品。

课程：**《数智编程技术基础及应用》个人标志性成果**  
作者：**江仁聪（数字经济2501）**  
仓库：<https://github.com/I3AYJRC/jiayi-home>
当前版本：**v1.0.2**（[Releases](https://github.com/I3AYJRC/jiayi-home/releases/latest)）

## 界面预览

| 家庭首页 | 3D 物品清单 |
| --- | --- |
| ![家庭首页](docs/images/fig-home.png) | ![3D 物品清单](docs/images/fig-inventory.png) |
| AI 找物并在 3D 中定位 | 2D / 3D 户型编辑 |
| ![AI 找物](docs/images/fig-ai-find.png) | ![户型编辑](docs/images/fig-layout.png) |

## 功能

- **家庭账本**：收入/支出记录、成员与分类筛选、月度收支/结余、分类环形图、近六个月柱状图。
- **提醒中心**：用药、事务等自定义提醒类型；一次/每天/每周/每月重复；启停、完成、错过记录；到点发送系统通知；关闭窗口后可在托盘继续运行。
- **物品清单**：房间、家具、具体位置三层定位；按房间筛选、搜索、图片登记；实时 3D 房屋与物品标记。
- **2D/3D 户型**：在 2D 网格中新增/拖动/缩放房间，添加、拖动、删除预设家具，右侧实时生成 3D 预览，改动自动保存。
- **AI 家庭管家“小忆”**：自然语言找物并自动在 3D 中定位；生成记账/提醒/物品草稿，用户确认后才写入数据库；支持多轮追问和图片识别。
- **管理中心**：家庭名称、成员、账本分类、提醒类型、通知/托盘设置、数据备份与恢复、AI 配置和更新检查。
- **首次使用**：内置示例家庭数据与三步引导，安装后可立即体验主线流程。

## 技术栈

- Electron 44 + React 19 + Vite 8
- Node.js 内置 SQLite（`node:sqlite`，无需额外数据库服务）
- Three.js / React Three Fiber / Drei（3D 房屋与物品标记）
- Recharts（账本统计）、dayjs（日期）、lucide-react（图标）
- DeepSeek API（`deepseek-flash`，文本 + 图片理解）
- Cloudflare Workers 中转服务（见 `relay/`，当前实例通过自定义域名 `ai.jiayicsj.site` 提供），DeepSeek Key 只保存在服务端；只有主动发起 AI 请求时才上传当前指令及必要的家庭索引上下文
- AI 中转请求遇到连接层失败时会自动重试 2 次，减少短暂网络抖动导致的失败
- electron-builder + NSIS（Windows x64 安装包）

## 本地开发

环境：Windows 10/11 x64，Node.js 24+，pnpm 11+。

```powershell
pnpm install
pnpm dev
```

也可以只构建渲染进程：

```powershell
pnpm run build
```

### 配置 AI（开发环境）

发布版已内置作者部署的中转服务地址（`electron/config.cjs`），正常安装使用不需要填写 Key。
本地开发需要直连测试时，可在启动应用的终端中临时设置 `DEEPSEEK_API_KEY`
（应用不会自动读取 `.env` 文件）；也可以在“管理中心 → AI 服务”填写
**AI 中转服务地址**或本机备用 Key。DeepSeek Key 和本地数据库都不会被提交到 Git。

部署 Cloudflare Workers 中转服务的步骤见 [relay/README.md](relay/README.md)。

## 打包

```powershell
pnpm run dist
```

产物位于 `release/`，安装包为 `Jiayi-Setup-<版本>.exe`。**请先把安装包复制到桌面、下载目录等短路径后再运行**：若直接从很深的目录运行，NSIS 可能报 `Error writing temporary file`。应用与快捷方式名称仍为“家忆”。

> 安装包未做商业代码签名。Windows 可能弹出 SmartScreen 提示，选择“更多信息 → 仍要运行”即可；这不影响本地功能。
> 安装向导为简体中文。GitHub Releases 页面会同时提供安装包下载。

`patches/app-builder-lib@26.18.0.patch` 是一个 Windows 构建兼容补丁：在生成卸载程序时改为从临时安装器读取，而不是直接执行它，避免被本机 SmartScreen 阻断构建。执行 `pnpm install` 时会自动应用。

## 数据与隐私

- 家庭账本、提醒、物品、成员、分类和设置都保存在本机 SQLite 数据库。
- 数据默认位于 Electron 的 `userData` 目录（Windows 通常在 `%APPDATA%\家忆`），文件名为 `jiayi.db`。
- 管理中心支持数据库备份与恢复；恢复前会校验文件并进行确认。
- 只有用户主动发起 AI 请求时，客户端才会把当前指令、所选图片（如有）和用于定位/填表的索引上下文（物品清单、成员、分类、房间、家具等）发送给中转服务，再由中转转发给 DeepSeek；账目明细、提醒日志、设置和未选中的本地照片不会发送。中转服务代码不存储请求内容，限流只记录次数；使用中转服务时，DeepSeek Key 不会下发到客户端。
- 物品照片保存在本机数据库中，删除物品时对应记录会被删除。

## 目录

```text
electron/        Electron 主进程、预加载脚本、SQLite 数据层、AI 调用
src/             React 渲染进程（页面、3D 场景、2D 户型编辑器、样式）
build/           应用图标与构建资源
relay/           Cloudflare Workers AI 中转服务
docs/images/     课程文档与 README 使用的界面截图、功能图和 AI 流程图
```

## 已知限制

- 仅支持 Windows x64。
- 安装包请从较短路径运行；过深路径可能触发 NSIS 临时文件错误。
- 不包含手机端、多用户登录、云同步、语音识别、弧形墙和门窗开孔；这些不在本次课程作品范围内。
- 户型由矩形房间与预设家具组成。
- 应用内更新检查只提示新版本，下载安装包后仍需手动覆盖安装。
- AI 功能需要能够访问中转域名 `ai.jiayicsj.site` 的网络；若所在网络无法访问，可在“管理中心 → AI 服务”填写自己的本机备用 Key 作为回退。
- 从 v1.0.0 升级时，如果本机曾保存旧版默认的 `workers.dev` 中转地址，v1.0.2 启动时会自动清除这个旧值并改用内置的新地址；不需要手动重填。
- 演示视频需要由作者本人录制（见交付文档中的脚本与分镜）。

## 开发说明

开发过程保留了至少三轮可追踪的代码迭代；每轮改动的背景、依据和效果记录在交付的《作品说明文档》中。AI 使用范围、提示词策略以及作者判断与测试责任见同批交付的《AI 使用说明》。
版本记录见 [CHANGELOG.md](CHANGELOG.md)。

## AI 辅助开发声明

本项目的业务代码、测试脚本和课程文档主要由 DeepSeek Harness 的 AI 编程助手生成、修改和组织。作者负责选题方向、范围取舍、技术方案确认、DeepSeek/Cloudflare/GitHub 授权、在 Windows 实机上的运行测试、安装问题反馈、最终验收以及演示视频的本人录制与讲解。AI 不能直接修改数据库，所有业务保存都需要用户在确认表单中操作。AI 使用范围、提示词策略和本人判断详见课程提交的《AI 使用说明》。

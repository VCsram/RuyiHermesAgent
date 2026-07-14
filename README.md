# RuyiHermesAgent

基于 [Nous Research Hermes Agent](https://github.com/NousResearch/Hermes-Agent) 的**便携部署版**：源码、运行时数据、Agent 生成物分层管理，复制整个目录即可在新机器复现环境。支持 **终端 TUI** 与 **桌面 GUI** 两种交互方式。

| 组件 | 版本 |
|------|------|
| Hermes Agent（Python） | 0.18.2 |
| Hermes Desktop（Electron） | 1.0.0 |
| Python | 3.11.x |
| Node.js | ≥ 20 |

---

## 本仓库亮点：定制静态壁纸桌面端

这不是上游默认的纯色/轻量背景桌面端，而是在官方 **Hermes Desktop**（Electron）之上做了视觉定制后的版本：**聊天主界面整屏铺开一张静态二次元壁纸**，侧边栏与输入区半透明叠在壁纸之上，首屏即可识别为本仓库的「有壁纸」体验。

<p align="center">
  <img src="docs/screenshots/desktop-wallpaper-hero.png" alt="RuyiHermesAgent 桌面端 — 静态壁纸主界面" width="92%">
  <br>
  <sub>桌面端主界面：静态壁纸全铺 · 半透明侧栏 / 输入条 · 会话与网关状态可见</sub>
</p>

### 界面一眼能看到什么

| 区域 | 说明 |
|------|------|
| **全屏壁纸** | 日式庭院风插画静帧（白发角色 + 蓝花 / 金阁寺背景），**不再播放视频、也不做 Ken Burns 推拉动画**，打开即定格，不占解码、不闪动 |
| **品牌区** | 居中 **HERMES AGENT** 与一句英文导语，引导「提问 / 贴报错 / 指向仓库」 |
| **左侧边栏** | 半透明导航：新建会话、Capabilities、Messaging、Artifacts；下方 PINNED / SESSIONS 列表 |
| **输入区** | 底部圆角输入框（占位如 *What should we tackle?*），旁侧显示当前模型（如 DeepSeek V4 Pro）与语音等控件 |
| **状态栏** | 左下 Gateway / Agents / Cron 就绪态；右下桌面版版本信息 |

壁纸资源位于：

```
apps/desktop/public/wallpaper/1920844561/wallpaper.jpg
```

渲染入口：`apps/desktop/src/components/Backdrop.tsx`（仅静态 `<img>` + 半透明遮罩 `scrim`，开发模式可用 `Shift+Y` 打开 Leva 调透明度/位置）。

### 相对上游 / 旧版改了什么

| 改动 | 详情 |
|------|------|
| **静态壁纸** | 去掉 `wallpaper.mp4` 视频优先逻辑；去掉 CSS `wallpaper-kenburns` 动画；有图即静帧显示 |
| **Windows 安装包** | 用 `apps/desktop` 的 `npm run dist:win:nsis` 打出 NSIS 安装程序，并做 exe 冒烟启动验收 |
| **分发目录** | 安装包拷贝到 `output/windows-installer/`，方便直接发给他人，无需再配开发环境 |
| **国内镜像（本机构建机）** | pip / npm / Electron / electron-builder 可走清华 / npmmirror，加快依赖与二进制下载 |
| **首启 Bootstrap 可装** | Fork / 本地脏树打包时，不再把 `install.ps1` 钉到 GitHub 上不存在的本地 SHA（会 404）。安装包内置 `resources/bootstrap/install.ps1`，并把 Agent 运行时钉到上游 `main` tip |
| **一键启动脚本** | 除安装包 exe 外，仓库根目录提供 [`启动桌面端.bat`](启动桌面端.bat)，克隆/拉代码后本机双击即可启动桌面端（需已安装依赖并构建过一次） |

### 给别人用：直接装桌面端

把下面的安装包拷到对方 Windows 电脑，双击安装即可（首次启动会引导配置模型 / API；需能访问网络）：

| 文件 | 说明 |
|------|------|
| [`output/windows-installer/Hermes-1.0.0-win-x64.exe`](output/windows-installer/Hermes-1.0.0-win-x64.exe) | **推荐** NSIS 安装包（约 114 MB） |
| `apps/desktop/release/win-unpacked/Hermes.exe` | 免安装解压目录版（体积更大，适合本机试跑） |
| [`启动桌面端.bat`](启动桌面端.bat) | **本仓一键启动**（开发态，不装 exe；需本机已 `npm install` 且桌面端构建过） |

> 未做代码签名时，SmartScreen 可能提示「未知发布者」，选择仍要运行即可。包内已含静态 `wallpaper.jpg`；聊天主界面背景即上文截图效果。
>
> **若旧安装包启动时报 `Failed to download install.ps1: HTTP 404`：** 那是钉住了 GitHub 上不存在的本地 commit。请改用本仓库当前 `output/windows-installer/` 中的新包；在错误页点 **Repair install** / **Retry**，或删除 `%LOCALAPPDATA%\hermes\hermes-agent\.hermes-bootstrap-complete`（以及失败残留）后重试。新包会走内置 `install.ps1`，并把 Agent 运行时克隆自上游 `main`。

本机构建（替换上一版安装包）可复现：

```powershell
# 仓库根目录；仅当前会话使用国内 Electron 镜像
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"

cd apps\desktop
npm run dist:win:nsis

# 产物
#   apps\desktop\release\Hermes-1.0.0-win-x64.exe
#   apps\desktop\release\win-unpacked\Hermes.exe
# 分发给别人时请同步覆盖：
#   output\windows-installer\Hermes-1.0.0-win-x64.exe
```

构建后建议至少做一次冒烟：启动 `win-unpacked\Hermes.exe`，确认进程存活且主界面壁纸为静态图（无动画、无视频）。

<p align="center">
  <img src="docs/icon/hermes-icon.png" alt="Hermes 桌面图标" width="96">
  <br>
  <sub>桌面快捷方式图标 · 本机开发态也可用快捷方式 / 脚本一键启动</sub>
</p>

---

## 运行截图（更多）

### 桌面版（会话与文件）

原生窗口，侧边栏会话管理、流式工具输出、文件浏览，无需终端。

<p align="center">
  <img src="docs/screenshots/desktop-intro.png" alt="桌面版 - 自我介绍" width="48%">
  <img src="docs/screenshots/desktop-file-browse.png" alt="桌面版 - 浏览本地目录" width="48%">
</p>

### 终端版（TUI）

完整 TUI：推理过程可见、工具调用实时展示、状态栏显示模型与 Token 用量。

<p align="center">
  <img src="docs/screenshots/tui-intro.png" alt="终端版 - 自我介绍与推理" width="90%">
</p>

<p align="center">
  <img src="docs/screenshots/tui-tool-calls.png" alt="终端版 - 搜索文件与写入网页" width="90%">
</p>

### 工具调用：写网页并在浏览器验证

Agent 可搜索目录、生成 HTML、自动打开浏览器并完成自检。

<p align="center">
  <img src="docs/screenshots/tui-browser-launch.png" alt="终端版 - 生成网页并打开浏览器" width="48%">
  <img src="docs/screenshots/tui-browser-verify.png" alt="浏览器运行验证页面" width="48%">
</p>

---

## 项目介绍

**Hermes Agent** 是由 Nous Research 构建的自进化 AI 代理，核心能力包括：

- **编程与开发** — 读写代码、运行终端命令、Git 操作、调试与测试
- **文件与搜索** — 本地文件系统操作、网页搜索、文档分析
- **技能系统（Skills）** — 内置数十种专项技能（GitHub、数据科学、创意设计、邮件、智能家居等），可按需加载
- **并行与子代理** — 多任务并行执行，复杂任务可委派独立子 Agent
- **长期记忆** — 跨会话记住用户偏好与环境配置
- **定时任务（Cron）** — 自然语言描述周期性任务，无人值守运行
- **消息网关** — Telegram、Discord、Slack、WhatsApp、Signal 等平台接入
- **多终端后端** — 本地、Docker、SSH、Daytona、Modal 等

本仓库在 upstream 基础上增加了**便携部署层**：

| 特性 | 说明 |
|------|------|
| `run.ps1` / `run.sh` | 自动注入 `HERMES_HOME`，不依赖全局环境变量 |
| `workspace/` | CLI 运行时数据与源码同树，复制即复现 |
| `output/` | Agent 生成物统一输出目录，与运行时数据分离 |
| 桌面快捷方式 | 双击桌面 **Hermes** 图标一键启动 GUI |
| `AGENTS.md` | Cursor Agent 工作区规则，约束生成物路径 |

---

## 快速开始

### 环境要求

- **Python** 3.11 ~ 3.13（推荐 3.11.9）
- **Node.js** ≥ 20（桌面版需要）
- **Git**（桌面版构建需要）
- API 密钥（如 DeepSeek、OpenRouter 等，写入 `workspace/.env`）

### 1. 安装 Python 依赖

```powershell
# 推荐使用 uv（与上游一致）
uv pip install -e ".[all]"

# 或使用已有 .venv
.\.venv\Scripts\python.exe -m pip install -e ".[all]"
```

### 2. 配置密钥

首次运行会自动从模板生成 `.env` 并提示填写：

```powershell
# 若尚未生成，手动复制：
Copy-Item workspace\.env.example workspace\.env
# 编辑 workspace\.env，填入 DEEPSEEK_API_KEY 等
```

当前默认模型配置见 `workspace/config.yaml`（provider: deepseek，model: deepseek-v4-pro）。

### 3. 启动

#### 方式 A：桌面版（一键启动，推荐）

<p align="center">
  <img src="docs/icon/hermes-icon.png" alt="Hermes 图标" width="72">
</p>

双击仓库根目录 **[`启动桌面端.bat`](启动桌面端.bat)**（推荐），或桌面 **Hermes** 快捷方式，或运行：

```powershell
# 仓库根目录一键启动
.\启动桌面端.bat

# 或直接调用 output 内脚本
output\launch-hermes-desktop.bat

# 或 PowerShell
powershell -NoProfile -ExecutionPolicy Bypass -File output\launch-hermes-desktop.ps1
```

首次使用需先构建桌面版（见下方「桌面版构建」）。日志：`output\hermes-home-dev\logs\desktop.log`。

若快捷方式丢失，重新创建：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File output\create-desktop-shortcut.ps1
```

#### 自定义桌面图标 / 安装包图标

图标源文件位于 `docs/icon/`；安装包与 exe 图标由脚本同步到 `apps/desktop/assets/`：

| 文件 | 用途 |
|------|------|
| `docs/icon/hermes-icon.png` | 图标源文件（替换此 PNG 即可换图标） |
| `docs/icon/hermes-icon.ico` | Windows 桌面快捷方式图标 |
| `apps/desktop/assets/icon.ico` / `icon.png` | NSIS 安装包与 `Hermes.exe` 图标 |
| `apps/desktop/public/apple-touch-icon.png` | 应用窗口图标 |

**更换图标（3 步）：**

1. 用新图片覆盖 `docs/icon/hermes-icon.png`（建议正方形，≥ 256×256）
2. 重新生成各格式图标并刷新桌面快捷方式：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File output\regenerate-icon.ps1
```

3. 若要让安装包也带上新图标，再打一次包：`cd apps\desktop; npm run dist:win:nsis`  
   桌面快捷方式若未立即更新，可右键 → **属性** → **更改图标** → 浏览到 `docs\icon\hermes-icon.ico`，或注销/重启资源管理器

#### 方式 B：终端版（TUI）

```powershell
.\run.ps1                  # 进入交互式对话
.\run.ps1 doctor           # 自检
.\run.ps1 gateway start    # 启动消息网关
```

Linux / macOS / WSL：

```bash
./run.sh
```

#### 方式 C：桌面版开发模式（热更新）

需先关闭已有 Hermes 窗口，再执行：

```powershell
$env:HERMES_DESKTOP_HERMES_ROOT = (Get-Location).Path
$env:HERMES_HOME = "$((Get-Location).Path)\output\hermes-home-dev"
cd apps\desktop
npm run dev
```

### 4. 落地自检

```powershell
.\workspace\smoke-test.ps1
```

---

## 桌面版构建

首次使用桌面版前，需安装 Node 依赖并构建：

```powershell
# 1. 安装 npm 依赖（在仓库根目录）
npm install

# 2. 若 Electron 二进制缺失，使用国内镜像重建
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
npm rebuild electron --workspace=apps/desktop

# 3. 构建桌面版
cd apps\desktop
$env:HERMES_DESKTOP_HERMES_ROOT = (Resolve-Path ..\..).Path
$env:HERMES_HOME = "$((Resolve-Path ..\..).Path)\output\hermes-home-dev"
npm run build

# 4. 创建桌面快捷方式
cd ..\..
powershell -NoProfile -ExecutionPolicy Bypass -File output\create-desktop-shortcut.ps1
```

打包 Windows 安装程序（**含静态壁纸桌面端**，推荐 NSIS）：

```powershell
cd apps\desktop
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
npm run dist:win:nsis   # 仅 NSIS；或 npm run dist:win 同时打 NSIS + MSI
```

产物与分发说明见文首 **「本仓库亮点：定制静态壁纸桌面端」**；分发副本目录：`output/windows-installer/`。

---

## 目录结构

```
RuyiHermesAgent/
├── run.ps1 / run.sh          # 便携启动器（CLI 入口，自动设 HERMES_HOME）
├── hermes                      # Python CLI 脚本（等价于 hermes 命令）
├── cli.py                      # 交互式 TUI 入口
├── run_agent.py                # 编程式 Agent 入口
├── pyproject.toml              # Python 包定义（Agent v0.18.2）
├── uv.lock                     # Python 依赖锁定
├── package.json                # npm monorepo 根（Desktop / Web / TUI）
├── AGENTS.md                   # Cursor Agent 工作区规则
│
├── workspace/                  # ★ CLI 的 HERMES_HOME（便携运行时数据）
│   ├── config.yaml             #   运行配置（模型、终端、平台等）
│   ├── SOUL.md                 #   Agent 人设
│   ├── .env.example            #   密钥模板（随源码）
│   ├── .env                    #   真实密钥（gitignore，不提交）
│   ├── memories/               #   长期记忆
│   ├── skills/                 #   用户自建技能
│   └── smoke-test.ps1          #   落地自检脚本
│
├── 启动桌面端.bat              # ★ 一键启动桌面端（除安装 exe 外的入口）
├── output/                     # ★ Agent 生成物 + 桌面启动脚本
│   ├── windows-installer/      #   可分发的 Windows NSIS 安装包（含静态壁纸桌面端）
│   ├── launch-hermes-desktop.bat   # 双击启动桌面版（被根目录 bat 调用）
│   ├── launch-hermes-desktop.ps1   # PowerShell 启动桌面版
│   ├── create-desktop-shortcut.ps1 # 创建桌面快捷方式
│   ├── regenerate-icon.ps1         # PNG → ICO 并刷新快捷方式
│   └── hermes-home-dev/        #   Desktop 的 HERMES_HOME（与 workspace 分离）
│
├── docs/
│   ├── icon/                   # 桌面快捷方式图标
│   │   ├── hermes-icon.png     #   图标源文件
│   │   └── hermes-icon.ico     #   Windows 快捷方式用
│   └── screenshots/            # README 运行截图
│       └── desktop-wallpaper-hero.png  # 静态壁纸桌面端主界面
│
├── agent/                      # Agent 核心运行时（对话循环、工具调用、记忆）
├── hermes_cli/                 # CLI 主包（hermes 命令、gateway、cron、doctor…）
├── tools/                      # Agent 工具实现（terminal、web、文件操作等）
├── gateway/                    # 消息网关（Telegram / Discord / Slack…）
├── cron/                       # 内置定时任务调度
├── plugins/                    # 可选插件（memory、observability、platforms）
├── providers/                  # LLM 提供商适配
├── skills/                     # Bundled 技能（随源码，不从 workspace 读）
├── optional-skills/            # 可选技能
│
├── apps/
│   ├── desktop/                # ★ Electron 桌面应用（v1.0.0，本仓库定制静态壁纸）
│   │   └── public/wallpaper/1920844561/wallpaper.jpg
│   ├── shared/                 #   共享 TS 类型与客户端
│   └── bootstrap-installer/    #   Tauri 安装向导
├── web/                        # Dashboard Web UI
├── ui-tui/                     # 终端 TUI 前端
├── website/                    # 官方文档站（Docusaurus）
│
├── tests/                      # Python 测试
├── scripts/                    # 构建 / 发布脚本
├── docker/                     # 容器化部署
└── .venv/                      # Python 虚拟环境（gitignore）
```

### 三个关键目录的区别

| 目录 | 环境变量 | 用途 | 谁在用 |
|------|----------|------|--------|
| 源码根 | `HERMES_DESKTOP_HERMES_ROOT` | Python 源码、bundled 技能 | Desktop 定位后端 |
| `workspace/` | `HERMES_HOME`（CLI） | 配置、密钥、记忆、会话 | `run.ps1` 启动的终端版 |
| `output/` | `HERMES_OUTPUT_DIR` | Agent 生成的文件、报告、脚本 | Agent 工具写入 |
| `output/hermes-home-dev/` | `HERMES_HOME`（Desktop） | Desktop 专属运行时数据 | 桌面快捷方式启动 |

> **注意**：CLI 与 Desktop 使用不同的 `HERMES_HOME`，配置和会话不互通。如需统一，手动将两者指向同一目录。

---

## 常用命令

```powershell
.\run.ps1                     # 交互式对话（TUI）
.\run.ps1 doctor              # 诊断环境与配置
.\run.ps1 model               # 切换 LLM 提供商与模型
.\run.ps1 tools               # 管理启用的工具
.\run.ps1 gateway start       # 启动消息网关
.\run.ps1 setup               # 完整设置向导
.\run.ps1 update              # 更新到最新版本
```

桌面版内也支持斜杠命令（如 `/model`、`/skills`、`/compress`），与 CLI 通用。

---

## 配置说明

主配置文件：`workspace/config.yaml`

```yaml
model:
  provider: deepseek
  default: deepseek-v4-pro
terminal:
  backend: local
  cwd: .                    # Agent 工作目录（相对或绝对路径）
  output_dir: ./output      # 生成物输出目录
```

- **`terminal.cwd`** — Agent 执行文件操作、终端命令时的工作目录
- **`terminal.output_dir`** — 生成物默认写入位置；`run.ps1` 会将其注入为 `HERMES_OUTPUT_DIR`
- **密钥** — 存放在 `workspace/.env`，不进 git

---

## 故障排查

| 现象 | 处理 |
|------|------|
| 首次运行提示填密钥 | 编辑 `workspace\.env`，填入 API Key 后重试 |
| Electron 找不到 | `npm rebuild electron --workspace=apps/desktop` |
| 桌面版秒退 | 可能已有实例在运行，先关闭任务栏中的 Hermes 窗口 |
| `npm run build` 失败 | 确保已 `git init` 并有至少一个 commit |
| 查看 Desktop 日志 | `output\hermes-home-dev\logs\desktop.log` |
| 全面自检 | `.\run.ps1 doctor` 或 `.\workspace\smoke-test.ps1` |

---

## 上游与许可

- 上游项目：[NousResearch/Hermes-Agent](https://github.com/NousResearch/Hermes-Agent)
- 官方文档：[hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/)
- 许可：MIT License

本仓库在 upstream 基础上增加了便携部署层（`run.ps1`、`workspace/`、`output/`、启动脚本等），核心 Agent 代码归属 Nous Research。

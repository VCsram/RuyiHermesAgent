# 任务 04：依赖安装、构建与启动报告

> 项目根：`D:\tmp\RuyiHermesAgent`  
> 执行时间：2026-07-13

---

## 1. 遇到的问题与处理

| # | 问题 | 原因 | 处理 |
|---|------|------|------|
| P1 | `npm ci` 长时间无输出（>20min） | Electron postinstall 下载二进制卡住/极慢 | 依赖主体已落盘；终止卡死进程后单独修复 Electron |
| P2 | `Electron failed to install correctly` | `node_modules/electron/dist/electron.exe` 缺失 | `npm rebuild electron --workspace=apps/desktop` + `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/` |
| P3 | 项目非 git 仓库 | 拷贝目录无 `.git` | `git init` + 初始 commit（`write-build-stamp` 需要） |
| P4 | `npm run dev` 秒退 | 已有生产模式 Electron 实例在跑，第二实例退出后 concurrently 终止 Vite | **生产构建实例已成功运行**，无需重复 dev |

---

## 2. Git 配置确认 ✅

| 项 | 值 |
|----|-----|
| 全局 user.name | `zhangruilin` |
| 全局 user.email | `zrldyxzrldyx@163.com` |
| 仓库状态 | 已 `git init`，在 `D:\tmp\RuyiHermesAgent` |
| 最新 commit | `192b2ac` — *Initial snapshot for desktop build* |

---

## 3. 桌面依赖确认 ✅

**安装位置（workspace 根）：** `D:\tmp\RuyiHermesAgent\node_modules\`

| 包 | 版本 |
|----|------|
| electron | 40.10.2 |
| electron-builder | 26.15.3 |
| vite | 8.1.0 |
| typescript | 6.0.3 |
| node-pty | 1.1.0 |

- `node apps/desktop/scripts/assert-root-install.mjs` → **exit 0**
- `package-lock.json` → **未修改**（LastWriteTime 2026-07-10）

---

## 4. 构建结果 ✅

**命令：**

```powershell
cd D:\tmp\RuyiHermesAgent\apps\desktop
$env:HERMES_DESKTOP_HERMES_ROOT = "D:\tmp\RuyiHermesAgent"
$env:HERMES_HOME = "D:\tmp\RuyiHermesAgent\output\hermes-home-dev"
npm run build
```

| 项 | 值 |
|----|-----|
| 退出码 | **0** |
| 耗时 | **148.1 s** |
| 产物 | `apps/desktop/dist/index.html`, `dist/assets/`, `dist/electron-main.mjs`, `dist/electron-preload.js`, `dist/node_modules/node-pty/` |
| 校验 | `✓ assert-dist-built: dist/index.html + assets present` |

---

## 5. 启动结果 ✅（当前正在运行）

**命令：**

```powershell
$env:HERMES_DESKTOP_HERMES_ROOT = "D:\tmp\RuyiHermesAgent"
$env:HERMES_HOME = "D:\tmp\RuyiHermesAgent\output\hermes-home-dev"
cd D:\tmp\RuyiHermesAgent\apps\desktop
D:\tmp\RuyiHermesAgent\node_modules\electron\dist\electron.exe .
```

| 项 | 状态 |
|----|------|
| 窗口标题 | **Hermes**（Electron 主窗口） |
| Python 后端 | `127.0.0.1:56078` LISTENING |
| `/api/status` | HTTP **200**，Hermes Agent **v0.18.2** |
| WebSocket | `tui_gateway.ws: ws accepted`（已建立连接） |
| 日志 | `output/hermes-home-dev/logs/desktop.log`, `gui.log` |

**说明：** headless `hermes serve` 下读取 dashboard token 会 404（预期行为），桌面仍用 spawn 时注入的 session token 完成 boot。

---

## 6. 重新启动（若已关闭窗口）

```powershell
$env:HERMES_DESKTOP_HERMES_ROOT = "D:\tmp\RuyiHermesAgent"
$env:HERMES_HOME = "D:\tmp\RuyiHermesAgent\output\hermes-home-dev"
cd D:\tmp\RuyiHermesAgent\apps\desktop
D:\tmp\RuyiHermesAgent\node_modules\electron\dist\electron.exe .
```

开发模式（热更新，需先关闭已有 Hermes 窗口）：

```powershell
$env:HERMES_DESKTOP_HERMES_ROOT = "D:\tmp\RuyiHermesAgent"
$env:HERMES_HOME = "D:\tmp\RuyiHermesAgent\output\hermes-home-dev"
cd D:\tmp\RuyiHermesAgent\apps\desktop
npm run dev
```

---

## 7. 任务 05 前置状态

| 条件 | 状态 |
|------|------|
| 根 `node_modules` + assert-root-install | ✅ |
| Electron 二进制 | ✅ |
| `npm run build` 成功 | ✅ |
| Git 仓库 + commit | ✅ |
| 应用可启动 + 后端就绪 | ✅ |
| 可进入任务 05（联调/功能验证/打包等） | **✅ 可以** |

---

*Hermes 桌面窗口应已在任务栏可见；首次启动可能显示 onboarding 或连接 Gateway 进度，属正常流程。*

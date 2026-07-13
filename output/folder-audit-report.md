# 项目文件夹审计报告

> 路径：`D:\tmp\RuyiHermesAgent`  
> 时间：2026-07-13  
> 类型：只读检查（未删除/未改锁文件）

---

## 1. 体积概览（Top 占用）

| 路径 | 约大小 | 性质 | 是否冗余 |
|------|--------|------|----------|
| `node_modules/` | **1119 MB** | npm workspace 依赖 | 正常，勿提交 git ✅ |
| `.venv/` | **224 MB** | Python 虚拟环境 | 正常，桌面 dev 应用此环境 ✅ |
| `apps/`（含 `desktop/dist`） | **72 MB** | 源码 + 构建产物 | `dist/` ~40MB 可重建 |
| `.git/` | **56 MB** | 本地 git（6196 文件快照） | 见 §3 |
| `tests/` | 28 MB | 测试 | 正常 |
| `website/`、`web/`、`ui-tui/` | ~38 MB | 其他前端面 | 桌面 dev 不直接需要 |
| `workspace/` | **13.5 MB** | Hermes **运行时**数据 | 与 `output/hermes-home-dev` 职能重叠 ⚠️ |
| `output/hermes-home-dev/` | **8.6 MB** | 本次桌面启动的 **HERMES_HOME** | 运行时数据，可删后重建 ✅ |
| `apps/desktop/src/**/*.js` | **4.3 MB（691 个）** | 误生成的 JS 副本 | **应删除** ❌ |

**合计可安全清理（约）：** ~50 MB+（不含 `node_modules` / `.venv`）

---

## 2. 当前健康状态 ✅

| 项 | 状态 |
|----|------|
| 根 `node_modules/` | 存在 |
| `node_modules/vite` | assert-root-install 可通过 |
| `node_modules/electron/dist/electron.exe` | 存在（曾用镜像 rebuild 修复） |
| `apps/desktop/dist/` | 存在（111 文件，~40MB，含 26MB 单 chunk JS） |
| `package-lock.json` | 未改动（SHA256 前缀 `E8A49D5299FFF4D9`） |
| 关键 npm 版本 | electron **40.10.2**, vite **8.1.0**, typescript **6.0.3**, electron-builder **26.15.3** |
| Git 全局配置 | `zhangruilin` / `zrldyxzrldyx@163.com` ✅ |
| `.gitignore` 生效 | `node_modules`、`.venv`、`dist`、`build` **均未**被 git 跟踪 ✅ |

---

## 3. 潜在问题

### P1 — 严重：`apps/desktop/src/` 下 691 个冗余 `.js` 文件

- **现象：** 每个 `.ts`/`.tsx` 旁几乎都有同名 `.js`（如 `hermes.js` 与 `hermes.ts` 并存）。
- **原因：** 某次误用 `tsc` 或直接 emit 到 `src/`，而非 Vite/esbuild 输出到 `dist/`。
- **风险：** Git 未跟踪 694 个 `.js`；编辑器/工具可能误引错误文件；占 ~4.3MB。
- **建议：** 删除 `apps/desktop/src/**/*.js`（保留 `.ts`/`.tsx`）。**不要**删 `dist/` 里的 JS。

### P2 — 中等：双 Hermes 运行时目录

| 目录 | 用途 | 说明 |
|------|------|------|
| `workspace/` | 仓库自带示例/默认工作区 | git 跟踪了模板与缓存 JSON |
| `output/hermes-home-dev/` | 本次 `$env:HERMES_HOME` | skills 5.5MB + logs/sessions |

两者都含 skills、logs、memories 结构，**职能重叠**。桌面 dev 应固定用一个 `HERMES_HOME`（当前 `launch-hermes-desktop.ps1` 已指向 `output/hermes-home-dev`）。

### P3 — 中等：Git 为本地快照，非上游 clone

- `git init` + 一次 commit 跟踪 **6196** 个文件。
- **无** `origin` 远程；与 GitHub 官方仓库历史脱节。
- `output/` 里 task 文档、`launch-hermes-desktop.ps1`、`task04` **尚未**纳入 commit（相对初始 commit 为 untracked）。
- **建议：** 若需与上游同步，应 clone 官方仓库再 cherry-pick/复制改动，而非依赖此快照。

### P4 — 低：残留进程

当前仍可能有：

- **5 个** `electron` 进程（1 个主窗口 `Hermes` + 子进程）
- **1 个** `python3.11` 监听 `127.0.0.1:64759`（hermes serve）
- 若干上午启动的 **node** 进程（Cursor/旧任务）

关闭 Hermes 后若 electron/python 仍驻留，可手动结束。

### P5 — 低：EPIPE 启动方式

从 Cursor 后台 shell 跑 `npx electron .` 会触发 **EPIPE broken pipe**。应使用：

```powershell
powershell -NoProfile -File D:\tmp\RuyiHermesAgent\output\launch-hermes-desktop.ps1
```

### P6 — 低：双 Python 环境

| 环境 | 版本 | 路径 |
|------|------|------|
| PATH 默认 | 3.13.5 | `D:\Anaconda\python.exe` |
| 项目 `.venv` | 3.11.9 | `.venv\Scripts\python.exe`（Hermes 0.18.2） |

桌面 spawn 在设 `HERMES_DESKTOP_HERMES_ROOT` 时用项目源码 + venv，**不要**混用 Anaconda 3.13 跑后端。

### P7 — 信息：PowerShell Profile 报错

每次命令前有 conda-hook `Invoke-Expression` 警告，**不影响** npm/electron，但污染日志。可在 `$PROFILE` 中修复 conda 初始化。

### P8 — 信息：`npm ci` 曾中断

首次 `npm ci` 因 Electron 下载卡住被终止；后续 `npm rebuild electron` 已补全二进制。依赖树 `npm ls -w hermes` 正常，**无需**再全量 `npm ci`（除非删 `node_modules`）。

---

## 4. 冗余清单（建议处理）

| 项 | 路径 | 建议 |
|----|------|------|
| 误生成 JS | `apps/desktop/src/**/*.js`（691） | **删除** |
| 空文件 | `output/hello.txt` | 删除 |
| Python 构建缓存 | `hermes_agent.egg-info/` | 可删，pip 会重建 |
| 根 `__pycache__/` | ~1.5 MB | 可删 |
| TS 增量缓存 | `apps/desktop/tsconfig.tsbuildinfo` | 可删，build 重建 |
| 构建中间产物 | `apps/desktop/build/` | 可删，`npm run build` 重建 |
| 生产 bundle | `apps/desktop/dist/` | 保留或删后 rebuild；**勿提交 git** |
| 运行时（可重建） | `output/hermes-home-dev/` | 不需要时整目录删除 |
| 未打包安装包 | `apps/desktop/release/` | 当前不存在 ✅ |

**不应删除：**

- `node_modules/`（1119 MB）— 除非准备重新 `npm ci`
- `.venv/` — Python 后端
- `workspace/` — 若 CLI/测试仍引用；但勿与 `HERMES_HOME` 混用

---

## 5. Git 跟踪边界

**正确忽略（0 跟踪）：** `node_modules`, `.venv`, `apps/desktop/dist`, `apps/desktop/build`

**已跟踪但需注意：**

- `workspace/*` — 模板 + 缓存 JSON（运行时可能写入）
- `output/task01-03.md`, `output/.gitkeep`, `output/hello.txt` — 文档/占位

**未跟踪（1155 条变更）：** 主要是 `apps/desktop/src/**/*.js`（694）+ 新文档/脚本

---

## 6. 推荐清理命令（需你确认后执行）

```powershell
# 1. 删除 src 下误生成的 JS（最大冗余）
Get-ChildItem D:\tmp\RuyiHermesAgent\apps\desktop\src -Recurse -Filter *.js -File |
  Remove-Item -Force

# 2. 可选：清理可重建缓存
Remove-Item D:\tmp\RuyiHermesAgent\hermes_agent.egg-info -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item D:\tmp\RuyiHermesAgent\__pycache__ -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item D:\tmp\RuyiHermesAgent\output\hello.txt -Force -ErrorAction SilentlyContinue

# 3. 关闭 Hermes 后清理残留进程
Get-Process electron -ErrorAction SilentlyContinue | Stop-Process -Force
```

**不要运行：** `npm audit fix`、全局 `npm install -g electron`、在 `apps/desktop` 单独 `npm install`。

---

## 7. 总结

| 类别 | 结论 |
|------|------|
| 桌面依赖 | ✅ 已就绪（electron/vite/ts 版本正确） |
| 构建产物 | ✅ `dist/` 正常；`release/` 未生成 |
| 最大冗余 | ❌ **691 个 `src/**/*.js`** 应清理 |
| 运行时重复 | ⚠️ `workspace/` 与 `output/hermes-home-dev/` 二选一作 HERMES_HOME |
| Git | ⚠️ 本地快照可用，但与上游无 remote |
| 进程/启动 | ⚠️ 用 `launch-hermes-desktop.ps1`，避免 EPIPE |

如需我**代为执行 §6 清理**（尤其删除 691 个 stray `.js`），回复「授权清理」即可。

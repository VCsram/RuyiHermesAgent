# 任务 03：环境与版本检查（只读）

> 项目根：`D:\tmp\RuyiHermesAgent`  
> 检查时间：2026-07-13  
> 边界：**只检查，未安装、未改 PATH、未改锁文件**

---

## 1. 版本表

| 组件 | 要求来源 | 要求版本 | 本机实测 | 安装/解析位置 | 判定 |
|------|----------|----------|----------|---------------|------|
| **PowerShell** | Windows 开发环境 | 5.1+ 可用 | **5.1.26100.3624** (Desktop) | 系统自带 | ✅ 满足 |
| **Node.js** | 根 `package.json` engines | `>=20.0.0` | **v26.4.0** | `D:\node.exe` | ✅ 满足 |
| **Node.js** | `apps/desktop` engines | `^20.19.0 \|\| >=22.12.0` | **v26.4.0** | 同上 | ✅ 满足（26.4.0 ≥ 22.12.0） |
| **Node.js** | 锁文件 `vite@8.1.0` engines | `^20.19.0 \|\| >=22.12.0` | **v26.4.0** | 同上 | ✅ 满足 |
| **npm** | 配合 lockfile v3 | npm 7+（推荐 9+） | **11.17.0** | `D:\npm.ps1` | ✅ 满足 |
| **Python（PATH 默认）** | `pyproject.toml` | `>=3.11,<3.14` | **3.13.5** (Anaconda) | `D:\Anaconda\python.exe` | ✅ 满足 |
| **Python（项目 .venv）** | `pyproject.toml` | `>=3.11,<3.14` | **3.11.9** | `D:\tmp\RuyiHermesAgent\.venv\Scripts\python.exe` | ✅ 满足 |
| **Hermes CLI（.venv）** | 桌面 dev 需 Python 后端 | 可 import / `hermes` | **v0.18.2** | `.venv\Scripts\hermes.exe` | ✅ 满足 |
| **Git 客户端** | 打包 `write-build-stamp` | 需 git 命令 | **2.54.0.windows.1** | `C:\Program Files\Git\cmd\git.exe` | ⚠️ 客户端有，**仓库非 git** |
| **Git 仓库** | `write-build-stamp.mjs` | 需在 git checkout 内 | **无 `.git` 目录** | — | ❌ 缺失（仅影响 build/pack） |
| **根 `node_modules`** | `assert-root-install.mjs` | 须存在 `node_modules/vite` | **不存在** | 应在仓库根 | ❌ **阻塞 dev** |
| **Electron** | `apps/desktop` devDep + lock | **40.10.2**（锁定） | 未安装（无 node_modules） | 安装后 `node_modules/electron` | ❌ 待 npm ci |
| **Vite** | lock + assert-root-install | **8.1.0**（锁定） | 未安装 | 安装后 `node_modules/vite` | ❌ 待 npm ci |
| **TypeScript** | lock | **6.0.3**（锁定） | 未安装 | 安装后 `node_modules/typescript` | ❌ 待 npm ci |
| **electron-builder** | lock | **26.15.3**（锁定，声明 ^26.8.1） | 未安装 | 安装后 `node_modules/electron-builder` | ❌ 待 npm ci（pack 才需） |
| **node-pty** | lock + desktop dep | **1.1.0**（锁定，hasInstallScript） | 未安装 | 安装后需 prebuild/编译 | ❌ 待 npm ci |
| **磁盘 D:** | 构建/安装 | 建议 ≥10 GB 空闲 | **265.5 GB 空闲** | D: 盘 | ✅ 充足 |

---

## 2. 锁文件与 engines 摘要

### 2.1 锁文件

| 文件 | 状态 | 说明 |
|------|------|------|
| `D:\tmp\RuyiHermesAgent\package-lock.json` | ✅ 存在 | `lockfileVersion: 3`；npm workspaces 根锁 |
| `apps/desktop` 独立锁 | 无 | 依赖根 workspace 锁 |

### 2.2 关键锁定版本（来自 `package-lock.json`）

| 包 | package.json 声明 | lock 解析版本 |
|----|-------------------|----------------|
| electron | `40.10.2`（精确） | **40.10.2** |
| electron-builder | `^26.8.1` | **26.15.3** |
| vite | `^8.0.10`（desktop） | **8.1.0** |
| typescript | `^6.0.3` | **6.0.3** |
| node-pty | `1.1.0`（精确） | **1.1.0** |

### 2.3 `assert-root-install.mjs` 要求

```javascript
// 检查路径（相对 apps/desktop/scripts → 上三级 = 仓库根）：
{REPO_ROOT}/node_modules/vite/package.json
// 失败时提示：
cd {REPO_ROOT} && npm ci
```

**结论：**

- 必须在 **仓库根** `D:\tmp\RuyiHermesAgent` 执行 `npm ci` / `npm install`。
- **不能**只在 `apps/desktop` 单独装依赖（workspace 会把 vite 提升到根 `node_modules`）。
- `dev:renderer` 第一步即调用此脚本；当前 **必然失败**。

### 2.4 Python 后端（dev 运行时，非 npm 依赖）

| 来源 | 要求 |
|------|------|
| `pyproject.toml` | `requires-python = ">=3.11,<3.14"` |
| `apps/desktop/README.md` | Python 3.11+ |
| dev 源码模式 | `HERMES_DESKTOP_HERMES_ROOT` 或未打包时 `SOURCE_REPO_ROOT` → `python -m hermes_cli.main serve` |

本机 `.venv`（3.11.9 + Hermes 0.18.2）**已就绪**；PATH 上的 Anaconda 3.13.5 与 venv **并存**，桌面 spawn 时应优先走 venv/项目解析逻辑。

---

## 3. 满足项 ✅

1. **PowerShell 5.1** — 可运行 npm 脚本与 desktop 开发流程。
2. **Node v26.4.0 + npm 11.17.0** — 满足根/desktop/vite 的 engines 约束。
3. **Git 客户端** — 已安装（2.54.0）。
4. **Python** — PATH 3.13.5 与 `.venv` 3.11.9 均在 `>=3.11,<3.14` 内。
5. **Hermes Python 后端（.venv）** — `hermes --version` → v0.18.2，可支撑 `hermes serve`。
6. **磁盘空间** — D: 空闲 ~265 GB。
7. **锁文件** — 根 `package-lock.json` 存在，适合 `npm ci` 可重复安装。
8. **`engine-strict`** — npm 配置为 `false`，Node 26 不会因 engines 被 npm 硬拒（仍建议版本在支持范围内）。

---

## 4. 缺失项 ❌

| # | 缺失 | 影响 | 任务 04 是否阻塞 |
|---|------|------|------------------|
| M1 | **根 `node_modules/`** | `assert-root-install` 失败；无 vite/electron/tsc | **是 — 必须先安装** |
| M2 | **Electron / Vite / TS / node-pty 等 npm 包** | 同上，随 M1 一并解决 | **是** |
| M3 | **`.git` 仓库** | `npm run build` 中 `write-build-stamp.mjs` 会 exit 1 | **否**（仅 dev 不阻塞；build/pack 阻塞） |

---

## 5. 冲突与风险 ⚠️

| # | 项 | 说明 | 严重度 |
|---|-----|------|--------|
| C1 | **Node 26.4.0 较新** | engines 写 `^20.19 \|\| >=22.12`，26 在 semver 上合法，但 node-pty 等原生模块对 **Electron 40 ABI** 的 prebuild 是否齐全需安装后验证 | 中 |
| C2 | **双 Python 环境** | PATH=`3.13.5 Anaconda`，`.venv`=`3.11.9`；若误用 PATH python 跑后端，与 lock/venv 可能不一致 | 低（dev 默认走项目解析） |
| C3 | **无 MSVC (`cl`) 在 PATH** | node-pty 若 prebuild 不匹配，可能需要 `@electron/rebuild` + VS Build Tools | 中（安装 npm 后验证） |
| C4 | **非 git 工作副本** | 从压缩包/拷贝目录打开；`write-build-stamp` 拒绝打包 | 低（dev 无影响） |
| C5 | **PowerShell profile 报错** | 每次命令前有 conda-hook `Invoke-Expression` 警告，**不影响** node/npm 退出码 | 低 |
| C6 | **Node/npm 在 `D:\` 根** | 非 nvm/fnm 标准路径；功能正常，但多版本切换需自行管理 | 信息 |

---

## 6. 建议命令（需学生授权后执行）

> **任务 03 边界：以下命令尚未执行。** 请确认后再运行。

### 6.1 必做 — 解除 dev 阻塞

```powershell
cd D:\tmp\RuyiHermesAgent
npm ci
```

或使用 `npm install`（无 CI 严格复现时）。预期结果：

- 生成 `D:\tmp\RuyiHermesAgent\node_modules\`
- 存在 `node_modules\vite\package.json`
- workspace 链接 `apps/desktop`、`apps/shared`

### 6.2 验证 assert-root-install

```powershell
cd D:\tmp\RuyiHermesAgent\apps\desktop
node scripts/assert-root-install.mjs
# 期望：无输出且 exit 0
```

### 6.3 启动开发（任务 04 典型步骤）

```powershell
cd D:\tmp\RuyiHermesAgent\apps\desktop
$env:HERMES_DESKTOP_HERMES_ROOT = "D:\tmp\RuyiHermesAgent"
npm run dev
```

可选：隔离 Hermes 数据目录

```powershell
$env:HERMES_HOME = "D:\tmp\RuyiHermesAgent\output\hermes-home-test"
```

### 6.4 若 node-pty / 终端报错（安装后按需）

```powershell
cd D:\tmp\RuyiHermesAgent\apps\desktop
npx electron-rebuild -w node-pty
```

需 Windows **Visual Studio Build Tools**（C++ 工作负载）。

### 6.5 若需 build/pack（非任务 04 dev 必需）

```powershell
# 先初始化 git（write-build-stamp 要求）
cd D:\tmp\RuyiHermesAgent
git init
git add -A
git commit -m "local snapshot for desktop build"

cd apps\desktop
npm run build   # 或 dist:win
```

---

## 7. 能否进入任务 04？

| 场景 | 结论 |
|------|------|
| **`npm run dev`（桌面开发）** | ❌ **暂不能** — 缺根 `node_modules`，`assert-root-install` 未通过 |
| **仅阅读/架构分析** | ✅ 可以（任务 01–03 已完成） |
| **`npm run build` / `dist:win`** | ❌ 不能 — 除 node_modules 外还缺 git 仓库 |

### 进入任务 04 的前置条件

- [ ] 学生授权执行 **`cd D:\tmp\RuyiHermesAgent && npm ci`**
- [ ] 验证 `node scripts/assert-root-install.mjs` 通过
- [ ] （推荐）设置 `HERMES_DESKTOP_HERMES_ROOT` 指向本仓库
- [ ] 安装后若 Electron 启动但终端不可用 → 检查 node-pty prebuild / electron-rebuild

---

## 8. 验收对照

| 检查项 | 状态 |
|--------|------|
| 读取 engines | ✅ 根 + desktop + vite lock |
| 读取锁文件 | ✅ `package-lock.json` lockfileVersion 3 |
| 读取 assert-root-install | ✅ 要求根 `node_modules/vite` |
| 只检查不安装 | ✅ 未执行 npm ci |
| 版本表 + 满足/缺失/冲突 | ✅ 见上文 |
| 不虚构 dist/release/node_modules | ✅ 均标注为缺失或未安装 |

---

*检查完成 · 等待学生授权后再执行 `npm ci` 进入任务 04。*

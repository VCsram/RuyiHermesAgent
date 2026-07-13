# 任务 02：Desktop 目录与构建产物地图（只读）

> 项目根：`D:\tmp\RuyiHermesAgent`  
> 检查范围：`apps/desktop`（src / electron / scripts / assets / public / dist / release）+ `apps/shared`  
> **当前工作区状态（2026-07-13 实测）**：`dist/`、`release/`、`build/`、`node_modules/` **均不存在**——尚未安装依赖、未 dev、未 build。下文对 `dist`/`release` 的描述均为**脚本运行后将产生**的内容，非“已构建”断言。

---

## 1. 目录地图（按性质分类）

```
apps/desktop/
├── 【源码 · 版本控制】
│   ├── src/              React 渲染进程（699 个文件）
│   ├── electron/         Electron 主进程 + Preload TS 源码（70 个文件）
│   ├── scripts/          构建/打包/诊断脚本（40 个文件）
│   ├── index.html        Vite HTML 入口
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── tsconfig.electron.json
│
├── 【静态资源 · 版本控制】
│   ├── assets/           应用图标（icon.ico / icon.icns / icon.png，3 个文件）
│   └── public/           静态拷贝资源（13 个文件：favicon、pet 帧、ds-assets 等）
│
├── 【构建中间产物 · .gitignore，运行 build 后生成】
│   └── build/
│       ├── install-stamp.json      ← write-build-stamp.mjs（打包用 git pin）
│       └── electron-types/         ← tsc -b 复合项目声明输出
│
├── 【构建主产物 · .gitignore，运行 build/dev:electron 后生成】
│   └── dist/                       ← 当前 **不存在**
│       ├── index.html              ← vite build
│       ├── assets/*.js             ← Vite 打包后的 Renderer（单 chunk，~22MB 设计）
│       ├── electron-main.mjs       ← esbuild 打包 main.ts
│       ├── electron-preload.js     ← esbuild 打包 preload.ts
│       └── node_modules/node-pty/  ← stage-native-deps.mjs 分阶段原生模块
│
└── 【发布产物 · .gitignore，运行 pack/dist* 后生成】
    └── release/                    ← 当前 **不存在**
        ├── win-unpacked/           ← pack --dir 或 dist:win 中间目录
        ├── Hermes-0.17.0-win-x64.exe   ← NSIS 安装包（dist:win）
        └── Hermes-0.17.0-win-x64.msi   ← MSI 安装包（dist:win）

apps/shared/                        ← workspace 共享 TS 源码（无独立 dist）
├── src/index.ts
├── src/json-rpc-gateway.ts
├── src/websocket-url.ts
├── package.json                    exports 指向 ./src/*.ts（源码直引）
└── tsconfig.json

仓库根（与 desktop 相关）
├── node_modules/                   ← 当前 **不存在**；npm install 后 hoisted 依赖
├── package.json                    workspaces: apps/*, web, ui-tui
└── .gitignore                      忽略 apps/desktop/{build,dist,release,*.tsbuildinfo}
```

### 1.1 各目录职责速查

| 路径 | 类型 | 是否存在于当前工作区 | 说明 |
|------|------|---------------------|------|
| `apps/desktop/src/` | 源码 | ✅ | React UI、store、Gateway 客户端封装 |
| `apps/desktop/electron/` | 源码 | ✅ | `main.ts`（入口逻辑）、`preload.ts`、IPC 模块 |
| `apps/desktop/scripts/` | 源码（工具链） | ✅ | build/dev/pack 编排脚本 |
| `apps/desktop/assets/` | 静态资源 | ✅ | electron-builder 图标；`extraResources` 拷贝 icon.ico |
| `apps/desktop/public/` | 静态资源 | ✅ | Vite `public/` 原样拷贝到 dist 根 |
| `apps/desktop/index.html` | 源码 | ✅ | Vite 入口 HTML |
| `apps/desktop/dist/` | **构建产物** | ❌ 未生成 | Vite + esbuild + node-pty  staging 汇合点 |
| `apps/desktop/build/` | **构建中间产物** | ❌ 未生成 | install-stamp + tsc 声明 |
| `apps/desktop/release/` | **发布产物** | ❌ 未生成 | electron-builder 输出 |
| `apps/shared/src/` | 源码 | ✅ | 被 Vite alias 打进 Renderer bundle，不单独 emit |

---

## 2. 脚本 → 产物映射

### 2.1 `npm run dev`

定义：`concurrently -k "npm:dev:renderer" "npm:dev:electron"`

| 子步骤 | 命令 | 输入 | 输出 / 副作用 |
|--------|------|------|---------------|
| 前置检查 | `assert-root-install.mjs` | 根 `node_modules/vite` | 无；缺依赖则 exit 1 |
| Renderer | `vite --host 127.0.0.1 --port 5174` | `src/`, `index.html`, `@hermes/shared` alias | **内存中** HMR；默认不写 `dist/` |
| Electron | `wait-on :5174` → `bundle-electron-main.mjs --dev` → `electron .` | `electron/main.ts`, `preload.ts` | **部分** `dist/electron-main.mjs`, `dist/electron-preload.js` |
| 运行时 | `HERMES_DESKTOP_DEV_SERVER=http://127.0.0.1:5174` | — | Main 加载 **Vite URL**，非 `dist/index.html` |

**dev 与 build 的关键区别：**

- Renderer：**开发服务器**（`:5174`），不产出完整 `dist/index.html` + `dist/assets/`。
- Main/Preload：仍 esbuild 到 `dist/`，但带 `--dev` 标志（不注入 `HERMES_DESKTOP_IS_PACKAGED`）。
- Python 后端：Electron 启动后 spawn `hermes serve`（与任务 01 架构一致）。

### 2.2 `npm run build`

```
assert-root-install.mjs
→ write-build-stamp.mjs          → build/install-stamp.json
→ tsc -b                         → build/electron-types/ (+ *.tsbuildinfo)
→ vite build                     → dist/index.html, dist/assets/*.js, public 拷贝
→ bundle-electron-main.mjs       → dist/electron-main.mjs, dist/electron-preload.js
→ stage-native-deps.mjs          → dist/node_modules/node-pty/
→ postbuild: assert-dist-built.mjs  （校验 dist 完整性，否则 exit 1）
```

| 产物 | 生产者 | 用途 |
|------|--------|------|
| `build/install-stamp.json` | `write-build-stamp.mjs` | 打包进 `extraResources`；首次安装 pin git commit |
| `build/electron-types/` | `tsc -b`（`tsconfig.electron.json` composite） | Electron TS 类型检查/声明；**非运行时** |
| `dist/index.html` + `dist/assets/*.js` | Vite | 生产 Renderer；`electron .` 无 DEV_SERVER 时 `loadFile` |
| `dist/electron-main.mjs` | esbuild ESM | `package.json` `"main"` 入口 |
| `dist/electron-preload.js` | esbuild CJS | BrowserWindow preload（沙箱需纯 JS） |
| `dist/node_modules/node-pty/` | `stage-native-deps.mjs` | 终端原生模块；`asarUnpack` 排除打包 |

**`dist/` 是汇合目录**：Renderer（Vite）、Main/Preload（esbuild）、node-pty（staging）**共用** `apps/desktop/dist/`，由 `assert-dist-built.mjs` _guard_ 完整性。

### 2.3 `npm run pack`

```
npm run build
→ npm run builder -- --dir
   → prebuilder: patch-electron-builder-mac-binary.mjs（mac 专用）
   → run-electron-builder.mjs --dir
      → beforeBuild: before-build.mjs（return false，跳过 node_modules 收集）
      → beforePack: before-pack.mjs（清理 stale unpacked + 按目标 arch 重 stage node-pty）
      → 打包 dist/** + assets/** + public/** + package.json 进 asar
      → afterPack: after-pack.mjs（Windows exe 图标/identity）
      → afterSign: notarize.mjs（mac 签名环境存在时）
```

| 产物 | 路径 | 说明 |
|------|------|------|
| 解压版应用 | `release/win-unpacked/`（Windows） | `--dir` 模式；含 `Hermes.exe` + `resources/app.asar` |
| 无安装包 | — | 不生成 `.exe` NSIS / `.msi` |

### 2.4 `npm run dist:win`

```
npm run build
→ npm run builder -- --win
```

| 产物 | 路径模式 | 配置来源 |
|------|----------|----------|
| 解压目录 | `release/win-unpacked/` | electron-builder 标准 |
| NSIS 安装包 | `release/Hermes-${version}-win-${arch}.exe` | `artifactName` + `win.target: nsis` |
| MSI 安装包 | `release/Hermes-${version}-win-${arch}.msi` | `win.target: msi` |
| 资源内 stamp | `resources/install-stamp.json` | `extraResources` ← `build/install-stamp.json` |
| 托盘/快捷方式图标 | `resources/icon.ico` | `extraResources` ← `assets/icon.ico` |

当前 `package.json` version = **0.17.0**，故 Windows 产物名形如 `Hermes-0.17.0-win-x64.exe`（arch 随构建机/目标而定）。

---

## 3. 脚本流水线总览

```mermaid
flowchart LR
  subgraph dev["npm run dev"]
    V1["Vite :5174<br/>内存 HMR"]
    E1["esbuild --dev<br/>dist/electron-*.mjs/js"]
    EL1["electron .<br/>loadURL(DEV_SERVER)"]
    V1 --> EL1
    E1 --> EL1
  end

  subgraph build["npm run build"]
    ST["write-build-stamp<br/>→ build/install-stamp.json"]
    TSC["tsc -b<br/>→ build/electron-types"]
    VB["vite build<br/>→ dist/index.html + assets"]
    EB["bundle-electron-main<br/>→ dist/electron-main/preload"]
    NP["stage-native-deps<br/>→ dist/node_modules/node-pty"]
    AD["assert-dist-built"]
    ST --> TSC --> VB --> EB --> NP --> AD
  end

  subgraph pack["npm run pack"]
    B1["build"] --> EB1["electron-builder --dir"]
    EB1 --> RU["release/win-unpacked/"]
  end

  subgraph distwin["npm run dist:win"]
    B2["build"] --> EB2["electron-builder --win"]
    EB2 --> RU2["release/win-unpacked/"]
    EB2 --> NSIS["release/Hermes-*-win-*.exe"]
    EB2 --> MSI["release/Hermes-*-win-*.msi"]
  end
```

---

## 4. 关键配置

### 4.1 `apps/desktop/package.json`

| 键 | 值 | 含义 |
|----|-----|------|
| `"main"` | `dist/electron-main.mjs` | Electron 入口（须先 build/bundle） |
| `"build.directories.output"` | `release` | electron-builder 输出根 |
| `"build.files"` | `dist/**`, `assets/**`, `public/**`, `package.json` | 打进 asar 的文件白名单 |
| `"build.asarUnpack"` | `**/*.node`, `**/prebuilds/**`, `dist/**` | 原生模块与 dist 不压缩进 asar |
| `"build.extraResources"` | `build/install-stamp.json`, `assets/icon.ico` | 资源目录外额外文件 |
| `"build.beforeBuild/Pack/afterPack"` | `scripts/before-*.mjs`, `after-pack.mjs` | 打包生命周期钩子 |
| `"build.win.target"` | `nsis`, `msi` | `dist:win` 双安装包 |

### 4.2 `vite.config.ts`

| 项 | 值 | 影响 |
|----|-----|------|
| `base` | `'./'` | 生产环境相对路径，适配 `file://` 加载 |
| `build.rolldownOptions.output.codeSplitting` | `false` | 单 chunk Renderer（控制 electron-builder 扫描量） |
| `resolve.alias['@hermes/shared']` | `../shared/src` | shared 源码直接打进 bundle |
| `server.port` | `5174` | dev:renderer 固定端口 |
| 默认 `outDir` | `dist`（Vite 默认） | 与 esbuild 输出目录**相同** |

### 4.3 `tsconfig.electron.json`

| 项 | 值 |
|----|-----|
| `composite` | `true` |
| `outDir` | `build/electron-types` |
| `include` | `electron/`（不含 `src/`） |

### 4.4 `apps/shared/package.json`

- **无 build 脚本**；`exports["."]` → `./src/index.ts`
- Desktop 通过 Vite alias 消费；**不生成** `apps/shared/dist/`

### 4.5 运行时加载逻辑（`electron/main.ts`）

```text
DEV_SERVER 已设置（dev）  → mainWindow.loadURL(DEV_SERVER)           // http://127.0.0.1:5174
DEV_SERVER 未设置（prod）   → loadFile(dist/index.html) 或 web_dist 回退
PRELOAD                   → dist/electron-preload.js（固定路径）
```

---

## 5. 缓存与临时目录

| 位置 | 何时产生 | 是否 gitignore | 清理建议 |
|------|----------|----------------|----------|
| `apps/desktop/dist/` | `dev:electron`（部分）或 `build`（完整） | ✅ | 安全删除；`npm run build` 重建 |
| `apps/desktop/build/` | `build`（stamp + tsc） | ✅ | 安全删除；下次 build 重建 |
| `apps/desktop/release/` | `pack` / `dist:*` | ✅ | 安全删除；`before-pack.mjs` 也会清理 stale unpacked |
| `apps/desktop/*.tsbuildinfo` | `tsc -b` | ✅ | 可删；下次 tsc 重建 |
| 根 `node_modules/` | `npm install` | ✅ | 删后需重装；`assert-root-install` 依赖根 vite |
| `node_modules/.vite/` | Vite dev 预构建 | ✅（在 node_modules 内） | dev 卡顿时可删 deps 缓存 |
| Electron 二进制缓存 | electron / electron-builder 下载 | 用户目录（非仓库） | `%LOCALAPPDATA%/electron/Cache` 等 |
| Vite 开发服务器 | dev 运行时 | 仅进程内存 | 停 dev 即消失 |

**不在 desktop 构建树内、但相关：**

| 位置 | 性质 |
|------|------|
| `HERMES_HOME`（如 `%LOCALAPPDATA%\hermes`） | Python 运行时、会话、日志；**非** frontend 构建产物 |
| `output/`（工作区规则） | Agent 生成文档；与 npm build 无关 |

---

## 6. 清理边界

### 6.1 可安全删除（重建即可）

```powershell
# 仅 desktop 构建/发布产物
Remove-Item -Recurse -Force D:\tmp\RuyiHermesAgent\apps\desktop\dist -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force D:\tmp\RuyiHermesAgent\apps\desktop\build -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force D:\tmp\RuyiHermesAgent\apps\desktop\release -ErrorAction SilentlyContinue
Remove-Item -Force D:\tmp\RuyiHermesAgent\apps\desktop\*.tsbuildinfo -ErrorAction SilentlyContinue

# 依赖（需重新 npm install）
Remove-Item -Recurse -Force D:\tmp\RuyiHermesAgent\node_modules -ErrorAction SilentlyContinue
```

### 6.2 勿删（源码/静态资源）

- `apps/desktop/src/`, `electron/`, `scripts/`
- `apps/desktop/assets/`, `public/`, `index.html`
- `apps/shared/src/`
- 配置文件：`vite.config.ts`, `tsconfig*.json`, `package.json`

### 6.3 中断 pack 后的注意点

`before-pack.mjs` 文档说明：Ctrl-C 中断 `npm run pack` 可能留下**损坏的** `release/win-unpacked/`。下次 pack 前 hook 会尝试 wipe；若仍 ENOENT，手动删 `release/` 即可。

---

## 7. 验收对照（任务 02）

| 检查项 | 结论 |
|--------|------|
| 区分源码 vs 构建 vs 发布 | ✅ 见 §1 分类表 |
| 追踪 `dev` / `build` / `pack` / `dist:win` | ✅ 见 §2 + 流程图 |
| `dist`/`release` 未虚构为已存在 | ✅ 当前工作区 **均不存在** |
| `apps/shared` 无独立 dist | ✅ 源码 alias 进 Renderer |
| 关键配置可追溯 | ✅ §4 引用真实 package.json / vite / tsconfig |
| 缓存与清理边界 | ✅ §5–§6 |

---

*只读分析 · 未修改任何文件 · 未执行 install/build/dev。*

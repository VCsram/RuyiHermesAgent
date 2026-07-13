# 任务 01：Hermes Desktop 架构图（只读分析）

> 项目根：`D:\tmp\RuyiHermesAgent`  
> 范围：**桌面链路**（`apps/desktop` + Python `hermes serve` + `tui_gateway` WebSocket）  
> 排除：**TUI 链路**（`ui-tui` / Ink / stdio `tui_gateway.entry`）——桌面不嵌入、不启动 TUI。

---

## 1. 总体架构图

```mermaid
flowchart TB
  subgraph Electron["Electron 壳（apps/desktop/electron/）"]
    MAIN["main.ts<br/>进程管理 · IPC · 文件/Git/终端 · 引导安装"]
    PRE["preload.ts<br/>contextBridge → window.hermesDesktop"]
  end

  subgraph Renderer["React 渲染进程（apps/desktop/src/）"]
    ENTRY["main.tsx → App / desktop-controller.tsx"]
    BOOT["use-gateway-boot.ts<br/>启动 · WS 连接 · 重连"]
    GWREQ["use-gateway-request.ts<br/>requestGateway()"]
    HG["hermes.ts<br/>HermesGateway extends JsonRpcGatewayClient"]
    SHARED["@hermes/shared<br/>json-rpc-gateway · websocket-url"]
    STORE["store/gateway.ts · session.ts · boot.ts …"]
  end

  subgraph Python["Hermes Python 后端（仓库根）"]
    CLI["hermes_cli/main.py<br/>子命令 serve"]
    DASH["hermes_cli/subcommands/dashboard.py<br/>serve → cmd_dashboard"]
    WSVR["hermes_cli/web_server.py<br/>FastAPI/uvicorn · REST + /api/ws"]
    TGW["tui_gateway/<br/>ws.py → server.dispatch()"]
    AGENT["agent/<br/>conversation_loop · tool_executor"]
    MT["model_tools.py<br/>tools/registry 编排"]
    TOOLS["tools/*<br/>自注册工具处理器"]
  end

  PRE -->|"contextBridge"| ENTRY
  ENTRY --> BOOT --> HG
  GWREQ --> HG
  HG --> SHARED

  BOOT -->|"ipc: getConnection / getGatewayWsUrl"| MAIN
  HG -->|"WebSocket JSON-RPC<br/>ws://127.0.0.1:PORT/api/ws?token=…"| WSVR
  ENTRY -->|"ipc: hermesDesktop.api()"| MAIN
  MAIN -->|"HTTP REST + token/cookie"| WSVR

  MAIN -->|"spawn: python -m hermes_cli.main serve --host 127.0.0.1 --port 0"| CLI
  CLI --> DASH --> WSVR
  WSVR -->|"@app.websocket /api/ws"| TGW

  TGW -->|"prompt.submit 等 RPC"| AGENT
  AGENT -->|"handle_function_call"| MT --> TOOLS
  TGW -->|"tool.start / message.delta … 事件"| HG
```

### 与 TUI 链路的边界（必须区分）

| 维度 | 桌面链路（本任务） | TUI 链路（**非**桌面） |
|------|-------------------|------------------------|
| 前端 | React + Electron（`apps/desktop/src`） | Ink/React Terminal（`ui-tui`） |
| 传输 | **WebSocket** `/api/ws` | **stdio** JSON-RPC（`tui_gateway/entry.py`） |
| 后端启动 | Electron `spawn` → `hermes serve` | CLI `hermes --tui` 或 PTY 子进程 |
| 共享层 | `tui_gateway/server.py` 的 `dispatch()` | 同一 `dispatch()`，不同 Transport |

桌面 README 明确：**不嵌入 `hermes --tui`**，而是自启 headless `hermes serve`，消费 `tui_gateway` 的 JSON-RPC/WebSocket API（`apps/desktop/README.md` 第 88 行）。

---

## 2. 职责表

| 层级 | 目录/文件 | 职责 |
|------|-----------|------|
| **React 渲染进程** | `apps/desktop/src/main.tsx` | Vite 入口；HashRouter；pet overlay 分支 |
| | `apps/desktop/src/app/desktop-controller.tsx` | 应用壳：路由、会话、Gateway 事件、Composer |
| | `apps/desktop/src/app/gateway/hooks/use-gateway-boot.ts` | 引导连接：getConnection → WS connect → 加载 config/sessions |
| | `apps/desktop/src/app/gateway/hooks/use-gateway-request.ts` | `requestGateway(method, params)` → `HermesGateway.request()` |
| | `apps/desktop/src/hermes.ts` | Gateway 客户端子类 + REST 封装（经 IPC 代理） |
| | `apps/desktop/src/store/gateway.ts` | 主/副 profile 多 WebSocket 池、重连 |
| | `apps/shared/src/json-rpc-gateway.ts` | 框架无关 JSON-RPC/WebSocket 客户端 |
| | `apps/shared/src/websocket-url.ts` | OAuth ticket 重 mint、WS URL 解析 |
| **Preload** | `apps/desktop/electron/preload.ts` | `contextBridge.exposeInMainWorld('hermesDesktop', …)`：IPC 白名单 |
| **Electron 主进程** | `apps/desktop/electron/main.ts` | 窗口、spawn Python、boot 进度、IPC 路由、Git/FS/终端/更新 |
| | `apps/desktop/electron/backend-command.ts` | `serve` vs 旧版 `dashboard --no-open` 回退 |
| | `apps/desktop/electron/backend-env.ts` | `HERMES_HOME`、venv、`PYTHONPATH` 环境 |
| | `apps/desktop/electron/bootstrap-runner.ts` | 首次安装 `install.ps1` / `install.sh` 分阶段 |
| | `apps/desktop/electron/connection-config.ts` | 本地/远程 Gateway 配置、OAuth |
| **Python CLI** | `hermes_cli/subcommands/dashboard.py` | `serve` 子命令 → headless `start_server` |
| | `hermes_cli/web_server.py` | FastAPI 应用：REST API + `/api/ws` WebSocket |
| **Gateway 核心** | `tui_gateway/ws.py` | WS 传输层，复用 `server.dispatch()` |
| | `tui_gateway/server.py` | JSON-RPC 方法表：`prompt.submit`、`session.*`、`tool.*` 等 |
| **Agent 运行时** | `agent/conversation_loop.py` | 模型对话循环 |
| | `agent/tool_executor.py` | 工具调用执行，委托 `model_tools.handle_function_call` |
| **模型工具链** | `model_tools.py` | 工具发现、schema、`handle_function_call` 分发 |
| | `tools/registry.py` + `tools/*` | 各工具自注册 handler/schema |
| | `toolsets/` | toolset 解析与校验 |

---

## 3. 关键调用链

### 3.1 应用启动（本地模式）

```
npm run dev（apps/desktop/package.json）
  ├─ dev:renderer → Vite :5174（apps/desktop/src）
  └─ dev:electron → electron . → dist/electron-main.mjs

Renderer: use-gateway-boot.boot()
  └─ ipc hermesDesktop.getConnection()
       └─ Main: ensureBackend() → startHermes()
            ├─ resolveHermesBackend()  // HERMES_DESKTOP_HERMES_ROOT → 源码 → ACTIVE → PATH
            ├─ spawn(python -m hermes_cli.main [--profile X] serve --host 127.0.0.1 --port 0)
            ├─ waitForDashboardPortAnnouncement()  // 读 stdout 得端口
            ├─ waitForHermes(baseUrl, token)       // /api/status 就绪
            └─ 返回 { baseUrl, wsUrl, token, authMode }

Renderer: resolveGatewayWsUrl(desktop, conn) → gateway.connect(wsUrl)
  └─ WebSocket → http://127.0.0.1:{port}/api/ws?token=…
```

**真实代码锚点：**

- 后端 spawn：`apps/desktop/electron/main.ts` 6338–6481 行（`serve --port 0`）
- serve 子命令：`hermes_cli/subcommands/dashboard.py` 136–156 行
- WS 挂载：`hermes_cli/web_server.py` 15515–15531 行

### 3.2 用户发送消息（JSON-RPC 主路径）

```
Composer submit
  └─ use-prompt-actions/submit.ts
       └─ requestGateway('prompt.submit', { session_id, text })
            └─ HermesGateway.request()  // apps/shared/json-rpc-gateway.ts
                 └─ WebSocket → /api/ws

Python: tui_gateway/ws.handle_ws()
  └─ tui_gateway/server.dispatch()
       └─ @method("prompt.submit")  // server.py ~8407
            └─ _start_agent_build() → agent 对话循环

Agent 工具调用:
  agent/tool_executor.py
    └─ run_agent.handle_function_call() / model_tools.handle_function_call()
         └─ tools/registry.dispatch → 具体 tools/*.py handler

事件回传（流式）:
  dispatch → transport.write → WS
    └─ message.delta / tool.start / tool.complete / approval.request …
         └─ gateway.onEvent → handleDesktopGatewayEvent → UI 更新
```

### 3.3 配置/会话 REST（IPC 代理路径）

```
Renderer: hermes.ts 中 listSessions / getConfig 等
  └─ window.hermesDesktop.api({ path, method, body, profile })
       └─ Main: ipcMain.handle('hermes:api')  // main.ts ~7402
            └─ ensureBackend(profile) → fetchJson(baseUrl + path, token)
                 └─ hermes_cli/web_server.py REST 路由
```

Gateway 实时交互走 **WebSocket**；批量配置/管理走 **REST（经 Main 代理）**，避免渲染进程直接持 token 跨域问题。

---

## 4. 关键文件清单

### 4.1 Monorepo 与工作区

| 文件 | 说明 |
|------|------|
| `package.json` | workspaces: `apps/*`, `web`, `ui-tui`（桌面依赖 `apps/desktop` + `apps/shared`） |
| `AGENTS.md` | 生成物默认写入 `output/` |
| `apps/desktop/README.md` | 桌面开发/架构说明；`hermes serve` 非 TUI |
| `apps/desktop/package.json` | `main: dist/electron-main.mjs`；dev/build/dist 脚本 |

### 4.2 Electron 三进程

| 文件 | 说明 |
|------|------|
| `apps/desktop/electron/main.ts` | 主进程（~8600 行）：后端生命周期核心 |
| `apps/desktop/electron/preload.ts` | Preload API 面 |
| `apps/desktop/src/global.d.ts` | `window.hermesDesktop` TypeScript 类型 |
| `apps/desktop/vite.config.ts` | Renderer 构建；指向 preload |

### 4.3 React 核心

| 文件 | 说明 |
|------|------|
| `apps/desktop/src/main.tsx` | React 入口 |
| `apps/desktop/src/app/desktop-controller.tsx` | 顶层控制器 |
| `apps/desktop/src/app/gateway/hooks/use-gateway-boot.ts` | Gateway 启动/重连 |
| `apps/desktop/src/app/gateway/hooks/use-gateway-request.ts` | RPC 请求封装 |
| `apps/desktop/src/hermes.ts` | Gateway + REST 客户端 |
| `apps/desktop/src/store/gateway.ts` | 多 profile Gateway 池 |

### 4.4 共享客户端

| 文件 | 说明 |
|------|------|
| `apps/shared/src/json-rpc-gateway.ts` | `JsonRpcGatewayClient` |
| `apps/shared/src/websocket-url.ts` | `resolveGatewayWsUrl` |
| `apps/shared/package.json` | `@hermes/shared` workspace 包 |

### 4.5 Python 后端与工具链

| 文件 | 说明 |
|------|------|
| `hermes_cli/main.py` | CLI 入口 |
| `hermes_cli/subcommands/dashboard.py` | `serve` / `dashboard` 定义 |
| `hermes_cli/web_server.py` | HTTP/WS 服务器 |
| `tui_gateway/ws.py` | WebSocket 处理器 |
| `tui_gateway/server.py` | JSON-RPC dispatch 与方法实现 |
| `model_tools.py` | 工具编排公共 API |
| `tools/registry.py` | 工具注册表 |
| `agent/tool_executor.py` | Agent 侧工具执行 |

---

## 5. 风险与复杂度热点

| # | 风险 | 依据 | 影响 |
|---|------|------|------|
| R1 | **后端解析多路径**（源码/PATH/ACTIVE/bootstrap/远程） | `main.ts` `resolveHermesBackend()` | 开发/生产行为不一致，排错需查 `HERMES_HOME/logs/desktop.log` |
| R2 | **旧 CLI 无 `serve` 子命令** | `backend-command.ts` `dashboardFallbackArgs` | 升级窗口期需回退 `dashboard --no-open` |
| R3 | **OAuth ticket 单次有效** | `websocket-url.ts`、`use-gateway-boot.ts` | 睡眠/重连后须 re-mint，否则 Gateway 连接失败 |
| R4 | **多 profile 后端池** | `main.ts` `backendPool`、`store/gateway.ts` | 内存/进程数增长；idle reaper 可能误杀长任务 profile |
| R5 | **Windows HERMES_HOME 与 Python 默认不一致** | `main.ts` spawn env 注释 | 未 pin 时配置/session 分裂 |
| R6 | **MCP 工具发现阻塞** | `model_tools.py` 注释 (#16856) | 首条消息可能长时间卡住 event loop |
| R7 | **`tui_gateway` 命名误导** | 包名含 TUI | 桌面实际走 WS，与 Ink stdio 链路混淆（本任务已隔离） |
| R8 | **main.ts 体量极大** | ~8600 行单文件 | 修改/测试成本高，IPC 面分散 |

---

## 6. 任务 02 检查项（建议验收清单）

在动手改代码或联调前，确认以下项（只读即可验证路径存在；运行验证留到任务 02）：

### 6.1 环境识别

- [ ] 确认当前分析的是 **`apps/desktop`**，而非 `ui-tui` 或 `web` 独立 SPA
- [ ] 阅读 `apps/desktop/README.md`「How it works」段，理解 `hermes serve` ≠ `hermes --tui`
- [ ] 确认 monorepo 根 `package.json` workspaces 包含 `apps/*`

### 6.2 三进程边界

- [ ] 能指出 Preload 暴露名：`window.hermesDesktop`（`preload.ts`）
- [ ] 能列出至少 3 个 IPC channel：`hermes:connection`、`hermes:api`、`hermes:gateway:ws-url`
- [ ] 知道 Renderer **不**直接 `spawn` Python，由 `main.ts` `startHermes()` 负责

### 6.3 Gateway 双通道

- [ ] 实时聊天/工具事件：**WebSocket** → `JsonRpcGatewayClient` → `tui_gateway.dispatch`
- [ ] 配置/会话列表等：**REST** → `hermesDesktop.api` → Main `fetchJson`
- [ ] WS 路径：`/api/ws`（`web_server.py` 15515 行）

### 6.4 后端启动参数

- [ ] 本地 spawn 命令形态：`python -m hermes_cli.main [—profile NAME] serve --host 127.0.0.1 --port 0`
- [ ] 环境变量：`HERMES_HOME`、`HERMES_DASHBOARD_SESSION_TOKEN`、`HERMES_DESKTOP=1`
- [ ] 开发 override：`HERMES_DESKTOP_HERMES_ROOT`、`HERMES_HOME`

### 6.5 工具链

- [ ] 用户消息入口 RPC：`prompt.submit`（`tui_gateway/server.py`）
- [ ] 工具执行链：`tool_executor` → `model_tools.handle_function_call` → `tools/registry`
- [ ] 工具定义来源：`model_tools.get_tool_definitions()` + `tools/*` 自注册

### 6.6 日志与排错

- [ ] 桌面 boot 日志：`HERMES_HOME/logs/desktop.log`（README Troubleshooting）
- [ ] Gateway crash：`tui_gateway` 相关 crash log（`server.py` `_CRASH_LOG`）
- [ ] 失败时检查：`backend.resolve` → `backend.spawn` → `backend.wait` 各 boot phase

### 6.7 任务 02 若需运行（非本任务）

- [ ] 根目录 `npm install`（workspace 链接 `@hermes/shared`）
- [ ] `cd apps/desktop && npm run dev`（Vite + Electron + Python backend）
- [ ] PR 前：`npm run fix && npm run typecheck && npm run lint && npm run test:desktop:all`

---

## 7. 数据流简图（单次对话）

```
用户输入
  → requestGateway('prompt.submit')
    → WS JSON-RPC
      → tui_gateway.server.prompt.submit
        → agent 调模型 API
          → 模型返回 tool_calls
            → tool_executor → model_tools → tools/*
              → tool.start / tool.complete 事件
                → WS → Renderer 更新工具 UI
          → message.delta / message.complete
            → WS → Renderer 流式渲染
```

---

*生成时间：任务 01 只读分析 · 未安装依赖、未启动、未构建。*

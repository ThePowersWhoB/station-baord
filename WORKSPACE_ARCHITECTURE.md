# 🏗️ Station Hub — Workspace Architecture & Technical Design Specification

Station Hub is a local-first, highly responsive Kanban, routine, sprint tracker, and automation optimization station designed for solopreneurs, engineers, and AI pair programming workflows.

---

## 1. System Architecture Overview

```mermaid
flowchart TD
    subgraph Client["Frontend Client (React 19 + TypeScript + Tailwind v4)"]
        UI[Kanban Board View / Burndown / Calendar / Gantt]
        DragScroll[Horizontal Drag-to-Scroll Pan Engine]
        ColFooters[Sticky Centered Column Footers]
        DndEngine[HTML5 Card Drag & Drop Engine]
        WebTermUI[Embedded Web Terminal Modal & Dock]
        StorageDriver[localWorkspaceStorage.ts Client Driver]
    end

    subgraph ViteServer["Vite 6 Dev & API Server (Port 3000)"]
        ViteCore[Vite Dev Middleware + HMR]
        SecurityEngine[Dynamic server.allowedHosts Security Resolver]
        WorkspacePlugin[vite-plugin-workspace-local-api]
        TermManager[Terminal Session Manager + Child Process PTY]
        WsBridge[WebSocket Upgrade Bridge /api/terminal/ws]
    end

    subgraph LocalStorage["Local File System (.tasks/)"]
        KanbanFile[kanban.md]
        SprintFile[sprint.json / burndown-tracker.json]
        EventsFile[events.json]
        QuicklinksFile[quicklinks.json]
        AllowedHostsFile[allowed_hosts.json]
        TunnelFile[tunnel.json]
        ArchiveFile[archive.md]
    end

    subgraph TunnelRouter["Mobile Remote Access (Native Zrok + Caddy)"]
        ZrokCli[Zrok Portable CLI Binary bin/zrok.exe]
        CaddyProxy[Caddy Dynamic Multi-Port Reverse Proxy]
        ZrokCloud[Zrok Cloud Relay *.shares.zrok.io]
    end

    subgraph AgentLayer["Agent & AI Pair Programming Protocol"]
        McpServer[Station Hub MCP Server scripts/station-hub-mcp.mjs]
        PythonCli[station-hub.py Master CLI]
        AgentsMd[AGENTS.md & AI_WORKFLOW.md]
    end

    UI --> DragScroll
    UI --> ColFooters
    UI --> DndEngine
    StorageDriver --> WorkspacePlugin
    WebTermUI --> WsBridge
    WorkspacePlugin --> LocalStorage
    SecurityEngine --> AllowedHostsFile
    SecurityEngine --> TunnelFile
    CaddyProxy --> ViteCore
    ZrokCli --> CaddyProxy
    ZrokCloud --> ZrokCli
    McpServer --> LocalStorage
    PythonCli --> WorkspacePlugin
```

---

## 2. Kanban Board Interaction Architecture

### 2.1 Drag-to-Scroll (Horizontal Pan Engine)
The Kanban board consists of 16 distinct columns (`BOARD_COLUMNS`) arranged horizontally. To provide intuitive navigation without forcing the user to reach for the bottom scrollbar:

- **Target Container**: The outer board wrapper (`flex-1 overflow-x-auto pb-2 pt-1 min-h-0`).
- **Activation Zones**: Clicking and dragging on:
  - Gutters and gaps between columns
  - Empty space inside any column
  - Column backgrounds
  - Column headers (outside interactive buttons)
  - Column footers
- **Zero Conflict with Card Drag & Drop**:
  - Cards use HTML5 native drag (`draggable="true"`, `onDragStart`, `onDragOver`, `onDrop`).
  - The drag-scroll listener inspects `(e.target as HTMLElement).closest('[draggable="true"], button, input, textarea, select, a, [data-no-drag-scroll]')`.
  - If initiated on a card or interactive element, drag-scroll immediately yields to the card drag-and-drop or click handler.
- **Physics & Smooth Panning**:
  - Distance threshold: 4px deadzone before entering active drag to prevent misinterpreting clicks as pans.
  - Active state sets `cursor: grabbing` and `user-select: none` across the viewport.
  - Momentum deceleration: Tracks pointer velocity on release and applies graceful decaying inertia scroll via `requestAnimationFrame`.
  - Native bottom scrollbar remains completely functional and synced.

### 2.2 Sticky Column Footers
When columns have dozens of task cards, the column header (`sticky top-0`) can scroll out of view when the viewport is constrained or when inspecting lower cards.

- **Footer Placement**: Placed at the bottom of `ColumnView.tsx` (`shrink-0 sticky bottom-0 z-20`).
- **Content**:
  - Centered column icon (`column.icon`)
  - Centered column title (`column.name`)
  - Total card counter badge (`cards.length`)
  - Planned focus burst total (`⚡NB`) if tasks have focus burst allocations
- **Styling**:
  - `bg-[#f7f6f3]/95 dark:bg-[#181818]/95 backdrop-blur-xs`
  - Subtle top border `border-t border-[#e3e2e0]/80 dark:border-[#262626]`
  - Matched rounded bottom corners `rounded-b-xl`
  - Fully unselectable (`select-none`) to prevent text selection during drag-scrolling

---

## 3. Storage & Dual-Write Architecture

All live data is housed in the workspace's `.tasks/` directory:
1. `kanban.md`: Markdown board representation parsed via AST regex (`parseKanbanMarkdown` / `generateKanbanMarkdown`).
2. `sprint.json` / `burndown-tracker.json`: Story point history, sprint targets, and velocity tracking.
3. `events.json`: Timeblocked routines, calendar schedules, and recurring task linkages.
4. `quicklinks.json`: Station Hub quicklinks, tool shortcuts, and script configurations.
5. `allowed_hosts.json`: Whitelisted Host headers for Vite 6 dev server security.
6. `tunnel.json`: Zrok and Caddy mobile tunneling configurations and credentials.
7. `archive.md`: Completed or pruned tasks preserved for historical audit.

---

## 4. Mobile Remote Access & Network Architecture

### 4.1 Zrok Native Tunneling
- **Engine**: Single portable binary located at `station-hub/bin/zrok.exe` (~30MB), requiring zero background Docker containers.
- **Routing**: Caddy reverse proxy dynamically binds multiple local ports:
  - `/stationhub/` → Local Vite dev server (`localhost:3000`)
  - `/n8n/` → Local n8n automation engine (`localhost:5678`)
  - `/api/` → Local FastAPI / Python backend (`localhost:8000`)
- **Host Header Security**:
  - Vite 6 blocks untrusted Host headers. Station Hub's `resolveAllowedHosts()` dynamically grants access to `*.shares.zrok.io` and the user's custom vanity subdomain (`bongangubo.shares.zrok.io`), with an interactive UI toggle in `TunnelConfigTab.tsx`.

---

## 5. Embedded Web Terminal Architecture

- **Backend**: In-memory `TerminalSessionManager` inside `vite.config.ts` supervising spawned PowerShell (`powershell.exe`) and CMD (`cmd.exe`) processes with rolling 80KB history buffers.
- **Bridge**: Real-time WebSocket streaming at `/api/terminal/ws?sessionId=...`.
- **Frontend**: Full `xterm.js` terminal modal (`WebTerminalModal.tsx`) with multi-tab support, minimize/maximize controls, and mobile virtual key toolbar (`Ctrl+C`, `Tab`, `↑`, `↓`).
- **Dock**: Minimized dock pill (`WebTerminalDock.tsx`) for non-intrusive background execution.

# 🧹 Station Hub — Workspace Cleanup & Architecture Guide

This document outlines all files and directories in the Station Hub workspace (`unimind`), categorizing what is **Mandatory to Keep**, what is **Safe to Remove / Clean up**, and what can be **Safely Archived**.

---

## 📊 Summary Overview

| Category | Description | Examples |
|---|---|---|
| 🟢 **KEEP (Mandatory)** | Core application engine, API endpoints, active runtime state, agent protocols, and template seeds. | `src/`, `vite.config.ts`, `station-hub.py`, `package.json`, `.tasks/`, `.agent/`, `workspace_data/` |
| 🟡 **KEEP (Optional / Backup)** | Platform fallbacks, reference documentation, and root dual-write backups. | `kanban.md` (root dual-write), `start.sh`, `WORKSPACE_ARCHITECTURE.md` |
| 🔴 **SAFE TO REMOVE** | Redundant root copies of `.tasks/` data, legacy MCP server, one-off test scripts, unused lockfiles, and dev logs. | `unimind-mcp.mjs`, `archive.md` (root), `events.json` (root), `quicklinks.json` (root), `sprint.json` (root), `bun.lock`, `scripts/verify-*.mjs` |
| 📦 **ARCHIVE (Dev History)** | Historical planning artifacts and acceptance check files from past development cycles. | `task_plan.md`, `progress.md`, `findings.md`, `GATES.md`, `.planning/` |

---

## 🗂️ Detailed Workspace Inventory

### 1. Root Directories

| Path | Category | Purpose | Action |
|---|---|---|---|
| `.agent/` | 🟢 **KEEP** | Contains Unimind agent skill folders (`station-hub`, `cfo`, `cro`, `unimind-protocol`, etc.). Used by AI pair programmers. | **Do not delete.** Required for agent operations. |
| `.tasks/` | 🟢 **KEEP** | **Primary data storage directory.** Contains active `kanban.md`, `events.json`, `quicklinks.json`, `sprint.json`, `archive.md`, and `.tasks/start.bat`. | **Do not delete.** This is where your live data lives. |
| `workspace_data/` | 🟢 **KEEP** | Starter seed templates (`kanban.md`, `burndown.json`, `events.json`, `quicklinks.json`, `archive.md`, `workspace_settings.json`, `dummy_data.md`). Used by Vite & `station-hub.py` to auto-scaffold new workspaces. | **Do not delete.** Required for workspace initialization. |
| `src/` | 🟢 **KEEP** | Complete React + TypeScript frontend codebase (components, hooks, modals, utilities, styles). | **Do not delete.** Core application. |
| `public/` | 🟢 **KEEP** | Static assets, icons, and Vite static files. | **Do not delete.** |
| `node_modules/` | 🟢 **KEEP** | Installed npm dependencies (Vite, React, Lucide, Tailwind, etc.). | **Keep.** Can be re-installed with `npm install` if ever deleted. |
| `.planning/` | 📦 **ARCHIVE** | Contains historical rename notes (`station-hub-rename/`). | **Safe to remove or archive.** |
| `.unlazy/` | 📦 **ARCHIVE** | Temporary work state from the Unlazy autonomous execution skill. | **Safe to remove or archive.** |
| `dist/` | 🔴 **SAFE TO REMOVE** | Build output directory from `npm run build`. | **Safe to remove.** Auto-regenerated whenever `npm run build` runs. |

---

### 2. Root Files

| File | Category | Size | Notes & Recommendation |
|---|---|---|---|
| `station-hub.py` | 🟢 **KEEP** | ~41 KB | **Master Python CLI controller & launcher.** Starts Vite, monitors port 3000, runs MCP tests, copies agent workflows, and generates portable `.tasks/start.bat` launchers. |
| `start.bat` | 🟢 **KEEP** | ~1 KB | **Root Windows launcher.** Double-clicking starts `station-hub.py start` targeting the local engine workspace. |
| `start.sh` | 🟢 **KEEP** | ~1 KB | Unix / macOS shell script equivalent of `start.bat`. |
| `vite.config.ts` | 🟢 **KEEP** | ~38 KB | Core Vite configuration + custom Express-style `/api/workspace/*` server endpoints (reading/writing `.tasks/`, launcher updates, agent workflow copies, universal inbound webhooks). |
| `package.json` | 🟢 **KEEP** | ~1 KB | Application manifest, scripts (`npm run dev`, `npm run build`), and dependency declarations. |
| `package-lock.json` | 🟢 **KEEP** | ~232 KB | Canonical npm lockfile ensuring deterministic dependency resolution. |
| `tsconfig.json` | 🟢 **KEEP** | ~500 B | TypeScript compiler configuration (`noEmit`, JSX, path aliases). |
| `index.html` | 🟢 **KEEP** | ~1.5 KB | Single-page application root HTML shell. |
| `AGENTS.md` | 🟢 **KEEP** | ~16 KB | Mandatory agent instructions, startup protocol, and Station Hub operational rules. |
| `AI_WORKFLOW.md` | 🟢 **KEEP** | ~16 KB | Core task specification, Kanban column syntax, and station mapping rules. |
| `WORKSPACE_ARCHITECTURE.md` | 🟢 **KEEP** | ~54 KB | Comprehensive architectural documentation of data flow, API endpoints, and parser design. |
| `README.md` | 🟢 **KEEP** | ~500 B | Project overview and quickstart instructions. |
| `.env.example` | 🟢 **KEEP** | ~400 B | Sample environment configuration for Obsidian vault paths, ports, etc. |
| `.gitignore` | 🟢 **KEEP** | ~100 B | Standard Git ignore list (`node_modules`, `.env`, `dist`, logs). |
| `.workspace_active.json` | 🟢 **KEEP** | ~300 B | Records current active workspace directory and recent project history for both Python CLI and Vite API. |
| `kanban.md` (root) | 🟡 **OPTIONAL** | ~9 KB | Dual-write fallback copy of `.tasks/kanban.md`. Kept in sync automatically by the server. |
| `run.bat` | 🔴 **REMOVE** | 32 B | 3-line shortcut script that simply calls `start.bat`. Redundant. |
| `bun.lock` | 🔴 **REMOVE** | ~103 KB | Bun package lockfile. The project uses standard `npm` (`package-lock.json`). Safe to delete. |
| `station-hub.log` | 🔴 **REMOVE** | ~2 KB | Auto-generated crash log for `station-hub.py`. Can be safely deleted; auto-recreated if an error occurs. |
| `archive.md` (root) | 🔴 **REMOVE** | ~1.8 KB | **Redundant duplicate.** Live archived tasks are stored strictly in `.tasks/archive.md`. |
| `events.json` (root) | 🔴 **REMOVE** | ~26 KB | **Redundant duplicate.** Live calendar routines are stored strictly in `.tasks/events.json`. Seed lives in `workspace_data/events.json`. |
| `quicklinks.json` (root) | 🔴 **REMOVE** | ~1.5 KB | **Redundant duplicate.** Live quicklinks are stored strictly in `.tasks/quicklinks.json`. Seed lives in `workspace_data/quicklinks.json`. |
| `sprint.json` (root) | 🔴 **REMOVE** | ~7 KB | **Redundant duplicate.** Live burndown points are stored strictly in `.tasks/sprint.json`. Seed lives in `workspace_data/burndown.json`. |
| `webhook.json` (root) | 🔴 **REMOVE** | 129 B | **Redundant duplicate.** Webhook settings are stored directly in `workspace_settings.json` or `.tasks/`. |
| `dummy_data.md` (root) | 🔴 **REMOVE** | ~6.8 KB | Duplicate test cards. Canonical copy resides in `workspace_data/dummy_data.md`. |
| `firebase-applet-config.json` | 🔴 **REMOVE** | ~470 B | Legacy export artifact from Google AI Studio Applet sandbox. Unused by Station Hub. |
| `metadata.json` | 🔴 **REMOVE** | ~360 B | Legacy metadata file from Google AI Studio sandbox. Unused by Station Hub. |
| `task_plan.md` | 📦 **ARCHIVE** | ~5 KB | Historical development task plan. |
| `progress.md` | 📦 **ARCHIVE** | ~4 KB | Historical progress tracking log. |
| `findings.md` | 📦 **ARCHIVE** | ~3.7 KB | Historical research and findings document. |
| `GATES.md` | 📦 **ARCHIVE** | ~3.5 KB | Historical acceptance gates from initial development sprint. |

---

### 3. Scripts Directory (`scripts/`)

The `scripts/` directory contains runtime tools, MCP servers, and one-off verification test scripts:

#### A. Essential Runtime Scripts (KEEP)
- 🟢 `scripts/station-hub-mcp.mjs` (~26 KB) — **The active Model Context Protocol (MCP) server.** Exposes 12 `station_hub_*` tools over stdio JSON-RPC for Claude Desktop, Cursor, and Antigravity.
- 🟢 `scripts/station-hub.mjs` (~10 KB) — Deterministic Node.js CLI tool for listing, searching, adding, and removing quicklinks, plus outbound test webhooks.
- 🟢 `scripts/events.mjs` (~9.5 KB) — Deterministic Node.js CLI tool for inspecting active daily routines and upcoming calendar events.
- 🟡 `scripts/generate_workspace_data.ts` (~6.4 KB) — Optional utility script used to re-synthesize initial JSON template files from source data.

#### B. Obsolete / Legacy Scripts (SAFE TO REMOVE)
- 🔴 `scripts/unimind-mcp.mjs` (~25 KB) — **Obsolete predecessor** to `station-hub-mcp.mjs`. Fully replaced by `station-hub-mcp.mjs`. All references across `App.tsx`, `SyncModal.tsx`, `AGENTS.md`, and `station-hub.py` have been redirected.
- 🔴 `scripts/test-parser.mjs` (~1.1 KB) — One-off scratch script used to test Markdown regex parsing.

#### C. Verification & Screenshot Scripts (SAFE TO REMOVE / ARCHIVE)
These 17 scripts were created during development phases to verify UI behavior, headless browser screenshots, and storage persistence:
- `scripts/verify-burndown-sort.mjs`
- `scripts/verify-burst-timer-system.mjs`
- `scripts/verify-column-order.mjs`
- `scripts/verify-dropdown-layering.mjs`
- `scripts/verify-dynamic-card-time.mjs`
- `scripts/verify-header-countdown.mjs`
- `scripts/verify-responsive-height.mjs`
- `scripts/verify-split-task.mjs`
- `scripts/verify-storage-driver.mjs`
- `scripts/verify-sync-modal-layout.mjs`
- `scripts/verify-sync-modal-sanitization.mjs`
- `scripts/verify-unassign-drag.mjs`
- `scripts/verify-workspace-api.mjs`
- `scripts/verify-workspace-atomic-detection.mjs`
- `scripts/capture-tabs-screenshot.mjs`
- `scripts/screenshot-sync-modal.mjs`
- `scripts/take-screenshot.mjs`
- `scripts/setup-planning-files.cjs`
- `scripts/update-all-planning.mjs`
- `scripts/write-planning.mjs`

---

## ⚡ Recommended Safe Cleanup Commands

If you would like to tidy up the workspace root and `scripts/` folder, here are the exact commands:

### Step 1: Remove Redundant Data Duplicates in Workspace Root
```powershell
# These files duplicate active data in .tasks/ or workspace_data/:
Remove-Item -Force -ErrorAction SilentlyContinue `
  "archive.md", `
  "events.json", `
  "quicklinks.json", `
  "sprint.json", `
  "webhook.json", `
  "dummy_data.md", `
  "bun.lock", `
  "run.bat", `
  "station-hub.log", `
  "firebase-applet-config.json", `
  "metadata.json"
```

### Step 2: Remove Obsolete Legacy MCP Script
```powershell
# unimind-mcp.mjs is replaced by station-hub-mcp.mjs
Remove-Item -Force -ErrorAction SilentlyContinue "scripts/unimind-mcp.mjs", "scripts/test-parser.mjs"
```

### Step 3: Archive or Remove One-Off Dev Verification & Screenshot Scripts (Optional)
```powershell
# If you no longer need past test/screenshot runners:
Remove-Item -Force -ErrorAction SilentlyContinue `
  "scripts/verify-*.mjs", `
  "scripts/*screenshot*.mjs", `
  "scripts/*planning*.mjs", `
  "scripts/setup-planning-files.cjs"
```

---

## 🔄 Multi-Workspace Portability Recap

1. **Target Workspaces**:
   - Any folder on your machine can be connected as a workspace.
   - External workspaces receive a strictly contained `.tasks/` directory (`.tasks/kanban.md`, `.tasks/sprint.json`, `.tasks/events.json`, `.tasks/quicklinks.json`, `.tasks/start.bat`).
   - External workspace root folders remain clean.
2. **Re-linking Launchers**:
   - If Station Hub is moved, clicking **[Overwrite .tasks/start.bat]** in the Workspace Switcher or running `python station-hub.py update-launchers` updates all launchers to point to the new engine path.
3. **Copying Agent Workflows**:
   - Clicking **[Copy Agent Workflows]** in the Workspace Switcher or running `python station-hub.py copy-agents --dir "<path>"` copies `AGENTS.md`, `AI_WORKFLOW.md`, `team.md`, and `.agent/` directly to that workspace.

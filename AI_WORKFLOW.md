# 🤖 Guidelines for AI Assistants

This file contains general guidelines for all AI assistants (Claude, ChatGPT, Copilot, Gemini, etc.) using this Markdown task management system within the Unimind ecosystem.

> **Location**: All workspace state lives in the `.tasks/` directory of the active workspace:
> - `.tasks/kanban.md` — Primary live board state (auto-synced with the UI)
> - `.tasks/sprint.json` — Sprint burndown & velocity tracking schema
> - `.tasks/archive.md` — Soft-deleted and archived cards (Trello-style archive)
> - `.tasks/quicklinks.json` — External tool bookmarks & destinations
> - `.tasks/events.json` — Weekly timeblock routines & life station schedules

---

## 🤝 Workspace Collaboration, Scratchpad & Assignment Protocol

Station Hub serves as our **collaborative workspace scratchpad** where human leads and AI agents plan, deliberate, and execute together.

### 1. Vision & Mission Alignment
- **Everything we do serves the workspace mission.**
- Before creating or starting work on any task card, verify that it directly aligns with the workspace Vision, Mission, and SMART Objectives (found in the `smart-objective` column and `WORKSPACE_ARCHITECTURE.md`).
- If a task diverges or is ambiguous, clarify or flag it under `**Problem Solving Analysis**:` before proceeding.

### 2. Strict Task Ownership & Assignment
- **Agents work ONLY on task cards assigned to them.**
- Every active task card must have an explicit assignment: `**Assigned**: @agent-name` (e.g. `@architect`, `@focus-coach`, `@qa-specialist`, `@system-agent`).
- **Never touch, modify, or move tasks assigned to other agents** without explicit delegation or user instruction.
- If a card is unassigned and you need to work on it, assign it to yourself first: `**Assigned**: @your-agent-name`.

### 3. Task Creation & Team Delegation
- Any agent can add new tasks to `.tasks/kanban.md`.
- When creating a task for yourself, set `**Assigned**: @your-agent-name`.
- When creating work for teammates or sub-agents, tag them directly using the `@` handle: `**Assigned**: @architect, @qa-specialist`.
- Use the card description and `**Subtasks**:` as a clear brief for the assigned agent.

---

## 📋 Strict Task Format

### Mandatory Template

```markdown
### TASK-XXX | Task title

**Status**: <column-id>
**Type**: task
**Station**: 1.0 Lifestyle & Career
**Bursts**: 1.0 | **BurstsSpent**: 0
**Time**: HH:MM - HH:MM | **Recurrence**: Mon, Wed, Fri
**Priority**: [Value] | **Category**: [Value]
**Due**: YYYY-MM-DD
**Assigned**: @user1, @user2
**ExternalLink**: https://example.com
**Tags**: #tag1 #tag2 #tag3
**Created**: YYYY-MM-DD | **Started**: YYYY-MM-DD | **Finished**: YYYY-MM-DD  ← agent context only, not parsed by UI

Free text description. **NO `##` or `###` headings allowed**.

**Subtasks**:
- [ ] First subtask
- [x] Completed subtask

**Problem Solving Analysis**:
- **IS / IS NOT**: [what it is] vs [what it is not]
- **Root Cause (6M: [category])**: [root cause]
- **Countermeasure**: [action]
- **Decision**: [decision]
- **Lessons Learned**: [lessons]

**Notes**:
Additional notes with subsections `**Title**:`.

**Result**:
What was done.

**Modified files**:
- file.js (lines 42-58)
```

### Fields

**REQUIRED (parsed by UI)**: `### TASK-XXX |`, `**Status**:` (column id), `**Type**: task|note`

**UI-PARSED OPTIONAL**: `**Station**:`, `**Bursts**:`, `**BurstsSpent**:`, `**Time**: HH:MM - HH:MM`, `**Recurrence**: Mon, Tue...`, `**Priority**:`, `**Category**:`, `**Due**:`, `**Assigned**:`, `**ExternalLink**:`, `**Tags**:`, Description, `**Subtasks**:`, `**Problem Solving Analysis**:`, `**Notes**:`

**AGENT CONTEXT ONLY (written but not parsed by UI)**: `**Created**:`, `**Started**:`, `**Finished**:` — useful for agents tracking task timelines, but the app does not display them

### Column IDs (16 Board Columns)
- `about-workspace` (💡 About Workspace)
- `workspace-tools` (💼 Workspace Tools)
- `smart-objective` (🎯 SMART Objective)
- `milestones` (📍 Milestones)
- `backlog` (📋 Backlog)
- `sprint` (🗓️ Sprint)
- `routines` (📥 Routines)
- `to-do` (📝 To Do)
- `on-hold` (📁 On Hold)
- `in-progress` (🚀 In Progress)
- `under-review` (🔍 Under Review)
- `done` (✅ Done)
- `cancelled` (🗑️ Cancelled)
- `reached-objectives-milestones` (🏆 Reached O/M)
- `surrendered-milestones-objectives` (🏴 Surrendered O/M)
- `report` (🧑🎓 O/M Reports)

### ❌ FORBIDDEN

- `## Title` or `### Title` inside a task
- `**Subtasks**` or `**Notes**` without `:`

**Why?** All tasks live in a single `## Tasks` section in `.tasks/kanban.md`, so a stray `##`/`###`
heading inside a task can break parsing. Keep notes/description heading-free.

---

## 🔄 Workflow

> **V2 — status is a field, not a position.** A task's column is its `**Status**:`
> value, not the section it sits in. All tasks live in a single `## Tasks` section in `.tasks/kanban.md`,
> and a task's position within the file = its order within its column.
> **To move a task between columns, edit its one `**Status**:` line — never cut and
> re-paste the whole block.** (Cheap: ~1 line instead of moving 20+.)

### 1. New request
1. Add the task to the `## Tasks` section of `.tasks/kanban.md`
2. Set `**Status**:` to the target column id (e.g. `to-do` or `backlog` or `sprint`)
3. Unique ID (TASK-XXX) auto-incremented; break into subtasks if needed

### 2. Start work
1. Edit one line: `**Status**: to-do` → `**Status**: in-progress`
2. Add `**Started**: YYYY-MM-DD`
3. Check off subtasks progressively

### 3. Finish work
1. Edit one line: `**Status**: in-progress` → `**Status**: done`
2. Add `**Finished**: YYYY-MM-DD`
3. Document in `**Notes**:`:
   - `**Result**:` - What was done
   - `**Modified files**:` - List with lines
   - `**Technical decisions**:` - Choices made
   - `**Tests performed**:` - Validated tests

### 4. Archiving

**⚠️ Tasks are NOT archived immediately!**

- Completed tasks remain in "✅ Done"
- **Only on user request** → move to `archive.md` section `## ✅ Archives`
- **Never archive directly at the end of work**

---

## ⚡ Token-economical operations (for AI)

The board is **one `## Tasks` section**; each task carries its own `**Status**:`.
There is **no stored index** — rebuild it on the fly with `grep`, and read/edit a
**single task** instead of loading the whole file.

```bash
# Board overview (id + status) — rebuilds the "index" on demand, very cheap
grep -nE "^### TASK-|^\*\*Status\*\*:" kanban.md

# Select one task by id → its line number
grep -n "^### TASK-042 " kanban.md

# Read just that task (its header up to the next header)
sed -n '/^### TASK-042 /,/^### TASK-/p' kanban.md

# MOVE a task between columns = edit ONE line (the block never moves):
#   **Status**: todo   →   **Status**: in-progress

# Next task in a column = first block with that status (file order = column order)
grep -n "^\*\*Status\*\*: in-progress" kanban.md | head -1

# List a column, already in order
grep -n "^\*\*Status\*\*: todo" kanban.md

# Search
grep -n "\*\*Priority\*\*: High" kanban.md     # by priority
grep -n "\*\*Tags\*\*:.*#bug" kanban.md          # by tag
```

**Rule of thumb:** a targeted `grep` + a one-line `Edit` beats reading/rewriting the
whole file. Moving a task is a single `**Status**:` edit — do **not** move the block.

---

## 📝 Examples

### Simple Task

```markdown
### TASK-001 | Fix login bug

**Priority**: Critical | **Category**: Backend | **Assigned**: @bob
**Created**: 2025-01-20 | **Due**: 2025-01-21
**Tags**: #bug #urgent

Users cannot log in. Error 500 in logs.

**Notes**:
Check Redis, related to yesterday's deployment.
```

### Complete Task

```markdown
### TASK-042 | Notification system

**Priority**: High | **Category**: Backend | **Assigned**: @alice
**Created**: 2025-01-15 | **Started**: 2025-01-18 | **Finished**: 2025-01-22
**Tags**: #feature

Real-time notifications with WebSockets.

**Subtasks**:
- [x] Setup WebSocket server
- [x] REST API
- [x] Email sending
- [x] Notifications UI
- [x] E2E tests

**Notes**:

**Result**:
✅ Functional system with WebSocket, REST API and emails.

**Modified files**:
- src/websocket/server.js (lines 1-150)
- src/api/notifications.js (lines 20-85)

**Technical decisions**:
- Socket.io for WebSockets
- SendGrid for emails
- 30-day history in MongoDB

**Tests performed**:
- ✅ 100 simultaneous connections
- ✅ Auto-reconnection
- ✅ Emails < 2s
```

---

## 🎯 Golden Rules

### ✅ ALWAYS
1. Verify task alignment with workspace vision & mission
2. Work ONLY on tasks assigned to you (`**Assigned**: @agent-name`)
3. Create task BEFORE coding, assigning to yourself or teammates
4. Strict format (no `##` in tasks)
5. Break down if complex
6. Real-time progress (check off subtasks as you work)
7. Document result in `**Notes**:`
8. Reference tasks in commits (`TASK-XXX`)
9. Leave in "Done" (archive only on user request or via Archive modal)

### ❌ NEVER
1. Touch, modify, or execute tasks assigned to other agents without delegation
2. Code without creating a task
3. Create tasks that diverge from the workspace vision & mission
4. `## Title` in a task (breaks markdown parser)
5. Forget to check off subtasks
6. Archive immediately upon completion (must stay in "Done")
7. Forget to document the result

---

## 📦 File Structure

### .tasks/kanban.md

**⚠️ ID comment format**: `<!-- Config: Last Task ID: XXX -->` (auto-incremented by application)

```markdown
# The Lifestyle & Career Optimization Station

<!-- Config: Last Task ID: 42 -->
<!-- Format: v2 -->

## ⚙️ Configuration

**Columns**: 💡 About Workspace (about-workspace) | 💼 Workspace Tools (workspace-tools) | 🎯 SMART Objective (smart-objective) | 📍 Milestones (milestones) | 📋 Backlog (backlog) | 🗓️ Sprint (sprint) | 📥 Routines (routines) | 📝 To Do (to-do) | 📁 On Hold (on-hold) | 🚀 In Progress (in-progress) | 🔍 Under Review (under-review) | ✅ Done (done) | 🗑️ Cancelled (cancelled) | 🏆 Reached O/M (reached-objectives-milestones) | 🏴 Surrendered O/M (surrendered-milestones-objectives) | 🧑🎓 O/M Reports (report)

**Categories**: Career, Health, Relationships, Household, Community, Tools, System
**Users**: @user (Human Lead), @architect, @focus-coach, @calendar-agent, @qa-specialist
**Priorities**: 🔴 Critical | 🟠 High | 🟡 Medium | 🟢 Low
**Tags**: #urgent #routine #habit #health #deepwork #burndown #milestone #career #optimization #bug #feature #docs

---

## Tasks

### TASK-001 | Title
**Status**: to-do
**Station**: 1.0 Lifestyle & Career
**Bursts**: 1.0 | **BurstsSpent**: 0
[...]

### TASK-003 | Completed task
**Status**: done
**Station**: 1.0 Lifestyle & Career
**Bursts**: 2.0 | **BurstsSpent**: 2.0
[...]
```

> **Columns** require the `(id)` suffix — the `id` is what each task's `**Status**:`
> points to. All tasks live in the single `## Tasks` section; the column is read from
> `**Status**:`, and order within the file = order within the column.

> **⚠️ Configuration section is auto-generated.** The `## ⚙️ Configuration` header is
> written by the UI on every save. Columns, categories, users, and priorities are
> hardcoded in `src/data/initialData.ts`. Agent edits to the Configuration section will
> be overwritten on the next auto-save. **Only edit content inside `## Tasks`.**

> **⚠️ Dual-write.** Every save writes identical content to **both** `.tasks/kanban.md`
> and `./kanban.md` (workspace root). The `.tasks/` copy is canonical — agents should
> always read/write `.tasks/kanban.md`. The root copy is a convenience backup.

### .tasks/archive.md

Stores soft-deleted and archived cards (Trello-style archive). 

> **Important**: Completed tasks remain in "✅ Done" (or "🏆 Reached O/M") on the active Kanban board so sprint accomplishments remain visible. Only tasks explicitly archived (via the card context menu, Archive modal, or `station_hub_archive_task` MCP tool) are transferred here. When tasks are archived or restored in the UI, `archive.md` is automatically synced to disk.

```markdown
# The Lifestyle & Career Optimization Station — Archive
<!-- Format: v2 -->

> Archived tasks from Station Hub
> Format: v2

## ✅ Archives

### TASK-001 | Archived task title
**Status**: done **Type**: task **Station**: 1.0 Lifestyle & Career **Bursts**: 1.0 | **BurstsSpent**: 1.0 **Priority**: Medium
**Tags**: #archive #feature
**Archived**: 2026-09-13T21:40:00.000Z

Task description, subtasks, and notes.
```

### .tasks/sprint.json

The canonical sprint tracking schema (formerly referenced as `burndown.json` in early UI mocks). Tracks active sprint cycles, burndown points (planned vs. spent), daily focus logs, and Lean Six Sigma issue analysis for the active workspace. Auto-scaffolded from `workspace_data/burndown.json` if missing. Live-synced to disk on every sprint update.

### .tasks/quicklinks.json

Stores external workspace tool bookmarks (Google Calendar, Cal.com, Trello, Huly, Odoo, ERPNext, Ecomach Docs, etc.) with `id`, `label`, `url`, `icon`, `tags`, and `color`. Rendered in the top quicklinks bar of Station Hub.

### .tasks/events.json

Stores recurring weekly timeblocks and schedule routines across all Life Stations with start/end times, day-of-week recurrence arrays, station affiliations, and description notes.

### Live Sync Mechanism

The React UI syncs with `.tasks/kanban.md` automatically:

- **UI → Disk (auto-save):** Every change auto-saves with a 1.5s debounce. A write-guard flag prevents read conflicts during writes.
- **Disk → UI (live polling):** Every 2.5 seconds (and on window focus), the UI reads `.tasks/kanban.md` via the Vite API. If the content has changed (e.g. an agent edited it), the UI re-parses and updates the board. No page refresh needed.
- **Vite dev server required:** The polling works through `GET /api/workspace/kanban` served by the Vite dev server middleware. If the dev server is not running, the File System Access API fallback (Chrome/Edge only) is used instead.

For the full architecture details, see `WORKSPACE_ARCHITECTURE.md`.

---

## 🔧 User Commands

```bash
# Planning
"Plan [feature]"
"Create roadmap for 3 months"

# Execution
"Do TASK-XXX"
"Continue TASK-XXX"

# Tracking
"Where are we?"
"Weekly status"

# Modifications
"Break down TASK-XXX"
"Add subtask to TASK-XXX"

# Search
"Search in archives: [keyword]"

# Maintenance
"Archive completed tasks"
```

---

## 📘 Git Integration

```bash
# Commits with reference
git commit -m "feat: Add feature (TASK-042 - 3/5)"
git commit -m "fix: Bug fix (TASK-001)"

# Branches
git checkout -b feature/TASK-042-notifications
```

---

### Minimal Template for AI Configuration File

```markdown
# 🤖 Instructions for [AI NAME]

## 📋 Task Management System

**Every action = One documented task in kanban.md**

## 📚 Complete Documentation

**⚠️ READ IMMEDIATELY**: `AI_WORKFLOW.md`

This file contains everything: format, workflow, commands, examples.

## ⚙️ Critical Rule #1

**NO `##` or `###` headings inside a task**
- Use `**Subtasks**:` and `**Notes**:` with colons
- Subsections: `**Result**:`, `**Modified files**:`

**Why?** The HTML parser does not recognize `##` inside tasks.

---

**Read `AI_WORKFLOW.md` now.**
```

---

## 🎓 First Use

### Initialization

On your first interaction with the AI:

```
"Read AI_WORKFLOW.md and use the task system"
```

The AI will automatically:
1. Read `AI_WORKFLOW.md`
2. Understand the complete format and workflow
3. Be ready to manage tasks according to defined rules

### Usage Examples

**Create a task:**
```
"Plan adding a real-time notification system"
```

**Work on a task:**
```
"Do TASK-007"
```

**Status update:**
```
"Where are we?"
```

**Archive:**
```
"Archive completed tasks"
```

---

**This guide ensures complete transparency and traceability of AI work.**

---

## 🚉 Station Hub Integration (MCP, CLI & Direct Files)

Station Hub is the core workspace application. Agents have 3 methods to interact with the workspace, designed with a complete fallback hierarchy:

### Tier 1: Station Hub MCP Server (`station-hub-mcp`)
Add the server configuration from `scripts/station-hub-mcp.mjs` to your agent platform.

| Tool | Purpose |
|---|---|
| `station_hub_list_tasks` | List Kanban cards with filters (`status`, `station`, `priority`, `tag`) |
| `station_hub_get_task` | Get full card details by ID (`"TASK-001"`) |
| `station_hub_create_task` | Create a new task or note card with bursts, station, due, tags |
| `station_hub_update_task` | Move columns, toggle subtasks, update spent bursts, append notes |
| `station_hub_archive_task` | Safely move completed cards to `.tasks/archive.md` |
| `station_hub_get_upcoming_events` | Check scheduled routines and timeblocks in the next N hours |
| `station_hub_get_active_event` | Check what timeblock or routine is running right now |
| `station_hub_list_events` | List recurring events filtered by Life Station |
| `station_hub_list_quicklinks` | List all bookmarked external tool URLs and icons |
| `station_hub_search_quicklinks` | Search quicklinks by tag (`#calendar`, `#tasks`, `#erp`) or query |
| `station_hub_add_quicklink` | Add or update a quicklink bookmark with tags |
| `station_hub_send_notification` | Dispatch an alert or webhook notification |

### Tier 2: Deterministic CLI Scripts (Fallback)
When MCP is unavailable or for fast scripting from the terminal:

```bash
# Quicklinks
node scripts/station-hub.mjs list
node scripts/station-hub.mjs search --tag calendar
node scripts/station-hub.mjs search --query "notion"
node scripts/station-hub.mjs get trello
node scripts/station-hub.mjs tags
node scripts/station-hub.mjs add --label "GitHub" --url "https://github.com/..." --tags "code,git"

# Events & Calendar Routines
node scripts/events.mjs now
node scripts/events.mjs today
node scripts/events.mjs upcoming --hours 24
node scripts/events.mjs upcoming --hours 2
node scripts/events.mjs list --station "Physical Health"
```

### Tier 3: Direct File Operations (Tertiary Fallback)
Directly edit `.tasks/kanban.md`, `.tasks/events.json`, `.tasks/quicklinks.json`, or `.tasks/sprint.json`. Changes auto-sync to the human's browser within **2.5 seconds**.

Refer to skill `@station-hub` for full details.

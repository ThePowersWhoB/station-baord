# Station Hub — Workspace Architecture Guide

> **Audience:** Junior developers, AI agents, and anyone onboarding to the Station Hub workspace optimization system.
>
> **Purpose:** Explain how the local workspace file system works, how data flows between the Station Hub React UI and `.tasks/` files on disk, how the workspace is completely portable to any directory, and how humans and AI agents collaborate through shared files, MCP, and CLI tools.

---

## How It Works in One Paragraph

**Station Hub** is a local-first workspace optimization dashboard (featuring a 16-column Kanban board, timeblock calendar & routines manager, sprint velocity burndown tracker, and tool quicklinks bar). All workspace data is stored as **plain markdown and JSON files inside a `.tasks/` folder** on the local filesystem. When the Vite dev server is running, a built-in API middleware reads and writes these files directly using Node.js `fs`. The browser UI auto-saves every change to disk (1.5s debounce) and polls the disk every 2.5 seconds to pick up external edits. This means an AI agent can edit `.tasks/kanban.md`, call the Station Hub MCP server, or run CLI scripts — and the UI reflects every change live within seconds without a page refresh.

---

## 📁 The Core State Files in `.tasks/`

All workspace state lives inside `.tasks/` at the workspace root:

| File | What It Stores | Format | Auto-Scaffold Source |
|---|---|---|---|
| `.tasks/kanban.md` | All active task cards (the 16-column board state) | Markdown v2 | `workspace_data/kanban.md` |
| `.tasks/archive.md` | Completed tasks moved out of the active board | Markdown v2 | Auto-generated on first archive |
| `.tasks/sprint.json` | Sprint burndown velocity, daily burst logs, surrender logs | JSON | `workspace_data/burndown.json` |
| `.tasks/quicklinks.json` | External tool bookmarks (Google Calendar, Cal.com, Trello, Huly, Odoo, ERPNext, etc.) | JSON | `workspace_data/quicklinks.json` |
| `.tasks/events.json` | Weekly schedule routines & timeblocks across all Life Stations | JSON | `workspace_data/events.json` |
| `.tasks/scripts.json` | Customizable script buttons, runners, execution modes & command triggers | JSON | Auto-generated on first run / `scripts.json` |
| `.tasks/webhook.json` | Universal webhook configuration, outbound event toggles & payload settings | JSON | Auto-generated on first save |

The `.tasks/` directory is the canonical source of truth for all workspace state. Mirror copies of `kanban.md`, `events.json`, `quicklinks.json`, and `sprint.json` may also exist at the workspace root as backup copies.

---

## Data Flow: How Changes Move Between UI and Disk

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (React UI)                       │
│                                                                 │
│   User edits board/links/events ──► React state updates         │
│                                           │ (1.5s debounce)     │
│                                           ▼ auto-save           │
│   Poll every 2.5s ◄── compare content ────┘                     │
│   + on window focus    if changed → set state                   │
└────────────────────────────────┬────────────────────┬───────────┘
                                 │  fetch()           │ fetch()
                                 ▼                    ▼
┌─────────────────────────────────────────────────────────────────┐
│              VITE DEV SERVER (Node.js middleware)                │
│                                                                 │
│   GET/POST /api/workspace/kanban       ──► .tasks/kanban.md     │
│   GET/POST /api/workspace/quicklinks   ──► .tasks/quicklinks.json│
│   GET/POST /api/workspace/events       ──► .tasks/events.json   │
│   GET/POST /api/workspace/burndown     ──► .tasks/sprint.json   │
│   GET      /api/workspace/burndown-files► list sprint*.json     │
│   GET/POST /api/workspace/archive      ──► .tasks/archive.md    │
│   GET/POST /api/workspace/scripts      ──► .tasks/scripts.json  │
│   POST     /api/workspace/run-script   ──► executes PS/CMD/PY   │
│   POST     /api/workspace/copy-agent-files► copies AGENTS/WF    │
│   GET/POST /api/workspace/webhook      ──► .tasks/webhook.json  │
│   POST     /api/workspace/webhook/inbound► creates/updates tasks│
│   GET/POST /api/workspace/info|set|browse ► workspace switching │
└──────────────────────────────────┬──────────────────────────────┘
                                   │  fs.readFileSync /
                                   │  fs.writeFileSync
                                   ▼
┌─────────────────────────────────────────────────────────────────┐
│                     LOCAL FILESYSTEM                             │
│                                                                 │
│   workspace-root/                                               │
│   ├── AGENTS.md            ◄── agent operating rules & startup  │
│   ├── AI_WORKFLOW.md       ◄── task formats, columns & CLI docs │
│   ├── .tasks/                                                   │
│   │   ├── kanban.md        ◄── canonical board state            │
│   │   ├── archive.md       ◄── archived completed tasks         │
│   │   ├── sprint.json      ◄── burndown tracking                │
│   │   ├── quicklinks.json  ◄── external tool quicklink bookmarks│
│   │   ├── events.json      ◄── calendar routines & timeblocks   │
│   │   ├── scripts.json     ◄── custom script triggers & runners │
│   │   ├── webhook.json     ◄── universal webhook config & URL   │
│   │   └── start.bat        ◄── 1-click workspace engine launcher│
│   ├── kanban.md            ◄── mirror copy (backup)             │
│   └── .workspace_active.json ◄── tracks active workspace path   │
└─────────────────────────────────────────────────────────────────┘
```

### The Three Key Mechanisms

**1. Boot Load (on app startup)**
- App calls `GET /api/workspace/info` to detect the active workspace path
- Loads `GET /api/workspace/kanban` → parses `.tasks/kanban.md` into `CardItem[]` state
- Loads `GET /api/workspace/burndown` → populates `sprint.json` velocity curves
- Loads `GET /api/workspace/quicklinks` → populates `.tasks/quicklinks.json` bookmarks bar
- Loads `GET /api/workspace/events` → populates `.tasks/events.json` calendar routines

**2. Auto-Save (UI → Disk)**
- Every time `tasks`, `burndown`, `quicklinks`, or `events` state changes in React, a 1500ms debounce timer triggers
- Markdown is generated and POSTed to `/api/workspace/kanban` (dual-written to `.tasks/kanban.md` and `./kanban.md`)
- JSON updates are POSTed to `/api/workspace/burndown`, `/api/workspace/quicklinks`, and `/api/workspace/events`
- A write-guard flag (`isWritingRef`) prevents the poller from reading stale mid-write data

**3. Live Polling (Disk → UI)**
- A `setInterval` runs every 2500ms (plus immediately on `window.focus`)
- Calls `/api/workspace/kanban`, `/api/workspace/quicklinks`, and `/api/workspace/events`
- Compares raw string hashes against memory refs (`lastLoaded...Ref`)
- If content differs (e.g. an AI agent or CLI script edited the files on disk), React state auto-updates live
- **No browser refresh required!** Changes from AI agents appear on screen within 2.5 seconds.

---

## How AI Agents Collaborate With Humans

This is the core collaboration pattern:

```
┌──────────────┐         .tasks/kanban.md          ┌──────────────┐
│              │  ◄──── reads/writes (grep/sed) ──► │              │
│   AI Agent   │                                    │   Human via  │
│  (terminal)  │         shared filesystem          │   Browser UI │
│              │  ◄──── both edit the same file ──► │              │
└──────────────┘                                    └──────────────┘
```

### What the Agent Does

An AI agent working in the terminal can:

1. **Read the board state** — `cat .tasks/kanban.md` or use token-efficient grep:
   ```bash
   # Board overview: task IDs + statuses
   grep -nE "^### TASK-|^\*\*Status\*\*:" .tasks/kanban.md

   # Read one specific task
   sed -n '/^### TASK-042 /,/^### TASK-/p' .tasks/kanban.md

   # List all in-progress tasks
   grep -n "^\*\*Status\*\*: in-progress" .tasks/kanban.md
   ```

2. **Move a task between columns** — edit ONE line:
   ```bash
   # Change Status from to-do to in-progress
   sed -i 's/^\*\*Status\*\*: to-do$/\*\*Status\*\*: in-progress/' .tasks/kanban.md
   ```

3. **Create a new task** — append a task block to the `## Tasks` section

4. **Update subtasks** — check off completed items: `- [ ]` → `- [x]`

5. **Add notes** — append to the `**Notes**:` section of a task

The UI will pick up these changes within 2.5 seconds.

### What the Human Does

The human works in the browser UI — dragging cards, editing fields, checking off subtasks. Every change auto-saves to `.tasks/kanban.md` within 1.5 seconds.

### Conflict Prevention

The system uses a simple **last-write-wins** model with these safeguards:
- The `isWritingRef` flag prevents the poller from reading during a write
- The poller compares raw content strings — it only updates React state if the file actually changed
- The auto-save skips if the current state matches what was last saved (no redundant writes)

> **Important:** There is no merge algorithm. If the human and agent edit the same task at the exact same moment, one edit will overwrite the other. In practice this rarely happens because the polling cycle is fast (2.5s) and edits are small.

---

## 📦 Station Hub Portability: The Minimal Setup

One of the most powerful design qualities of Station Hub is that **it is 100% portable to any workspace or repository**.

To turn **any** project directory into an active, collaborative Station Hub environment, you only need **two documentation files and one folder**:

```
my-target-project/
├── AGENTS.md             ◄── Agent soul, startup sequence, life stations & rules
├── AI_WORKFLOW.md        ◄── Task format specs, 16 column IDs & CLI reference
└── .tasks/               ◄── The local workspace database
    ├── kanban.md         ◄── Active board tasks
    ├── sprint.json       ◄── Sprint velocity & burndown tracking
    ├── quicklinks.json   ◄── Bookmarked tool URLs & tags
    ├── events.json       ◄── Daily timeblocks & routines
    └── archive.md        ◄── Archived tasks ledger
```

### Can We Create the `.tasks/` Folder in Any Workspace We Point To?

**Yes, absolutely!** 

Station Hub supports seamless cross-workspace mobility through two automated mechanisms:

1. **Automatic Scaffolding on Directory Selection:**
   When you point Station Hub to any directory on your computer (via the UI workspace switcher or `window.showDirectoryPicker()`):
   - The backend `ensureTasksDir(targetPath)` (in `vite.config.ts`) checks if `.tasks/` exists.
   - If missing, it creates `.tasks/` automatically.
   - It automatically seeds starter templates from `workspace_data/`:
     - `workspace_data/kanban.md` → `.tasks/kanban.md`
     - `workspace_data/burndown.json` → `.tasks/sprint.json`
     - `workspace_data/events.json` → `.tasks/events.json`
     - `workspace_data/quicklinks.json` → `.tasks/quicklinks.json`
   - It also writes `./kanban.md` to the root of that workspace as a convenience mirror.

2. **Zero-Lockin Agent Autonomy:**
   Once `.tasks/`, `AGENTS.md`, and `AI_WORKFLOW.md` exist in that directory:
   - Any AI agent (Claude, Cursor, Antigravity, OpenCode) entering that workspace reads `AGENTS.md` and `AI_WORKFLOW.md`.
   - The agent immediately knows the exact column IDs, the V2 status-field format, and how to operate safely.
   - The agent can work purely offline or via the terminal using the 3-tier fallback model.

---

## 🛡️ The 3-Tier Agent Interaction Protocol

Agents interacting with Station Hub have 3 flexible interaction tiers with automatic fallback:

```
┌────────────────────────────────────────────────────────────────────────┐
│  Tier 1 (Primary): Station Hub MCP Server (`station-hub-mcp`)           │
│  - 12 tools prefixed `station_hub_*` for tasks, events & quicklinks     │
│  - Run via: `node scripts/station-hub-mcp.mjs`                         │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ (if MCP unavailable)
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│  Tier 2 (Secondary / Fallback): Deterministic CLI Scripts              │
│  - `node scripts/station-hub.mjs [list|search|get|add|tags|remove]`     │
│  - `node scripts/events.mjs [now|today|upcoming|list]`                 │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ (if shell/scripting restricted)
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│  Tier 3 (Tertiary / Direct Fallback): Direct Local `.tasks/` Edits     │
│  - Surgical grep / sed / replace_file_content directly on .tasks/       │
│  - Edits sync to the user's browser in 2.5 seconds                     │
└────────────────────────────────────────────────────────────────────────┘
```

Load skill `@station-hub` whenever an agent needs the complete guide, tag taxonomy, and tool arguments.

---

## The kanban.md Format (v2)

This is the exact format that the app's parser understands. The parser is in `src/utils/fileSync.ts` → `parseKanbanMarkdown()`.

### File Structure

```markdown
# Board Title

<!-- Config: Last Task ID: 42 -->
<!-- Format: v2 -->

## ⚙️ Configuration

**Columns**: 💡 About Workspace (about-workspace) | 💼 Workspace Tools (workspace-tools) | ...
**Categories**: Career, Health, Relationships, ...
**Users**: @bonga (Human Lead), @architect, ...
**Priorities**: 🔴 Critical | 🟠 High | 🟡 Medium | 🟢 Low
**Tags**: #urgent #routine #habit ...

---

## Tasks

### TASK-001 | Task title here
**Status**: to-do
**Type**: task
**Station**: 1.0 Lifestyle & Career
**Bursts**: 1.0 | **BurstsSpent**: 0
**Priority**: Medium | **Category**: General
**Due**: 2025-06-15
**Assigned**: @bonga
**Tags**: #feature #deepwork

Free text description goes here.

**Subtasks**:
- [ ] First subtask
- [x] Completed subtask

**Notes**:
Additional notes here.
```

### Task Header Format

```
### TASK-XXX | Title text
```

The parser regex is: `^###\s+(TASK-\d+)\s*\|\s*(.+)$`

- Must start with `### ` (three hashes + space)
- Then `TASK-` followed by digits
- Then ` | ` (pipe separator)
- Then the title

### Fields the Parser Actually Extracts

| Field | Format | Required | Example |
|---|---|---|---|
| `**Status**:` | column-id | Yes | `**Status**: in-progress` |
| `**Type**:` | `task` or `note` | No (defaults to `task`) | `**Type**: note` |
| `**Station**:` | station name | No | `**Station**: 1.0 Lifestyle & Career` |
| `**Bursts**:` | number | No (defaults to 1.0) | `**Bursts**: 2.0` |
| `**BurstsSpent**:` | number | No (defaults to 0) | `**BurstsSpent**: 1.0` |
| `**Time**:` | `HH:MM - HH:MM` | No | `**Time**: 09:00 - 09:45` |
| `**Recurrence**:` | day list | No | `**Recurrence**: Mon, Wed, Fri` |
| `**Priority**:` | text | No | `**Priority**: High` |
| `**Category**:` | text | No | `**Category**: Health` |
| `**Due**:` | `YYYY-MM-DD` | No | `**Due**: 2025-06-15` |
| `**Assigned**:` | @mentions | No | `**Assigned**: @bonga, @architect` |
| `**ExternalLink**:` | URL | No | `**ExternalLink**: https://...` |
| `**Tags**:` | #hashtags | No | `**Tags**: #bug #urgent` |
| `**Subtasks**:` | checklist | No | `- [x] Done` / `- [ ] Todo` |
| `**Problem Solving Analysis**:` | LSS format | No | (see AI_WORKFLOW.md) |
| `**Notes**:` | free text | No | Anything after this label |

### Valid Column IDs (16 Columns)

| ID | Display Name | Category |
|---|---|---|
| `about-workspace` | 💡 About Workspace | Reference |
| `workspace-tools` | 💼 Workspace Tools | Reference |
| `smart-objective` | 🎯 SMART Objective | Planning |
| `milestones` | 📍 Milestones | Planning |
| `backlog` | 📋 Backlog | Planning |
| `sprint` | 🗓️ Sprint | Planning |
| `routines` | 📥 Routines | Execution |
| `to-do` | 📝 To Do | Execution |
| `on-hold` | 📁 On Hold | Execution |
| `in-progress` | 🚀 In Progress | Execution |
| `under-review` | 🔍 Under Review | Completion |
| `done` | ✅ Done | Completion |
| `cancelled` | 🗑️ Cancelled | Completion |
| `reached-objectives-milestones` | 🏆 Reached O/M | Outcome |
| `surrendered-milestones-objectives` | 🏴 Surrendered O/M | Outcome |
| `report` | 🧑‍🎓 O/M Reports | Outcome |

### Absolute Rules

1. **No `##` or `###` headings inside a task block.** The parser splits tasks on `### TASK-` boundaries — a stray heading will break parsing.
2. Use `**Subtasks**:` and `**Notes**:` with colons, not as headings.
3. Subsections inside a task use `**Bold Label**:` format: `**Result**:`, `**Modified files**:`, `**Technical decisions**:`.

---

## Discrepancies: Docs vs Reality

> These are differences between what `AGENTS.md` / `AI_WORKFLOW.md` describe and what the app actually does. Both agents and humans should be aware of these.

### 1. `**Created**:`, `**Started**:`, `**Finished**:` — Documented but NOT Parsed

`AI_WORKFLOW.md` lists these as part of the task format:
```
**Created**: YYYY-MM-DD | **Started**: YYYY-MM-DD | **Due**: YYYY-MM-DD | **Finished**: YYYY-MM-DD
```

**Reality:** The parser in `fileSync.ts` only extracts `**Due**:`. It does **not** extract `Created`, `Started`, or `Finished`. The generator does **not** write them either.

**Impact:** You can still write these fields in your tasks for human readability and agent reference — they won't break anything. But the UI will not display them. Only `**Due**:` shows up in the card.

**Recommendation:** Keep writing `**Created**:` and `**Started**:` for documentation purposes (agents find them useful for context), but know they're invisible to the UI.

### 2. `**ExternalLink**:` — Supported but NOT Documented

The parser extracts `**ExternalLink**: <url>` and the generator writes it. But neither `AGENTS.md` nor `AI_WORKFLOW.md` mention this field.

**Impact:** You can use it. It works. Cards with an external link show a clickable icon in the UI.

### 3. `**Problem Solving Analysis**:` — Supported but NOT Documented in AGENTS.md

The parser and generator both support this Lean Six Sigma analysis block. `AI_WORKFLOW.md` doesn't mention it, but it's part of the app's card data model.

### 4. `**Time**:` and `**Recurrence**:` — Supported but NOT Documented in AGENTS.md

These are used for scheduling focus bursts at specific times on specific days. The parser extracts both. The format is:
```
**Time**: 09:00 - 09:45 | **Recurrence**: Mon, Wed, Fri
```

### 5. Dual-Write to Root and .tasks/

`AGENTS.md` and `AI_WORKFLOW.md` describe `.tasks/kanban.md` as the file location. The app actually writes to **both** `.tasks/kanban.md` and `./kanban.md` (root). Both contain identical content.

**For agents:** Always read and write `.tasks/kanban.md`. The root copy is a backup.

### 6. The `## Tasks` Section is the Only Parsed Section

The Configuration header (`## ⚙️ Configuration`) is generated by the app but not parsed back — the columns, categories, users, etc. are hardcoded in `src/data/initialData.ts`. If an agent edits the Configuration section, those changes will be overwritten on the next auto-save.

**For agents:** Only edit content inside the `## Tasks` section.

---

## 🔄 Unified Optimization Station System (Single Source of Truth)

Station Hub organizes life and workspace activities around **Optimization Stations** (e.g., Lifestyle & Career, Physical Health, Relationships, Household Operations, etc.). In previous iterations, stations were fragmented: filters hardcoded a static list, calendar managers maintained their own state, and renaming an Optimization Station dropped data silently.

Now, Optimization Stations are an **integrated single source of truth** shared identically across all 4 primary views:
1. **Board View (Kanban)**: Filters cards by station, assigns tasks to stations, and renders station badges.
2. **Timeline / Gantt View**: Groups and color-codes scheduled tasks and timeblocks by station, and responds dynamically to station filters.
3. **Sprint Burndown View**: Visualizes velocity, burndown curves, and sprint task lists segmented by station.
4. **Timeblocks & Routines View (Events Manager)**: Full management of Optimization Station calendars, timeblock routines, recurring schedules, and calendar colors.

### The Cascading Rename & Persistence Engine

When an Optimization Station is added, updated, or deleted in the Timeblocks view:
- **Station Identifiers & Metadata Preservation**: The editing modal (`StationModal.tsx`) retains the station's permanent `id`, `googleCalendarId`, `color`, and `prefix`.
- **Dual-Key Matching on Edit**: `handleUpdateStation(updatedStation, oldStationName)` in `App.tsx` receives both the new station data and the original name. It matches by `id`, exact name, or fuzzy station name (`isStationMatch`).
- **Cascading Name Propagation**:
  - **Events**: All events where `isStationMatch(event.calendarStation, oldName)` have their `calendarStation` and `color` updated immediately.
  - **Tasks**: All Kanban cards where `isStationMatch(card.station, oldName)` have their `card.station` updated.
  - **Active Filters**: If the user or agent had filtered the board or Gantt chart by that station, the filter state (`activeStation`) automatically re-points to the new name so the view does not blank out.
  - **Archived Items**: Both `archivedCards` and `archivedEvents` receive the cascade to keep history searchable.
- **Dynamic Station Filter Chips**: `<StationFilter stations={stations} />` directly accepts the dynamic station array. Adding a new station automatically adds its filter button; deleting a station removes its button; editing a name updates its chip live.

### Key Lesson Learned: The "Rename Equality Trap"
When a component callback like `onUpdateStation(station)` only passes the mutated object, parent state handlers using `s.name === updatedStation.name` will silently drop the update when the user edits the name (such as removing numeric prefixes like `1 ` or `1.1 `). By explicitly passing `(station, editingStation.name)` from `EventsManagerView`, the parent can unambiguously locate the existing entity even when its primary key or name has changed.

---

## ⚡ Focus Burst Pomodoro Engine & Sprint Time Logging

Station Hub implements a high-discipline 45-minute Focus Burst (Pomodoro) system designed to protect flow state and log actual deep work against sprint velocity.

### Column Enforcement Rules
- **Eligible Columns**: Focus bursts can **only** be triggered from tasks in the **"To Do"** (`to-do`) or **"In Progress"** (`in-progress`) columns.
- **Ineligible Columns**: Trigger buttons (such as the quick-start Zap icon and modal Launch Burst button) are hidden on Backlog, Icebox, Surrendered Milestones, Done, etc.
- **Auto-Promotion on Start**: When a user or agent starts a Focus Burst on a card in "To Do", the system automatically moves the card to "In Progress" (`in-progress`), fulfilling the rule: *"Tasks currently in execution during an active 45-minute focus burst."*

### Stop Burst & Countdown Dismissal
Focus bursts can be stopped at any time:
- From the **Global Header Menu Bar**: A dedicated Stop button (`Square` icon) in the countdown timer widget stops the session and dismisses the widget.
- From the **Active Timer Modal**: An explicit "Stop Focus Burst & Save Time" button ends the session.
- **Minimum Time Threshold**: If at least 30 seconds of focus work took place, elapsed time is recorded (`Math.max(1, Math.round(elapsedSeconds / 60))`).

### Sprint Burndown & Card Time Tracking
When a burst is completed or stopped:
1. **Card Level**: `card.burstsSpent` is incremented by the exact burst fraction (`elapsedMins / 45`, rounded to 2 decimals). This persists directly to `.tasks/kanban.md`.
2. **Sprint Burndown Level**: In `.tasks/sprint.json`:
   - `deep_work_minutes` is incremented by the actual minutes.
   - `bursts_completed` is incremented by the burst fraction.
   - `card_logs` records a granular entry:
     ```json
     {
       "card_id": "TASK-003",
       "title": "Build Station Filter Integration",
       "minutes": 45,
       "bursts": 1.0,
       "timestamp": "2026-09-13T01:30:00.000Z"
     }
     ```
3. **Burndown View Sync**: The "Sprint Card Estimates & Actual Spent" table immediately syncs with the updated `burstsSpent`.
4. **Gantt / Timeline View Display**: Each task card and unassigned tray card displays the **Actual Logged Bursts** right beside the **Projected Bursts** (e.g. `1B est | 0.5B act`).

---

## 📅 Date-Driven Timeline & Retrospective Scheduling Engine

The Gantt Timeline View operates on exact calendar dates (`YYYY-MM-DD`) rather than a simple 7-day cyclical loop. This enables **forward focus mapping** into future sprints as well as **retrospective past editing** of completed or missed focus bursts.

### Architectural Mechanics:
1. **Header Date Banner Integration**:
   - The top timeblock banner (`TimeblockBanner.tsx`) continuously displays the current calendar date (e.g. `Sun, Sep 13, 2026`) accompanied by a `<Calendar />` icon between the current time (`Time: [HH:MM]`) and the upcoming routine preview (`Next Scheduled Timeblock at...`).

2. **Date State & Dynamic Week Derivation**:
   - `selectedDate: string` (`YYYY-MM-DD`, defaulting to today in local time) acts as the single anchor for the timeline view.
   - Dynamic week tabs (`getWeekDaysForDate(selectedDate)`) generate exact calendar days for the active week (Monday through Sunday), showing day abbreviations, numeric dates, and short months.
   - The active blue button corresponds directly to the exact calendar date selected (`selectedDate === day.dateStr`).

3. **Week Navigation & Date Jumping**:
   - Includes `<` previous week, `>` next week, and a direct `<input type="date" />` date picker to quickly jump to any past or future date.
   - Contextual indicators display whether the user is in **Today's Execution Timeline**, **⏪ Retrospective Past Editing**, or **⏩ Future Focus Mapping**.

4. **Card Date Binding & Dual Sync**:
   - Tasks scheduled on the timeline are filtered by `c.due === selectedDate` (or `c.startDate === selectedDate`, or recurring routines matching the day-of-week).
   - Whenever a task is dropped, shifted, or resized on the timeline, it is stamped with `due: selectedDate`. This binds cleanly to `**Due**: YYYY-MM-DD` in `.tasks/kanban.md` and persists across workspace reloads.

5. **Background Calendar Routine Alignment**:
   - Google Calendar routines remain recurring weekly templates (`daysOfWeek: number[]` from 0 to 6).
   - By calculating `selectedDayId = new Date(selectedDate + 'T00:00:00').getDay()`, recurring timeblocks continue to display as background drop targets across any date in past, present, or future without duplicating event records.

6. **Indicator Guards for Retrospective Editing**:
   - The red vertical "Now" marker and the "Now" quick-scroll button activate strictly when viewing today (`isSelectedDateToday = selectedDate === todayDateStr`), preventing false indicator rendering when browsing past weeks or future sprints.

7. **Strict Task Filtering & Media Library Scope (`ALLOWED_TIMELINE_STATUSES`)**:
   - **Actionable Task Cards Only**: The timeline view (`GanttView.tsx`) and its Unassigned Tasks Media Library strictly process actionable task cards via `isTimelineCardEligible()`. Pure reference cards and orientation notes without focus bursts are excluded.
   - **Allowed Execution Columns**: Only cards residing in the active execution and sprint board columns are eligible:
     - `backlog`
     - `sprint`
     - `to-do`
     - `in-progress`
     - `under-review`
     - `done`
   - **Exclusion of Non-Execution Cards**: Routine column cards (`routines`), reference/orientation cards (`about-workspace`, `workspace-tools`), high-level planning cards (`smart-objective`, `milestones`), and terminal outcome cards (`reached-objectives-milestones`, `surrendered-milestones-objectives`, `report`) are omitted from this view to maintain focus purely on actionable sprint workload.
   - **Tray Status Chips**: Filter chips in the Media Library bin allow filtering by `All`, `Backlog`, `Sprint`, `To-Do`, `In-Prog`, `Under Review`, and `Done`.

---

## 🔄 Routine Task Recycle & Reset Engine (Option A)

The workspace distinguishes between **one-off sprint tasks** (which move progressively from backlog to done and are eventually archived) and **recurring daily routines & habits** (such as waking routines, nutritional planning, workout routines, and sleep wind-downs). 

Under the **Option A: Recycle & Reset** model, routines maintain a single persistent canonical card per habit rather than spamming the board and `.tasks/kanban.md` with duplicate instance cards every day.

```
┌────────────────────────────────────────────────────────────────────────┐
│                     ROUTINE TASK RECYCLE & RESET                       │
│                                                                        │
│   [Routines Column] ──(Day Starts)──► [In-Progress] ──► [Done]         │
│          ▲                                                 │           │
│          │                                                 │           │
│          └─────────── 🔄 Cycle Routines Button ────────────┘           │
│                       • Subtasks Reset (unchecked)                     │
│                       • Status Reset to 'routines'                     │
│                       • Preserves Bursts & Sprint History              │
│                       • Automatic Midnight Rollover Detection          │
└────────────────────────────────────────────────────────────────────────┘
```

### Architectural Mechanics:

1. **Strict Routines Column Exclusivity**:
   - Weekly timeblock events configured in `.tasks/events.json` are recurring cadence templates, not specific calendar dates.
   - When linking a Kanban card to a weekly routine in the Event Modal (`EventModal.tsx`), the card selector strictly filters available tasks to `status === 'routines'` (plus the currently linked card).
   - One-off sprint tasks from `backlog`, `to-do`, or sprint columns cannot be linked to recurring weekly timeblocks, eliminating accidental cross-contamination.

2. **Heuristic Auto-Matching in Event Editor**:
   - The Event Modal automatically scans for existing routine cards matching the event title or station.
   - If a matching card is found (e.g. routine card `"TASK-007 | WAKING ROUTINE"` matches event `"Waking Routine"`), an **Auto-Link** button appears for 1-click binding.
   - Clicking **"Create Card on Board"** automatically initializes a new card directly in the `Routines` column (`status: 'routines'`) tagged with `#routine`, and immediately assigns its `id` to the event's `linkedCardId`.

3. **Gantt Background Routine Drop Protection**:
   - In the Gantt timeline view (`GanttView.tsx`), users can drag and drop one-off sprint tasks onto background routine timeblock bands to schedule them for that specific calendar date.
   - The drop handler includes a strict status guard: `if (onUpdateEvent && card.status === 'routines')`.
   - Dropping a regular sprint card schedules that specific card without mutating or overwriting the underlying recurring routine event template's `linkedCardId`.

4. **Manual & Automated Cycle Engine**:
   - **Manual Header Action**: A dedicated **"🔄 Cycle"** button resides directly in the `Routines` column header (`ColumnView.tsx`). Clicking it scans the board for any routine cards (`c.status === 'done' && (c.category === 'Routine' || c.tags.includes('#routine') || isLinkedToAnyEvent)`).
   - **Reset Properties**:
     - `status` returns to `'routines'`.
     - Subtasks are cleared back to uncompleted: `subtasks.map(st => ({ ...st, completed: false }))`.
     - An instant **Undo Toast** appears (`setUndoAction`) allowing one-click rollback if triggered unintentionally.
   - **Automated Rollover**: An internal timer monitors the calendar date. When midnight passes and a new day begins, completed routine tasks automatically reset into the `Routines` column ready for morning execution.

5. **Sprint JSON Burndown Immutability Guarantee**:
   - Recurring routine completions log their focus minutes into `.tasks/sprint.json` under `sprints[0].daily_log[YYYY-MM-DD].card_logs` at the moment of completion.
   - Cycling a routine card back to `'routines'` for the next day's execution does **not** delete, decrement, or recalculate previous daily burndown logs. Historical velocity curves, time logs, and burndown trajectories remain permanently immutable.

---

## ⚡ Universal Webhooks & External Automation Architecture (n8n, Zapier, Make)

Station Hub consolidates all external synchronization and automations into a **Universal Webhook Connector**, eliminating proprietary OAuth dependencies (such as Google OAuth) in favor of lightweight, bi-directional webhook pipelines.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    STATION HUB AUTOMATION PIPELINE                          │
│                                                                             │
│   OUTBOUND TRIGGERS (Station Hub ──► n8n / Zapier / Make / Webhook URL)     │
│   • 15-min Routine Reminder Pings                                           │
│   • Focus Burst Started & Completed                                         │
│   • Kanban Card Status Movements (to-do ➔ in-progress ➔ done)               │
│   • AI Agent MCP Notifications (station_hub_send_notification)              │
│   • CLI Dispatches (node scripts/station-hub.mjs webhook)                   │
│                                                                             │
│   INBOUND ACTIONS (n8n / External Apps ──► Station Hub API)                 │
│   • POST /api/workspace/webhook/inbound                                     │
│     ├── action: "create_task"  ──► Appends TASK-XXX to kanban.md            │
│     ├── action: "update_task"  ──► Updates card status / notes              │
│     ├── action: "create_event" ──► Appends routine to events.json           │
│     └── action: "notification" ──► Logs desktop notification                │
│                                                                             │
│   NOTIFICATION BYPASS ARCHITECTURE                                          │
│   Station Hub ──► Webhook (n8n) ──► Telegram / Discord / WhatsApp / Pushover│
│   (Bypasses need to sync routines to external Google Calendars)             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1. Outbound Webhook Triggers
When configured in the **Workspace Hub & Configurations** modal (`SyncModal.tsx`), outbound events post JSON payloads to the configured Webhook URL (e.g., an n8n webhook node or Zapier catch hook):
- **15-Minute Routine Reminders**: Dispatched 15 minutes before an upcoming timeblock begins.
- **Focus Burst Completions**: Dispatched when a 45-minute sprint burst timer completes or is logged.
- **Task Movements**: Dispatched whenever a card moves between columns on the Kanban board.
- **AI Agent MCP Alerts**: Dispatched whenever an AI agent calls `station_hub_send_notification`.
- **Payload Schema**:
  ```json
  {
    "event": "Routine Reminder",
    "timestamp": "2026-09-13T05:00:00.000Z",
    "workspace": "unimind",
    "data": {
      "title": "Focus Burst 1",
      "station": "1.0 Lifestyle & Career",
      "cardId": "TASK-003",
      "status": "in-progress"
    }
  }
  ```

### 2. Inbound Webhook API (`POST /api/workspace/webhook/inbound`)
External platforms (like n8n, Zapier, Make, Telegram bots, or custom scripts) can mutate the workspace by posting JSON payloads to Vite's inbound webhook endpoint:

#### A. Create Task Card (`action: "create_task"`)
```bash
curl -X POST http://localhost:3000/api/workspace/webhook/inbound \
  -H "Content-Type: application/json" \
  -d '{
    "action": "create_task",
    "title": "Analyze monthly unit economics",
    "station": "1.0 Lifestyle & Career",
    "status": "to-do",
    "priority": "High",
    "bursts": 2,
    "tags": ["#finance", "#metrics"]
  }'
```
- The Vite middleware parses `.tasks/kanban.md`, scans for the highest `TASK-XXX` ID, increments it, and appends a clean markdown v2 task block (enforcing strict compliance with `AGENTS.md` by omitting `##` headings inside task blocks).
- Changes are dual-written to `.tasks/kanban.md` and `./kanban.md` and appear live in the UI within 2.5 seconds.

#### B. Update Task Card (`action: "update_task"`)
```bash
curl -X POST http://localhost:3000/api/workspace/webhook/inbound \
  -H "Content-Type: application/json" \
  -d '{
    "action": "update_task",
    "taskId": "TASK-003",
    "status": "in-progress",
    "notes": "Triggered via n8n automation flow."
  }'
```

#### C. Create Calendar Routine (`action: "create_event"`)
```bash
curl -X POST http://localhost:3000/api/workspace/webhook/inbound \
  -H "Content-Type: application/json" \
  -d '{
    "action": "create_event",
    "title": "Client Retrospective Call",
    "station": "1.0 Lifestyle & Career",
    "startTime": "14:00",
    "endTime": "15:00",
    "daysOfWeek": [1, 3, 5]
  }'
```
- Appends the routine to `.tasks/events.json` and `./events.json`.

#### D. Notification Acknowledgment (`action: "notification"`)
```bash
curl -X POST http://localhost:3000/api/workspace/webhook/inbound \
  -H "Content-Type: application/json" \
  -d '{
    "action": "notification",
    "title": "System Alert",
    "message": "Daily sprint burndown sync complete."
  }'
```

### 3. Google Calendar Notification Bypass Pattern
Previously, users had to sync their local routines to external Google Calendars simply to receive notifications on mobile devices:
1. Station Hub monitors active and upcoming routines.
2. At 15 minutes before an event start (or on completion), Station Hub fires an outbound webhook to n8n.
3. n8n directly sends push notifications to **Telegram, Discord, WhatsApp, or Pushover**.
4. **Result**: Full mobile notification workflow without cluttering external Google Calendars or exposing Google OAuth tokens.

### 4. AI Agent MCP & CLI Webhook Connection
AI agents collaborate directly through this webhook bridge:
- **Via MCP**: Calling `station_hub_send_notification({ title, message, level })` reads `.tasks/webhook.json` and automatically issues an HTTP POST to the webhook endpoint.
- **Via CLI**: Agents or shell scripts can test and dispatch notifications directly:
  ```bash
  node scripts/station-hub.mjs webhook --event "Task Complete" --title "TASK-001 Finished"
  ```

---

## 🪟 Modal UX & Outside-Click Dismissal Standards

To ensure a seamless, non-confining user experience across all screen sizes and zoom levels:

### 1. Scrollable Containers & Pinned Footers
- **WorkspaceSwitcher popover**: Configured with `max-h-[calc(100vh-4rem)] overflow-y-auto` so workspaces, quick actions, and recent history remain fully accessible on small screens without page clipping.
- **WorkspaceSettingsModal & Config Dialogs**: Constrained to `max-h-[90vh] flex flex-col`. The internal content scrolls via `flex-1 overflow-y-auto`, while critical action buttons (`Save Workspace`, `Cancel`) are pinned in the modal footer. Users never need to zoom out their browser to access save actions.

### 2. Outside-Click (Backdrop) Dismissal
All modal overlays implement the strict backdrop click dismissal pattern:
```tsx
<div 
  className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
  onClick={(e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }}
>
  <div className="bg-slate-900 border border-slate-700 ...">
    {/* Modal Content */}
  </div>
</div>
```
- Clicking anywhere on the shaded backdrop outside the modal immediately closes it.
- Clicking inside the modal card (`e.target !== e.currentTarget`) is preserved and does not trigger dismissal.
- Implemented across all modals: `WorkspaceSettingsModal`, `SyncModal`, `CardModal`, `EventModal`, `StationModal`, `ArchiveModal`, `BurndownModal`, `ActiveTimerModal`, `KanbanMarkdownModal`, `ProblemSolvingModal`, and `WorkspaceFilesModal`.

### 🎛️ Modal Tab Navigation & Horizontal Scroll Engine (`SyncModal.tsx`)
- **Responsive Width & Compact Badges**: The modal expands dynamically to `max-w-4xl xl:max-w-5xl`, allowing tabs to fit gracefully across standard laptop and desktop screens. Tab labels feature clean responsive badges (e.g. `Google Cal (.ics)`, `Webhooks (n8n)`, `Notifications & Audio`).
- **Smooth Horizontal Slide & Arrow Navigation**: Left and right chevron buttons (`<ChevronLeft>`, `<ChevronRight>`) provide smooth sliding for desktop mouse users. Touch and trackpad users can slide naturally across the track.
- **Auto Scroll-Into-View on Selection**: Whenever an active tab is selected (or opened programmatically, such as `syncInitialTab = 'notifications'`), `activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })` ensures the active tab is never cut off and centers smoothly in the viewport.
- **Custom Slim Scrollbar**: Styled with `scrollbar-thin` (`scrollbar-thumb-neutral-300 dark:scrollbar-thumb-neutral-700`) providing visual scroll affordance without UI clutter.

---

## ⚡ Customizable Script Buttons & Local Execution Engine

Station Hub provides a collapsible, customizable scripts and automations bar (`CustomScriptsBar.tsx`) allowing users and agents to trigger local developer scripts, batch routines, or shell commands directly from the dashboard.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    CUSTOM SCRIPT EXECUTION ENGINE                           │
│                                                                             │
│   UI (CustomScriptsBar.tsx) ──► POST /api/workspace/run-script              │
│                                      │                                      │
│                                      ▼ Runner Resolver                      │
│                  ┌───────────────────┴───────────────────┐                  │
│                  ▼                                       ▼                  │
│         [Interactive Window]                   [Background Silent]          │
│   • PowerShell (-NoExit, Bypass)         • Captures stdout / stderr         │
│   • CMD / Batch (cmd.exe /k)             • Returns exitCode & durationMs    │
│   • Python (cmd.exe /k python ...)       • 60-second safety timeout         │
│   • Go (cmd.exe /k go run ...)           • Rendered in live terminal toast  │
│   • Bash (bash -c ...)                                                      │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1. Storage & Persistence (`.tasks/scripts.json`)
All script buttons are stored locally in the active workspace at `.tasks/scripts.json`. When a workspace is first initialized, starter automations are auto-seeded:
- **Start Station Hub** (`python station-hub.py start` via `python` in interactive window)
- **Git Status** (`git status` via `cmd` in background)
- **List Quicklinks** (`node scripts/station-hub.mjs list` via `cmd` in background)
- **Upcoming Routines** (`node scripts/events.mjs upcoming --hours 24` in background)
- **Open PowerShell** (`powershell` in interactive window)

### 2. Supported Runners & Auto-Detection
The execution engine supports six runner types:
- `powershell`: Windows PowerShell (`powershell.exe`) with execution policy bypass.
- `cmd`: Windows Command Prompt (`cmd.exe`) for `.bat` and standard shell scripts.
- `python`: Python interpreter (`python script.py`).
- `go`: Go runtime (`go run main.go`).
- `bash`: WSL / Unix Bash shell.
- `auto`: Intelligently detects the required runner based on file extensions (`.bat`, `.cmd`, `.ps1`, `.py`, `.go`, `.sh`) or command prefixes.

### 3. Execution Modes
- **Window Mode (`mode: 'window'`)**: Spawns a dedicated visible terminal window that stays open for interactive CLI workflows or long-running servers.
- **Background Mode (`mode: 'background'`)**: Executes silently in the background, capturing standard output (`stdout`), standard error (`stderr`), exit code, and duration, presenting the results in a sleek terminal drawer.

---

## 🔔 In-Browser Audio & Native Desktop Notifications Engine

Station Hub replaces external-only calendar syncs with a **100% offline in-browser audio and native OS desktop notifications system**, designed to keep humans focused on their planned mandate without third-party cloud requirements.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    STATION HUB NOTIFICATION ENGINE                          │
│                                                                             │
│   EVENT TRIGGERS                     TASK TRIGGERS                          │
│   • 15m Advance Notice               • Expiring Tasks (due today / <24h)    │
│   • 5m Wrap-up Warning               • Tasks Under Review (needs approval)  │
│   • Active Routine Start             • Task Done / O&M Celebration          │
│            │                                       │                        │
│            └───────────────────┬───────────────────┘                        │
│                                ▼ Dispatcher                                 │
│                  ┌─────────────┴─────────────┐                              │
│                  ▼                           ▼                              │
│        [Web Audio Synthesizer]    [HTML5 Desktop Notifications]             │
│        • 100% Pure Synthetic      • Native OS Desktop Banners               │
│        • Zero audio files/network • Actionable onClick focus                │
│        • C5-E5-G5 Triad Chimes    • Tagged to avoid duplicates              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1. Web Audio API Synthetic Chime Synthesizer (`audioNotification.ts`)
- Built completely on the native browser `AudioContext`.
- Requires **zero external audio assets** (no `.mp3` or `.wav` downloads).
- Generates clean, pleasant harmonic tones with exponential gain decay:
  - **Standard Chime**: 3-note ascending triad (C5 → E5 → G5) for 15m and 5m warnings.
  - **Active Event Fanfare**: 4-note energetic progression (C5 → G5 → C6) for routine starts.
  - **Alert Tone**: 2-note attention alert for expiring or review tasks.
  - **Victory Chime**: 4-note triumphant fanfare accompanied by confetti for sprint completions.

### 2. Multi-Trigger Notification Dispatchers (`notificationService.ts`)
- **15-Minute Event Reminder**: Alerts 15 minutes before a calendar routine starts ("Planned Mandate of the Time").
- **5-Minute Wrap-Up Warning**: 5-minute reminder to conclude the current focus burst before transitioning.
- **Active Event Start Announcement**: Chimes when a scheduled routine officially becomes active.
- **Soon-Expiring Tasks Alert**: Warns when cards reach their due date or expire within 24 hours so end dates can be re-adjusted.
- **Tasks Under Review Alert**: Notifies that a card is waiting in `in-review` for user approval before moving to Done.
- **Task Done & O&M Celebration**: Victory fanfare and desktop notification when a task reaches Done or Operations & Maintenance.
- **Deduplication & Battery-Safe**: Tracking sets ensure each event and card triggers at most once per calendar day.

---

## 🏷️ Dynamic Workspace Identity & Single-Icon Browser Tab Management

Station Hub dynamically brands the browser tab and workspace UI based on the active workspace settings:

1. **Workspace Name Precedence**:
   - Custom workspace names configured in `workspaceSettings.name` (stored in `.tasks/workspace_settings.json` and mirrored in `.workspace_active.json`) take precedence over raw directory name fallbacks.
   - Updates reflect across the header, Workspace Switcher, and metadata instantly.

2. **Strict Single-Icon Browser Tab Identity**:
   - The browser tab displays **strictly ONE icon** at all times.
   - The document title (`document.title`) is set purely to the clean workspace name: `${workspaceSettings.name || 'Station Hub'}`.
   - Emoji prefixes are **excluded** from the title text string to prevent double-icon rendering in modern browser tabs.
   - The tab icon is dynamically updated using an SVG emoji data URI via `<link rel="icon">`:
     ```typescript
     const emoji = workspaceSettings.emoji || '⚡';
     const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${emoji}</text></svg>`;
     faviconLink.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
     ```
   - This provides immediate visual workspace recognition when multiple Station Hub tabs are open.

---

## Workspace Switching

The app can point to different directories as the "active workspace." The active workspace path is stored in `.workspace_active.json` at the Vite project root.

```json
{
  "currentPath": "C:\\Users\\nomvu\\OneDrive\\Desktop\\ecomach\\to sync\\unimind",
  "name": "unimind",
  "recent": [
    { "path": "C:\\path\\to\\workspace", "name": "workspace", "lastAccessed": 1718000000000 }
  ]
}
```

When switching workspaces:
1. The app calls `POST /api/workspace/set` with the new target folder path
2. The server's `ensureTasksDir(targetPath)` creates `.tasks/` in that folder if it doesn't already exist
3. If files are missing, it auto-seeds them from `workspace_data/`:
   - `.tasks/kanban.md` (and mirror `./kanban.md`)
   - `.tasks/sprint.json` (seeded from `workspace_data/burndown.json`)
   - `.tasks/events.json` (seeded from `workspace_data/events.json`)
   - `.tasks/quicklinks.json` (seeded from `workspace_data/quicklinks.json`)
4. Copying or symlinking `AGENTS.md` and `AI_WORKFLOW.md` to the target root gives any AI agent opening that project the full operating instructions, column definitions, and 3-tier MCP/CLI rules.
5. All subsequent reads, writes, and live polling immediately target the new directory!

The browser also has a **File System Access API fallback** (for when the Vite server isn't running). This uses `window.showDirectoryPicker()` to let the user grant access to a folder, and stores the directory handle in IndexedDB for persistence across sessions.

### Dual-Driver Priority

```
1. Vite Local API (preferred) ──► Node.js fs operations via HTTP
   │                                Works in ALL browsers
   │                                Requires Vite dev server running
   │
   └─ if unavailable ─►
   
2. File System Access API (fallback) ──► Browser-native file access
                                         Requires Chrome/Edge/Opera
                                         Requires user permission grant
                                         Stores handle in IndexedDB
```

---

## 🐍 Python CLI Manager & Portable .tasks Workspace Starter (station-hub.py & start.bat)

Station Hub provides a robust Python management CLI (`station-hub.py`) inspired by `manage_agents.py`, coupled with bulletproof Windows launchers (`start.bat`) and portable `.tasks` starter scripts.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    STATION HUB CLI & LAUNCHER ARCHITECTURE                  │
│                                                                             │
│   Windows User Click ──► start.bat (Root or .tasks/ in any workspace)       │
│                                │                                            │
│                                ▼                                            │
│                        station-hub.py                                       │
│          ┌─────────────────────┼──────────────────────┐                     │
│          ▼                     ▼                      ▼                     │
│    Server Controls       CLI Integration        MCP Testing Suite           │
│   • npm run dev         • Quicklinks Manager   • JSON-RPC stdio handshake   │
│   • Port 3000 detection • Calendar Routines    • 12 tools verification      │
│   • Clean process kill  • Kanban overview      • Live execution ping        │
│   • Foreground / Bg     • Webhook dispatch                                  │
│                                                                             │
│   PORTABLE WORKSPACE LAUNCHERS (.tasks/start.bat)                           │
│   • Lives directly in any workspace alongside .tasks/                       │
│   • Embeds Station Hub engine path: STATION_HUB_DIR                         │
│   • Automatically activates workspace & opens browser                       │
│   • Overwrites/updates paths seamlessly if app is moved                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1. `station-hub.py` Features
- **Dual Interface**:
  - **Interactive Terminal Menu**: Box-bordered Unicode interface displaying real-time server status (PID, Port 3000), active workspace name, and grouped numbered actions.
  - **Direct CLI Subcommands**:
    - `python station-hub.py start [--port 3000] [--workspace <path>] [--bg]`
    - `python station-hub.py stop [--port 3000]`
    - `python station-hub.py restart [--port 3000]`
    - `python station-hub.py status [--port 3000]`
    - `python station-hub.py open [--port 3000]`
    - `python station-hub.py mcp-test`
    - `python station-hub.py launcher [--dir <target_workspace>] [--overwrite]`
    - `python station-hub.py update-launchers`
    - `python station-hub.py quicklinks [list|search|tags|get]`
    - `python station-hub.py events [now|today|upcoming|list]`
    - `python station-hub.py webhook --event <event> --title <title>`
- **Top-Level Crash & Traceback Guard**:
  - All errors are captured in a root `try...except` block, logged to `station-hub.log`, and followed by `input("\nPress Enter to exit...")` so Windows console windows never vanish without diagnostic information.

### 2. Bulletproof Windows Launcher (`start.bat`)
Previous versions of `start.bat` occasionally closed prematurely on Windows due to unescaped ampersands (`&`), `::` comment syntax inside parenthesized `if (...)` blocks, or missing directory locking (`cd /d "%~dp0"`).
- **The Modern `start.bat`**:
  1. Executes `cd /d "%~dp0"` first to guarantee the working directory regardless of how it was double-clicked or invoked.
  2. Verifies Python 3.9+ (`where python` / `where py`) and Node.js (`where node`) with clear installation instructions and a `pause` on failure so the window stays open.
  3. Checks `node_modules` and runs `npm install` automatically if missing.
  4. Delegates to `python "%~dp0station-hub.py" %*`.

### 3. Portable `.tasks` Workspace Starters & Path Overwriting
- **The Problem**: Users want to easily launch Station Hub from *any* project workspace that contains a `.tasks` folder, without needing to navigate back to the Station Hub installation directory.
- **The Solution**:
  - Whenever a workspace is created or switched (via `vite.config.ts` `ensureTasksDir` or `python station-hub.py launcher`), a `start.bat` is generated in its `.tasks/` directory (`.tasks/start.bat`).
  - The script embeds the exact installation path of the Station Hub engine (`STATION_HUB_DIR`).
  - When double-clicked, it passes `--workspace "%~dp0.."` back to `station-hub.py`, immediately activating that workspace and loading its `.tasks/kanban.md`.
- **Handling App Moves**:
  - If the Station Hub engine directory is moved, running `python station-hub.py update-launchers` scans all recent workspaces recorded in `.workspace_active.json` and updates their `.tasks/start.bat` files with the new engine path.
  - Furthermore, anytime Station Hub connects to an existing workspace, `ensureTasksDir` automatically verifies and overwrites the launcher with the current path.

### 4. Automated MCP Test Suite (`mcp-test`)
- Tests `scripts/station-hub-mcp.mjs` over stdio via standard JSON-RPC 2.0.
- Verifies:
  1. Handshake `initialize` and serverInfo.
  2. Complete registration of all 12 tools (`station_hub_list_tasks`, `station_hub_get_task`, `station_hub_create_task`, `station_hub_update_task`, `station_hub_archive_task`, `station_hub_get_upcoming_events`, `station_hub_get_active_event`, `station_hub_list_events`, `station_hub_list_quicklinks`, `station_hub_search_quicklinks`, `station_hub_add_quicklink`, `station_hub_send_notification`).
  3. Live query call to `station_hub_list_quicklinks`.

---

## Key Source Files

| File | What It Does |
|---|---|
| `src/utils/fileSync.ts` | `parseKanbanMarkdown()` and `generateKanbanMarkdown()` — the parser and generator |
| `src/utils/localWorkspaceStorage.ts` | All read/write functions, dual-driver logic, IndexedDB, workspace management |
| `src/utils/audioNotification.ts` | Pure Web Audio API synthetic chime synthesizer (offline, no external audio files) |
| `src/utils/notificationService.ts` | In-browser audio & native OS desktop notification dispatchers |
| `src/components/CustomScriptsBar.tsx` | Collapsible customizable script buttons bar, runner badges, and execution modal |
| `src/components/SyncModal.tsx` | Workspace Hub, Configurations, Webhooks (n8n), and Notifications & Audio tab |
| `vite.config.ts` | The `/api/workspace/*` HTTP endpoints (Node.js middleware) |
| `src/App.tsx` | Boot sequence, live polling (2.5s), auto-save (1.5s debounce), notification watcher |
| `src/data/initialData.ts` | Board column definitions, station names, starter task templates |
| `src/types.ts` | TypeScript interfaces (`CardItem`, `BoardColumn`, `CustomScript`, `NotificationPreferences`) |

---

## Quick Reference for Agents

### Read the board
```bash
# Overview
grep -nE "^### TASK-|^\*\*Status\*\*:" .tasks/kanban.md

# Read one task
sed -n '/^### TASK-005 /,/^### TASK-/p' .tasks/kanban.md

# List a column
grep -n "^\*\*Status\*\*: in-progress" .tasks/kanban.md
```

### Move a task
Edit the `**Status**:` line — do NOT cut/paste the block:
```
**Status**: to-do  →  **Status**: in-progress
```

### Create a task
Append to the end of the `## Tasks` section. Update the `<!-- Config: Last Task ID: XX -->` comment to the new highest ID.

### Minimum viable task block
```markdown
### TASK-013 | Fix the login page

**Status**: to-do
**Type**: task
**Station**: 1.0 Lifestyle & Career
**Bursts**: 1.0 | **BurstsSpent**: 0
**Priority**: Medium | **Category**: General
```

### After finishing work
```
**Status**: in-progress  →  **Status**: done
```
Add a `**Notes**:` section documenting what was done. Leave the task in "Done" — only archive on user request.

---

## Summary

- **The Minimum Portable Setup:** Any project folder becomes an active Station Hub workspace with just `AGENTS.md`, `AI_WORKFLOW.md`, and the `.tasks/` directory.
- **Auto-Scaffolding:** Pointing Station Hub to any directory automatically seeds missing `.tasks/` files from templates (`kanban.md`, `sprint.json`, `events.json`, `quicklinks.json`).
- **All board state lives in `.tasks/kanban.md`** — plain markdown V2, editable by any tool.
- **The UI auto-saves to disk** (1.5s after changes) and **polls disk for external edits** (every 2.5s live).
- **The 3-Tier Agent Protocol:** Agents can interact via **Station Hub MCP** (Tier 1), **deterministic CLI scripts** (Tier 2), or **direct `.tasks/` file edits** (Tier 3).
- **Status field = column assignment** — moving a task between the 16 columns is a single line edit.
- **No headings inside task blocks** — this breaks the parser. Use `**Subtasks**:` and `**Notes**:`.
- **Bidirectional Live Sync:** All tiers write to disk; browser reflects edits within seconds without reloading.

---

## 🗃️ Archive & Trash System

Station Hub implements Trello-style soft-delete archiving for both task cards and timeblock events.

### Data Stores

| Layer | Key / Path | Scope |
|-------|-----------|-------|
| `localStorage` | `unimind_archived_cards_v1` | Cards (persists across sessions) |
| `localStorage` | `unimind_archived_events_v1` | Events (persists across sessions) |
| `.tasks/archive.md` | Written via `writeArchiveMd()` in `localWorkspaceStorage.ts` | Disk mirror (agent-readable) |

### State in `App.tsx`
- `archivedCards: CardItem[]` — loaded from localStorage on boot, auto-saved on change.
- `archivedEvents: GoogleCalendarEvent[]` — same pattern.
- `isArchiveModalOpen: boolean` — controls modal visibility.
- `writeArchiveMd()` is called in the auto-save `useEffect` (line ~576) whenever `archivedCards` changes, syncing to `.tasks/archive.md`.

### Card Lifecycle
```
Active card  ──[Archive]──►  archivedCards[]  ──[Restore]──►  Active column
                                    │
                                    └──[Delete Permanently]──►  Gone (no recovery)
```
The same lifecycle applies to `archivedEvents`.

### Handlers
| Function | Effect |
|----------|--------|
| `handleArchiveCard(cardId)` | Soft-deletes card; adds `archivedAt` timestamp; shows undo toast (5s window) |
| `handleRestoreCard(cardId)` | Moves card back to its original column in `tasks` |
| `handlePermanentDeleteCard(cardId)` | Irrevocably removes from `archivedCards` |
| `handleArchiveEvent(eventId)` | Same pattern for calendar events |
| `handleRestoreEvent(eventId)` | Restores event to `events` |
| `handlePermanentDeleteEvent(eventId)` | Irrevocably removes from `archivedEvents` |

### UI Access — Archive Button in WorkspaceSwitcher Quick Actions

The Archive button lives in the **5-column Quick Actions grid** inside the `WorkspaceSwitcher` popup (bottom of the panel):

```
[ Settings ] [ kanban.md ] [ Files ] [ Configs ] [ Archive 🗃️ ]
```

- **Component:** `src/components/WorkspaceSwitcher.tsx` — `grid-cols-5 gap-1` grid, last button.
- **Icon:** `Archive` (lucide-react), amber color (`text-amber-500`).
- **Badge:** Shows total archived count (`archivedCards.length + archivedEvents.length`) as an amber pill badge in the top-right corner when > 0.
- **Prop chain:** `App.tsx` → `onOpenArchive` + `archivedCount` → `Header.tsx` → `WorkspaceSwitcher.tsx`.

### ArchiveModal Component
- **File:** `src/components/ArchiveModal.tsx`
- **Two tabs:** Cards | Timeblocks
- **Per-item actions:** Restore (back to board) and Delete Permanently (irreversible).
- **Search:** Full-text search across archived item titles.
- **Props:** `archivedCards`, `archivedEvents`, `onRestoreCard`, `onPermanentDeleteCard`, `onRestoreEvent`, `onPermanentDeleteEvent`, `isOpen`, `onClose`.

---

## 🗂️ Workspace Files Modal (`WorkspaceFilesModal.tsx`)

The Workspace Files Modal (`src/components/WorkspaceFilesModal.tsx`) serves as an in-browser inspector and exporter for all workspace datasets:

- **Canonical Tabs**:
  - `kanban.md`: Live board markdown rendered from active `tasks` state.
  - `archive.md`: Live soft-deleted archive markdown rendered from `archivedCards` state.
  - `dummy_data.md`: Complete documentation of baseline dummy data.
  - `tasks.json`: Raw JSON array of active cards.
  - `events.json`: Raw JSON array of recurring timeblock routines.
  - `sprint.json`: Live sprint tracking and velocity burndown schema (renamed from `burndown.json` to match the canonical `.tasks/sprint.json` filename).
  - `quicklinks.json`: Bookmarked external workspace tool links.
  - `start.bat` / `start.sh`: Workspace launcher runner scripts.

---

## 🤝 Collaborative Scratchpad & Team Assignment Architecture

Station Hub functions as the shared workspace scratchpad and execution nexus for both human operators and autonomous agents.

### 1. Vision & Mission Grounding
All cards in `.tasks/kanban.md` trace back to the workspace Vision and Mission. Agents must evaluate any proposed or existing task against these core mandates before execution.

### 2. Strict Agent Ownership & Assignment Protocol
- **`**Assigned**: @agent-name`**: Agents are strictly restricted to working on tasks assigned to their handle (e.g. `@architect`, `@focus-coach`, `@qa-specialist`).
- **Self-Assignment**: When claiming unassigned tasks, agents must update the `**Assigned**:` field with their own handle before moving status to `in-progress`.
- **Peer Delegation**: Agents can author new tasks and assign them to specific team members or specialized sub-agents using `@` handles.
- **Forbidden Action**: Never execute, check off, or transition status on tasks assigned to other agents without direct delegation.



---

## 👥 Teammates & Tags — Dynamic Workspace Metadata (Sprint 2)

### Canonical Storage
Both teammate handles and tag strings are persisted in two places that stay in sync:
1. **`kanban.md` Configuration block** — parsed at boot and on every live-poll cycle.
2. **`localStorage`** — `unimind_workspace_users_v1` and `unimind_workspace_tags_v1`.

### Read Path
`parseKanbanMetadata(content)` in `src/utils/fileSync.ts` reads the `## Configuration` block and extracts `users` and `tags` arrays. Called at boot and on every 2.5s polling cycle.

### Write Path
`generateKanbanMarkdown(tasks, ..., users, tags)` re-serializes the `**Users**:` and `**Tags**:` lines alongside normal card data via the auto-save debounce effect in `App.tsx`.

### UI Components
- `CardModal.tsx` — Teammate selector dropdown with `@` autocomplete; create/edit/delete with confirmation; syncs via `handleUpdateUsers` -> writes to disk.
- `CardModal.tsx` — Tag selector dropdown with search-as-you-type; create/edit/delete with confirmation; syncs via `handleUpdateTags` -> writes to disk.
- `AtMentionInput.tsx` — Universal `@` autocomplete input used in description, subtasks, and notes fields; can mention users, task cards, note cards, and calendar events.

---

## 🎨 Dynamic Accent Theme & Board Background (Sprint 2)

### Accent Color
- **CSS variable:** `--workspace-accent` injected on `<html>` via `document.documentElement.style.setProperty()` in a `useEffect` watching `workspaceSettings.color`.
- Card borders use the accent color for task cards and a shifted hue for note cards to maintain visual separation.

### Board Background
- **Plain color:** `workspaceSettings.backgroundColor` applied as `style.backgroundColor` on the `<main>` element.
- **Image:** `workspaceSettings.backgroundImage` (data-URL) applied as `style.backgroundImage` with `cover / center`.
- **Contrast overlay:** A semi-transparent `<div>` at `workspaceSettings.backgroundOverlayOpacity` (0-1, default 0.5) sits between the image and content.
- All three values persist via `WorkspaceSettingsModal.tsx` → `localStorage`.

---

## 🔔 In-App Toast Notification System (Sprint 2)

### Architecture
`checkNotifications()` / `handleDropCard()` / `handleReorderCard()` call `triggerInAppNotification()` which:
- Sets `activeInAppNotification` state → renders toast banner
- Appends to `notificationHistory` (max 50, FIFO) → persisted to `localStorage`

### Toast Banner
- Fixed top-right overlay (role="alert") with source badge (Routine / Task), title, message, deep-link button, and auto-dismiss after 6 seconds.

### Notification History Feed
- Displayed in `SyncModal.tsx` under Configurations → Notification Activity.
- Each entry: timestamp, type, source title, message, and deep-link click handler.

---

## ↕️ Intra-Column Drag-and-Drop Reordering (Sprint 2)

`handleReorderCard(draggedCardId, targetCardId, position)` in `App.tsx`:
- Removes the dragged card from `tasks`; splices it before/after the target card.
- Cross-column moves fire Done/Under-Review notifications identically to `handleDropCard`.
- `ColumnView.tsx` renders a drop insertion indicator line during hover.

---

## 🛠️ station-hub.py Port Management (Sprint 2)

| Option | Action |
|---|---|
| 6 | Switch Server Port — updates session-local `server_port` variable for all start/stop/restart commands |
| 7 | Scan Active Dev Ports — `scan_ports()` via `netstat -ano -p tcp`; returns port/listening/PID/process table |
| 8 | Terminate Process on Port — `kill_process_on_port(port)` runs `taskkill /F /PID /T` and verifies port is freed |

---

## 🔍 Card Preview Modal — CardPreviewModal.tsx (Sprint 2)

Read-only popout triggered by the eye-icon in `ColumnView.tsx`:
- Renders Description, Notes via GitHub Markdown (`react-markdown`) with syntax highlighting.
- Renders dynamic Mermaid flowcharts (`mermaid` library).
- Shows attachment thumbnails/download links with delete action (`onUpdateCard`).

---

## 🌐 Universal `@` Mention Syntax (Sprint 2)

Works across Description, Subtasks, and Notes fields in `CardModal.tsx`:

| Token | Resolves To |
|---|---|
| `@username` | Workspace teammate |
| `@TASK-xxx` | Active task card |
| `@NOTE-xxx` | Active note card |
| `@EVENT-xxx` | Calendar event |

Stored as plain text in `kanban.md`. Clicking a mention token in preview mode opens the linked card or event modal.

---

## 🔗 External Links Multi-Picker & Recurrence Architecture (Sprint 3)

### External Links Schema
Stored in `.tasks/kanban.md` under `**ExternalLinks**: [...]` as JSON array:
```json
[
  { "id": "lnk-1", "label": "Trello Board", "url": "https://trello.com/...", "source": "quicklink" },
  { "id": "lnk-2", "label": "Cal.com Booking", "url": "https://cal.com/...", "source": "quicklink" }
]
```
- Populated via `ExternalLinksField.tsx` with two tabs:
  - **Hub Links**: Lists all registered links from `.tasks/quicklinks.json`.
  - **Custom URL**: Allows adding arbitrary URLs with labels.
- Legacy `**ExternalLink**: <url>` is automatically bootstrapped on read into `externalLinks` array for full backwards compatibility.

### Recurrence Day-of-Week & Event Inheritance
- `CardItem.recurrenceDays: number[]` (0=Sun, 1=Mon, ..., 6=Sat) is the primary source of truth for recurring cards.
- `CardItem.recurrence: string` is a derived human-readable label (`"Weekly on Mon, Wed, Fri"`).
- **Inheritance & Overrides**:
  - A card in the `routines` column linked to a `GoogleCalendarEvent` inherits `daysOfWeek`, `startTime`, and `endTime` by default.
  - While not overridden, day pills and time inputs are read-only with an "Inherited from [Event]" banner.
  - Clicking "Override" enables manual editing and flags `CardItem.recurrenceOverride: true`.
  - When the routine is completed and cycled (Done → Routines via `handleCycleRoutines`), `recurrenceOverride` resets to `false` and re-inherits default days and times from the parent event.

### Multi-Card Event Linking (`GoogleCalendarEvent.linkedCardIds`)
- `GoogleCalendarEvent` supports an array `linkedCardIds: string[]` (persisting to `.tasks/events.json`).
- `EventModal.tsx` renders a multi-select checklist of all `Routines`-column cards.
- Saving an event automatically propagates updated `daysOfWeek` and time blocks to all non-overridden linked cards.
- Deleting an event is guarded while cards remain linked, with a 1-click "Unlink All Cards & Delete" action.

### Notification Feed Flush & Memory Management
- SyncModal's Notification Activity Feed includes a "Flush Feed" action.
- Executes `handleClearNotificationHistory()` which wipes the runtime state array and clears `localStorage.getItem('station_hub_notification_history_v1')`.

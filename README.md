# station-board — Station Hub Workspace Architecture

**Station Hub** is a local-first workspace optimization dashboard featuring a 16-column Kanban board, timeblock calendar & routines manager, sprint velocity burndown tracker, and tool quicklinks bar.

## The Problem

AI-human collaboration breaks down when context is scattered across chats, files, and tools. There's no single source of truth for task state, no live sync between AI agents and the human UI, and no lightweight way to coordinate multi-agent work without heavy infrastructure.

## The Solution

Station Hub stores all workspace state as plain markdown and JSON files inside a `.tasks/` folder on the local filesystem. When the Vite dev server runs, an API middleware reads and writes these files directly via Node.js `fs`. The browser UI auto-saves every change (1.5s debounce) and polls disk every 2.5 seconds, so AI agent edits and UI changes reflect live within seconds.

### Core State Files (`.tasks/`)

| File | Stores |
|------|--------|
| `kanban.md` | 16-column Kanban board state |
| `archive.md` | Completed tasks |
| `sprint.json` | Sprint burndown, burst logs |
| `quicklinks.json` | External tool bookmarks |
| `events.json` | Weekly routines & timeblocks |
| `scripts.json` | Script buttons & runners |
| `webhook.json` | Webhook configuration |
| `threads.json` | Card discussion threads |
| `notifications.json` | @mention & assignment queue |
| `users.json` | Team registry & permissions |

## Getting Started

### Install

```bash
npm install
npm run dev          # Starts Vite dev server
```

The UI polls `.tasks/kanban.md` every 2.5 seconds — no refresh needed.

## License

MIT License — Copyright (c) 2026 Bonga Ngubo. See `LICENSE` for details.

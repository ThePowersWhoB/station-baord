# Station Hub

<!-- Config: Last Task ID: 6 -->
<!-- Format: v2 -->

## ⚙️ Configuration

**Columns**: 💡 About Workspace (about-workspace) | 💼 Workspace Tools (workspace-tools) | 🎯 SMART Objective (smart-objective) | 📍 Milestones (milestones) | 📋 Backlog (backlog) | 🗓️ Sprint (sprint) | 📥 Routines (routines) | 📝 To Do (to-do) | 📁 On Hold (on-hold) | 🚀 In Progress (in-progress) | 🔍 Under Review (under-review) | ✅ Done (done) | 🗑️ Cancelled (cancelled) | 🏆 Reached O/M (reached-objectives-milestones) | 🏴 Surrendered O/M (surrendered-milestones-objectives) | 🧑🎓 O/M Reports (report)

**Categories**: Career, Health, Relationships, Household, Community, Tools, System

**Users**: @bonga (Human Lead), @focus-coach (Focus Bursts Agent), @calendar-agent (Google Cal Sync Agent), @qa-specialist (Review Agent), @alice, @bob

**Priorities**: 🔴 Critical | 🟠 High | 🟡 Medium | 🟢 Low

**Tags**: #urgent #routine #habit #health #deepwork #burndown #milestone #career #optimization #bug #feature #docs

---

## Tasks

### TASK-006 | Task
**Status**: in-progress
**Type**: task
**Station**: 1 Lifestyle & Career Optimization Station
**Bursts**: 1 | **BurstsSpent**: 0.04
**Priority**: Medium | **Category**: General
**Tags**: #focus-burst

### TASK-005 | Unimind Launcher Scripts
**Status**: workspace-tools
**Type**: note
**Station**: Global
**Bursts**: 0 | **BurstsSpent**: 0
**Priority**: Medium | **Category**: General
**Tags**: #focus-burst

For running start.bat and start_unimind.py directly from PowerShell, opened in the workspace's root folder (the same folder both files live in).

**Notes**:
# Unimind Launcher — Local Script Shortcuts

For running `start.bat` and `start_unimind.py` directly from PowerShell, opened in the workspace's root folder (the same folder both files live in).

**Note on PowerShell specifically:** unlike Command Prompt, PowerShell won't run a script by its bare name even if you're sitting in that folder — it needs a path prefix like `.\`. That's why the commands below use `.\start.bat` rather than just `start.bat`.

---

### Navigate to the workspace root
**What it does:** Moves your PowerShell session into the folder containing `start.bat` and `start_unimind.py`. Run this first if you're not already there — everything below assumes you are.
```powershell
cd "C:\path\to\your\workspace"
```

### Run start.bat
**What it does:** Runs the exact same launcher the double-click shortcut runs — changes into its own folder, sets the window title, then tries `python start_unimind.py`, falling back to `python3` if that fails, and pauses at the end so the window doesn't close immediately.
```powershell
.\start.bat
```

### Run start_unimind.py directly (skip the .bat wrapper)
**What it does:** Launches the Unimind Central CLI menu directly with Python, bypassing the batch file entirely — same result as `start.bat`, minus the title-bar text, the pause-on-exit, and the automatic `python3` fallback.
```powershell
python start_unimind.py
```

### Run start_unimind.py with the python3 fallback
**What it does:** Use this only if the command above fails with "python not recognized" — some machines only register `python3` on PATH instead of `python`.
```powershell
python3 start_unimind.py
```

### One-liner: go to the folder and run start.bat
**What it does:** Combines the two steps above into one paste — navigates to the workspace, then runs the batch launcher. Replace the path with your actual workspace location.
```powershell
cd "C:\path\to\your\workspace"; .\start.bat
```

### One-liner: go to the folder and run the Python script directly
**What it does:** Same as above, but skips the .bat wrapper and calls Python straight.
```powershell
cd "C:\path\to\your\workspace"; python start_unimind.py
```

---

## What each option actually launches (from inside the menu)

Once `start_unimind.py` is running, it shows a numbered menu — these aren't separate PowerShell commands, just a reference for what each menu number does, in case you want to know before you pick one:

| Menu section | What it runs |
|---|---|
| `0` | Full setup sequence — runs all 6 setup scripts below, in order, pausing between each |
| `1`–`6` | Individual setup scripts (`genesis.py`, `create_workspace.py`, `generate_mcp_guide.py`, `setup_proxy.py`, `setup_unimind.py`, `sync_workspace.py`) |
| `7`–`9` | Run scripts — `manage_agents.py` (the full controller), `mcp_explorer.py`, `mcp_manager.py` |
| `10`–`14` | MCP starters — CHUK Motion, LinkedIn, Solidity Analyzer, WebRTC Chat, WhatsApp |
| `15` | Graphify Library — interactive knowledge-graph builder (prompts for target folder, output name, step, worker count, etc.) |
| `g` | Opens the startup guide (Obsidian if installed, otherwise VS Code) |
| `q` | Quit |

If you'd like, I can break any of those individual scripts (e.g. `manage_agents.py`, `graphify_library.py`) into their own direct-launch shortcuts file the same way — just say which one.

### TASK-004 | General Script Shortcuts
**Status**: workspace-tools
**Type**: note
**Station**: 1 Lifestyle & Career Optimization Station
**Bursts**: 0 | **BurstsSpent**: 0
**Priority**: Medium | **Category**: General
**Tags**: #focus-burst

This is a list of scripts you may need to use to quickly interact with dsh, antigravity, opencode, kilocode

**Notes**:
# System Shortcuts Reference

Rules used to build this doc:
- **One code block = one action.** If a block has more than one line, those lines genuinely run *together* as a single step in your script (e.g. "wipe the cache, then resync" is one action with two commands). Anything that was just a menu of *alternative* choices in your script has been split into separate blocks — so you never accidentally paste three mutually-exclusive commands at once.
- Every block has a **"What it does"** line above it so you know the effect before you paste it.
- `<placeholder>` = replace with your own value before running.
- Labeled **From your script** (pulled directly from `manage_agents.py`) or **From official docs** (added because it's missing from your script — sourced from the `deepseek-ai/deepseek-harness` repo).

---

## 1. DeepSeek Harness (DSH)

DSH (`@deepseek-ai/dsh`) is still in **developer preview**. It boots a "profile" (a stack of plugin bundles) from `~/.dsh/profiles/<name>`.

### Start DSH on the web profile
**What it does:** Launches DSH using the `web` profile on port 3080. This is your default daily-driver launch command.
*From your script*
```powershell
dsh web --port 3080
```

### Start DSH on any profile/port
**What it does:** Same as above but generic — swap in whichever profile and port you want.
*From your script*
```powershell
dsh <profile> --port <port>
```

### Resume a previous TUI session
**What it does:** Boots the `tui` profile and reopens a specific past session by ID instead of starting fresh.
*From official docs — missing from your script*
```powershell
dsh --profile tui --resume <session-id>
```

### Run one prompt and exit (no REPL)
**What it does:** Boots the `headless` profile, runs a single prompt, and exits — useful for scripting/CI, since it never waits for further input.
*From official docs — missing from your script*
```powershell
dsh --profile headless "run the tests"
```

### Dump the composed config to a file and view it
**What it does:** Runs `--dump-config` (safe — it does NOT boot the profile), saves the output to a temp file, then prints that file so you can read it. Two lines that only make sense run together.
*From your script*
```powershell
dsh --profile web --dump-config 2>$env:TEMP\dsh-dump.txt
type $env:TEMP\dsh-dump.txt
```

### Dump the *default* config tree (ignores your overrides)
**What it does:** Shows what the profile would look like with none of your own patches applied — useful for isolating whether a problem is a bad override or a base plugin bug.
*From official docs — missing from your script*
```powershell
dsh --profile web --dump-default-config
```

### Create a new profile from a shipped template
**What it does:** Initializes a brand-new profile (here named `my-new-profile`) based on the `web` template, and writes its composed config.
*From your script*
```powershell
dsh --profile my-new-profile --from-default-profile web --dump-config
```

### Sync plugins for a profile
**What it does:** Re-resolves and installs every plugin listed for that profile — run this any time plugins feel out of date or broken. Your script runs this automatically right after creating a new profile.
*From your script*
```powershell
dsh plugin --profile web sync
```

### Add a plugin (registry package)
**What it does:** Installs a named plugin into the `web` profile from npm.
*From your script*
```powershell
dsh plugin --profile web add dsh-plugin-name
```

### Add a plugin from a local tarball
**What it does:** Installs a plugin you've downloaded locally instead of pulling from npm.
*From official docs — missing from your script*
```powershell
dsh plugin --profile web add ./my-plugin-0.1.0.tgz
```

### Add a plugin directly from GitHub
**What it does:** Installs a plugin straight from a GitHub repo, bypassing npm entirely.
*From official docs — missing from your script*
```powershell
dsh plugin --profile web add github:someuser/some-dsh-plugin
```

### Remove a plugin
**What it does:** Uninstalls a plugin from the `web` profile.
*From your script*
```powershell
dsh plugin --profile web remove dsh-plugin-name
```

### Check why a plugin is installed
**What it does:** `dsh plugin` forwards unrecognized subcommands straight to `pnpm`, so this shows the dependency chain that pulled a plugin in.
*From official docs — missing from your script*
```powershell
dsh plugin --profile web why dsh-plugin-name
```

### Update a single plugin
**What it does:** Bumps one plugin to its latest compatible version without touching the rest.
*From official docs — missing from your script*
```powershell
dsh plugin --profile web update dsh-plugin-name
```

### List all plugins in a profile
**What it does:** Prints every dependency currently installed in that profile.
*From official docs — missing from your script*
```powershell
dsh plugin --profile web list
```

### Wipe and resync the @deepseek-ai cache (repair a broken profile)
**What it does:** Deletes the cached `@deepseek-ai` packages from `node_modules`, then re-runs plugin sync to reinstall them clean. Use this when DSH is behaving oddly and you suspect a corrupted install. The three lines are one repair sequence — don't split them.
*From your script*
```powershell
cd C:\Users\nomvu\.dsh\profiles\web
Remove-Item -Recurse -Force .\node_modules\@deepseek-ai
dsh plugin --profile web sync
```

### View the DSH web server log (last 30 lines)
**What it does:** Shows recent output from the shared web server log, across all profiles.
*From your script*
```powershell
Get-Content "$env:USERPROFILE\.dsh\dsh-web.log" -Tail 30
```

### View a profile's hub log (last 30 lines)
**What it does:** Shows recent output specific to the `web` profile's hub process.
*From your script*
```powershell
Get-Content "$env:USERPROFILE\.dsh\profiles\web\hub.log" -Tail 30
```

### Open a profile's folder in File Explorer
**What it does:** Pops open the `web` profile's directory so you can inspect its files manually.
*From your script*
```powershell
explorer "$env:USERPROFILE\.dsh\profiles\web"
```

### Delete a profile
**What it does:** Permanently deletes a profile folder (settings, plugins, and session history included). Your script deliberately never does this automatically — it only shows you this command and asks you to run it yourself, so there's no accidental data loss.
*From your script*
```powershell
Remove-Item -Recurse -Force "$env:USERPROFILE\.dsh\profiles\<profile-name>"
```

### View the DSH launcher's own help
**What it does:** Shows flags that belong to the launcher itself (`--profile`, `--dump-config`, etc.), not the app running inside a profile.
*From official docs — missing from your script*
```powershell
dsh --help
```

### View a specific profile's app help
**What it does:** Shows flags belonging to whatever app is running inside that profile (e.g. the web app's own flags, not the launcher's).
*From official docs — missing from your script*
```powershell
dsh --profile web --help
```

---

## 2. Process / Port Management (Windows)

### Find what's listening on DSH's port
**What it does:** Lists any process bound to port 3080 in a LISTENING state — this is how your script detects whether DSH is already running before trying to start it again.
*From your script*
```powershell
netstat -ano -p tcp | findstr ":3080" | findstr "LISTENING"
```

### Kill a specific process by PID
**What it does:** Force-terminates one process. Get the PID from the `netstat` command above.
*From your script*
```powershell
taskkill /F /PID <pid>
```

### Force-kill every node.exe process
**What it does:** Terminates ALL running Node processes on the machine — not just DSH. This will also kill any other Node app you have open (other dev servers, editors, etc). Use only as a last resort.
*From your script — note: `/IM` (image name) is the correct flag; `/import-memory` from your notes isn't a real taskkill option*
```powershell
taskkill /F /IM node.exe
```

---

## 3. OpenCode

### Start the OpenCode web server (auth proxy)
**What it does:** Launches OpenCode's web/auth server on your project's assigned port.
*From your script*
```powershell
opencode web --port 18000
```

### Start OpenCode TUI (direct interactive mode)
**What it does:** Opens OpenCode's terminal UI directly, no server needed.
*From your script*
```powershell
opencode
```

### Install OpenCode
**What it does:** Installs the `opencode` CLI globally so the commands above work.
*From your script*
```powershell
npm install -g opencode-ai
```

### Refresh the available model list
**What it does:** Re-fetches which models OpenCode currently has access to.
*From your script*
```powershell
opencode models --refresh
```

### Log in / manage auth
**What it does:** Starts OpenCode's interactive auth login flow.
*From your script*
```powershell
opencode auth login
```

### Install the TokenScope plugin
**What it does:** Installs a plugin that gives you token usage and cost breakdowns for your OpenCode sessions.
*From your script*
```powershell
npm install -g @ramtinj95/opencode-tokenscope
```

### Check if a global npm package is installed
**What it does:** Lists your globally installed npm packages so you can confirm one is present (e.g. TokenScope).
*From your script*
```powershell
npm list -g --depth=0
```

---

## 4. FTM — File Time Machine

Auto version-tracking daemon with a local web UI, built from source.

### Install FTM from source
**What it does:** Clones the FTM repo, compiles it with Cargo, then deletes the temporary build folder. This is one complete install sequence — running only part of it will leave a half-built folder behind.
*From your script*
```powershell
git clone https://github.com/curioushi/ftm.git ftm-build
cd ftm-build
cargo install --path .
cd ..
Remove-Item -Recurse -Force ftm-build
```

### Uninstall FTM
**What it does:** Removes the FTM binary only — your tracked `.ftm/` history data is left untouched on disk.
*From your script*
```powershell
cargo uninstall ftm
```

### Initialize tracking at the workspace root
**What it does:** Starts FTM watching the current folder for the first time and starts its local web server.
*From your script*
```powershell
ftm checkout .
```

### Scan for offline changes
**What it does:** Catches up on any file changes that happened while FTM wasn't running.
*From your script*
```powershell
ftm scan
```

### Start FTM on a custom port
**What it does:** Same as `checkout .` above, but binds the web UI to a specific port instead of the default.
*From your script*
```powershell
ftm --port 8090 checkout .
```

### Stop FTM
**What it does:** Shuts down the running FTM server/watcher.
*From your script*
```powershell
ftm stop
```

### List tracked files
**What it does:** Shows every file currently under FTM's version tracking.
*From your script*
```powershell
ftm ls
```

### List tracked files, including deleted ones
**What it does:** Same as above, but also shows files that were tracked and later removed.
*From your script*
```powershell
ftm ls --include-deleted
```

### View a file's version history
**What it does:** Lists every saved snapshot of one file, with checksums and timestamps.
*From your script*
```powershell
ftm history "path\to\file.ts"
```

### Restore a specific version
**What it does:** Overwrites the file on disk with the exact version matching that checksum (get the checksum from `ftm history` above).
*From your script*
```powershell
ftm restore "path\to\file.ts" <checksum>
```

### View the current watch patterns
**What it does:** Shows which file patterns FTM is currently set to track.
*From your script*
```powershell
ftm config get watch.patterns
```

### Set the watch patterns
**What it does:** Replaces the list of file patterns FTM tracks — anything not matching these patterns will be ignored going forward.
*From your script*
```powershell
ftm config set watch.patterns "**/*.ts,**/*.py"
```

### View any single config value
**What it does:** Prints the current value of one config key.
*From your script*
```powershell
ftm config get <key>
```

### View the entire FTM config
**What it does:** Dumps every config key and value at once.
*From your script*
```powershell
ftm config get
```

### View storage stats
**What it does:** Shows how much disk space FTM's snapshot history is using.
*From your script*
```powershell
ftm stats
```

### Clean old snapshots
**What it does:** Purges old/stale snapshot data to free up disk space. This is destructive to old history — recent versions are unaffected.
*From your script*
```powershell
ftm clean
```

### View FTM's own logs
**What it does:** Prints FTM's internal log output — useful when the watcher or server isn't behaving.
*From your script*
```powershell
ftm logs
```

---

## 5. Git / GitHub Workflow

This section mirrors your script's actual menu — each block below is exactly one menu option, run independently.

### Initialize a git repo
**What it does:** Turns the current folder into a git repository. Needed once, before anything else in this section works.
*From your script*
```powershell
git init
```

### Quick snapshot (view changes → stage all → commit)
**What it does:** This is your script's "Quick Snapshot" action — it shows you a short status first, stages every change, then commits it. Three lines, one action, always run together in your script.
*From your script*
```powershell
git status --short
git add -A
git commit -m "<your message>"
```

### View full status
**What it does:** Shows staged/unstaged changes in git's normal verbose format.
*From your script*
```powershell
git status
```

### View commit log
**What it does:** Shows recent commits, one line each. Swap `<n>` for how many you want to see.
*From your script*
```powershell
git log --oneline -n <n>
```

### List all branches (local + remote)
**What it does:** Shows every branch, including ones that only exist on the remote.
*From your script*
```powershell
git branch -a
```

### Create a new branch
**What it does:** Creates a branch but does NOT switch to it.
*From your script*
```powershell
git branch <branch-name>
```

### Create and switch to a new branch
**What it does:** Creates a branch and immediately checks it out, in one step.
*From your script*
```powershell
git checkout -b <branch-name>
```

### Switch to an existing branch
**What it does:** Checks out a branch that already exists.
*From your script*
```powershell
git checkout <branch-name>
```

### Delete a branch
**What it does:** Deletes a local branch — git will refuse if it has unmerged changes (safe delete).
*From your script*
```powershell
git branch -d <branch-name>
```

### Add a remote
**What it does:** Connects your local repo to a remote GitHub repo under the name `origin` (or whatever you choose).
*From your script*
```powershell
git remote add origin https://github.com/you/repo.git
```

### List remotes
**What it does:** Shows every remote currently configured and their URLs.
*From your script*
```powershell
git remote -v
```

### Push to GitHub (existing upstream)
**What it does:** Pushes your current branch to a remote that's already tracked.
*From your script*
```powershell
git push origin <branch-name>
```

### Push to GitHub (first time / set upstream)
**What it does:** Pushes and also sets this remote branch as the default upstream for future pushes/pulls, so you can just run `git push` afterward.
*From your script*
```powershell
git push -u origin <branch-name>
```

### Pull from GitHub
**What it does:** Fetches and merges changes from the remote branch into your current branch.
*From your script*
```powershell
git pull origin <branch-name>
```

### Stash changes (with a message)
**What it does:** Temporarily shelves your uncommitted changes so your working tree is clean, tagged with a note so you remember why.
*From your script*
```powershell
git stash push -m "<description>"
```

### List stashes
**What it does:** Shows everything currently stashed.
*From your script*
```powershell
git stash list
```

### Restore the most recent stash
**What it does:** Reapplies your last stashed changes and removes them from the stash list.
*From your script*
```powershell
git stash pop
```

### Undo last commit — keep changes staged
**What it does:** Removes the last commit but keeps all its changes staged, ready to re-commit differently.
*From your script*
```powershell
git reset --soft HEAD~1
```

### Undo last commit — keep changes unstaged
**What it does:** Removes the last commit and unstages its changes, but keeps them in your working files.
*From your script*
```powershell
git reset --mixed HEAD~1
```

### Undo last commit — discard changes entirely
**What it does:** ⚠️ Destructive. Removes the last commit AND permanently deletes its changes — nothing is recoverable after this.
*From your script*
```powershell
git reset --hard HEAD~1
```

### Show unstaged changes
**What it does:** Diffs your working files against what's currently staged.
*From your script*
```powershell
git diff
```

### Show staged changes
**What it does:** Diffs what's staged against your last commit — i.e. exactly what the next commit will contain.
*From your script*
```powershell
git diff --staged
```

### Show all changes (staged + unstaged)
**What it does:** Diffs your working files against your last commit, covering everything regardless of staging.
*From your script*
```powershell
git diff HEAD
```

---

## 6. Graphify — Knowledge Graph

### Check installed version
**What it does:** Confirms Graphify is installed and shows its version.
*From your script*
```powershell
graphify --version
```

### Build/update the graph for this workspace
**What it does:** Scans the current folder and updates the knowledge graph incrementally.
*From your script*
```powershell
graphify update .
```

### Force a full rebuild
**What it does:** Same as above but discards the incremental cache and rebuilds from scratch — use if the graph looks stale or corrupted.
*From your script*
```powershell
graphify extract . --force
```

### Watch mode
**What it does:** Keeps running in the foreground and auto-rebuilds the graph whenever files change.
*From your script*
```powershell
graphify watch
```

### Export an interactive HTML call-flow view
**What it does:** Generates a browsable HTML file visualizing how functions/modules call each other.
*From your script*
```powershell
graphify export callflow-html
```

### Register with Antigravity
**What it does:** Installs Graphify's integration for the Antigravity platform (writes its skill + MCP config).
*From your script*
```powershell
graphify antigravity install
```

### Register with OpenCode
**What it does:** Installs Graphify's plugin into your `.opencode/plugins` folder.
*From your script*
```powershell
graphify opencode install
```

### Register with Gemini CLI
**What it does:** Writes `GEMINI.md` and a settings hook so Gemini CLI picks up Graphify automatically.
*From your script*
```powershell
graphify install --platform gemini
```

### Register with another specific platform
**What it does:** Same idea as above, one command per platform — pick the one line matching your tool, don't run more than one unless you actually use multiple platforms.
*From your script*
```powershell
graphify install --platform codex
```
```powershell
graphify install --platform copilot
```
```powershell
graphify install --platform aider
```
```powershell
graphify install --platform hermes
```
```powershell
graphify install --platform kimi
```
```powershell
graphify install --platform pi
```
```powershell
graphify install --platform trae-cn
```
```powershell
graphify install --platform windows
```

### Register with an IDE/editor integration
**What it does:** Same idea again — pick the single line matching your editor.
*From your script*
```powershell
graphify claude install
```
```powershell
graphify cursor install
```
```powershell
graphify vscode install
```
```powershell
graphify kiro install
```
```powershell
graphify droid install
```
```powershell
graphify claw install
```
```powershell
graphify trae install
```
```powershell
graphify hook install
```

### Uninstall Graphify's integration
**What it does:** Removes Graphify's registration for the current platform/project.
*From your script*
```powershell
graphify uninstall
```

### Uninstall and purge all data
**What it does:** ⚠️ Same as above, but also deletes Graphify's generated graph data — not just the integration hooks.
*From your script*
```powershell
graphify uninstall --purge
```

---

## 7. Kraken CLI (Crypto/Stocks/Forex trading)

### Install (macOS/Linux/WSL)
**What it does:** Downloads and runs Kraken CLI's official shell installer. On Windows this needs WSL.
*From your script*
```powershell
wsl bash -c "curl --proto '=https' --tlsv1.2 -LsSf https://github.com/krakenfx/kraken-cli/releases/latest/download/kraken-cli-installer.sh | sh"
```

### Install via Cargo
**What it does:** Builds and installs Kraken CLI from source using Rust's package manager — works natively on Windows, no WSL needed.
*From your script*
```powershell
cargo install --git https://github.com/krakenfx/kraken-cli
```

### Check version / confirm install
**What it does:** Prints the installed version, confirming the CLI is on your PATH.
*From your script*
```powershell
kraken --version
```

### Interactive setup wizard
**What it does:** Walks you through configuring your API keys interactively.
*From your script*
```powershell
kraken setup
```

### Configure API keys via environment variables
**What it does:** Sets your Kraken credentials for the current PowerShell session (agent-friendly alternative to the wizard). These only last until you close the terminal — add them to your profile if you want them permanent.
*From your script*
```powershell
$env:KRAKEN_API_KEY = "your-key"
$env:KRAKEN_API_SECRET = "your-secret"
```

### Start the MCP server
**What it does:** Starts Kraken's built-in MCP server so tools like Claude/Cursor can query it directly.
*From your script*
```powershell
kraken mcp
```

### Start the MCP server with all data sources
**What it does:** Same as above, but with every available data source enabled.
*From your script*
```powershell
kraken mcp -s all
```

### Open an interactive shell
**What it does:** Drops you into Kraken CLI's own interactive shell for manual trading/queries.
*From your script*
```powershell
kraken shell
```

### Uninstall
**What it does:** Removes the Kraken CLI binary (only relevant if you installed it via Cargo).
*From your script*
```powershell
cargo uninstall kraken-cli
```

---

## 8. GolemBot (agent connectivity: Slack/Telegram/Discord)

### Install
**What it does:** Installs the GolemBot CLI globally.
*From your script*
```powershell
npm install -g golembot
```

### Guided onboarding
**What it does:** Walks you through setup interactively — the easiest way to configure a new bot.
*From your script*
```powershell
golembot onboard
```

### Manual init
**What it does:** Skips the wizard and creates a bot directly — here using OpenCode as the engine, named `my-bot`.
*From your script*
```powershell
golembot init -e opencode -n my-bot
```

### Run in REPL mode
**What it does:** Starts a local conversation REPL with the bot for testing.
*From your script*
```powershell
golembot run
```

### Start the full gateway (IM + HTTP + dashboard)
**What it does:** Runs GolemBot as a persistent service connected to your configured chat platforms, with an HTTP API and dashboard.
*From your script*
```powershell
golembot gateway
```

### List fleet bots
**What it does:** Shows every bot currently registered under this GolemBot install.
*From your script*
```powershell
golembot fleet ls
```

### Serve the whole fleet
**What it does:** Starts every registered bot in the fleet at once.
*From your script*
```powershell
golembot fleet serve
```

### Search installable skills
**What it does:** Searches GolemBot's skill registry for a matching skill package.
*From your script*
```powershell
golembot skill search "<your query>"
```

---

## 9. Skills Installer (via npx)

### Search for a skill
**What it does:** Searches the skills-installer registry for skills matching your query, without installing anything.
*From your script*
```powershell
npx skills-installer search "<your query>"
```

### Install a skill for a specific client
**What it does:** Installs the named skill and wires it up for the given client tool (e.g. `claude`, `opencode`).
*From your script*
```powershell
npx skills-installer install <skill-name> --client <client-name>
```

---

## Corrections from your original notes

- **`taskkill /F /import-memory node.exe`** isn't a real flag — the command your script actually runs is `taskkill /F /IM node.exe` (`/IM` = image name, not PID). Fixed above.
- **`dsh --dump-config`** doesn't boot the profile, so it's always safe to run even while DSH is already running.
- DSH is officially still in **developer preview** per the `deepseek-ai/deepseek-harness` repo — flags may shift between releases, so it's worth re-running `dsh --help` after any DSH update.

### TASK-002 | Vision:
**Status**: about-workspace
**Type**: note
**Station**: Lifestyle & Career Optimization Station
**Bursts**: 0 | **BurstsSpent**: 0
**Priority**: Critical | **Category**: General
**Tags**: #focus-burst

### TASK-003 | Mission:
**Status**: about-workspace
**Type**: note
**Station**: Lifestyle & Career Optimization Station
**Bursts**: 0 | **BurstsSpent**: 0
**Priority**: Critical | **Category**: General
**Tags**: #focus-burst

### TASK-001 | About Station
**Status**: about-workspace
**Type**: note
**Station**: Lifestyle & Career Optimization Station
**Bursts**: 0 | **BurstsSpent**: 0
**Priority**: Critical | **Category**: System
**Tags**: #vision #philosophy #operating-system

A dedicated work area for improving every dimension of lifestyle and career — health habits, relationship building, skill development, financial planning, and building routines that enable peak performance.

**Notes**:
## The Focus Burst Principle
A focus burst is a 45-minute period during which irreversible time-energy and unbound human willpower-energy are combined to increase the chances of a desired future event.

### Guiding Principles:
1. Respect the 45-minute atomic boundary.
2. Protect deep work windows with ruthless environment control.
3. Turn continuous improvement into a subconscious habit, not an emotional event.


#!/usr/bin/env python3
"""
Station Hub — Workspace Manager & CLI Controller
=================================================
A comprehensive CLI management tool for Station Hub, modeled after manage_agents.py.
Provides server lifecycle management (npm run dev / Vite), automated MCP JSON-RPC testing,
quicklinks/events CLI integration, and portable .tasks workspace launcher generation/updates.

Usage:
  python station-hub.py                     # Launch interactive menu
  python station-hub.py start [--port 3000] [--workspace <path>] [--bg]
  python station-hub.py stop [--port 3000]
  python station-hub.py restart [--port 3000]
  python station-hub.py status [--port 3000]
  python station-hub.py open [--port 3000]
  python station-hub.py mcp-test
  python station-hub.py launcher [--dir <target_workspace>] [--overwrite]
  python station-hub.py update-launchers
  python station-hub.py quicklinks [args...]
  python station-hub.py events [args...]
  python station-hub.py webhook [args...]
"""

import os
import sys
import time
import json
import socket
import shutil
import logging
import argparse
import traceback
import subprocess
import webbrowser
from typing import Optional, Dict, Any, List, Tuple

# Ensure UTF-8 output across Windows consoles
try:
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
except AttributeError:
    pass

os.environ.setdefault("PYTHONUTF8", "1")

# ==============================================================================
# DIRECTORY CONFIGURATION & PATHS
# ==============================================================================
STATION_HUB_DIR = os.path.dirname(os.path.abspath(__file__))
ACTIVE_CONFIG_FILE = os.path.join(STATION_HUB_DIR, ".workspace_active.json")
PID_FILE = os.path.join(STATION_HUB_DIR, ".station_hub.pid")
LOG_FILE = os.path.join(STATION_HUB_DIR, "station-hub.log")

SCRIPTS_DIR = os.path.join(STATION_HUB_DIR, "scripts")
MCP_SCRIPT = os.path.join(SCRIPTS_DIR, "station-hub-mcp.mjs")
QUICKLINKS_SCRIPT = os.path.join(SCRIPTS_DIR, "station-hub.mjs")
EVENTS_SCRIPT = os.path.join(SCRIPTS_DIR, "events.mjs")

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler(LOG_FILE, encoding='utf-8'),
    ]
)
logger = logging.getLogger("station-hub")

def is_windows() -> bool:
    return sys.platform.startswith("win")

# ==============================================================================
# WORKSPACE MANAGEMENT & .tasks/ LAUNCHER GENERATION
# ==============================================================================
def get_active_workspace() -> Dict[str, Any]:
    """Read .workspace_active.json to determine the currently active workspace."""
    default_ws = {
        "currentPath": STATION_HUB_DIR,
        "name": os.path.basename(STATION_HUB_DIR),
        "recent": [{"path": STATION_HUB_DIR, "name": os.path.basename(STATION_HUB_DIR), "lastAccessed": int(time.time() * 1000)}]
    }
    if os.path.exists(ACTIVE_CONFIG_FILE):
        try:
            with open(ACTIVE_CONFIG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if data and "currentPath" in data and os.path.exists(data["currentPath"]):
                    return data
        except Exception:
            pass
    return default_ws

def set_active_workspace(ws_path: str, custom_name: Optional[str] = None) -> bool:
    """Set the active workspace in .workspace_active.json, ensure .tasks exists and update start.bat."""
    resolved = os.path.abspath(ws_path)
    if not os.path.exists(resolved):
        try:
            os.makedirs(resolved, exist_ok=True)
        except Exception as e:
            logger.error(f"Failed to create workspace directory: {e}")
            return False

    name = custom_name or os.path.basename(resolved)
    current = get_active_workspace()
    recent = [r for r in current.get("recent", []) if os.path.abspath(r.get("path", "")) != resolved]
    updated = {
        "currentPath": resolved,
        "name": name,
        "recent": [{"path": resolved, "name": name, "lastAccessed": int(time.time() * 1000)}] + recent[:14]
    }
    try:
        with open(ACTIVE_CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(updated, f, indent=2)
        # Note: Do not auto-scaffold .tasks/ here - user controls setup via UI/scripts
        return True
    except Exception as e:
        logger.error(f"Failed to save active workspace config: {e}")
        return False

def generate_workspace_launcher(target_ws_path: str, overwrite: bool = True) -> Dict[str, str]:
    """
    Generate or overwrite start.bat strictly inside the target workspace's .tasks/ directory.
    The script knows the exact main folder in which Station Hub is installed (STATION_HUB_DIR)
    and starts the server targeting the workspace folder.
    """
    resolved_target = os.path.abspath(target_ws_path)
    os.makedirs(resolved_target, exist_ok=True)
    tasks_dir = os.path.join(resolved_target, ".tasks")
    os.makedirs(tasks_dir, exist_ok=True)

    root_launcher = os.path.join(resolved_target, "start.bat")
    tasks_launcher = os.path.join(tasks_dir, "start.bat")

    hub_py = os.path.join(STATION_HUB_DIR, "station-hub.py")

    # Content for the .tasks/start.bat (calculates parent directory as workspace)
    content_tasks = f"""@echo off
setlocal
cd /d "%~dp0.."
title Station Hub - Starting Workspace (.tasks)

echo ====================================================================
echo   STATION HUB - .tasks WORKSPACE LAUNCHER
echo ====================================================================
echo Workspace Directory: %CD%
echo Station Hub Engine:   {STATION_HUB_DIR}
echo.

rem Check Python installation
where python >nul 2>nul
if %ERRORLEVEL% equ 0 (
    set "PY_CMD=python"
    goto :run_hub
)

where py >nul 2>nul
if %ERRORLEVEL% equ 0 (
    set "PY_CMD=py"
    goto :run_hub
)

echo [ERROR] Python 3.9+ was not detected in your system PATH.
echo Please install Python from https://www.python.org/
echo.
pause
exit /b 1

:run_hub
%PY_CMD% "{hub_py}" start --workspace "%CD%"
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Station Hub exited with code %ERRORLEVEL%.
    pause
)
"""

    if overwrite or not os.path.exists(tasks_launcher):
        with open(tasks_launcher, "w", encoding="utf-8") as f:
            f.write(content_tasks)

    # Note: Preserve any existing start.bat in the workspace root (never delete user scripts)
    return {"tasks_launcher": tasks_launcher}

def ensure_workspace_tasks_dir(ws_path: str, overwrite_launcher: bool = True) -> None:
    """Auto-scaffold .tasks/ and seed starter files if missing, updating start.bat."""
    tasks_dir = os.path.join(ws_path, ".tasks")
    os.makedirs(tasks_dir, exist_ok=True)

    # kanban.md
    target_kanban = os.path.join(tasks_dir, "kanban.md")
    root_kanban = os.path.join(ws_path, "kanban.md")
    template_kanban = os.path.join(STATION_HUB_DIR, "kanban.md")
    if not os.path.exists(target_kanban):
        if os.path.exists(root_kanban):
            shutil.copyfile(root_kanban, target_kanban)
        elif os.path.exists(template_kanban):
            shutil.copyfile(template_kanban, target_kanban)
            if not os.path.exists(root_kanban):
                shutil.copyfile(template_kanban, root_kanban)

    # sprint.json
    target_sprint = os.path.join(tasks_dir, "sprint.json")
    root_sprint = os.path.join(ws_path, "sprint.json")
    template_sprint = os.path.join(STATION_HUB_DIR, "workspace_data", "burndown.json")
    if not os.path.exists(target_sprint):
        if os.path.exists(root_sprint):
            shutil.copyfile(root_sprint, target_sprint)
        elif os.path.exists(template_sprint):
            shutil.copyfile(template_sprint, target_sprint)
            if not os.path.exists(root_sprint):
                shutil.copyfile(template_sprint, root_sprint)

    # quicklinks.json
    target_quicklinks = os.path.join(tasks_dir, "quicklinks.json")
    template_quicklinks = os.path.join(STATION_HUB_DIR, "workspace_data", "quicklinks.json")
    if not os.path.exists(target_quicklinks) and os.path.exists(template_quicklinks):
        shutil.copyfile(template_quicklinks, target_quicklinks)

    # events.json
    target_events = os.path.join(tasks_dir, "events.json")
    template_events = os.path.join(STATION_HUB_DIR, "workspace_data", "events.json")
    if not os.path.exists(target_events) and os.path.exists(template_events):
        shutil.copyfile(template_events, target_events)

    # Universal start.bat launcher
    generate_workspace_launcher(ws_path, overwrite=overwrite_launcher)

def update_all_recent_launchers() -> int:
    """Scan all workspaces in .workspace_active.json and rewrite their start.bat with current STATION_HUB_DIR."""
    active = get_active_workspace()
    recent = active.get("recent", [])
    count = 0
    for r in recent:
        p = r.get("path")
        if p and os.path.exists(p):
            generate_workspace_launcher(p, overwrite=True)
            count += 1
    return count

def copy_agent_files_to_workspace(ws_path: str, overwrite: bool = True) -> Dict[str, Any]:
    """Copy AGENTS.md and AI_WORKFLOW.md to target workspace root."""
    resolved = os.path.abspath(ws_path)
    if resolved == STATION_HUB_DIR:
        return {"success": True, "copied": [], "message": "Target is Station Hub engine root"}

    os.makedirs(resolved, exist_ok=True)
    copied = []

    # 1. AGENTS.md
    src_agents = os.path.join(STATION_HUB_DIR, "AGENTS.md")
    dst_agents = os.path.join(resolved, "AGENTS.md")
    if os.path.exists(src_agents) and (overwrite or not os.path.exists(dst_agents)):
        shutil.copyfile(src_agents, dst_agents)
        copied.append("AGENTS.md")

    # 2. AI_WORKFLOW.md
    src_wf = os.path.join(STATION_HUB_DIR, "AI_WORKFLOW.md")
    dst_wf = os.path.join(resolved, "AI_WORKFLOW.md")
    if os.path.exists(src_wf) and (overwrite or not os.path.exists(dst_wf)):
        shutil.copyfile(src_wf, dst_wf)
        copied.append("AI_WORKFLOW.md")

    # Ensure .tasks/start.bat is also scaffolded
    generate_workspace_launcher(resolved, overwrite=overwrite)
    copied.append(".tasks/start.bat")

    return {"success": True, "copied": copied, "target": resolved}

# ==============================================================================
# SERVER PROCESS MANAGEMENT (Vite / npm run dev)
# ==============================================================================
def is_port_open(port: int = 3000, host: str = "127.0.0.1") -> bool:
    """Check if the given port is actively listening."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.6)
        return s.connect_ex((host, port)) == 0

def find_pid_listening_on_port(port: int = 3000) -> Optional[int]:
    """Find the Windows process ID listening on the specified TCP port."""
    if not is_windows():
        return None
    try:
        out = subprocess.check_output(
            f'netstat -ano -p tcp | findstr /R /C:":{port} .*LISTENING"',
            shell=True, text=True, stderr=subprocess.DEVNULL
        )
        for line in out.strip().splitlines():
            parts = line.strip().split()
            if len(parts) >= 5 and parts[3].upper() == "LISTENING":
                try:
                    return int(parts[4])
                except ValueError:
                    pass
    except Exception:
        pass
    return None

def is_process_alive(pid: int) -> bool:
    """Check if a process with the given PID is currently running."""
    if is_windows():
        try:
            out = subprocess.check_output(f'tasklist /FI "PID eq {pid}" /NH', shell=True, text=True)
            return str(pid) in out
        except Exception:
            return False
    else:
        try:
            os.kill(pid, 0)
            return True
        except OSError:
            return False

def get_server_status(port: int = 3000) -> Dict[str, Any]:
    """Get the current running status and PID of Station Hub."""
    listening = is_port_open(port)
    pid = find_pid_listening_on_port(port)

    # Check .station_hub.pid if netstat didn't catch it
    if not pid and os.path.exists(PID_FILE):
        try:
            with open(PID_FILE, "r", encoding="utf-8") as f:
                saved_pid = int(f.read().strip())
                if is_process_alive(saved_pid):
                    pid = saved_pid
        except Exception:
            pass

    return {
        "running": listening or (pid is not None),
        "port": port,
        "pid": pid,
        "url": f"http://localhost:{port}"
    }

def start_server(port: int = 3000, background: bool = False, workspace_path: Optional[str] = None) -> bool:
    """Start Station Hub using npm run dev or Vite."""
    if workspace_path:
        set_active_workspace(workspace_path)
        print(f"    🎯 Set active workspace to: {os.path.abspath(workspace_path)}")

    status = get_server_status(port)
    if status["running"]:
        print(f"    🟢 Station Hub is ALREADY RUNNING on port {port} (PID: {status['pid'] or 'active'}).")
        print(f"    🌐 Open in browser: {status['url']}")
        try:
            webbrowser.open(status['url'])
        except Exception:
            pass
        return True

    # Verify node_modules exists, install if missing
    node_modules = os.path.join(STATION_HUB_DIR, "node_modules")
    if not os.path.exists(node_modules):
        print("    📦 First-time launch detected: Installing dependencies with 'npm install'...")
        cmd = "npm.cmd install" if is_windows() else "npm install"
        res = subprocess.run(cmd, cwd=STATION_HUB_DIR, shell=True)
        if res.returncode != 0:
            print("    ❌ Failed to install dependencies. Please check npm logs.")
            return False

    print(f"    🚀 Launching Station Hub on port {port}...")
    run_cmd = f"npx.cmd vite --port {port} --host 0.0.0.0" if is_windows() else f"npx vite --port {port} --host 0.0.0.0"

    if background:
        # Spawn detached process in a new dedicated console window on Windows
        print(f"    🪟 Starting Station Hub in a dedicated background window...")
        if is_windows():
            cmd_str = f'cmd.exe /c "title Station Hub Server (Port {port}) && cd /d "{STATION_HUB_DIR}" && {run_cmd}"'
            proc = subprocess.Popen(cmd_str, creationflags=subprocess.CREATE_NEW_CONSOLE)
            with open(PID_FILE, "w", encoding="utf-8") as f:
                f.write(str(proc.pid))
        else:
            proc = subprocess.Popen(run_cmd, cwd=STATION_HUB_DIR, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            with open(PID_FILE, "w", encoding="utf-8") as f:
                f.write(str(proc.pid))

        # Wait up to 10 seconds for port to open
        print("    ⏳ Waiting for server to initialize...", end="", flush=True)
        for _ in range(20):
            time.sleep(0.5)
            print(".", end="", flush=True)
            if is_port_open(port):
                break
        print()

        if is_port_open(port):
            actual_pid = find_pid_listening_on_port(port) or proc.pid
            print(f"    ✅ Station Hub started successfully! (PID: {actual_pid}, Port: {port})")
            print(f"    🌐 App URL: http://localhost:{port}")
            try:
                webbrowser.open(f"http://localhost:{port}")
            except Exception:
                pass
            return True
        else:
            print(f"    ⚠️ Server process spawned, but port {port} is not yet listening.")
            return True
    else:
        # Foreground mode: stream logs directly in this terminal
        print("    ℹ️  Running in FOREGROUND. Logs will stream below. Press Ctrl+C to stop.")
        import threading
        def _open_delayed():
            for _ in range(20):
                time.sleep(0.5)
                if is_port_open(port):
                    webbrowser.open(f"http://localhost:{port}")
                    break
        threading.Thread(target=_open_delayed, daemon=True).start()

        try:
            subprocess.run(run_cmd, cwd=STATION_HUB_DIR, shell=True)
        except KeyboardInterrupt:
            print("\n    🛑 Server stopped by user.")
        return True

def stop_server(port: int = 3000) -> bool:
    """Stop any active Station Hub server running on the specified port."""
    print(f"    🛑 Stopping Station Hub on port {port}...")
    pid = find_pid_listening_on_port(port)

    stopped_anything = False
    if pid:
        print(f"    Found listening process PID: {pid}. Terminating process tree...")
        if is_windows():
            subprocess.run(f"taskkill /F /PID {pid} /T", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            subprocess.run(f"kill -9 {pid}", shell=True)
        stopped_anything = True

    # Also check saved PID file
    if os.path.exists(PID_FILE):
        try:
            with open(PID_FILE, "r", encoding="utf-8") as f:
                saved_pid = int(f.read().strip())
            if saved_pid and saved_pid != pid and is_process_alive(saved_pid):
                print(f"    Terminating background process PID: {saved_pid}...")
                if is_windows():
                    subprocess.run(f"taskkill /F /PID {saved_pid} /T", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    subprocess.run(f"kill -9 {saved_pid}", shell=True)
                stopped_anything = True
        except Exception:
            pass
        try:
            os.remove(PID_FILE)
        except Exception:
            pass

    time.sleep(1)
    if not is_port_open(port):
        print(f"    ✅ Station Hub stopped cleanly. Port {port} is now free.")
        return True
    else:
        print(f"    ⚠️ Port {port} still appears to be listening. You may need to kill it manually.")
        return False

def restart_server(port: int = 3000, background: bool = True) -> bool:
    """Stop and restart Station Hub."""
    stop_server(port)
    time.sleep(1.5)
    return start_server(port=port, background=background)

def scan_ports(ports: Optional[List[int]] = None) -> List[Dict[str, Any]]:
    """Scan a list of ports and return their status, PID, and process info."""
    if ports is None:
        ports = [3000, 3001, 3002, 3003, 5173, 5174, 8000, 8080]

    results = []
    for port in ports:
        open_status = is_port_open(port)
        pid = find_pid_listening_on_port(port)
        proc_name = ""
        if pid and is_windows():
            try:
                out = subprocess.check_output(f'tasklist /FI "PID eq {pid}" /NH', shell=True, text=True)
                lines = [l.strip() for l in out.strip().splitlines() if l.strip()]
                if lines:
                    proc_name = lines[0].split()[0]
            except Exception:
                pass
        results.append({
            "port": port,
            "listening": open_status or (pid is not None),
            "pid": pid,
            "process": proc_name
        })
    return results

def kill_process_on_port(port: int) -> bool:
    """Find and forcibly terminate any process listening on the specified port."""
    print(f"    🔍 Checking for processes listening on port {port}...")
    pid = find_pid_listening_on_port(port)
    if not pid:
        if not is_port_open(port):
            print(f"    ℹ️  Port {port} is already completely free.")
            return True
        else:
            print(f"    ⚠️ Port {port} is listening, but PID could not be determined via netstat.")
            return False

    print(f"    🛑 Found PID {pid} listening on port {port}. Terminating process tree...")
    if is_windows():
        subprocess.run(f"taskkill /F /PID {pid} /T", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        subprocess.run(f"kill -9 {pid}", shell=True)

    time.sleep(1)
    if not is_port_open(port):
        print(f"    ✅ Successfully terminated process on port {port}. Port is now free.")
        return True
    else:
        print(f"    ⚠️ Port {port} still appears to be listening. Retrying...")
        time.sleep(1)
        return not is_port_open(port)

# ==============================================================================
# MCP TEST SUITE (JSON-RPC stdio handshake & 12 tools verification)
# ==============================================================================
def run_mcp_test() -> bool:
    """
    Test Station Hub MCP Server (scripts/station-hub-mcp.mjs) via stdio JSON-RPC.
    Verifies server handshake, queries tools/list, and checks registration of all 12 tools.
    """
    print("=" * 65)
    print(" 🧪 STATION HUB MCP SERVER TEST SUITE")
    print("=" * 65)
    print(f" Target Server: {MCP_SCRIPT}")

    if not os.path.exists(MCP_SCRIPT):
        print(f" ❌ Error: MCP script not found at {MCP_SCRIPT}")
        return False

    # Spawn node process with pipes (explicit utf-8 encoding for Windows)
    node_cmd = ["node", MCP_SCRIPT]
    try:
        proc = subprocess.Popen(
            node_cmd,
            cwd=STATION_HUB_DIR,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1
        )
    except Exception as e:
        print(f" ❌ Failed to spawn node process: {e}")
        return False

    def send_rpc(req: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        line = json.dumps(req) + "\n"
        proc.stdin.write(line)
        proc.stdin.flush()
        raw = proc.stdout.readline()
        if not raw:
            return None
        try:
            return json.loads(raw.strip())
        except Exception:
            return None

    all_passed = True
    try:
        # 1. Handshake Initialize
        print("\n 1️⃣  Testing JSON-RPC 2.0 Handshake (initialize)...")
        init_req = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2024-11-05",
                "capabilities": {},
                "clientInfo": {"name": "station-hub-cli-tester", "version": "1.0.0"}
            }
        }
        init_res = send_rpc(init_req)
        if init_res and "result" in init_res:
            server_info = init_res["result"].get("serverInfo", {})
            print(f"    ✅ Initialized! Server Name: '{server_info.get('name')}', Version: '{server_info.get('version')}'")
        else:
            print(f"    ❌ Initialize failed: {init_res}")
            all_passed = False

        # Send notifications/initialized
        proc.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
        proc.stdin.flush()

        # 2. Query tools/list
        print("\n 2️⃣  Querying Registered MCP Tools (tools/list)...")
        tools_req = {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}
        tools_res = send_rpc(tools_req)

        expected_tools = [
            "station_hub_list_tasks",
            "station_hub_get_task",
            "station_hub_create_task",
            "station_hub_update_task",
            "station_hub_archive_task",
            "station_hub_get_upcoming_events",
            "station_hub_get_active_event",
            "station_hub_list_events",
            "station_hub_list_quicklinks",
            "station_hub_search_quicklinks",
            "station_hub_add_quicklink",
            "station_hub_send_notification"
        ]

        if tools_res and "result" in tools_res and "tools" in tools_res["result"]:
            registered_tools = tools_res["result"]["tools"]
            reg_names = {t.get("name") for t in registered_tools}
            print(f"    Found {len(registered_tools)} registered tools in MCP server:")

            missing = []
            for t_name in expected_tools:
                if t_name in reg_names:
                    print(f"      ✅ {t_name}")
                else:
                    print(f"      ❌ {t_name} (MISSING)")
                    missing.append(t_name)

            if missing:
                all_passed = False
                print(f"    ⚠️ Missing {len(missing)} expected tools!")
            else:
                print("    🎉 All 12 Station Hub MCP tools are verified and registered!")
        else:
            print(f"    ❌ tools/list query failed: {tools_res}")
            all_passed = False

        # 3. Live Tool Execution Test (station_hub_list_quicklinks)
        print("\n 3️⃣  Executing Live Tool Call (station_hub_list_quicklinks)...")
        call_req = {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "station_hub_list_quicklinks",
                "arguments": {}
            }
        }
        call_res = send_rpc(call_req)
        if call_res and "result" in call_res:
            content = call_res["result"].get("content", [])
            text_preview = content[0].get("text", "")[:120].replace("\n", " ") if content else "[]"
            print(f"    ✅ Tool call succeeded! Result preview: {text_preview}...")
        else:
            print(f"    ❌ Tool call failed: {call_res}")
            all_passed = False

    finally:
        try:
            proc.terminate()
            proc.wait(timeout=2)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass

    print("\n" + "=" * 65)
    if all_passed:
        print(" 🏆 MCP TEST VERDICT: ALL TESTS PASSED (100% OPERATIONAL)")
    else:
        print(" ⚠️ MCP TEST VERDICT: FAILURES ENCOUNTERED")
    print("=" * 65)
    return all_passed

# ==============================================================================
# CLI TOOLS INTEGRATION (scripts/station-hub.mjs & scripts/events.mjs)
# ==============================================================================
def run_quicklinks_cli(args: List[str]) -> None:
    """Execute Station Hub quicklinks CLI script."""
    cmd = ["node", QUICKLINKS_SCRIPT] + args
    subprocess.run(cmd, cwd=STATION_HUB_DIR)

def run_events_cli(args: List[str]) -> None:
    """Execute Station Hub calendar events CLI script."""
    cmd = ["node", EVENTS_SCRIPT] + args
    subprocess.run(cmd, cwd=STATION_HUB_DIR)

def show_kanban_summary() -> None:
    """Parse .tasks/kanban.md and print task counts grouped by column."""
    active_ws = get_active_workspace()["currentPath"]
    kanban_path = os.path.join(active_ws, ".tasks", "kanban.md")
    if not os.path.exists(kanban_path):
        kanban_path = os.path.join(active_ws, "kanban.md")

    if not os.path.exists(kanban_path):
        print(f"    ⚠️ No kanban.md found in active workspace: {active_ws}")
        return

    columns: Dict[str, int] = {}
    total_tasks = 0

    try:
        with open(kanban_path, "r", encoding="utf-8") as f:
            for line in f:
                if line.startswith("### TASK-"):
                    total_tasks += 1
                elif line.strip().startswith("**Status**:"):
                    status = line.split(":", 1)[1].strip()
                    columns[status] = columns.get(status, 0) + 1

        print("\n" + "=" * 55)
        print(f" 📋 KANBAN SUMMARY — {os.path.basename(active_ws)}")
        print(f" Path: {kanban_path}")
        print(f" Total Active Tasks: {total_tasks}")
        print("-" * 55)
        for col, count in sorted(columns.items(), key=lambda x: x[1], reverse=True):
            print(f"   • {col.ljust(20)}: {count} card(s)")
        print("=" * 55 + "\n")
    except Exception as e:
        print(f"    ❌ Error reading kanban file: {e}")

def show_ai_agent_configs() -> None:
    """Print configuration snippets for Claude Desktop, Cursor, and Antigravity."""
    hub_path_forward = STATION_HUB_DIR.replace("\\", "/")
    print("\n" + "=" * 65)
    print(" 🤖 STATION HUB MCP CONFIGURATIONS FOR AI AGENTS")
    print("=" * 65)

    print("\n[1] Claude Desktop (claude_desktop_config.json):")
    claude_cfg = {
        "mcpServers": {
            "station-hub": {
                "command": "node",
                "args": [f"{hub_path_forward}/scripts/station-hub-mcp.mjs"]
            }
        }
    }
    print(json.dumps(claude_cfg, indent=2))

    print("\n[2] Cursor (.cursor/mcp.json):")
    cursor_cfg = {
        "mcpServers": {
            "station-hub": {
                "command": "node",
                "args": [f"{hub_path_forward}/scripts/station-hub-mcp.mjs"]
            }
        }
    }
    print(json.dumps(cursor_cfg, indent=2))

    print("\n[3] Antigravity / OpenCode JSON:")
    antigrav_cfg = {
        "mcp": {
            "station-hub": {
                "command": "node",
                "args": [f"{hub_path_forward}/scripts/station-hub-mcp.mjs"]
            }
        }
    }
    print(json.dumps(antigrav_cfg, indent=2))
    print("=" * 65 + "\n")

# ==============================================================================
# DIAGNOSTICS & SYSTEM DEPENDENCIES
# ==============================================================================
def check_dependencies() -> None:
    """Verify Node.js, npm, Python, and Vite installations."""
    print("\n" + "=" * 55)
    print(" 🛠️  SYSTEM DEPENDENCIES CHECK")
    print("=" * 55)

    # Python
    print(f" Python:   {sys.version.split()[0]} ({sys.executable})")

    # Node.js
    node_v = "NOT FOUND"
    try:
        node_v = subprocess.check_output(["node", "-v"], text=True).strip()
    except Exception:
        pass
    print(f" Node.js:  {node_v}")

    # npm
    npm_v = "NOT FOUND"
    try:
        npm_v = subprocess.check_output(["npm.cmd" if is_windows() else "npm", "-v"], text=True).strip()
    except Exception:
        pass
    print(f" npm:      {npm_v}")

    # Station Hub Dir
    print(f" Location: {STATION_HUB_DIR}")

    # Active Workspace
    active = get_active_workspace()
    print(f" Active:   {active['name']} ({active['currentPath']})")
    print("=" * 55 + "\n")

# ==============================================================================
# INTERACTIVE TERMINAL MENU (like manage_agents.py)
# ==============================================================================
def interactive_menu():
    """Display the main Station Hub interactive console menu."""
    server_port = 3000
    while True:
        status = get_server_status(server_port)
        active = get_active_workspace()

        status_badge = f"🟢 RUNNING (PID: {status['pid'] or 'active'}, Port: {server_port})" if status["running"] else "🔴 STOPPED"

        print("\n" + "=" * 65)
        print("  🚉 STATION HUB — WORKSPACE MANAGER & CONTROLLER")
        print("=" * 65)
        print(f"  Server Status:    {status_badge}")
        print(f"  Active Workspace: {active['name']} ({active['currentPath']})")
        print(f"  Configured Port:  {server_port}")
        print("=" * 65)

        print("  ── Server Lifecycle & Port Control ──")
        print(f"   1. 🚀 Start Station Hub (Foreground on port {server_port})")
        print(f"   2. 🪟 Start Station Hub (Background on port {server_port})")
        print(f"   3. 🛑 Stop Station Hub (Free port {server_port})")
        print(f"   4. 🔄 Restart Station Hub (Port {server_port})")
        print(f"   5. 🌐 Open Web UI in Browser (http://localhost:{server_port})")
        print(f"   6. 🔀 Select / Switch Server Port (Current: {server_port})")
        print("   7. 📡 Scan Active Dev Ports (3000, 3001, 5173, etc.)")
        print("   8. 🛑 Forcibly Terminate Process on a Port")
        print()
        print("  ── CLI Tools & Workspace ──")
        print("   9. 🔗 Quicklinks Manager (List bookmarked URLs)")
        print("  10. 📅 Calendar Routines & Events (Upcoming timeblocks)")
        print("  11. 📋 Kanban Board Overview (Card counts by status)")
        print("  12. ⚡ Send Test Webhook Notification")
        print()
        print("  ── MCP & AI Agent Tools ──")
        print("  13. 🧪 Test Station Hub MCP Server (JSON-RPC 12 tools test)")
        print("  14. 🤖 View AI Agent Configurations (Claude, Cursor, Antigravity)")
        print()
        print("  ── Portable .tasks Launchers ──")
        print("  15. 📦 Generate/Overwrite 'start.bat' in Active Workspace")
        print("  16. 🔄 Overwrite 'start.bat' in ALL Recent Workspaces (App Moved)")
        print("  17. 🤖 Copy Agent Files (AGENTS.md & AI_WORKFLOW.md) to Workspace")
        print("  18. 🎯 Switch Active Workspace Directory")
        print()
        print("  ── Diagnostics ──")
        print("  19. 🛠️  Verify Dependencies (Python, Node.js, npm)")
        print("   q. Quit")
        print("-" * 65)

        try:
            choice = input("Select command: ").strip().lower()
        except (KeyboardInterrupt, EOFError):
            print("\nExiting.")
            break

        if choice == '1':
            start_server(port=server_port, background=False)
        elif choice == '2':
            start_server(port=server_port, background=True)
            input("\nPress Enter to return to menu...")
        elif choice == '3':
            stop_server(port=server_port)
            input("\nPress Enter to return to menu...")
        elif choice == '4':
            restart_server(port=server_port, background=True)
            input("\nPress Enter to return to menu...")
        elif choice == '5':
            webbrowser.open(f"http://localhost:{server_port}")
        elif choice == '6':
            port_input = input(f"Enter port number [current: {server_port}]: ").strip()
            if port_input.isdigit() and 1 <= int(port_input) <= 65535:
                server_port = int(port_input)
                print(f"✅ Active configured port switched to: {server_port}")
            else:
                print("❌ Invalid port number.")
            input("\nPress Enter to return to menu...")
        elif choice == '7':
            print("\n--- Scanning Dev Ports ---")
            results = scan_ports()
            print(f"\n {'Port':<8} {'Status':<15} {'PID':<10} {'Process'}")
            print("-" * 55)
            for r in results:
                status_str = "🟢 IN USE" if r["listening"] else "⚪ AVAILABLE"
                pid_str = str(r["pid"]) if r["pid"] else "-"
                proc_str = r["process"] or "-"
                print(f" {r['port']:<8} {status_str:<15} {pid_str:<10} {proc_str}")
            print("-" * 55)
            input("\nPress Enter to return to menu...")
        elif choice == '8':
            target_port_str = input("Enter port to terminate process on: ").strip()
            if target_port_str.isdigit():
                kill_process_on_port(int(target_port_str))
            else:
                print("❌ Invalid port number.")
            input("\nPress Enter to return to menu...")
        elif choice == '9':
            print("\n--- Quicklinks ---")
            run_quicklinks_cli(["list"])
            input("\nPress Enter to return to menu...")
        elif choice == '10':
            print("\n--- Upcoming Calendar Events (Next 24h) ---")
            run_events_cli(["upcoming", "--hours", "24"])
            input("\nPress Enter to return to menu...")
        elif choice == '11':
            show_kanban_summary()
            input("\nPress Enter to return to menu...")
        elif choice == '12':
            title = input("Enter notification title [Test Alert]: ").strip() or "Test Alert"
            msg = input("Enter message [Station Hub alert]: ").strip() or "Station Hub alert"
            run_quicklinks_cli(["webhook", "--event", "CLI Test", "--title", title, "--message", msg])
            input("\nPress Enter to return to menu...")
        elif choice == '13':
            run_mcp_test()
            input("\nPress Enter to return to menu...")
        elif choice == '14':
            show_ai_agent_configs()
            input("\nPress Enter to return to menu...")
        elif choice == '15':
            target = active['currentPath']
            res = generate_workspace_launcher(target, overwrite=True)
            print(f"\n✅ Generated/Updated universal workspace launcher:")
            print(f"   • {res['tasks_launcher']}")
            print(f"Double-clicking .tasks\\start.bat will launch Station Hub for '{os.path.basename(target)}'!")
            input("\nPress Enter to return to menu...")
        elif choice == '16':
            cnt = update_all_recent_launchers()
            print(f"\n✅ Overwrote and updated start.bat in {cnt} recent workspace(s) with current app path:\n   {STATION_HUB_DIR}")
            input("\nPress Enter to return to menu...")
        elif choice == '17':
            target = active['currentPath']
            res = copy_agent_files_to_workspace(target, overwrite=True)
            print(f"\n✅ Copied agent workflows to: {res['target']}")
            for item in res.get("copied", []):
                print(f"   • {item}")
            input("\nPress Enter to return to menu...")
        elif choice == '18':
            new_path = input("Enter new workspace directory path: ").strip()
            if new_path and os.path.exists(new_path):
                set_active_workspace(new_path)
                print(f"✅ Switched active workspace to: {new_path}")
            elif new_path:
                create = input(f"Directory '{new_path}' does not exist. Create it? (y/n): ").strip().lower()
                if create == 'y':
                    set_active_workspace(new_path)
                    print(f"✅ Created and switched active workspace to: {new_path}")
            input("\nPress Enter to return to menu...")
        elif choice == '19':
            check_dependencies()
            input("\nPress Enter to return to menu...")
        elif choice in ('q', 'exit', 'quit'):
            print("\nGoodbye! 🚉\n")
            break

# ==============================================================================
# CLI ARGUMENT DISPATCHER
# ==============================================================================
def main():
    parser = argparse.ArgumentParser(
        description="Station Hub — Workspace Manager & CLI Controller",
        formatter_class=argparse.RawDescriptionHelpFormatter
    )
    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # start
    p_start = subparsers.add_parser("start", help="Start Station Hub dev server")
    p_start.add_argument("--port", type=int, default=3000, help="Port to listen on (default 3000)")
    p_start.add_argument("--workspace", type=str, default=None, help="Target workspace directory to activate")
    p_start.add_argument("--bg", action="store_true", help="Run as background process")

    # stop
    p_stop = subparsers.add_parser("stop", help="Stop Station Hub dev server")
    p_stop.add_argument("--port", type=int, default=3000, help="Port to stop (default 3000)")

    # restart
    p_restart = subparsers.add_parser("restart", help="Restart Station Hub dev server")
    p_restart.add_argument("--port", type=int, default=3000, help="Port to restart (default 3000)")
    p_restart.add_argument("--bg", action="store_true", default=True, help="Restart in background")

    # status
    p_status = subparsers.add_parser("status", help="Show Station Hub server and workspace status")
    p_status.add_argument("--port", type=int, default=3000, help="Port to check (default 3000)")

    # open
    p_open = subparsers.add_parser("open", help="Open Station Hub web UI in browser")
    p_open.add_argument("--port", type=int, default=3000, help="Port to open (default 3000)")

    # mcp-test
    subparsers.add_parser("mcp-test", help="Test Station Hub MCP server via JSON-RPC stdio")

    # launcher
    p_launch = subparsers.add_parser("launcher", help="Generate/Overwrite start.bat in a workspace")
    p_launch.add_argument("--dir", type=str, default=None, help="Target workspace directory")
    p_launch.add_argument("--overwrite", action="store_true", default=True, help="Overwrite existing launcher")

    # update-launchers
    subparsers.add_parser("update-launchers", help="Update start.bat in all recent workspaces with current app path")

    # copy-agents
    p_ca = subparsers.add_parser("copy-agents", help="Copy AGENTS.md and AI_WORKFLOW.md to workspace")
    p_ca.add_argument("--dir", type=str, default=None, help="Target workspace directory")
    p_ca.add_argument("--no-overwrite", action="store_true", help="Do not overwrite existing files")

    # quicklinks
    p_ql = subparsers.add_parser("quicklinks", help="Run Station Hub quicklinks CLI")
    p_ql.add_argument("ql_args", nargs=argparse.REMAINDER, help="Arguments to pass to station-hub.mjs")

    # events
    p_ev = subparsers.add_parser("events", help="Run Station Hub events CLI")
    p_ev.add_argument("ev_args", nargs=argparse.REMAINDER, help="Arguments to pass to events.mjs")

    # webhook
    p_wh = subparsers.add_parser("webhook", help="Send a webhook notification")
    p_wh.add_argument("wh_args", nargs=argparse.REMAINDER, help="Arguments for webhook dispatch")

    args, unknown = parser.parse_known_args()

    # If no command is provided, launch interactive menu
    if not args.command:
        interactive_menu()
        return

    if args.command == "start":
        start_server(port=args.port, background=args.bg, workspace_path=args.workspace)
    elif args.command == "stop":
        stop_server(port=args.port)
    elif args.command == "restart":
        restart_server(port=args.port, background=args.bg)
    elif args.command == "status":
        s = get_server_status(args.port)
        active = get_active_workspace()
        print(f"Station Hub Server: {'🟢 RUNNING' if s['running'] else '🔴 STOPPED'}")
        if s['running']:
            print(f"  PID:  {s['pid'] or 'active'}")
            print(f"  Port: {s['port']}")
            print(f"  URL:  {s['url']}")
        print(f"Active Workspace:   {active['name']} ({active['currentPath']})")
    elif args.command == "open":
        webbrowser.open(f"http://localhost:{args.port}")
    elif args.command == "mcp-test":
        success = run_mcp_test()
        sys.exit(0 if success else 1)
    elif args.command == "launcher":
        target = args.dir or get_active_workspace()["currentPath"]
        res = generate_workspace_launcher(target, overwrite=args.overwrite)
        print(f"✅ Generated/Updated universal workspace launcher at:\n   • {res['tasks_launcher']}")
    elif args.command == "update-launchers":
        cnt = update_all_recent_launchers()
        print(f"✅ Updated launchers in {cnt} workspace(s).")
    elif args.command == "copy-agents":
        target = args.dir or get_active_workspace()["currentPath"]
        res = copy_agent_files_to_workspace(target, overwrite=not args.no_overwrite)
        print(f"✅ Copied agent workflows to: {res['target']}")
        for item in res.get("copied", []):
            print(f"   • {item}")
    elif args.command == "quicklinks":
        run_quicklinks_cli(args.ql_args)
    elif args.command == "events":
        run_events_cli(args.ev_args)
    elif args.command == "webhook":
        run_quicklinks_cli(["webhook"] + args.wh_args)

# ==============================================================================
# ENTRY POINT & TOP-LEVEL CRASH PROTECTION
# ==============================================================================
if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        crash_log = os.path.join(STATION_HUB_DIR, "station-hub.log")
        with open(crash_log, "a", encoding="utf-8") as f:
            f.write("\n" + "=" * 60 + "\n")
            f.write(f"CRASH AT {time.strftime('%Y-%m-%d %H:%M:%S')}\n")
            traceback.print_exc(file=f)

        logger.critical(f"UNHANDLED CRASH: {e}")
        logger.critical(traceback.format_exc())
        print(f"\n❌ CRASHED: {e}")
        print(f"📄 Full traceback saved to: {crash_log}")
        input("\nPress Enter to exit...")

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { exec, execSync, spawn } from 'child_process';
import { WebSocketServer, WebSocket } from 'ws';
import {defineConfig, Plugin} from 'vite';

// LINT.IfChange(aistudio_media_plugin)
function aistudioMediaPlugin(): Plugin {
  return {
    name: 'vite-plugin-aistudio-media',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/assets/aistudio/')) {
          const rawPath = req.url.split('?')[0].split('#')[0];
          try {
            const decodedPath = decodeURIComponent(rawPath);
            const relativePath = decodedPath.replace(/^\//, '');
            const aistudioDir = path.resolve(
              __dirname,
              'public',
              'assets',
              'aistudio',
            );
            const filePath = path.resolve(__dirname, 'public', relativePath);
            if (
              filePath.startsWith(aistudioDir + path.sep) &&
              fs.existsSync(filePath) &&
              fs.statSync(filePath).isFile()
            ) {
              const ext = path.extname(filePath).toLowerCase();
              const mimeMap: Record<string, string> = {
                '.jpg': 'image/jpeg',
                '.jpeg': 'image/jpeg',
                '.png': 'image/png',
                '.gif': 'image/gif',
                '.webp': 'image/webp',
                '.svg': 'image/svg+xml',
                '.bmp': 'image/bmp',
                '.ico': 'image/x-icon',
                '.mp4': 'video/mp4',
                '.webm': 'video/webm',
                '.ogv': 'video/ogg',
                '.mp3': 'audio/mpeg',
                '.wav': 'audio/wav',
                '.ogg': 'audio/ogg',
                '.pdf': 'application/pdf',
              };
              res.setHeader(
                'Content-Type',
                mimeMap[ext] || 'application/octet-stream',
              );
              res.setHeader('Cache-Control', 'no-cache');
              fs.createReadStream(filePath).pipe(res);
              return;
            }
          } catch {
            // Fall through if URI decoding or file access fails
          }
        }
        next();
      });
    },
  };
}
// LINT.ThenChange(//depot/google3/java/com/google/alkali/boq/makersuite/applet_dev_service/templates/initializers/react_theme/vite.config.ts:aistudio_media_plugin)

function workspaceLocalApiPlugin(): Plugin {
  return {
    name: 'vite-plugin-workspace-local-api',
    configureServer(server) {
      const activeConfigFile = path.resolve(__dirname, '.workspace_active.json');

      const getActiveWorkspace = (): { currentPath: string; name: string; recent: Array<{ path: string; name: string; lastAccessed: number }> } => {
        try {
          if (fs.existsSync(activeConfigFile)) {
            const data = JSON.parse(fs.readFileSync(activeConfigFile, 'utf8'));
            if (data && data.currentPath && fs.existsSync(data.currentPath)) {
              return data;
            }
          }
        } catch {}
        return {
          currentPath: path.resolve(__dirname),
          name: path.basename(__dirname),
          recent: [{ path: path.resolve(__dirname), name: path.basename(__dirname), lastAccessed: Date.now() }]
        };
      };

      const saveActiveWorkspace = (wsPath: string, customName?: string) => {
        const resolved = path.resolve(wsPath);
        const name = customName || path.basename(resolved);
        const current = getActiveWorkspace();
        const existing = current.recent.filter(r => path.resolve(r.path) !== resolved);
        const updated = {
          currentPath: resolved,
          name,
          recent: [{ path: resolved, name, lastAccessed: Date.now() }, ...existing].slice(0, 15)
        };
        fs.writeFileSync(activeConfigFile, JSON.stringify(updated, null, 2), 'utf8');
        return updated;
      };

      // In-memory Mobile Tunnel process supervisor
      let activeTunnelChild: any = null;
      const activeTunnelInfo: {
        isRunning: boolean;
        pid?: number;
        mode?: 'persistent' | 'quick';
        publicUrl?: string;
        targetPort?: number;
        targetServiceLabel?: string;
        startedAt?: string;
        lastLogs: string[];
        error?: string;
        enabledServices?: { id: string; label: string; port: number; subdirectory?: string; url?: string }[];
        isMultiPort?: boolean;
      } = {
        isRunning: false,
        lastLogs: [],
      };

      // In-memory Web Terminal Sessions supervisor
      interface TerminalSession {
        id: string;
        title: string;
        runner: string;
        cwd: string;
        child: any;
        history: string;
        clients: Set<WebSocket>;
        status: 'running' | 'exited';
        exitCode?: number;
        createdAt: number;
        pid?: number;
      }

      const terminalSessions = new Map<string, TerminalSession>();

      function spawnTerminalSession(options: { runner?: string; command?: string; title?: string; cwd?: string }): TerminalSession {
        const sessionId = `term-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        const active = getActiveWorkspace();
        const wsPath = active.currentPath;
        let runner = (options.runner || 'powershell').toLowerCase();
        const customCwd = options.cwd ? path.resolve(wsPath, options.cwd) : wsPath;
        const targetCwd = fs.existsSync(customCwd) ? customCwd : wsPath;
        const title = options.title || (options.command ? options.command.slice(0, 32) : (runner === 'cmd' ? 'Command Prompt' : 'PowerShell'));

        let shellCmd = '';
        let shellArgs: string[] = [];

        if (process.platform === 'win32') {
          if (runner === 'cmd') {
            shellCmd = 'cmd.exe';
            shellArgs = [];
          } else if (runner === 'bash') {
            shellCmd = 'bash';
            shellArgs = [];
          } else if (runner === 'python') {
            shellCmd = 'python.exe';
            shellArgs = ['-i'];
          } else {
            shellCmd = 'powershell.exe';
            shellArgs = ['-NoLogo', '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', '-'];
          }
        } else {
          shellCmd = runner === 'bash' ? 'bash' : (process.env.SHELL || 'bash');
          shellArgs = [];
        }

        const child = spawn(shellCmd, shellArgs, {
          cwd: targetCwd,
          stdio: ['pipe', 'pipe', 'pipe'],
          env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' }
        });

        const session: TerminalSession = {
          id: sessionId,
          title,
          runner,
          cwd: targetCwd,
          child,
          history: '',
          clients: new Set<WebSocket>(),
          status: 'running',
          createdAt: Date.now(),
          pid: child.pid
        };

        const broadcast = (msg: any) => {
          const data = JSON.stringify(msg);
          session.clients.forEach(ws => {
            if (ws.readyState === WebSocket.OPEN) {
              try { ws.send(data); } catch {}
            }
          });
        };

        const appendHistory = (chunk: string) => {
          session.history += chunk;
          if (session.history.length > 80000) {
            session.history = session.history.slice(-60000);
          }
        };

        child.stdout?.on('data', (d: Buffer) => {
          const str = d.toString('utf8');
          appendHistory(str);
          broadcast({ type: 'output', data: str });
        });

        child.stderr?.on('data', (d: Buffer) => {
          const str = d.toString('utf8');
          appendHistory(str);
          broadcast({ type: 'output', data: str });
        });

        child.on('exit', (code: number) => {
          session.status = 'exited';
          session.exitCode = typeof code === 'number' ? code : 0;
          const exitMsg = `\r\n\x1b[90m[Process finished with exit code ${session.exitCode}]\x1b[0m\r\n`;
          appendHistory(exitMsg);
          broadcast({ type: 'exit', code: session.exitCode, message: exitMsg });
        });

        child.on('error', (err: any) => {
          const errMsg = `\r\n\x1b[31m[Failed to start shell: ${err.message}]\x1b[0m\r\n`;
          appendHistory(errMsg);
          broadcast({ type: 'output', data: errMsg });
        });

        // If an initial command was provided, write it after prompt settles
        if (options.command && options.command.trim()) {
          setTimeout(() => {
            if (session.status === 'running' && child.stdin && !child.stdin.destroyed) {
              child.stdin.write(options.command.trim() + '\r\n');
            }
          }, 350);
        }

        terminalSessions.set(sessionId, session);
        return session;
      }

      function killTerminalSession(sessionId: string): boolean {
        const session = terminalSessions.get(sessionId);
        if (!session) return false;
        if (session.status === 'running' && session.child && session.child.pid) {
          try {
            if (process.platform === 'win32') {
              exec(`taskkill /pid ${session.child.pid} /T /F`);
            } else {
              session.child.kill('SIGTERM');
            }
          } catch {}
        }
        session.status = 'exited';
        terminalSessions.delete(sessionId);
        return true;
      }


      const resolveZrokBinary = (): { found: boolean; path?: string; version?: string } => {
        const localBinZrok = path.resolve(__dirname, 'bin', 'zrok.exe');
        const localBinZrokLinux = path.resolve(__dirname, 'bin', 'zrok');
        if (fs.existsSync(localBinZrok)) {
          try {
            const out = execSync(`"${localBinZrok}" version`, { encoding: 'utf8', timeout: 3000 });
            const match = out.match(/v\d+\.\d+\.\d+(\s*\[.*?\])?/);
            return { found: true, path: localBinZrok, version: match ? match[0] : 'v0.4.45' };
          } catch {
            return { found: true, path: localBinZrok, version: 'v0.4.45' };
          }
        }
        if (fs.existsSync(localBinZrokLinux)) {
          try {
            const out = execSync(`"${localBinZrokLinux}" version`, { encoding: 'utf8', timeout: 3000 });
            const match = out.match(/v\d+\.\d+\.\d+(\s*\[.*?\])?/);
            return { found: true, path: localBinZrokLinux, version: match ? match[0] : 'v0.4.45' };
          } catch {
            return { found: true, path: localBinZrokLinux, version: 'v0.4.45' };
          }
        }

        try {
          const cmd = process.platform === 'win32' ? 'where.exe zrok' : 'which zrok';
          const foundPath = execSync(cmd, { encoding: 'utf8', timeout: 3000 }).trim().split(/\r?\n/)[0];
          if (foundPath && fs.existsSync(foundPath)) {
            const out = execSync(`"${foundPath}" version`, { encoding: 'utf8', timeout: 3000 });
            const match = out.match(/v\d+\.\d+\.\d+(\s*\[.*?\])?/);
            return { found: true, path: foundPath, version: match ? match[0] : 'system' };
          }
        } catch {}

        return { found: false };
      };

      const detectWorkspaceFiles = (wsPath: string) => {
        const tasksDir = path.join(wsPath, '.tasks');
        const hasTasksDir = fs.existsSync(tasksDir);
        const detected = {
          tasksDir: hasTasksDir,
          kanban: hasTasksDir && fs.existsSync(path.join(tasksDir, 'kanban.md')),
          sprint: hasTasksDir && fs.existsSync(path.join(tasksDir, 'sprint.json')),
          quicklinks: hasTasksDir && fs.existsSync(path.join(tasksDir, 'quicklinks.json')),
          events: hasTasksDir && fs.existsSync(path.join(tasksDir, 'events.json')),
          scripts: hasTasksDir && fs.existsSync(path.join(tasksDir, 'scripts.json')),
          webhook: hasTasksDir && fs.existsSync(path.join(tasksDir, 'webhook.json')),
          archive: hasTasksDir && fs.existsSync(path.join(tasksDir, 'archive.md')),
          workspaceJson: hasTasksDir && fs.existsSync(path.join(tasksDir, 'workspace.json')),
          tunnel: hasTasksDir && fs.existsSync(path.join(tasksDir, 'tunnel.json')),
          threads: hasTasksDir && fs.existsSync(path.join(tasksDir, 'threads.json')),
          notifications: hasTasksDir && fs.existsSync(path.join(tasksDir, 'notifications.json')),
          openStationLnk: fs.existsSync(path.join(wsPath, 'open-station.lnk')) || fs.existsSync(path.join(wsPath, 'open-station-win.lnk')),
          agentsMd: fs.existsSync(path.join(wsPath, 'AGENTS.md')),
          aiWorkflowMd: fs.existsSync(path.join(wsPath, 'AI_WORKFLOW.md')),
        };
        const isConfigured = Boolean(detected.kanban || fs.existsSync(path.join(wsPath, 'kanban.md')));
        return { hasTasksDir, detected, isConfigured };
      };

      const copyTasksStarterFiles = (wsPath: string) => {
        const tasksDir = path.join(wsPath, '.tasks');
        if (!fs.existsSync(tasksDir)) {
          fs.mkdirSync(tasksDir, { recursive: true });
        }
        const copiedFiles: string[] = [];

        // kanban.md
        const tasksKanban = path.join(tasksDir, 'kanban.md');
        const rootKanban = path.join(wsPath, 'kanban.md');
        const defaultKanban = path.resolve(__dirname, 'kanban.md');
        if (!fs.existsSync(tasksKanban)) {
          if (fs.existsSync(rootKanban)) {
            fs.copyFileSync(rootKanban, tasksKanban);
            copiedFiles.push('.tasks/kanban.md');
          } else if (fs.existsSync(defaultKanban)) {
            fs.copyFileSync(defaultKanban, tasksKanban);
            copiedFiles.push('.tasks/kanban.md');
          }
        }

        // archive.md
        const tasksArchive = path.join(tasksDir, 'archive.md');
        const rootArchive = path.join(wsPath, 'archive.md');
        const defaultArchive = path.resolve(__dirname, 'workspace_data', 'archive.md');
        if (!fs.existsSync(tasksArchive)) {
          if (fs.existsSync(rootArchive)) {
            fs.copyFileSync(rootArchive, tasksArchive);
            copiedFiles.push('.tasks/archive.md');
          } else if (fs.existsSync(defaultArchive)) {
            fs.copyFileSync(defaultArchive, tasksArchive);
            copiedFiles.push('.tasks/archive.md');
          } else {
            const initialArchive = `# ${path.basename(wsPath)} — Archive\n<!-- Format: v2 -->\n\n> Archived tasks from Station Hub\n> Format: v2\n\n## ✅ Archives\n\n_No archived items._\n`;
            fs.writeFileSync(tasksArchive, initialArchive, 'utf8');
            copiedFiles.push('.tasks/archive.md');
          }
        }

        // sprint.json
        const tasksSprint = path.join(tasksDir, 'sprint.json');
        const rootSprint = path.join(wsPath, 'sprint.json');
        const defaultBurndown = path.resolve(__dirname, 'workspace_data', 'burndown.json');
        if (!fs.existsSync(tasksSprint)) {
          if (fs.existsSync(rootSprint)) {
            fs.copyFileSync(rootSprint, tasksSprint);
            copiedFiles.push('.tasks/sprint.json');
          } else if (fs.existsSync(defaultBurndown)) {
            fs.copyFileSync(defaultBurndown, tasksSprint);
            copiedFiles.push('.tasks/sprint.json');
          }
        }

        // quicklinks.json
        const tasksQuicklinks = path.join(tasksDir, 'quicklinks.json');
        const rootQuicklinks = path.join(wsPath, 'quicklinks.json');
        const defaultQuicklinks = path.resolve(__dirname, 'workspace_data', 'quicklinks.json');
        if (!fs.existsSync(tasksQuicklinks)) {
          if (fs.existsSync(rootQuicklinks)) {
            fs.copyFileSync(rootQuicklinks, tasksQuicklinks);
            copiedFiles.push('.tasks/quicklinks.json');
          } else if (fs.existsSync(defaultQuicklinks)) {
            fs.copyFileSync(defaultQuicklinks, tasksQuicklinks);
            copiedFiles.push('.tasks/quicklinks.json');
          }
        }

        // events.json
        const tasksEvents = path.join(tasksDir, 'events.json');
        const rootEvents = path.join(wsPath, 'events.json');
        const defaultEvents = path.resolve(__dirname, 'workspace_data', 'events.json');
        if (!fs.existsSync(tasksEvents)) {
          if (fs.existsSync(rootEvents)) {
            fs.copyFileSync(rootEvents, tasksEvents);
            copiedFiles.push('.tasks/events.json');
          } else if (fs.existsSync(defaultEvents)) {
            fs.copyFileSync(defaultEvents, tasksEvents);
            copiedFiles.push('.tasks/events.json');
          }
        }

        // scripts.json
        const tasksScripts = path.join(tasksDir, 'scripts.json');
        const rootScripts = path.join(wsPath, 'scripts.json');
        const defaultScriptsFile = path.resolve(__dirname, 'workspace_data', 'scripts.json');
        if (!fs.existsSync(tasksScripts)) {
          if (fs.existsSync(rootScripts)) {
            fs.copyFileSync(rootScripts, tasksScripts);
            copiedFiles.push('.tasks/scripts.json');
          } else if (fs.existsSync(defaultScriptsFile)) {
            fs.copyFileSync(defaultScriptsFile, tasksScripts);
            copiedFiles.push('.tasks/scripts.json');
          }
        }

        // webhook.json
        const tasksWebhook = path.join(tasksDir, 'webhook.json');
        const rootWebhook = path.join(wsPath, 'webhook.json');
        const defaultWebhookFile = path.resolve(__dirname, 'workspace_data', 'webhook.json');
        if (!fs.existsSync(tasksWebhook)) {
          if (fs.existsSync(rootWebhook)) {
            fs.copyFileSync(rootWebhook, tasksWebhook);
            copiedFiles.push('.tasks/webhook.json');
          } else if (fs.existsSync(defaultWebhookFile)) {
            fs.copyFileSync(defaultWebhookFile, tasksWebhook);
            copiedFiles.push('.tasks/webhook.json');
          } else {
            const defaultWebhookData = { enabled: false, url: '', provider: 'n8n' };
            fs.writeFileSync(tasksWebhook, JSON.stringify(defaultWebhookData, null, 2), 'utf8');
            copiedFiles.push('.tasks/webhook.json');
          }
        }

        // workspace.json
        const tasksWorkspace = path.join(tasksDir, 'workspace.json');
        const rootWorkspace = path.join(wsPath, 'workspace.json');
        if (!fs.existsSync(tasksWorkspace)) {
          if (fs.existsSync(rootWorkspace)) {
            fs.copyFileSync(rootWorkspace, tasksWorkspace);
            copiedFiles.push('.tasks/workspace.json');
          } else {
            const initialSettings = {
              name: path.basename(wsPath),
              description: '16-Column Kanban • Timeblock Routines • Burndown Velocity',
              emoji: '💼',
              color: '#3b82f6',
              badgeBgClass: 'bg-blue-500/10'
            };
            fs.writeFileSync(tasksWorkspace, JSON.stringify(initialSettings, null, 2), 'utf8');
            copiedFiles.push('.tasks/workspace.json');
          }
        }

        // tunnel.json
        const tasksTunnel = path.join(tasksDir, 'tunnel.json');
        const rootTunnel = path.join(wsPath, 'tunnel.json');
        const defaultTunnelFile = path.resolve(__dirname, 'workspace_data', 'tunnel.json');
        if (!fs.existsSync(tasksTunnel)) {
          if (fs.existsSync(rootTunnel)) {
            fs.copyFileSync(rootTunnel, tasksTunnel);
            copiedFiles.push('.tasks/tunnel.json');
          } else if (fs.existsSync(defaultTunnelFile)) {
            fs.copyFileSync(defaultTunnelFile, tasksTunnel);
            copiedFiles.push('.tasks/tunnel.json');
          } else {
            const defaultTunnelData = {
              mode: 'persistent',
              token: '',
              vanityName: '',
              basicAuthEnabled: true,
              basicAuthUser: 'station',
              basicAuthPass: '',
              activeTargetId: 'station-hub',
              targetServices: [
                { id: 'station-hub', label: 'Station Hub UI', port: 3000, enabled: true, isStationHub: true, description: 'Primary Station Hub Kanban board & optimization stations' },
                { id: 'n8n', label: 'n8n Automation Engine', port: 5678, enabled: false, description: 'Universal workflow automation and webhook engine' },
                { id: 'api', label: 'Python / Backend API', port: 8000, enabled: false, description: 'Local FastAPI / Flask / Python script runner' }
              ],
              autoStartWithStation: false
            };
            fs.writeFileSync(tasksTunnel, JSON.stringify(defaultTunnelData, null, 2), 'utf8');
            copiedFiles.push('.tasks/tunnel.json');
          }
        }

        return { tasksDir, copiedFiles };
      };

      const parseJsonBody = (req: any): Promise<any> => {
        return new Promise((resolve) => {
          let body = '';
          req.on('data', (chunk: any) => { body += chunk; });
          req.on('end', () => {
            try {
              resolve(body ? JSON.parse(body) : {});
            } catch {
              resolve({});
            }
          });
          req.on('error', () => resolve({}));
        });
      };

      const sendJson = (res: any, status: number, data: any) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache');
        res.statusCode = status;
        res.end(JSON.stringify(data));
      };

      // Attach WebSocket server for interactive web terminal streaming
      if (server.httpServer) {
        const wss = new WebSocketServer({ noServer: true });

        server.httpServer.on('upgrade', (req, socket, head) => {
          try {
            const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
            if (url.pathname === '/api/terminal/ws') {
              wss.handleUpgrade(req, socket, head, (ws) => {
                wss.emit('connection', ws, req);
              });
            }
          } catch {}
        });

        wss.on('connection', (ws: WebSocket, req: any) => {
          try {
            const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
            const sessionId = url.searchParams.get('sessionId') || '';
            const session = terminalSessions.get(sessionId);
            if (!session) {
              ws.send(JSON.stringify({ type: 'error', message: 'Session not found or expired' }));
              ws.close();
              return;
            }

            session.clients.add(ws);

            // Replay existing history immediately
            if (session.history) {
              ws.send(JSON.stringify({
                type: 'history',
                data: session.history,
                status: session.status,
                title: session.title,
                runner: session.runner
              }));
            }

            ws.on('message', (raw: any) => {
              try {
                const msg = JSON.parse(raw.toString());
                if (msg.type === 'input' && typeof msg.data === 'string') {
                  if (session.status === 'running' && session.child?.stdin && !session.child.stdin.destroyed) {
                    session.child.stdin.write(msg.data);
                  }
                } else if (msg.type === 'run' && typeof msg.command === 'string') {
                  if (session.status === 'running' && session.child?.stdin && !session.child.stdin.destroyed) {
                    session.child.stdin.write(msg.command + '\r\n');
                  }
                } else if (msg.type === 'kill') {
                  killTerminalSession(sessionId);
                }
              } catch {}
            });

            ws.on('close', () => {
              session.clients.delete(ws);
            });
          } catch {}
        });
      }

      server.middlewares.use(async (req, res, next) => {
        const parsedUrl = new URL(req.url || '', 'http://localhost:3000');
        const pathname = parsedUrl.pathname;

        if (!pathname.startsWith('/api/workspace') && !pathname.startsWith('/api/terminal')) {
          return next();
        }


        try {
          const active = getActiveWorkspace();
          const wsPath = active.currentPath;

          // 1. GET /api/workspace/info
          if (pathname === '/api/workspace/info' && req.method === 'GET') {
            const { hasTasksDir, detected, isConfigured } = detectWorkspaceFiles(wsPath);
            return sendJson(res, 200, {
              success: true,
              currentPath: wsPath,
              name: active.name,
              recent: active.recent,
              hasTasksDir,
              detected,
              isConfigured
            });
          }

          // 2. POST /api/workspace/set
          if (pathname === '/api/workspace/set' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const targetPath = body.workspacePath ? path.resolve(body.workspacePath) : wsPath;
            if (!fs.existsSync(targetPath)) {
              return sendJson(res, 400, { success: false, error: 'Path does not exist on disk' });
            }
            const updated = saveActiveWorkspace(targetPath, body.name);
            const { hasTasksDir, detected, isConfigured } = detectWorkspaceFiles(targetPath);
            return sendJson(res, 200, {
              success: true,
              currentPath: updated.currentPath,
              name: updated.name,
              recent: updated.recent,
              hasTasksDir,
              detected,
              isConfigured
            });
          }

          // 2a. POST /api/workspace/copy-tasks-files
          if (pathname === '/api/workspace/copy-tasks-files' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const targetPath = body.workspacePath ? path.resolve(body.workspacePath) : wsPath;
            const { copiedFiles } = copyTasksStarterFiles(targetPath);
            const { hasTasksDir, detected, isConfigured } = detectWorkspaceFiles(targetPath);
            return sendJson(res, 200, {
              success: true,
              targetPath,
              copiedFiles,
              hasTasksDir,
              detected,
              isConfigured,
              message: `Copied ${copiedFiles.length} starter file(s) into .tasks/`
            });
          }

          // 2b. POST /api/workspace/open-shell
          if (pathname === '/api/workspace/open-shell' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const runner = (body.runner || 'powershell').toLowerCase();
            const customCwd = body.cwd ? path.resolve(wsPath, body.cwd) : wsPath;
            const targetCwd = fs.existsSync(customCwd) ? customCwd : wsPath;

            if (process.platform === 'win32') {
              let winCmd = '';
              if (runner === 'cmd') {
                winCmd = `start "Station Hub: Command Prompt" cmd.exe /k "cd /d "${targetCwd}""`;
              } else if (runner === 'bash') {
                winCmd = `start "Station Hub: Bash" bash -c "cd '${targetCwd}'; exec bash"`;
              } else {
                const escapedPath = targetCwd.replace(/'/g, "''");
                winCmd = `start "Station Hub: PowerShell" powershell.exe -NoExit -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '${escapedPath}'"`;
              }
              exec(winCmd, { cwd: targetCwd }, (err) => {
                if (err) console.warn('[OPEN-SHELL-WIN-ERR]', err);
              });
            } else {
              const termCmd = process.platform === 'darwin'
                ? `osascript -e 'tell app "Terminal" to do script "cd \\"${targetCwd}\\""'`
                : `x-terminal-emulator -e "bash -c 'cd \\"${targetCwd}\\" && exec bash'" || gnome-terminal --working-directory="${targetCwd}"`;
              exec(termCmd, { cwd: targetCwd }, (err) => {
                if (err) console.warn('[OPEN-SHELL-ERR]', err);
              });
            }

            return sendJson(res, 200, {
              success: true,
              runner,
              cwd: targetCwd,
              message: `Opened ${runner} in ${targetCwd}`
            });
          }

          // 2c. POST /api/workspace/copy-shortcut
          if (pathname === '/api/workspace/copy-shortcut' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const targetPath = body.workspacePath ? path.resolve(body.workspacePath) : wsPath;
            const targetOs = (body.os || 'win').toLowerCase();
            const hubDir = path.resolve(__dirname);
            const copiedFiles: string[] = [];

            if (targetOs === 'win') {
              const winFiles = ['open-station.lnk', 'open-station-win.lnk', 'open-station.bat'];
              for (const file of winFiles) {
                const src = path.join(hubDir, file);
                const dst = path.join(targetPath, file);
                if (fs.existsSync(src) && path.resolve(targetPath) !== path.resolve(hubDir)) {
                  try {
                    fs.copyFileSync(src, dst);
                    copiedFiles.push(file);
                  } catch {}
                }
              }
            } else if (targetOs === 'linux') {
              const linuxFiles = ['open-station-linux.sh', 'open-station-linux.desktop', 'start.sh'];
              for (const file of linuxFiles) {
                const src = path.join(hubDir, file);
                const dst = path.join(targetPath, file);
                if (fs.existsSync(src) && path.resolve(targetPath) !== path.resolve(hubDir)) {
                  try {
                    fs.copyFileSync(src, dst);
                    copiedFiles.push(file);
                  } catch {}
                }
              }
            } else if (targetOs === 'mac') {
              const macFiles = ['open-station-mac.command', 'open-station-linux.sh'];
              for (const file of macFiles) {
                const src = path.join(hubDir, file);
                const dst = path.join(targetPath, file);
                if (fs.existsSync(src) && path.resolve(targetPath) !== path.resolve(hubDir)) {
                  try {
                    fs.copyFileSync(src, dst);
                    copiedFiles.push(file);
                  } catch {}
                }
              }
            }

            const copied = copiedFiles.length > 0;
            return sendJson(res, 200, {
              success: true,
              copied,
              targetPath,
              targetOs,
              copiedFiles,
              message: copied 
                ? `Copied ${targetOs.toUpperCase()} launcher (${copiedFiles.join(', ')}) to workspace root` 
                : `No ${targetOs.toUpperCase()} launcher files found`
            });
          }

          // 2d. POST /api/workspace/update-launcher
          if (pathname === '/api/workspace/update-launcher' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const targetPath = body.workspacePath ? path.resolve(body.workspacePath) : wsPath;
            const hubDir = path.resolve(__dirname);
            const tasksDir = path.join(targetPath, '.tasks');
            if (!fs.existsSync(tasksDir)) {
              fs.mkdirSync(tasksDir, { recursive: true });
            }

            // Copy open-station.lnk and open-station-win.lnk to root
            const winFiles = ['open-station.lnk', 'open-station-win.lnk'];
            for (const file of winFiles) {
              const src = path.join(hubDir, file);
              const dst = path.join(targetPath, file);
              if (fs.existsSync(src) && path.resolve(targetPath) !== path.resolve(hubDir)) {
                try { fs.copyFileSync(src, dst); } catch {}
              }
            }

            return sendJson(res, 200, {
              success: true,
              hubDir,
              targetPath,
              message: `Updated workspace launcher shortcut to point to Station Hub at ${hubDir}`
            });
          }

          // 2c. GET /api/workspace/settings
          if (pathname === '/api/workspace/settings' && req.method === 'GET') {
            const tasksWorkspace = path.join(wsPath, '.tasks', 'workspace.json');
            const rootWorkspace = path.join(wsPath, 'workspace.json');
            let targetFile = tasksWorkspace;
            if (!fs.existsSync(tasksWorkspace) && fs.existsSync(rootWorkspace)) {
              targetFile = rootWorkspace;
            }

            if (fs.existsSync(targetFile)) {
              try {
                const data = JSON.parse(fs.readFileSync(targetFile, 'utf8'));
                return sendJson(res, 200, { success: true, settings: data, location: path.relative(wsPath, targetFile) });
              } catch (e: any) {
                return sendJson(res, 500, { success: false, error: e.message });
              }
            }

            const defaultSettings = {
              name: active.name || path.basename(wsPath),
              description: '16-Column Kanban • Timeblock Routines • Burndown Velocity',
              emoji: '💼',
              color: '#3b82f6',
              badgeBgClass: 'bg-blue-500/10'
            };
            return sendJson(res, 200, { success: true, settings: defaultSettings, location: '.tasks/workspace.json' });
          }

          // 2d. POST /api/workspace/settings
          if (pathname === '/api/workspace/settings' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const settings = body.settings || body;
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const tasksWorkspace = path.join(tasksDir, 'workspace.json');
            const rootWorkspace = path.join(wsPath, 'workspace.json');
            const text = JSON.stringify(settings, null, 2);
            fs.writeFileSync(tasksWorkspace, text, 'utf8');
            try { fs.writeFileSync(rootWorkspace, text, 'utf8'); } catch {}

            // Also update .workspace_active.json with new name if provided
            if (settings.name && settings.name.trim()) {
              saveActiveWorkspace(wsPath, settings.name.trim());
            }

            return sendJson(res, 200, { success: true, settings });
          }

          // 2e. POST /api/workspace/copy-agent-files
          if (pathname === '/api/workspace/copy-agent-files' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const targetPath = body.workspacePath ? path.resolve(body.workspacePath) : wsPath;
            const hubDir = path.resolve(__dirname);
            const overwrite = body.overwrite !== false;

            if (!fs.existsSync(targetPath)) {
              fs.mkdirSync(targetPath, { recursive: true });
            }

            const copiedFiles: string[] = [];

            // 1. AGENTS.md
            const srcAgents = path.join(hubDir, 'AGENTS.md');
            const dstAgents = path.join(targetPath, 'AGENTS.md');
            if (fs.existsSync(srcAgents) && path.resolve(targetPath) !== path.resolve(hubDir)) {
              if (overwrite || !fs.existsSync(dstAgents)) {
                fs.copyFileSync(srcAgents, dstAgents);
                copiedFiles.push('AGENTS.md');
              }
            }

            // 2. AI_WORKFLOW.md
            const srcWorkflow = path.join(hubDir, 'AI_WORKFLOW.md');
            const dstWorkflow = path.join(targetPath, 'AI_WORKFLOW.md');
            if (fs.existsSync(srcWorkflow) && path.resolve(targetPath) !== path.resolve(hubDir)) {
              if (overwrite || !fs.existsSync(dstWorkflow)) {
                fs.copyFileSync(srcWorkflow, dstWorkflow);
                copiedFiles.push('AI_WORKFLOW.md');
              }
            }

            return sendJson(res, 200, {
              success: true,
              hubDir,
              targetPath,
              copiedFiles,
              message: `Copied/updated ${copiedFiles.length} agent workflow item(s) to ${targetPath}`
            });
          }

          // 3. GET /api/workspace/kanban
          if (pathname === '/api/workspace/kanban' && req.method === 'GET') {
            const tasksKanban = path.join(wsPath, '.tasks', 'kanban.md');
            const rootKanban = path.join(wsPath, 'kanban.md');
            let filePath = tasksKanban;
            let location = '.tasks/kanban.md';

            if (!fs.existsSync(tasksKanban) && fs.existsSync(rootKanban)) {
              filePath = rootKanban;
              location = 'kanban.md';
            }

            if (fs.existsSync(filePath)) {
              const content = fs.readFileSync(filePath, 'utf8');
              return sendJson(res, 200, { success: true, content, location, filePath });
            } else {
              return sendJson(res, 404, { success: false, error: 'kanban.md not found' });
            }
          }

          // 4. POST /api/workspace/kanban
          if (pathname === '/api/workspace/kanban' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const content = body.content || '';
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });

            const tasksKanban = path.join(tasksDir, 'kanban.md');
            const rootKanban = path.join(wsPath, 'kanban.md');
            fs.writeFileSync(tasksKanban, content, 'utf8');
            try {
              fs.writeFileSync(rootKanban, content, 'utf8');
            } catch {}

            return sendJson(res, 200, { success: true, writtenTo: ['.tasks/kanban.md', 'kanban.md'] });
          }

          // 5. GET /api/workspace/burndown-files
          if (pathname === '/api/workspace/burndown-files' && req.method === 'GET') {
            const tasksDir = path.join(wsPath, '.tasks');
            const filesMap = new Map<string, { name: string; relativePath: string; isDefault: boolean; size: number; mtime: string }>();

            if (fs.existsSync(tasksDir)) {
              const entries = fs.readdirSync(tasksDir);
              entries.forEach(f => {
                if (f.endsWith('.json') && (f.includes('sprint') || f.includes('burndown'))) {
                  const stat = fs.statSync(path.join(tasksDir, f));
                  filesMap.set(f, {
                    name: f,
                    relativePath: `.tasks/${f}`,
                    isDefault: false,
                    size: stat.size,
                    mtime: stat.mtime.toISOString()
                  });
                }
              });
            }

            // Also check root for any sprint or burndown JSON
            const rootEntries = fs.readdirSync(wsPath);
            rootEntries.forEach(f => {
              if (f.endsWith('.json') && (f.includes('sprint') || f.includes('burndown'))) {
                if (!filesMap.has(f)) {
                  const stat = fs.statSync(path.join(wsPath, f));
                  filesMap.set(f, {
                    name: f,
                    relativePath: f,
                    isDefault: false,
                    size: stat.size,
                    mtime: stat.mtime.toISOString()
                  });
                }
              }
            });

            const filesList = Array.from(filesMap.values());
            // Sort: sprint.json first, then burndown-tracker.json, then alphabetical
            filesList.sort((a, b) => {
              if (a.name === 'sprint.json') return -1;
              if (b.name === 'sprint.json') return 1;
              if (a.name === 'burndown-tracker.json') return -1;
              if (b.name === 'burndown-tracker.json') return 1;
              return a.name.localeCompare(b.name);
            });

            if (filesList.length > 0) {
              filesList[0].isDefault = true;
            }

            return sendJson(res, 200, { success: true, files: filesList });
          }

          // 6. GET /api/workspace/burndown
          if (pathname === '/api/workspace/burndown' && req.method === 'GET') {
            const requestedFile = parsedUrl.searchParams.get('file') || 'sprint.json';
            const safeFile = path.basename(requestedFile);

            const tasksFile = path.join(wsPath, '.tasks', safeFile);
            const rootFile = path.join(wsPath, safeFile);
            let targetFile = tasksFile;

            if (!fs.existsSync(tasksFile) && fs.existsSync(rootFile)) {
              targetFile = rootFile;
            }

            if (fs.existsSync(targetFile)) {
              try {
                const text = fs.readFileSync(targetFile, 'utf8');
                const data = JSON.parse(text);
                // Validate minimum burndown schema: must have a sprints array
                if (!data || !Array.isArray(data.sprints)) {
                  return sendJson(res, 400, { success: false, error: `${safeFile} is not a valid sprint/burndown file (missing sprints array)` });
                }
                return sendJson(res, 200, { success: true, filename: safeFile, data, location: path.relative(wsPath, targetFile) });
              } catch (e: any) {
                return sendJson(res, 500, { success: false, error: `Invalid JSON in ${safeFile}: ${e.message}` });
              }
            } else {
              return sendJson(res, 404, { success: false, error: `Burndown file ${safeFile} not found` });
            }
          }

          // 7. POST /api/workspace/burndown
          if (pathname === '/api/workspace/burndown' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const fileName = path.basename(body.filename || 'sprint.json');
            const data = body.data;
            if (!data) {
              return sendJson(res, 400, { success: false, error: 'Missing data in request body' });
            }

            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const text = JSON.stringify(data, null, 2);
            const tasksFile = path.join(tasksDir, fileName);
            const rootFile = path.join(wsPath, fileName);

            fs.writeFileSync(tasksFile, text, 'utf8');
            try {
              fs.writeFileSync(rootFile, text, 'utf8');
            } catch {}

            return sendJson(res, 200, { success: true, filename: fileName });
          }

          // 7b. DELETE /api/workspace/burndown
          if (pathname === '/api/workspace/burndown' && req.method === 'DELETE') {
            const requestedFile = parsedUrl.searchParams.get('file') || '';
            if (!requestedFile) {
              return sendJson(res, 400, { success: false, error: 'Missing file parameter' });
            }
            const safeFile = path.basename(requestedFile);
            const tasksFile = path.join(wsPath, '.tasks', safeFile);
            const rootFile = path.join(wsPath, safeFile);
            let deleted = false;
            if (fs.existsSync(tasksFile)) {
              try { fs.unlinkSync(tasksFile); deleted = true; } catch (e) {}
            }
            if (fs.existsSync(rootFile)) {
              try { fs.unlinkSync(rootFile); deleted = true; } catch (e) {}
            }
            return sendJson(res, 200, { success: true, deleted, filename: safeFile });
          }

          // 8. GET /api/workspace/archive
          if (pathname === '/api/workspace/archive' && req.method === 'GET') {
            const tasksArchive = path.join(wsPath, '.tasks', 'archive.md');
            const rootArchive = path.join(wsPath, 'archive.md');
            let targetFile = tasksArchive;
            if (!fs.existsSync(tasksArchive) && fs.existsSync(rootArchive)) {
              targetFile = rootArchive;
            }
            if (fs.existsSync(targetFile)) {
              const content = fs.readFileSync(targetFile, 'utf8');
              return sendJson(res, 200, { success: true, content, location: path.relative(wsPath, targetFile) });
            } else {
              return sendJson(res, 200, { success: true, content: '', location: '.tasks/archive.md' });
            }
          }

          // 9. POST /api/workspace/archive
          if (pathname === '/api/workspace/archive' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const content = body.content || '';
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const tasksArchive = path.join(tasksDir, 'archive.md');
            const rootArchive = path.join(wsPath, 'archive.md');
            fs.writeFileSync(tasksArchive, content, 'utf8');
            try {
              fs.writeFileSync(rootArchive, content, 'utf8');
            } catch {}
            return sendJson(res, 200, { success: true });
          }

          // 10. GET /api/workspace/browse
          if (pathname === '/api/workspace/browse' && req.method === 'GET') {
            const queryDir = parsedUrl.searchParams.get('dir') || wsPath;
            const targetDir = path.resolve(queryDir);
            if (!fs.existsSync(targetDir)) {
              return sendJson(res, 400, { success: false, error: 'Directory not found' });
            }
            try {
              const entries = fs.readdirSync(targetDir, { withFileTypes: true });
              const subdirs = entries
                .filter(e => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
                .map(e => ({
                  name: e.name,
                  path: path.join(targetDir, e.name),
                  hasTasks: fs.existsSync(path.join(targetDir, e.name, '.tasks'))
                }))
                .slice(0, 50);

              const parent = path.dirname(targetDir);
              return sendJson(res, 200, {
                success: true,
                current: targetDir,
                parent: parent !== targetDir ? parent : null,
                directories: subdirs
              });
            } catch (e: any) {
              return sendJson(res, 500, { success: false, error: e.message });
            }
          }

          // 11. GET /api/workspace/quicklinks
          if (pathname === '/api/workspace/quicklinks' && req.method === 'GET') {
            const tasksQuick = path.join(wsPath, '.tasks', 'quicklinks.json');
            const rootQuick = path.join(wsPath, 'quicklinks.json');
            const defaultQuick = path.resolve(__dirname, 'workspace_data', 'quicklinks.json');

            let targetFile = tasksQuick;
            if (!fs.existsSync(tasksQuick)) {
              if (fs.existsSync(rootQuick)) targetFile = rootQuick;
              else if (fs.existsSync(defaultQuick)) targetFile = defaultQuick;
            }

            if (fs.existsSync(targetFile)) {
              try {
                const data = JSON.parse(fs.readFileSync(targetFile, 'utf8'));
                return sendJson(res, 200, { success: true, data, location: path.relative(wsPath, targetFile) });
              } catch (e: any) {
                return sendJson(res, 500, { success: false, error: e.message });
              }
            }
            return sendJson(res, 200, { success: true, data: { links: [] }, location: '.tasks/quicklinks.json' });
          }

          // 12. POST /api/workspace/quicklinks
          if (pathname === '/api/workspace/quicklinks' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const data = body.data || body;
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const text = JSON.stringify(data, null, 2);
            const tasksQuick = path.join(tasksDir, 'quicklinks.json');
            const rootQuick = path.join(wsPath, 'quicklinks.json');

            fs.writeFileSync(tasksQuick, text, 'utf8');
            try { fs.writeFileSync(rootQuick, text, 'utf8'); } catch {}
            return sendJson(res, 200, { success: true });
          }

          // 13. GET /api/workspace/events
          if (pathname === '/api/workspace/events' && req.method === 'GET') {
            const tasksEvts = path.join(wsPath, '.tasks', 'events.json');
            const rootEvts = path.join(wsPath, 'events.json');
            const defaultEvts = path.resolve(__dirname, 'workspace_data', 'events.json');

            let targetFile = tasksEvts;
            if (!fs.existsSync(tasksEvts)) {
              if (fs.existsSync(rootEvts)) targetFile = rootEvts;
              else if (fs.existsSync(defaultEvts)) targetFile = defaultEvts;
            }

            if (fs.existsSync(targetFile)) {
              try {
                const data = JSON.parse(fs.readFileSync(targetFile, 'utf8'));
                return sendJson(res, 200, { success: true, data, location: path.relative(wsPath, targetFile) });
              } catch (e: any) {
                return sendJson(res, 500, { success: false, error: e.message });
              }
            }
            return sendJson(res, 200, { success: true, data: [], location: '.tasks/events.json' });
          }

          // 14. POST /api/workspace/events
          if (pathname === '/api/workspace/events' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const data = body.data || body;
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const text = JSON.stringify(data, null, 2);
            const tasksEvts = path.join(tasksDir, 'events.json');
            const rootEvts = path.join(wsPath, 'events.json');

            fs.writeFileSync(tasksEvts, text, 'utf8');
            try { fs.writeFileSync(rootEvts, text, 'utf8'); } catch {}
            return sendJson(res, 200, { success: true });
          }

          // 15. GET /api/workspace/webhook
          if (pathname === '/api/workspace/webhook' && req.method === 'GET') {
            const tasksWebhook = path.join(wsPath, '.tasks', 'webhook.json');
            const rootWebhook = path.join(wsPath, 'webhook.json');
            let targetFile = tasksWebhook;
            if (!fs.existsSync(tasksWebhook) && fs.existsSync(rootWebhook)) targetFile = rootWebhook;

            if (fs.existsSync(targetFile)) {
              try {
                const data = JSON.parse(fs.readFileSync(targetFile, 'utf8'));
                return sendJson(res, 200, { success: true, data });
              } catch (e: any) {
                return sendJson(res, 500, { success: false, error: e.message });
              }
            }
            return sendJson(res, 200, { success: true, data: { enabled: false, url: '', provider: 'n8n' } });
          }

          // 16. POST /api/workspace/webhook
          if (pathname === '/api/workspace/webhook' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const text = JSON.stringify(body, null, 2);
            const tasksWebhook = path.join(tasksDir, 'webhook.json');
            const rootWebhook = path.join(wsPath, 'webhook.json');

            fs.writeFileSync(tasksWebhook, text, 'utf8');
            try { fs.writeFileSync(rootWebhook, text, 'utf8'); } catch {}
            return sendJson(res, 200, { success: true });
          }

          // 17. POST /api/workspace/webhook/inbound (Universal Inbound Webhook for n8n, Zapier, Make, and AI Agents)
          if (pathname === '/api/workspace/webhook/inbound' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const action = body.action || (body.task ? 'create_task' : (body.event ? 'create_event' : 'notification'));

            if (action === 'create_task' || action === 'task') {
              const taskData = body.task || body;
              const tasksKanban = path.join(wsPath, '.tasks', 'kanban.md');
              const rootKanban = path.join(wsPath, 'kanban.md');
              let content = '';
              if (fs.existsSync(tasksKanban)) content = fs.readFileSync(tasksKanban, 'utf8');
              else if (fs.existsSync(rootKanban)) content = fs.readFileSync(rootKanban, 'utf8');

              // Find next TASK-XXX number
              const matches = [...content.matchAll(/###\s+TASK-(\d{3})/g)];
              let maxNum = 0;
              for (const m of matches) {
                const n = parseInt(m[1], 10);
                if (n > maxNum) maxNum = n;
              }
              const newId = `TASK-${String(maxNum + 1).padStart(3, '0')}`;
              const title = taskData.title || taskData.summary || 'New Task from Webhook';
              const station = taskData.station || '1.0 Lifestyle & Career';
              const status = taskData.status || 'to-do';
              const priority = taskData.priority || 'Medium';
              const bursts = taskData.bursts || 1;
              const burstsSpent = taskData.burstsSpent || 0;
              const category = taskData.category || 'General';
              const tags = Array.isArray(taskData.tags) ? taskData.tags.join(' ') : (taskData.tags || '#webhook');
              const externalLink = taskData.externalLink || taskData.url || '';
              const notes = taskData.notes || taskData.description || `Received via Inbound Webhook on ${new Date().toISOString()}`;

              const subtasksStr = Array.isArray(taskData.subtasks)
                ? taskData.subtasks.map((st: string) => `- [ ] ${st}`).join('\n')
                : '- [ ] Initial review';

              const newTaskBlock = `\n### ${newId} | ${title}\n**Status**: ${status}\n**Station**: ${station}\n**Bursts**: ${bursts} | **BurstsSpent**: ${burstsSpent}\n**Priority**: ${priority} | **Category**: ${category}\n${externalLink ? `**ExternalLink**: ${externalLink}\n` : ''}**Tags**: ${tags}\n**Subtasks**:\n${subtasksStr}\n**Notes**:\n${notes}\n`;

              let newContent = content;
              if (newContent.includes('## Tasks')) {
                newContent = newContent.replace('## Tasks', `## Tasks\n${newTaskBlock}`);
              } else {
                newContent = `${newContent}\n## Tasks\n${newTaskBlock}`;
              }

              fs.writeFileSync(tasksKanban, newContent, 'utf8');
              try { fs.writeFileSync(rootKanban, newContent, 'utf8'); } catch {}

              return sendJson(res, 200, {
                success: true,
                message: `Task ${newId} created successfully in .tasks/kanban.md`,
                taskId: newId,
                task: { id: newId, title, status, station }
              });
            }

            if (action === 'update_task') {
              const taskId = body.taskId || body.id;
              if (!taskId) return sendJson(res, 400, { success: false, error: 'Missing taskId' });

              const tasksKanban = path.join(wsPath, '.tasks', 'kanban.md');
              const rootKanban = path.join(wsPath, 'kanban.md');
              let content = '';
              if (fs.existsSync(tasksKanban)) content = fs.readFileSync(tasksKanban, 'utf8');
              else if (fs.existsSync(rootKanban)) content = fs.readFileSync(rootKanban, 'utf8');

              const updates = body.updates || body;
              let updated = false;

              if (updates.status) {
                const regex = new RegExp(`(###\\s+${taskId}[\\s\\S]*?\\*\\*Status\\*\\*:\\s*)([a-zA-Z0-9_-]+)`);
                if (regex.test(content)) {
                  content = content.replace(regex, `$1${updates.status}`);
                  updated = true;
                }
              }

              if (updates.notes) {
                const regex = new RegExp(`(###\\s+${taskId}[\\s\\S]*?\\*\\*Notes\\*\\*:\\n)([\\s\\S]*?)(?=\\n###|$)`);
                if (regex.test(content)) {
                  content = content.replace(regex, `$1$2\n- ${updates.notes}\n`);
                  updated = true;
                }
              }

              if (updated) {
                fs.writeFileSync(tasksKanban, content, 'utf8');
                try { fs.writeFileSync(rootKanban, content, 'utf8'); } catch {}
                return sendJson(res, 200, { success: true, message: `Task ${taskId} updated successfully` });
              } else {
                return sendJson(res, 404, { success: false, error: `Task ${taskId} not found or no valid fields to update` });
              }
            }

            if (action === 'create_event' || action === 'event') {
              const evtData = body.event || body;
              const tasksEvts = path.join(wsPath, '.tasks', 'events.json');
              const rootEvts = path.join(wsPath, 'events.json');
              let eventsList: any[] = [];
              if (fs.existsSync(tasksEvts)) {
                try { eventsList = JSON.parse(fs.readFileSync(tasksEvts, 'utf8')); } catch {}
              }

              const newEvent = {
                id: evtData.id || `evt-inbound-${Date.now()}`,
                summary: evtData.summary || evtData.title || 'Inbound Routine Event',
                description: evtData.description || 'Created via inbound webhook',
                startTime: evtData.startTime || '09:00',
                endTime: evtData.endTime || '10:00',
                stationId: evtData.stationId || '1.0 Lifestyle & Career',
                recurrence: evtData.recurrence || ['RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'],
                linkedCardId: evtData.linkedCardId || undefined
              };

              eventsList.push(newEvent);
              const text = JSON.stringify(eventsList, null, 2);
              fs.writeFileSync(tasksEvts, text, 'utf8');
              try { fs.writeFileSync(rootEvts, text, 'utf8'); } catch {}

              return sendJson(res, 200, { success: true, message: 'Event created successfully', event: newEvent });
            }

            if (action === 'notification' || action === 'notify') {
              const message = body.message || body.text || 'Inbound webhook notification received';
              console.log(`[STATION-HUB-WEBHOOK-INBOUND] ${new Date().toISOString()} - ${message}`);
              return sendJson(res, 200, { success: true, message: 'Notification received', logged: message });
            }

            return sendJson(res, 400, { success: false, error: `Unsupported webhook action: ${action}. Use create_task, update_task, create_event, or notification.` });
          }

          // 18. GET /api/workspace/scripts
          if (pathname === '/api/workspace/scripts' && req.method === 'GET') {
            const scriptsPath = path.join(wsPath, '.tasks', 'scripts.json');
            const defaultScripts = [
              {
                id: 'script-start-hub',
                label: 'Start Station Hub',
                command: 'python station-hub.py start',
                runner: 'python',
                category: 'file',
                icon: '🚀',
                executionMode: 'window',
                description: 'Launch Station Hub dev server in dedicated window'
              },
              {
                id: 'script-git-status',
                label: 'Git Status',
                command: 'git status',
                runner: 'cmd',
                category: 'command',
                icon: '🐙',
                executionMode: 'background',
                description: 'Check modified and untracked repository files'
              },
              {
                id: 'script-list-quicklinks',
                label: 'List Quicklinks',
                command: 'node scripts/station-hub.mjs list',
                runner: 'cmd',
                category: 'file',
                icon: '🔗',
                executionMode: 'background',
                description: 'List bookmarked tools via Station Hub CLI'
              },
              {
                id: 'script-upcoming-events',
                label: 'Upcoming Routines',
                command: 'node scripts/events.mjs upcoming --hours 24',
                runner: 'cmd',
                category: 'file',
                icon: '📅',
                executionMode: 'background',
                description: 'Check next 24h of scheduled timeblocks'
              },
              {
                id: 'script-powershell-cli',
                label: 'Open PowerShell',
                command: 'powershell',
                runner: 'powershell',
                category: 'command',
                icon: '💻',
                executionMode: 'window',
                description: 'Launch interactive PowerShell terminal at workspace root'
              }
            ];

            if (fs.existsSync(scriptsPath)) {
              try {
                const parsed = JSON.parse(fs.readFileSync(scriptsPath, 'utf8'));
                const list = Array.isArray(parsed) ? parsed : (parsed.scripts || defaultScripts);
                return sendJson(res, 200, { success: true, scripts: list });
              } catch (e: any) {
                return sendJson(res, 500, { success: false, error: e.message });
              }
            } else {
              return sendJson(res, 200, { success: true, scripts: defaultScripts });
            }
          }

          // 19. POST /api/workspace/scripts
          if (pathname === '/api/workspace/scripts' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const scripts = body.scripts || body;
            const tasksDir = path.join(wsPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const scriptsPath = path.join(tasksDir, 'scripts.json');
            fs.writeFileSync(scriptsPath, JSON.stringify(scripts, null, 2), 'utf8');
            return sendJson(res, 200, { success: true, message: 'Custom scripts saved successfully' });
          }

          // 20. POST /api/workspace/run-script
          if (pathname === '/api/workspace/run-script' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const command = (body.command || '').trim();
            if (!command) {
              return sendJson(res, 400, { success: false, error: 'Command string or script path is required' });
            }

            let runner = (body.runner || 'auto').toLowerCase();
            const executionMode = body.executionMode || 'background';
            const customCwd = body.cwd ? path.resolve(wsPath, body.cwd) : wsPath;
            const targetCwd = fs.existsSync(customCwd) ? customCwd : wsPath;

            // Auto-detect runner from file extension or command
            if (runner === 'auto') {
              const cleanCmd = command.replace(/["']/g, '').trim();
              const firstToken = cleanCmd.split(/\s+/)[0];
              const ext = path.extname(firstToken).toLowerCase();
              if (ext === '.bat' || ext === '.cmd') runner = 'cmd';
              else if (ext === '.ps1') runner = 'powershell';
              else if (ext === '.py') runner = 'python';
              else if (ext === '.go') runner = 'go';
              else if (ext === '.sh') runner = 'bash';
              else if (cleanCmd.startsWith('python ') || cleanCmd.startsWith('py ')) runner = 'python';
              else if (cleanCmd.startsWith('go ')) runner = 'go';
              else if (process.platform === 'win32') runner = 'powershell';
              else runner = 'bash';
            }

            const startTime = Date.now();

            if (executionMode === 'window') {
              if (process.platform === 'win32') {
                let winCmd = '';
                if (runner === 'powershell') {
                  const escapedPath = targetCwd.replace(/'/g, "''");
                  winCmd = `start "Station Hub: PowerShell" powershell.exe -NoExit -ExecutionPolicy Bypass -Command "Set-Location -LiteralPath '${escapedPath}'; ${command}"`;
                } else if (runner === 'python') {
                  winCmd = `start "Station Hub: Python" cmd.exe /k "cd /d "${targetCwd}" && python ${command}"`;
                } else if (runner === 'go') {
                  winCmd = `start "Station Hub: Go" cmd.exe /k "cd /d "${targetCwd}" && go run ${command}"`;
                } else if (runner === 'bash') {
                  winCmd = `start "Station Hub: Bash" bash -c "cd '${targetCwd}' && ${command}; exec bash"`;
                } else {
                  winCmd = `start "Station Hub: Command Prompt" cmd.exe /k "cd /d "${targetCwd}" && ${command}"`;
                }

                exec(winCmd, { cwd: targetCwd }, (err) => {
                  if (err) console.warn('[RUN-SCRIPT-WINDOW-ERR]', err);
                });
              } else {
                const fallbackCmd = runner === 'python' ? `python3 ${command}` : (runner === 'go' ? `go run ${command}` : command);
                exec(fallbackCmd, { cwd: targetCwd }, (err) => {
                  if (err) console.warn('[RUN-SCRIPT-ERR]', err);
                });
              }

              return sendJson(res, 200, {
                success: true,
                mode: 'window',
                runner,
                command,
                cwd: targetCwd,
                message: `Spawned interactive terminal window (${runner})`
              });
            } else {
              // Background execution with captured stdout/stderr
              let shellCmd = '';
              if (process.platform === 'win32') {
                if (runner === 'powershell') {
                  shellCmd = `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& { ${command} }"`;
                } else if (runner === 'python') {
                  shellCmd = `python ${command}`;
                } else if (runner === 'go') {
                  shellCmd = `go run ${command}`;
                } else if (runner === 'bash') {
                  shellCmd = `bash -c "${command}"`;
                } else {
                  shellCmd = `cmd.exe /c "${command}"`;
                }
              } else {
                shellCmd = runner === 'python' ? `python3 ${command}` : (runner === 'go' ? `go run ${command}` : command);
              }

              exec(shellCmd, { cwd: targetCwd, timeout: 60000, maxBuffer: 1024 * 1024 * 5 }, (error, stdout, stderr) => {
                const durationMs = Date.now() - startTime;
                const exitCode = error ? (typeof error.code === 'number' ? error.code : 1) : 0;
                return sendJson(res, 200, {
                  success: exitCode === 0,
                  exitCode,
                  stdout: stdout ? stdout.toString() : '',
                  stderr: stderr ? stderr.toString() : (error ? error.message : ''),
                  durationMs,
                  runner,
                  command,
                  cwd: targetCwd,
                  mode: 'background'
                });
              });
            }
            return;
          }

          // ==========================================
          // Terminal Sessions Endpoints
          // ==========================================

          // GET /api/terminal/sessions
          if (pathname === '/api/terminal/sessions' && req.method === 'GET') {
            const list = Array.from(terminalSessions.values()).map(s => ({
              id: s.id,
              title: s.title,
              runner: s.runner,
              status: s.status,
              cwd: s.cwd,
              createdAt: s.createdAt,
              pid: s.pid,
              exitCode: s.exitCode
            }));
            return sendJson(res, 200, { success: true, sessions: list });
          }

          // POST /api/terminal/spawn
          if (pathname === '/api/terminal/spawn' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const session = spawnTerminalSession(body);
            return sendJson(res, 200, {
              success: true,
              session: {
                id: session.id,
                title: session.title,
                runner: session.runner,
                status: session.status,
                cwd: session.cwd,
                createdAt: session.createdAt,
                pid: session.pid
              }
            });
          }

          // POST /api/terminal/kill
          if (pathname === '/api/terminal/kill' && req.method === 'POST') {
            const body = await parseJsonBody(req);
            const killed = killTerminalSession(body.sessionId);
            return sendJson(res, 200, { success: killed });
          }

          // ==========================================
          // 23. GET /api/workspace/tunnel/status
          // ==========================================
          if (req.method === 'GET' && pathname === '/api/workspace/tunnel/status') {

            const binary = resolveZrokBinary();
            const zrokHomeV2 = path.join(os.homedir(), '.zrok2');
            const zrokHomeV1 = path.join(os.homedir(), '.zrok');
            const isEnvEnabled = fs.existsSync(path.join(zrokHomeV2, 'environment.json')) || fs.existsSync(path.join(zrokHomeV1, 'environment.json'));

            return sendJson(res, 200, {
              success: true,
              status: {
                isRunning: Boolean(activeTunnelInfo.isRunning && activeTunnelChild),
                pid: activeTunnelInfo.pid,
                mode: activeTunnelInfo.mode,
                publicUrl: activeTunnelInfo.publicUrl,
                targetPort: activeTunnelInfo.targetPort || 3000,
                targetServiceLabel: activeTunnelInfo.targetServiceLabel,
                startedAt: activeTunnelInfo.startedAt,
                binaryInstalled: binary.found,
                binaryPath: '\\station-hub\\bin\\' + path.basename(binary.path || 'zrok.exe'),
                version: binary.version,
                isEnvironmentEnabled: isEnvEnabled,
                lastLogs: activeTunnelInfo.lastLogs.slice(-25),
                error: activeTunnelInfo.error,
                enabledServices: activeTunnelInfo.enabledServices || [],
                isMultiPort: activeTunnelInfo.isMultiPort || false,
              },
            });
          }

          // ==========================================
          // 24. GET /api/workspace/tunnel/config
          // ==========================================
          if (req.method === 'GET' && pathname === '/api/workspace/tunnel/config') {
            const activeWs = getActiveWorkspace();
            const tasksTunnel = path.join(activeWs.currentPath, '.tasks', 'tunnel.json');
            const rootTunnel = path.join(activeWs.currentPath, 'tunnel.json');
            const defaultTunnelFile = path.resolve(__dirname, 'workspace_data', 'tunnel.json');

            let config: any = null;
            if (fs.existsSync(tasksTunnel)) {
              try { config = JSON.parse(fs.readFileSync(tasksTunnel, 'utf8')); } catch {}
            } else if (fs.existsSync(rootTunnel)) {
              try { config = JSON.parse(fs.readFileSync(rootTunnel, 'utf8')); } catch {}
            } else if (fs.existsSync(defaultTunnelFile)) {
              try { config = JSON.parse(fs.readFileSync(defaultTunnelFile, 'utf8')); } catch {}
            }

            if (!config) {
              config = {
                mode: 'persistent',
                token: '',
                vanityName: '',
                basicAuthEnabled: true,
                basicAuthUser: 'station',
                basicAuthPass: '',
                targetServices: [
                  { id: 'station-hub', label: 'Station Hub UI', port: 3000, enabled: true, isStationHub: true, isRootFallback: true, subdirectory: 'stationhub', description: 'Primary Station Hub Kanban board & optimization stations' },
                  { id: 'n8n', label: 'n8n Automation Engine', port: 5678, enabled: false, subdirectory: 'n8n', description: 'Universal workflow automation and webhook engine' },
                  { id: 'api', label: 'Python / Backend API', port: 8000, enabled: false, subdirectory: 'api', description: 'Local FastAPI / Flask / Python script runner' }
                ],
                autoStartWithStation: false
              };
            }

            return sendJson(res, 200, { success: true, config });
          }

          // ==========================================
          // 25. POST /api/workspace/tunnel/config
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/workspace/tunnel/config') {
            const body = await parseJsonBody(req);
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            if (!fs.existsSync(tasksDir)) {
              fs.mkdirSync(tasksDir, { recursive: true });
            }
            const tasksTunnel = path.join(tasksDir, 'tunnel.json');
            fs.writeFileSync(tasksTunnel, JSON.stringify(body, null, 2), 'utf8');

            // Automatically register vanity host to allowed hosts
            if (body.vanityName && body.vanityName.trim()) {
              const allowedHostsFile = path.join(tasksDir, 'allowed_hosts.json');
              let curHosts: string[] = [];
              let curAllowAll = true;
              if (fs.existsSync(allowedHostsFile)) {
                try {
                  const ahData = JSON.parse(fs.readFileSync(allowedHostsFile, 'utf8'));
                  curAllowAll = ahData.allowAll !== false;
                  curHosts = Array.isArray(ahData.hosts) ? ahData.hosts : [];
                } catch {}
              }
              const vHost = `${body.vanityName.trim()}.shares.zrok.io`;
              if (!curHosts.includes(vHost)) curHosts.push(vHost);
              if (!curHosts.includes('.shares.zrok.io')) curHosts.push('.shares.zrok.io');
              fs.writeFileSync(allowedHostsFile, JSON.stringify({ allowAll: curAllowAll, hosts: curHosts }, null, 2), 'utf8');
            }

            return sendJson(res, 200, { success: true, message: 'Tunnel configuration saved', config: body });
          }

          // ==========================================
          // GET /api/workspace/allowed-hosts
          // ==========================================
          if (req.method === 'GET' && pathname === '/api/workspace/allowed-hosts') {
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            const allowedHostsFile = path.join(tasksDir, 'allowed_hosts.json');
            const tunnelFile = path.join(tasksDir, 'tunnel.json');
            let allowAll = true;
            const hostsSet = new Set<string>([
              '.shares.zrok.io',
              '.share.zrok.io',
              'bongangubo.shares.zrok.io',
            ]);
            let vanityName = '';

            if (fs.existsSync(tunnelFile)) {
              try {
                const tData = JSON.parse(fs.readFileSync(tunnelFile, 'utf8'));
                vanityName = tData.vanityName || '';
                if (vanityName) {
                  hostsSet.add(`${vanityName}.shares.zrok.io`);
                  hostsSet.add(`${vanityName}.share.zrok.io`);
                }
                if (tData.allowAllHosts !== undefined) allowAll = Boolean(tData.allowAllHosts);
                if (Array.isArray(tData.allowedHosts)) {
                  tData.allowedHosts.forEach((h: string) => { if (h && h.trim()) hostsSet.add(h.trim()); });
                }
              } catch {}
            }

            if (fs.existsSync(allowedHostsFile)) {
              try {
                const data = JSON.parse(fs.readFileSync(allowedHostsFile, 'utf8'));
                if (data.allowAll !== undefined) allowAll = Boolean(data.allowAll);
                if (Array.isArray(data.hosts)) {
                  data.hosts.forEach((h: string) => { if (h && h.trim()) hostsSet.add(h.trim()); });
                }
              } catch {}
            }

            const activeHost = vanityName ? `${vanityName}.shares.zrok.io` : 'bongangubo.shares.zrok.io';
            return sendJson(res, 200, {
              success: true,
              config: {
                allowAll,
                hosts: Array.from(hostsSet)
              },
              activeTunnelHost: activeHost
            });
          }

          // ==========================================
          // POST /api/workspace/allowed-hosts
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/workspace/allowed-hosts') {
            const body = await parseJsonBody(req);
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const allowedHostsFile = path.join(tasksDir, 'allowed_hosts.json');
            const tunnelFile = path.join(tasksDir, 'tunnel.json');

            const allowAll = body.allowAll !== false;
            const hosts = Array.isArray(body.hosts) ? body.hosts.map((h: string) => h.trim()).filter(Boolean) : [];

            const savedData = { allowAll, hosts };
            fs.writeFileSync(allowedHostsFile, JSON.stringify(savedData, null, 2), 'utf8');

            if (fs.existsSync(tunnelFile)) {
              try {
                const tData = JSON.parse(fs.readFileSync(tunnelFile, 'utf8'));
                tData.allowAllHosts = allowAll;
                tData.allowedHosts = hosts;
                fs.writeFileSync(tunnelFile, JSON.stringify(tData, null, 2), 'utf8');
              } catch {}
            }

            return sendJson(res, 200, { success: true, config: savedData, message: 'Allowed hosts updated successfully' });
          }

          // ==========================================
          // GET /api/workspace/threads
          // ==========================================
          if (req.method === 'GET' && pathname === '/api/workspace/threads') {
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            const threadsFile = path.join(tasksDir, 'threads.json');
            if (fs.existsSync(threadsFile)) {
              try {
                const data = JSON.parse(fs.readFileSync(threadsFile, 'utf8'));
                return sendJson(res, 200, { success: true, data, location: '.tasks/threads.json' });
              } catch {}
            }
            return sendJson(res, 200, {
              success: true,
              data: { threads: {}, lastUpdated: new Date().toISOString() },
              location: '.tasks/threads.json'
            });
          }

          // ==========================================
          // POST /api/workspace/threads
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/workspace/threads') {
            const body = await parseJsonBody(req);
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const threadsFile = path.join(tasksDir, 'threads.json');
            const dataToSave = body.data || body;
            fs.writeFileSync(threadsFile, JSON.stringify(dataToSave, null, 2), 'utf8');
            return sendJson(res, 200, { success: true, message: 'Threads saved successfully', data: dataToSave });
          }

          // ==========================================
          // DELETE /api/workspace/threads (Flush)
          // ==========================================
          if (req.method === 'DELETE' && pathname === '/api/workspace/threads') {
            const cardId = parsedUrl.searchParams.get('cardId');
            const flushAll = parsedUrl.searchParams.get('all') === 'true' || !cardId;
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            const threadsFile = path.join(tasksDir, 'threads.json');

            let currentData: any = { threads: {}, lastUpdated: new Date().toISOString() };
            if (fs.existsSync(threadsFile)) {
              try {
                currentData = JSON.parse(fs.readFileSync(threadsFile, 'utf8'));
                if (!currentData.threads) currentData.threads = {};
              } catch {}
            }

            if (flushAll) {
              currentData.threads = {};
              currentData.lastUpdated = new Date().toISOString();
            } else if (cardId && currentData.threads[cardId]) {
              delete currentData.threads[cardId];
              currentData.lastUpdated = new Date().toISOString();
            }

            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            fs.writeFileSync(threadsFile, JSON.stringify(currentData, null, 2), 'utf8');
            return sendJson(res, 200, {
              success: true,
              message: flushAll ? 'All conversation threads flushed successfully' : `Thread for ${cardId} flushed successfully`,
              data: currentData
            });
          }

          // ==========================================
          // GET /api/workspace/notifications
          // ==========================================
          if (req.method === 'GET' && pathname === '/api/workspace/notifications') {
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            const notifsFile = path.join(tasksDir, 'notifications.json');
            if (fs.existsSync(notifsFile)) {
              try {
                const data = JSON.parse(fs.readFileSync(notifsFile, 'utf8'));
                return sendJson(res, 200, { success: true, data, location: '.tasks/notifications.json' });
              } catch {}
            }
            return sendJson(res, 200, {
              success: true,
              data: { notifications: [], lastUpdated: new Date().toISOString() },
              location: '.tasks/notifications.json'
            });
          }

          // ==========================================
          // POST /api/workspace/notifications
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/workspace/notifications') {
            const body = await parseJsonBody(req);
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            const notifsFile = path.join(tasksDir, 'notifications.json');
            const dataToSave = body.data || body;
            fs.writeFileSync(notifsFile, JSON.stringify(dataToSave, null, 2), 'utf8');
            return sendJson(res, 200, { success: true, message: 'Notifications saved successfully', data: dataToSave });
          }

          // ==========================================
          // DELETE /api/workspace/notifications (Flush)
          // ==========================================
          if (req.method === 'DELETE' && pathname === '/api/workspace/notifications') {
            const notifId = parsedUrl.searchParams.get('id');
            const markAllRead = parsedUrl.searchParams.get('markRead') === 'true';
            const flushAll = parsedUrl.searchParams.get('all') === 'true';
            const activeWs = getActiveWorkspace();
            const tasksDir = path.join(activeWs.currentPath, '.tasks');
            const notifsFile = path.join(tasksDir, 'notifications.json');

            let currentData: any = { notifications: [], lastUpdated: new Date().toISOString() };
            if (fs.existsSync(notifsFile)) {
              try {
                currentData = JSON.parse(fs.readFileSync(notifsFile, 'utf8'));
                if (!Array.isArray(currentData.notifications)) currentData.notifications = [];
              } catch {}
            }

            if (flushAll) {
              currentData.notifications = [];
              currentData.lastUpdated = new Date().toISOString();
            } else if (markAllRead) {
              const now = new Date().toISOString();
              currentData.notifications = currentData.notifications.map((n: any) => ({ ...n, read: true, readAt: now }));
              currentData.lastUpdated = now;
            } else if (notifId) {
              currentData.notifications = currentData.notifications.filter((n: any) => n.id !== notifId);
              currentData.lastUpdated = new Date().toISOString();
            }

            if (!fs.existsSync(tasksDir)) fs.mkdirSync(tasksDir, { recursive: true });
            fs.writeFileSync(notifsFile, JSON.stringify(currentData, null, 2), 'utf8');
            return sendJson(res, 200, {
              success: true,
              message: flushAll
                ? 'All notifications flushed successfully'
                : markAllRead
                ? 'All notifications marked as read'
                : `Notification removed`,
              data: currentData
            });
          }


          // ==========================================
          // 26. POST /api/workspace/tunnel/install-binary
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/workspace/tunnel/install-binary') {
            const binDir = path.resolve(__dirname, 'bin');
            if (!fs.existsSync(binDir)) {
              fs.mkdirSync(binDir, { recursive: true });
            }

            try {
              if (process.platform === 'win32') {
                const tarUrl = 'https://github.com/openziti/zrok/releases/download/v0.4.45/zrok_0.4.45_windows_amd64.tar.gz';
                const tarPath = path.join(binDir, 'zrok.tar.gz');
                execSync(`curl.exe -L -o "${tarPath}" "${tarUrl}"`, { timeout: 120000 });
                execSync(`tar.exe -xzf "${tarPath}" -C "${binDir}"`, { timeout: 30000 });
                if (fs.existsSync(tarPath)) fs.unlinkSync(tarPath);
              } else if (process.platform === 'darwin') {
                const tarUrl = 'https://github.com/openziti/zrok/releases/download/v0.4.45/zrok_0.4.45_darwin_amd64.tar.gz';
                const tarPath = path.join(binDir, 'zrok.tar.gz');
                execSync(`curl -L -o "${tarPath}" "${tarUrl}"`, { timeout: 120000 });
                execSync(`tar -xzf "${tarPath}" -C "${binDir}"`, { timeout: 30000 });
                if (fs.existsSync(tarPath)) fs.unlinkSync(tarPath);
              } else {
                const tarUrl = 'https://github.com/openziti/zrok/releases/download/v0.4.45/zrok_0.4.45_linux_amd64.tar.gz';
                const tarPath = path.join(binDir, 'zrok.tar.gz');
                execSync(`curl -L -o "${tarPath}" "${tarUrl}"`, { timeout: 120000 });
                execSync(`tar -xzf "${tarPath}" -C "${binDir}"`, { timeout: 30000 });
                if (fs.existsSync(tarPath)) fs.unlinkSync(tarPath);
              }

              const resolved = resolveZrokBinary();
              if (resolved.found) {
                return sendJson(res, 200, { success: true, version: resolved.version, binaryPath: resolved.path, message: `Successfully installed zrok ${resolved.version}` });
              } else {
                return sendJson(res, 500, { success: false, error: 'Extraction completed but binary could not be verified' });
              }
            } catch (err: any) {
              return sendJson(res, 500, { success: false, error: `Installation failed: ${err.message}` });
            }
          }

          // ==========================================
          // 27. POST /api/workspace/tunnel/start
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/workspace/tunnel/start') {
            const body = await parseJsonBody(req);
            const binary = resolveZrokBinary();
            if (!binary.found || !binary.path) {
              return sendJson(res, 400, { success: false, error: 'Zrok binary is not installed on this system. Please click "Install Zrok CLI" first.' });
            }

            const mode = body.mode || 'persistent';
            const token = (body.token || '').trim();
            const vanityName = (body.vanityName || '').trim();
            const basicAuthEnabled = Boolean(body.basicAuthEnabled);
            const basicAuthUser = (body.basicAuthUser || '').trim();
            const basicAuthPass = (body.basicAuthPass || '').trim();

            // Parse enabled target services from the request body
            const allServices: any[] = body.targetServices || [];
            const enabledServices = allServices.filter((s: any) => s.enabled && s.port > 0);

            if (enabledServices.length === 0) {
              return sendJson(res, 400, { success: false, error: 'At least one target service must be enabled before starting the tunnel.' });
            }

            const isMultiPort = enabledServices.length > 1;
            const primaryService = enabledServices.find((s: any) => s.isRootFallback) || enabledServices[0];
            const targetPort = primaryService.port;
            const targetServiceLabel = isMultiPort
              ? `${enabledServices.length} services (${enabledServices.map((s: any) => s.label).join(', ')})`
              : primaryService.label || `Port ${targetPort}`;

            // 1. Enable environment if token is provided and not enabled yet
            const zrokHomeV2 = path.join(os.homedir(), '.zrok2');
            const zrokHomeV1 = path.join(os.homedir(), '.zrok');
            const isEnvEnabled = fs.existsSync(path.join(zrokHomeV2, 'environment.json')) || fs.existsSync(path.join(zrokHomeV1, 'environment.json'));
            if (!isEnvEnabled && token) {
              try {
                execSync(`"${binary.path}" enable --headless "${token}"`, { timeout: 20000, encoding: 'utf8' });
              } catch (enableErr: any) {
                return sendJson(res, 400, { success: false, error: `Zrok enable failed: ${enableErr.message || 'Invalid enable token'}` });
              }
            }

            // 2. Kill any currently running tunnel process
            if (activeTunnelChild) {
              try {
                if (process.platform === 'win32' && activeTunnelChild.pid) {
                  execSync(`taskkill /F /PID ${activeTunnelChild.pid} /T`);
                } else {
                  activeTunnelChild.kill('SIGTERM');
                }
              } catch {}
              activeTunnelChild = null;
            }

            activeTunnelInfo.isRunning = false;
            activeTunnelInfo.error = undefined;
            activeTunnelInfo.lastLogs = [];
            activeTunnelInfo.targetPort = targetPort;
            activeTunnelInfo.targetServiceLabel = targetServiceLabel;
            activeTunnelInfo.mode = mode;
            activeTunnelInfo.isMultiPort = isMultiPort;

            // 3. Generate Caddyfile for multi-port routing
            let caddyfilePath: string | null = null;

            if (isMultiPort) {
              const activeWs = getActiveWorkspace();
              const tasksDir = path.join(activeWs.currentPath, '.tasks');
              if (!fs.existsSync(tasksDir)) {
                fs.mkdirSync(tasksDir, { recursive: true });
              }
              caddyfilePath = path.join(tasksDir, 'tunnel_caddy.Caddyfile');

              // Build Caddyfile content with handle_path blocks for each enabled service
              let caddyContent = 'http:// {\n';
              caddyContent += '    bind {{ .ZrokBindAddress }}\n\n';

              for (const svc of enabledServices) {
                const subdir = (svc.subdirectory || svc.id || '').replace(/^\/|\/$/g, '');
                if (subdir) {
                  caddyContent += `    # ${svc.label} (Port ${svc.port})\n`;
                  caddyContent += `    handle_path /${subdir}/* {\n`;
                  caddyContent += `        reverse_proxy 127.0.0.1:${svc.port} {\n`;
                  caddyContent += `            header_up Host {host}\n`;
                  caddyContent += `        }\n`;
                  caddyContent += `    }\n\n`;
                }
              }

              // Root fallback — the service marked isRootFallback handles /
              const rootFallback = enabledServices.find((s: any) => s.isRootFallback) || enabledServices[0];
              caddyContent += `    # Root fallback -> ${rootFallback.label} (Port ${rootFallback.port})\n`;
              caddyContent += `    handle /* {\n`;
              caddyContent += `        reverse_proxy 127.0.0.1:${rootFallback.port} {\n`;
              caddyContent += `            header_up Host {host}\n`;
              caddyContent += `        }\n`;
              caddyContent += `    }\n`;

              caddyContent += '}\n';

              fs.writeFileSync(caddyfilePath, caddyContent, 'utf8');
              activeTunnelInfo.lastLogs.push(`[${new Date().toLocaleTimeString()}] Generated Caddyfile for ${enabledServices.length} services at ${caddyfilePath}`);
            }

            const isV2 = binary.version ? !binary.version.startsWith('v0.') : true;
            const domainSuffix = isV2 ? 'shares.zrok.io' : 'share.zrok.io';

            // Build the base URL for service URL generation
            const baseUrl = vanityName ? `https://${vanityName}.${domainSuffix}` : '';

            // Track enabled services with their URLs
            activeTunnelInfo.enabledServices = enabledServices.map((svc: any) => ({
              id: svc.id,
              label: svc.label,
              port: svc.port,
              subdirectory: svc.subdirectory,
              url: isMultiPort && baseUrl && svc.subdirectory
                ? `${baseUrl}/${svc.subdirectory}`
                : baseUrl || undefined,
            }));

            // 4. Launch according to mode
            if (mode === 'persistent') {
              if (!vanityName) {
                return sendJson(res, 400, { success: false, error: 'A vanity subdomain name is required for Persistent Mode (e.g. "bongangubo").' });
              }

              let child: any;

              if (isV2) {
                // Zrok v2 workflow: create/reserve name, then share public -n public:<name>
                try {
                  execSync(`"${binary.path}" create name "${vanityName}"`, { timeout: 10000, encoding: 'utf8' });
                } catch {}
                try {
                  execSync(`"${binary.path}" modify name "${vanityName}" -r`, { timeout: 10000, encoding: 'utf8' });
                } catch {}

                // Clean up any stale active share in current environment targeting this vanity name
                try {
                  const listOut = execSync(`"${binary.path}" list shares --json`, { timeout: 10000, encoding: 'utf8' });
                  const sharesData = JSON.parse(listOut);
                  if (Array.isArray(sharesData?.shares)) {
                    for (const sh of sharesData.shares) {
                      const endpoints = sh.frontendEndpoints || [];
                      const matchesVanity = endpoints.some((ep: string) => ep.includes(vanityName));
                      if (sh.shareToken && (matchesVanity || sh.shareToken === vanityName)) {
                        try { execSync(`"${binary.path}" delete share "${sh.shareToken}"`, { timeout: 8000 }); } catch {}
                      }
                    }
                  }
                } catch {}

                let args: string[];
                if (isMultiPort && caddyfilePath) {
                  args = ['share', 'public', caddyfilePath, '-b', 'caddy', '-n', `public:${vanityName}`, '--headless'];
                } else {
                  args = ['share', 'public', `http://localhost:${targetPort}`, '-n', `public:${vanityName}`, '--headless'];
                }
                if (basicAuthEnabled && basicAuthUser && basicAuthPass) {
                  args.push('--basic-auth', `${basicAuthUser}:${basicAuthPass}`);
                }

                child = spawn(binary.path, args, {
                  stdio: ['ignore', 'pipe', 'pipe'],
                  detached: false,
                });
              } else {
                // Zrok v1 legacy fallback: release, reserve public, then share reserved
                try {
                  execSync(`"${binary.path}" release "${vanityName}"`, { timeout: 10000, encoding: 'utf8' });
                } catch {}

                try {
                  let reserveCmd: string;
                  if (isMultiPort && caddyfilePath) {
                    reserveCmd = `"${binary.path}" reserve public "${caddyfilePath}" --unique-name "${vanityName}" --backend-mode caddy`;
                  } else {
                    reserveCmd = `"${binary.path}" reserve public http://localhost:${targetPort} --unique-name "${vanityName}" --backend-mode proxy`;
                  }
                  if (basicAuthEnabled && basicAuthUser && basicAuthPass) {
                    reserveCmd += ` --basic-auth "${basicAuthUser}:${basicAuthPass}"`;
                  }
                  execSync(reserveCmd, { timeout: 15000, encoding: 'utf8' });
                } catch (resErr: any) {
                  const msg = resErr.stdout || resErr.stderr || resErr.message || '';
                  if (!msg.toLowerCase().includes('already') && !msg.toLowerCase().includes('duplicate') && !msg.toLowerCase().includes('exists')) {
                    console.warn('[ZROK-RESERVE-INFO]', msg);
                  }
                }

                child = spawn(binary.path, ['share', 'reserved', vanityName, '--headless'], {
                  stdio: ['ignore', 'pipe', 'pipe'],
                  detached: false,
                });
              }

              activeTunnelChild = child;
              activeTunnelInfo.isRunning = true;
              activeTunnelInfo.pid = child.pid;
              activeTunnelInfo.publicUrl = `https://${vanityName}.${domainSuffix}`;
              activeTunnelInfo.startedAt = new Date().toLocaleTimeString();

              const handleOutput = (d: any) => {
                const txt = d.toString();
                activeTunnelInfo.lastLogs.push(...txt.split(/\r?\n/).filter(Boolean));
                if (activeTunnelInfo.lastLogs.length > 50) activeTunnelInfo.lastLogs.splice(0, activeTunnelInfo.lastLogs.length - 50);

                const urlMatch = txt.match(/https?:\/\/[a-zA-Z0-9-]+\.(?:share|shares)\.zrok\.io/);
                if (urlMatch && !activeTunnelInfo.publicUrl) {
                  activeTunnelInfo.publicUrl = urlMatch[0];
                }
              };

              child.stdout?.on('data', handleOutput);
              child.stderr?.on('data', handleOutput);

              child.on('close', (code: any) => {
                activeTunnelInfo.isRunning = false;
                if (code !== 0 && code !== null) {
                  activeTunnelInfo.error = `Tunnel process exited with code ${code}`;
                }
                activeTunnelChild = null;
              });

              child.on('error', (err: any) => {
                activeTunnelInfo.isRunning = false;
                activeTunnelInfo.error = err.message;
                activeTunnelChild = null;
              });

              await new Promise(r => setTimeout(r, 1500));

              return sendJson(res, 200, {
                success: true,
                message: `Persistent tunnel active at ${activeTunnelInfo.publicUrl}${isMultiPort ? ` with ${enabledServices.length} services` : ''}`,
                status: {
                  isRunning: activeTunnelInfo.isRunning,
                  pid: activeTunnelInfo.pid,
                  mode: 'persistent',
                  publicUrl: activeTunnelInfo.publicUrl,
                  targetPort,
                  targetServiceLabel,
                  startedAt: activeTunnelInfo.startedAt,
                  binaryInstalled: true,
                  version: binary.version,
                  lastLogs: activeTunnelInfo.lastLogs.slice(-20),
                  enabledServices: activeTunnelInfo.enabledServices,
                  isMultiPort,
                }
              });
            } else {
              // Quick share mode
              let args: string[];
              if (isMultiPort && caddyfilePath) {
                args = ['share', 'public', caddyfilePath, '-b', 'caddy', '--headless'];
              } else {
                args = ['share', 'public', `http://localhost:${targetPort}`, '--headless'];
              }
              if (basicAuthEnabled && basicAuthUser && basicAuthPass) {
                args.push('--basic-auth', `${basicAuthUser}:${basicAuthPass}`);
              }

              const child = spawn(binary.path, args, {
                stdio: ['ignore', 'pipe', 'pipe'],
                detached: false,
              });

              activeTunnelChild = child;
              activeTunnelInfo.isRunning = true;
              activeTunnelInfo.pid = child.pid;
              activeTunnelInfo.startedAt = new Date().toLocaleTimeString();

              const handleLogData = (chunk: any) => {
                const txt = chunk.toString();
                activeTunnelInfo.lastLogs.push(...txt.split(/\r?\n/).filter(Boolean));
                if (activeTunnelInfo.lastLogs.length > 50) activeTunnelInfo.lastLogs.splice(0, activeTunnelInfo.lastLogs.length - 50);

                const urlMatch = txt.match(/https?:\/\/[a-zA-Z0-9-]+\.(?:share|shares)\.zrok\.io/);
                if (urlMatch && !activeTunnelInfo.publicUrl) {
                  activeTunnelInfo.publicUrl = urlMatch[0];
                  // Update enabled service URLs with the discovered base URL
                  if (activeTunnelInfo.enabledServices && isMultiPort) {
                    activeTunnelInfo.enabledServices = activeTunnelInfo.enabledServices.map(svc => ({
                      ...svc,
                      url: svc.subdirectory ? `${urlMatch[0]}/${svc.subdirectory}` : urlMatch[0],
                    }));
                  }
                }
              };

              child.stdout?.on('data', handleLogData);
              child.stderr?.on('data', handleLogData);

              child.on('close', (code: any) => {
                activeTunnelInfo.isRunning = false;
                if (code !== 0 && code !== null) {
                  activeTunnelInfo.error = `Tunnel process exited with code ${code}`;
                }
                activeTunnelChild = null;
              });

              child.on('error', (err: any) => {
                activeTunnelInfo.isRunning = false;
                activeTunnelInfo.error = err.message;
                activeTunnelChild = null;
              });

              await new Promise(r => setTimeout(r, 2000));

              return sendJson(res, 200, {
                success: true,
                message: `Quick tunnel active at ${activeTunnelInfo.publicUrl || 'Generating...' }${isMultiPort ? ` with ${enabledServices.length} services` : ''}`,
                status: {
                  isRunning: activeTunnelInfo.isRunning,
                  pid: activeTunnelInfo.pid,
                  mode: 'quick',
                  publicUrl: activeTunnelInfo.publicUrl,
                  targetPort,
                  targetServiceLabel,
                  startedAt: activeTunnelInfo.startedAt,
                  binaryInstalled: true,
                  version: binary.version,
                  lastLogs: activeTunnelInfo.lastLogs.slice(-20),
                  enabledServices: activeTunnelInfo.enabledServices,
                  isMultiPort,
                }
              });
            }
          }

          // ==========================================
          // 28. POST /api/workspace/tunnel/stop
          // ==========================================
          if (req.method === 'POST' && pathname === '/api/workspace/tunnel/stop') {
            if (activeTunnelChild) {
              try {
                if (process.platform === 'win32' && activeTunnelChild.pid) {
                  execSync(`taskkill /F /PID ${activeTunnelChild.pid} /T`);
                } else {
                  activeTunnelChild.kill('SIGTERM');
                }
              } catch {}
              activeTunnelChild = null;
            }

            // Ensure no orphaned background zrok processes remain
            try {
              if (process.platform === 'win32') {
                execSync('taskkill /F /IM zrok.exe /T', { stdio: 'ignore' });
                execSync('taskkill /F /IM zrok2.exe /T', { stdio: 'ignore' });
              } else {
                execSync('pkill -f zrok', { stdio: 'ignore' });
              }
            } catch {}

            // Clean up any active shares in the current environment
            const binary = resolveZrokBinary();
            if (binary.found && binary.path) {
              try {
                const listOut = execSync(`"${binary.path}" list shares --json`, { timeout: 8000, encoding: 'utf8' });
                const sharesData = JSON.parse(listOut);
                if (Array.isArray(sharesData?.shares)) {
                  for (const sh of sharesData.shares) {
                    if (sh.shareToken) {
                      try {
                        execSync(`"${binary.path}" delete share "${sh.shareToken}"`, { timeout: 8000 });
                        activeTunnelInfo.lastLogs.push(`[${new Date().toLocaleTimeString()}] Cleaned up active share "${sh.shareToken}".`);
                      } catch {}
                    }
                  }
                }
              } catch {}
            }

            activeTunnelInfo.isRunning = false;
            activeTunnelInfo.publicUrl = undefined;
            activeTunnelInfo.startedAt = undefined;
            activeTunnelInfo.error = undefined;
            activeTunnelInfo.lastLogs.push(`[${new Date().toLocaleTimeString()}] Tunnel stopped and all shares cleanly released.`);

            return sendJson(res, 200, {
              success: true,
              message: 'Tunnel stopped and all shares cleanly released',
              status: {
                isRunning: false,
                targetPort: activeTunnelInfo.targetPort,
                targetServiceLabel: activeTunnelInfo.targetServiceLabel,
                lastLogs: activeTunnelInfo.lastLogs.slice(-20)
              }
            });
          }

          return sendJson(res, 404, { success: false, error: 'Unknown workspace endpoint' });
        } catch (e: any) {
          return sendJson(res, 500, { success: false, error: e.message || 'Internal error' });
        }
      });
    }
  };
}

function resolveAllowedHosts(): string[] | true {
  try {
    const activeConfigFile = path.resolve(__dirname, '.workspace_active.json');
    let currentWsPath = path.resolve(__dirname);
    if (fs.existsSync(activeConfigFile)) {
      try {
        const activeData = JSON.parse(fs.readFileSync(activeConfigFile, 'utf8'));
        if (activeData?.currentPath && fs.existsSync(activeData.currentPath)) {
          currentWsPath = activeData.currentPath;
        }
      } catch {}
    }

    const tasksDir = path.join(currentWsPath, '.tasks');
    const allowedHostsFile = path.join(tasksDir, 'allowed_hosts.json');
    const tunnelFile = path.join(tasksDir, 'tunnel.json');

    let allowAll = true; // Default allowAll to true so mobile tunnels work immediately out of the box
    const hostsSet = new Set<string>([
      'localhost',
      '127.0.0.1',
      '.shares.zrok.io',
      '.share.zrok.io',
      'bongangubo.shares.zrok.io',
      'bongangubo.share.zrok.io',
    ]);

    if (fs.existsSync(allowedHostsFile)) {
      try {
        const data = JSON.parse(fs.readFileSync(allowedHostsFile, 'utf8'));
        if (data.allowAll !== undefined) allowAll = Boolean(data.allowAll);
        if (Array.isArray(data.hosts)) {
          data.hosts.forEach((h: string) => { if (h && typeof h === 'string' && h.trim()) hostsSet.add(h.trim()); });
        }
      } catch {}
    }

    if (fs.existsSync(tunnelFile)) {
      try {
        const tData = JSON.parse(fs.readFileSync(tunnelFile, 'utf8'));
        if (tData.vanityName) {
          hostsSet.add(`${tData.vanityName}.shares.zrok.io`);
          hostsSet.add(`${tData.vanityName}.share.zrok.io`);
        }
        if (tData.allowAllHosts !== undefined) {
          allowAll = Boolean(tData.allowAllHosts);
        }
        if (Array.isArray(tData.allowedHosts)) {
          tData.allowedHosts.forEach((h: string) => { if (h && typeof h === 'string' && h.trim()) hostsSet.add(h.trim()); });
        }
      } catch {}
    }

    if (allowAll) {
      return true; // Vite 6 allows all hosts when allowedHosts is true
    }

    return Array.from(hostsSet);
  } catch {
    return true;
  }
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), aistudioMediaPlugin(), workspaceLocalApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: resolveAllowedHosts(),
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâ€”file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {

        ignored: [
          '**/.tasks/**',
          '**/kanban.md',
          '**/archive.md',
          '**/sprint.json',
          '**/quicklinks.json',
          '**/scripts.json',
          '**/events.json',
          '**/.workspace_active.json',
          '**/workspace_data/**',
          '**/progress.md',
          '**/task_plan.md',
          '**/findings.md',
          '**/GATES.md',
        ],
      },
    },
  };
});

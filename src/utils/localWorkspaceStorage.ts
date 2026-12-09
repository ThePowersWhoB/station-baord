import { BoardColumn, BurndownTrackerSchema, CardItem, GoogleCalendarEvent, QuickLinksConfig, CustomScript, ScriptExecutionResult, ScriptRunnerType, ScriptExecutionMode, WorkspaceSettings, TunnelConfig, TunnelStatus, TunnelTargetService, TerminalSessionInfo, TerminalMode, TerminalSpawnPayload, AllowedHostsConfig, CardThreadsConfig, CardThread, ThreadMessage, AgentNotificationsConfig, AgentNotificationItem } from '../types';
import { generateKanbanMarkdown, parseKanbanMarkdown } from './fileSync';

export type { ScriptRunnerType, TerminalSessionInfo, TerminalMode, TerminalSpawnPayload, AllowedHostsConfig, CardThreadsConfig, CardThread, ThreadMessage, AgentNotificationsConfig, AgentNotificationItem };


const DB_NAME = 'TaskManagerDB';
const DB_VERSION = 2;
const STORE_NAME = 'settings';
const PROJECTS_KEY = 'recentProjects';
const ACTIVE_WORKSPACE_KEY = 'ecomach_active_workspace_path_v2';

export interface RecentProject {
  handle?: FileSystemDirectoryHandle | null;
  path?: string;
  name: string;
  customName: string;
  lastAccessed: number;
}

export interface WorkspaceFolderState {
  isConnected: boolean;
  dirName: string;
  customName: string;
  handle: FileSystemDirectoryHandle | null;
  path?: string;
  lastSavedAt: string | null;
  hasUnsavedChanges: boolean;
}

export interface BurndownFileInfo {
  name: string;
  relativePath: string;
  isDefault: boolean;
  size: number;
  mtime: string;
}

export interface WorkspaceDetectedFiles {
  tasksDir: boolean;
  kanban: boolean;
  archive: boolean;
  sprint: boolean;
  quicklinks: boolean;
  events: boolean;
  scripts: boolean;
  webhook: boolean;
  workspaceJson: boolean;
  tunnel?: boolean;
  openStationLnk: boolean;
  agentsMd: boolean;
  aiWorkflowMd: boolean;
  startBat?: boolean;
  rootStartBat?: boolean;
}

export interface WorkspaceInfo {
  currentPath: string;
  name: string;
  recent: Array<{ path: string; name: string; lastAccessed: number }>;
  hasTasksDir: boolean;
  detected?: WorkspaceDetectedFiles;
  isConfigured?: boolean;
}

/**
 * Checks if local workspace server API is running (Vite dev server)
 */
export async function isWorkspaceApiAvailable(): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/info', { method: 'GET', cache: 'no-cache' });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Gets workspace info via Vite API
 */
export async function apiGetWorkspaceInfo(): Promise<WorkspaceInfo | null> {
  try {
    const res = await fetch('/api/workspace/info', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.success ? data : null;
  } catch {
    return null;
  }
}

/**
 * Sets workspace path via Vite API
 */
export async function apiSetWorkspacePath(workspacePath: string, name?: string): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspacePath, name })
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data.success && typeof window !== 'undefined') {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, data.currentPath);
    }
    return data.success;
  } catch {
    return false;
  }
}

export type ShortcutPlatform = 'win' | 'linux' | 'mac';

/**
 * Copies OS-specific open-station launcher shortcut to the root of the target workspace
 */
export async function apiCopyWorkspaceShortcut(
  workspacePath?: string,
  os: ShortcutPlatform = 'win'
): Promise<{ success: boolean; message?: string; copiedFiles?: string[] }> {
  try {
    const res = await fetch('/api/workspace/copy-shortcut', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspacePath, os })
    });
    if (!res.ok) return { success: false, message: 'Server returned error' };
    const data = await res.json();
    return { success: !!data.success, message: data.message, copiedFiles: data.copiedFiles };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Network error' };
  }
}

/**
 * Copies .tasks starter files (kanban.md, sprint.json, events.json, quicklinks.json, workspace.json) into target workspace
 */
export async function apiCopyTasksStarterFiles(workspacePath?: string): Promise<{
  success: boolean;
  copiedFiles?: string[];
  hasTasksDir?: boolean;
  detected?: WorkspaceDetectedFiles;
  isConfigured?: boolean;
  message?: string;
}> {
  try {
    const res = await fetch('/api/workspace/copy-tasks-files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspacePath })
    });
    if (!res.ok) return { success: false, message: 'Server returned error' };
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, message: err?.message || 'Network error' };
  }
}

/**
 * Opens an interactive terminal shell (PowerShell or CMD) at the target workspace directory
 */
export async function apiOpenShell(runner?: ScriptRunnerType, cwd?: string): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch('/api/workspace/open-shell', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runner, cwd })
    });
    if (!res.ok) return { success: false, message: 'Server returned error' };
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, message: err?.message || 'Network error' };
  }
}

/**
 * Reads workspace settings from .tasks/workspace.json via Vite API
 */
export async function apiReadWorkspaceSettings(): Promise<{ success: boolean; settings: WorkspaceSettings } | null> {
  try {
    const res = await fetch('/api/workspace/settings', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    const json = await res.json();
    return json.success ? { success: true, settings: json.settings } : null;
  } catch {
    return null;
  }
}

/**
 * Writes workspace settings to .tasks/workspace.json via Vite API
 */
export async function apiWriteWorkspaceSettings(settings: WorkspaceSettings): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings })
    });
    if (!res.ok) return false;
    const json = await res.json();
    return !!json.success;
  } catch {
    return false;
  }
}

/**
 * Updates launcher shortcut in the target workspace to point to the current Station Hub engine
 */
export async function apiUpdateWorkspaceLauncher(workspacePath?: string): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch('/api/workspace/update-launcher', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspacePath })
    });
    if (!res.ok) return { success: false, message: 'Server returned error' };
    const data = await res.json();
    return { success: !!data.success, message: data.message };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Network error' };
  }
}

/**
 * Copies AGENTS.md, AI_WORKFLOW.md, team.md, and .agent/ to the root of the target workspace folder
 */
export async function apiCopyAgentFiles(
  workspacePath?: string,
  overwrite: boolean = true
): Promise<{ success: boolean; copiedFiles?: string[]; message?: string }> {
  try {
    const res = await fetch('/api/workspace/copy-agent-files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspacePath, overwrite })
    });
    if (!res.ok) return { success: false, message: 'Server returned error' };
    const data = await res.json();
    return { success: !!data.success, copiedFiles: data.copiedFiles, message: data.message };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Network error' };
  }
}

/**
 * Reads custom scripts configuration from .tasks/scripts.json via Vite API
 */
export async function apiGetCustomScripts(): Promise<CustomScript[]> {
  try {
    const res = await fetch('/api/workspace/scripts', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return [];
    const data = await res.json();
    return data.success && Array.isArray(data.scripts) ? data.scripts : [];
  } catch {
    return [];
  }
}

/**
 * Saves custom scripts configuration to .tasks/scripts.json via Vite API
 */
export async function apiSaveCustomScripts(scripts: CustomScript[]): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/scripts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scripts })
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!data.success;
  } catch {
    return false;
  }
}

/**
 * Executes a custom script or command locally via Vite API
 */
export async function apiRunScript(options: {
  command: string;
  runner?: ScriptRunnerType;
  executionMode?: ScriptExecutionMode;
  cwd?: string;
}): Promise<ScriptExecutionResult> {
  try {
    const res = await fetch('/api/workspace/run-script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        success: false,
        command: options.command,
        runner: options.runner || 'auto',
        resolvedRunner: options.runner || 'auto',
        exitCode: data.exitCode || 1,
        stdout: data.stdout || '',
        stderr: data.error || data.stderr || 'Command execution failed',
        durationMs: data.durationMs || 0,
        mode: options.executionMode || 'background',
        message: data.error
      };
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      command: options.command,
      runner: options.runner || 'auto',
      resolvedRunner: options.runner || 'auto',
      exitCode: 1,
      stdout: '',
      stderr: err?.message || 'Network error executing script',
      durationMs: 0,
      mode: options.executionMode || 'background',
      message: err?.message
    };
  }
}

/**
 * Lists available sprint/burndown JSON files in .tasks/
 */
export async function listWorkspaceBurndownFiles(): Promise<BurndownFileInfo[]> {
  try {
    const res = await fetch('/api/workspace/burndown-files', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return [];
    const data = await res.json();
    return data.success && Array.isArray(data.files) ? data.files : [];
  } catch {
    return [];
  }
}

/**
 * Reads burndown json via Vite API
 */
export async function apiReadBurndownJson(filename?: string): Promise<{ data: BurndownTrackerSchema; filename: string } | null> {
  try {
    const url = filename ? `/api/workspace/burndown?file=${encodeURIComponent(filename)}` : '/api/workspace/burndown';
    const res = await fetch(url, { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    const json = await res.json();
    return json.success ? { data: json.data, filename: json.filename } : null;
  } catch {
    return null;
  }
}

/**
 * Writes burndown json via Vite API
 */
export async function apiWriteBurndownJson(burndown: BurndownTrackerSchema, filename?: string): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/burndown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: burndown, filename })
    });
    if (!res.ok) return false;
    const json = await res.json();
    return !!json.success;
  } catch {
    return false;
  }
}

/**
 * Deletes a burndown json file via Vite API
 */
export async function apiDeleteBurndownJson(filename: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/workspace/burndown?file=${encodeURIComponent(filename)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return false;
    const json = await res.json();
    return !!json.success;
  } catch {
    return false;
  }
}

/**
 * Reads kanban.md via Vite API
 */
export async function apiReadKanbanMd(): Promise<{ content: string; cards: CardItem[]; location: string } | null> {
  try {
    const res = await fetch('/api/workspace/kanban', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.success && typeof data.content === 'string') {
      const cards = parseKanbanMarkdown(data.content);
      return { content: data.content, cards, location: data.location || '.tasks/kanban.md' };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Writes kanban.md via Vite API
 */
export async function apiWriteKanbanMd(
  boardTitle: string,
  columns: BoardColumn[],
  tasks: CardItem[],
  categories: string[],
  users?: string[],
  tags?: string[]
): Promise<boolean> {
  try {
    const content = generateKanbanMarkdown(boardTitle, columns, tasks, categories, users, tags);
    const res = await fetch('/api/workspace/kanban', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content })
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!data.success;
  } catch {
    return false;
  }
}

/**
 * Reads quicklinks.json via Vite API
 */
export async function apiReadQuicklinksJson(): Promise<{ data: QuickLinksConfig; location: string } | null> {
  try {
    const res = await fetch('/api/workspace/quicklinks', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    const json = await res.json();
    return json.success ? { data: json.data, location: json.location || '.tasks/quicklinks.json' } : null;
  } catch {
    return null;
  }
}

/**
 * Writes quicklinks.json via Vite API
 */
export async function apiWriteQuicklinksJson(quickLinks: QuickLinksConfig): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/quicklinks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: quickLinks })
    });
    if (!res.ok) return false;
    const json = await res.json();
    return !!json.success;
  } catch {
    return false;
  }
}

/**
 * Reads events.json via Vite API
 */
export async function apiReadEventsJson(): Promise<{ data: GoogleCalendarEvent[]; location: string } | null> {
  try {
    const res = await fetch('/api/workspace/events', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    const json = await res.json();
    return json.success ? { data: json.data, location: json.location || '.tasks/events.json' } : null;
  } catch {
    return null;
  }
}

/**
 * Writes events.json via Vite API
 */
export async function apiWriteEventsJson(events: GoogleCalendarEvent[]): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: events })
    });
    if (!res.ok) return false;
    const json = await res.json();
    return !!json.success;
  } catch {
    return false;
  }
}

/**
 * Gets subdirectories for browsing folders
 */
export async function apiBrowseDirectories(dir?: string): Promise<{ current: string; parent: string | null; directories: Array<{ name: string; path: string; hasTasks: boolean }> } | null> {
  try {
    const url = dir ? `/api/workspace/browse?dir=${encodeURIComponent(dir)}` : '/api/workspace/browse';
    const res = await fetch(url, { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.success ? data : null;
  } catch {
    return null;
  }
}

/**
 * Opens IndexedDB database matching the user's original architecture
 */
export async function openWorkspaceDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = event => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
}

/**
 * Load recent projects list from IndexedDB
 */
export async function loadRecentProjects(): Promise<RecentProject[]> {
  try {
    const db = await openWorkspaceDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(PROJECTS_KEY);
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn('Failed to load recent projects:', e);
    return [];
  }
}

/**
 * Saves directory handle to IndexedDB
 */
export async function saveRecentProject(
  dirHandle: FileSystemDirectoryHandle,
  customName?: string
): Promise<RecentProject[]> {
  try {
    const db = await openWorkspaceDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const existing = await loadRecentProjects();

    const name = dirHandle.name;
    const existingIdx = existing.findIndex(p => p.name === name);
    const finalCustomName = customName || (existingIdx >= 0 ? existing[existingIdx].customName : name);

    const updatedProject: RecentProject = {
      handle: dirHandle,
      name,
      customName: finalCustomName,
      lastAccessed: Date.now(),
    };

    let updatedList: RecentProject[];
    if (existingIdx >= 0) {
      existing[existingIdx] = updatedProject;
      updatedList = existing;
    } else {
      updatedList = [updatedProject, ...existing].slice(0, 10);
    }

    store.put(updatedList, PROJECTS_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return updatedList;
  } catch (e) {
    console.error('Failed to save directory handle to DB:', e);
    return [];
  }
}

/**
 * Remove project from recent list
 */
export async function removeRecentProject(dirName: string): Promise<RecentProject[]> {
  try {
    const db = await openWorkspaceDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const existing = await loadRecentProjects();

    const filtered = existing.filter(p => p.name !== dirName);
    store.put(filtered, PROJECTS_KEY);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return filtered;
  } catch (e) {
    console.error('Failed to remove recent project:', e);
    return [];
  }
}

/**
 * Verify FileSystemAccess permission
 */
export async function verifyPermission(handle: FileSystemHandle, readWrite: boolean = true): Promise<boolean> {
  const options = { mode: readWrite ? 'readwrite' : 'read' } as const;
  try {
    if ((await (handle as any).queryPermission(options)) === 'granted') {
      return true;
    }
    if ((await (handle as any).requestPermission(options)) === 'granted') {
      return true;
    }
  } catch (err) {
    console.warn('Error verifying permission:', err);
  }
  return false;
}

/**
 * Check if File System Access API is supported
 */
export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

/**
 * Prompts the user to pick a local workspace directory
 */
export async function pickWorkspaceDirectory(): Promise<FileSystemDirectoryHandle | null> {
  if (!isFileSystemAccessSupported()) {
    throw new Error('Your browser does not support the File System Access API. Please use Chrome, Edge, or Opera.');
  }

  try {
    const handle = await (window as any).showDirectoryPicker({
      mode: 'readwrite',
    });
    return handle as FileSystemDirectoryHandle;
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return null;
    }
    throw err;
  }
}

/**
 * Helper to get or create the .tasks folder handle if present or requested
 */
export async function getTasksDir(dirHandle: FileSystemDirectoryHandle, create = false): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await dirHandle.getDirectoryHandle('.tasks', { create });
  } catch {
    return null;
  }
}

/**
 * Reads kanban.md from either the Vite API (preferred for Brave/universal browsers) or directory handle
 */
export async function readKanbanMd(dirHandle?: FileSystemDirectoryHandle | null): Promise<{ content: string; cards: CardItem[]; location: string } | null> {
  // Try Vite API first
  try {
    const apiResult = await apiReadKanbanMd();
    if (apiResult && apiResult.cards.length >= 0) {
      return apiResult;
    }
  } catch {}

  if (!dirHandle) return null;

  // 1. Try .tasks/kanban.md first
  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const fileHandle = await tasksDir.getFileHandle('kanban.md');
      const file = await fileHandle.getFile();
      const content = await file.text();
      const cards = parseKanbanMarkdown(content);
      return { content, cards, location: '.tasks/kanban.md' };
    }
  } catch {
    // fall through to root check
  }

  // 2. Try root kanban.md
  try {
    const fileHandle = await dirHandle.getFileHandle('kanban.md');
    const file = await fileHandle.getFile();
    const content = await file.text();
    const cards = parseKanbanMarkdown(content);
    return { content, cards, location: 'kanban.md' };
  } catch (e: any) {
    if (e.name === 'NotFoundError') {
      return null;
    }
    throw e;
  }
}

/**
 * Reads archive.md from either Vite API or directory handle
 */
export async function readArchiveMd(dirHandle?: FileSystemDirectoryHandle | null): Promise<CardItem[]> {
  try {
    const res = await fetch('/api/workspace/archive', { method: 'GET', cache: 'no-cache' });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.content) {
        return parseKanbanMarkdown(json.content);
      }
    }
  } catch {}

  if (!dirHandle) return [];

  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const fileHandle = await tasksDir.getFileHandle('archive.md');
      const file = await fileHandle.getFile();
      const content = await file.text();
      return parseKanbanMarkdown(content);
    }
  } catch {
    // fallback
  }

  try {
    const fileHandle = await dirHandle.getFileHandle('archive.md');
    const file = await fileHandle.getFile();
    const content = await file.text();
    return parseKanbanMarkdown(content);
  } catch {
    return [];
  }
}

/**
 * Reads burndown-tracker.json / sprint.json from either Vite API or directory handle
 */
export async function readBurndownJson(dirHandle?: FileSystemDirectoryHandle | null, filename?: string): Promise<BurndownTrackerSchema | null> {
  // Try Vite API first
  try {
    const apiRes = await apiReadBurndownJson(filename);
    if (apiRes && apiRes.data) {
      return apiRes.data;
    }
  } catch {}

  if (!dirHandle) return null;

  // 1. Check .tasks/
  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const checkFiles = filename ? [filename] : ['sprint.json', 'burndown-tracker.json'];
      for (const fname of checkFiles) {
        try {
          const fileHandle = await tasksDir.getFileHandle(fname);
          const file = await fileHandle.getFile();
          const text = await file.text();
          return JSON.parse(text);
        } catch {
          // continue
        }
      }
    }
  } catch {
    // continue
  }

  // 2. Check root
  const checkFiles = filename ? [filename] : ['sprint.json', 'burndown-tracker.json'];
  for (const fname of checkFiles) {
    try {
      const fileHandle = await dirHandle.getFileHandle(fname);
      const file = await fileHandle.getFile();
      const text = await file.text();
      return JSON.parse(text);
    } catch {
      // continue
    }
  }

  return null;
}

/**
 * Writes kanban.md to both Vite API and directory handle
 */
export async function writeKanbanMd(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  boardTitle: string,
  columns: BoardColumn[],
  tasks: CardItem[],
  categories: string[],
  users?: string[],
  tags?: string[]
): Promise<boolean> {
  let apiSuccess = false;
  try {
    apiSuccess = await apiWriteKanbanMd(boardTitle, columns, tasks, categories, users, tags);
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const md = generateKanbanMarkdown(boardTitle, columns, tasks, categories, users, tags);
    
    // Write root kanban.md
    const fileHandle = await dirHandle.getFileHandle('kanban.md', { create: true });
    const writable = await (fileHandle as any).createWritable();
    await writable.write(md);
    await writable.close();

    // Also write into .tasks/kanban.md if possible
    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        const tasksFileHandle = await tasksDir.getFileHandle('kanban.md', { create: true });
        const tw = await (tasksFileHandle as any).createWritable();
        await tw.write(md);
        await tw.close();
      }
    } catch (err) {
      console.warn('Could not write to .tasks/kanban.md:', err);
    }

    return true;
  } catch (e) {
    if (!apiSuccess) {
      console.error('Failed to write kanban.md:', e);
    }
    return apiSuccess;
  }
}

/**
 * Writes archive.md to both Vite API and directory handle.
 * Content reflects the actual soft-deleted archivedCards[] (Trello-style Archive modal),
 * not done/cancelled cards from the active board.
 */
export async function writeArchiveMd(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  boardTitle: string,
  archivedCards: CardItem[]
): Promise<boolean> {
  const cardBlocks = archivedCards.map(card => {
    const tags = card.tags?.length ? `\n**Tags**: ${card.tags.map(t => `#${t}`).join(' ')}` : '';
    const archivedAt = (card as any).archivedAt ? `\n**Archived**: ${(card as any).archivedAt}` : '';
    const notes = card.notes ? `\n\n${card.notes}` : '';
    return `### ${card.id} | ${card.title}\n**Status**: ${card.status} **Type**: ${card.type || 'task'} **Station**: ${card.station || ''} **Bursts**: ${card.bursts || 0} | **BurstsSpent**: ${card.burstsSpent || 0} **Priority**: ${card.priority || 'Medium'}${tags}${archivedAt}${notes}`;
  }).join('\n\n');

  const md = `# ${boardTitle} — Archive\n<!-- Format: v2 -->\n\n> Archived tasks from Station Hub\n> Format: v2\n\n## ✅ Archives\n\n${cardBlocks || '_No archived items._'}\n`;

  let apiSuccess = false;
  try {
    const res = await fetch('/api/workspace/archive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: md })
    });
    apiSuccess = res.ok;
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const fileHandle = await dirHandle.getFileHandle('archive.md', { create: true });
    const writable = await (fileHandle as any).createWritable();
    await writable.write(md);
    await writable.close();

    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        const tasksFileHandle = await tasksDir.getFileHandle('archive.md', { create: true });
        const tw = await (tasksFileHandle as any).createWritable();
        await tw.write(md);
        await tw.close();
      }
    } catch {}

    return true;
  } catch (e) {
    return apiSuccess;
  }
}

/**
 * Writes burndown-tracker.json and sprint.json to both Vite API and directory handle
 */
export async function writeBurndownJson(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  burndown: BurndownTrackerSchema,
  filename?: string
): Promise<boolean> {
  let apiSuccess = false;
  try {
    apiSuccess = await apiWriteBurndownJson(burndown, filename);
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const text = JSON.stringify(burndown, null, 2);
    const targetNames = filename ? [filename] : ['burndown-tracker.json', 'sprint.json'];
    
    // Write burndown-tracker.json and sprint.json
    for (const fname of targetNames) {
      try {
        const fileHandle = await dirHandle.getFileHandle(fname, { create: true });
        const writable = await (fileHandle as any).createWritable();
        await writable.write(text);
        await writable.close();
      } catch (err) {
        console.warn(`Could not write ${fname} to root:`, err);
      }
    }

    // Also write into .tasks/ directory
    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        for (const fname of targetNames) {
          const tfHandle = await tasksDir.getFileHandle(fname, { create: true });
          const tw = await (tfHandle as any).createWritable();
          await tw.write(text);
          await tw.close();
        }
      }
    } catch {}

    return true;
  } catch (e) {
    return apiSuccess;
  }
}

/**
 * Reads quicklinks.json from either Vite API or directory handle
 */
export async function readQuicklinksJson(dirHandle?: FileSystemDirectoryHandle | null): Promise<QuickLinksConfig | null> {
  try {
    const apiRes = await apiReadQuicklinksJson();
    if (apiRes && apiRes.data && Array.isArray(apiRes.data.links)) {
      return apiRes.data;
    }
  } catch {}

  if (!dirHandle) return null;

  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const fileHandle = await tasksDir.getFileHandle('quicklinks.json');
      const file = await fileHandle.getFile();
      const text = await file.text();
      return JSON.parse(text);
    }
  } catch {}

  try {
    const fileHandle = await dirHandle.getFileHandle('quicklinks.json');
    const file = await fileHandle.getFile();
    const text = await file.text();
    return JSON.parse(text);
  } catch {}

  return null;
}

/**
 * Writes quicklinks.json to both Vite API and directory handle
 */
export async function writeQuicklinksJson(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  quickLinks: QuickLinksConfig
): Promise<boolean> {
  let apiSuccess = false;
  try {
    apiSuccess = await apiWriteQuicklinksJson(quickLinks);
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const text = JSON.stringify(quickLinks, null, 2);
    try {
      const fileHandle = await dirHandle.getFileHandle('quicklinks.json', { create: true });
      const writable = await (fileHandle as any).createWritable();
      await writable.write(text);
      await writable.close();
    } catch {}

    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        const tfHandle = await tasksDir.getFileHandle('quicklinks.json', { create: true });
        const tw = await (tfHandle as any).createWritable();
        await tw.write(text);
        await tw.close();
      }
    } catch {}

    return true;
  } catch {
    return apiSuccess;
  }
}

/**
 * Reads events.json from either Vite API or directory handle
 */
export async function readEventsJson(dirHandle?: FileSystemDirectoryHandle | null): Promise<GoogleCalendarEvent[] | null> {
  const normalize = (events: GoogleCalendarEvent[]): GoogleCalendarEvent[] => {
    return events.map(ev => ({
      ...ev,
      linkedCardIds: ev.linkedCardIds?.length ? ev.linkedCardIds : (ev.linkedCardId ? [ev.linkedCardId] : [])
    }));
  };

  try {
    const apiRes = await apiReadEventsJson();
    if (apiRes && Array.isArray(apiRes.data)) {
      return normalize(apiRes.data);
    }
  } catch {}

  if (!dirHandle) return null;

  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const fileHandle = await tasksDir.getFileHandle('events.json');
      const file = await fileHandle.getFile();
      const text = await file.text();
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? normalize(parsed) : null;
    }
  } catch {}

  try {
    const fileHandle = await dirHandle.getFileHandle('events.json');
    const file = await fileHandle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? normalize(parsed) : null;
  } catch {}

  return null;
}

/**
 * Writes events.json to both Vite API and directory handle
 */
export async function writeEventsJson(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  events: GoogleCalendarEvent[]
): Promise<boolean> {
  let apiSuccess = false;
  try {
    apiSuccess = await apiWriteEventsJson(events);
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const text = JSON.stringify(events, null, 2);
    try {
      const fileHandle = await dirHandle.getFileHandle('events.json', { create: true });
      const writable = await (fileHandle as any).createWritable();
      await writable.write(text);
      await writable.close();
    } catch {}

    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        const tfHandle = await tasksDir.getFileHandle('events.json', { create: true });
        const tw = await (tfHandle as any).createWritable();
        await tw.write(text);
        await tw.close();
      }
    } catch {}

    return true;
  } catch {
    return apiSuccess;
  }
}

/**
 * Reads workspace.json settings from either Vite API or directory handle
 */
export async function readWorkspaceSettings(dirHandle?: FileSystemDirectoryHandle | null): Promise<WorkspaceSettings | null> {
  try {
    const apiRes = await apiReadWorkspaceSettings();
    if (apiRes && apiRes.settings) {
      return apiRes.settings;
    }
  } catch {}

  if (!dirHandle) return null;

  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const fileHandle = await tasksDir.getFileHandle('workspace.json');
      const file = await fileHandle.getFile();
      const text = await file.text();
      return JSON.parse(text);
    }
  } catch {}

  try {
    const fileHandle = await dirHandle.getFileHandle('workspace.json');
    const file = await fileHandle.getFile();
    const text = await file.text();
    return JSON.parse(text);
  } catch {}

  return null;
}

/**
 * Writes workspace.json settings to both Vite API and directory handle
 */
export async function writeWorkspaceSettings(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  settings: WorkspaceSettings
): Promise<boolean> {
  let apiSuccess = false;
  try {
    apiSuccess = await apiWriteWorkspaceSettings(settings);
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const text = JSON.stringify(settings, null, 2);
    try {
      const fileHandle = await dirHandle.getFileHandle('workspace.json', { create: true });
      const writable = await (fileHandle as any).createWritable();
      await writable.write(text);
      await writable.close();
    } catch {}

    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        const tfHandle = await tasksDir.getFileHandle('workspace.json', { create: true });
        const tw = await (tfHandle as any).createWritable();
        await tw.write(text);
        await tw.close();
      }
    } catch {}

    return true;
  } catch {
    return apiSuccess;
  }
}

// ==========================================
// Card Chat Threads & Agent Notifications Storage
// ==========================================

export const DEFAULT_CARD_THREADS: CardThreadsConfig = {
  threads: {},
  lastUpdated: new Date().toISOString()
};

export const DEFAULT_AGENT_NOTIFICATIONS: AgentNotificationsConfig = {
  notifications: [],
  lastUpdated: new Date().toISOString()
};

/**
 * Reads threads via Vite API
 */
export async function apiReadThreadsJson(): Promise<{ success: boolean; data: CardThreadsConfig; location: string } | null> {
  try {
    const res = await fetch('/api/workspace/threads', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Writes threads via Vite API
 */
export async function apiWriteThreadsJson(threads: CardThreadsConfig): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/threads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: threads })
    });
    if (!res.ok) return false;
    const json = await res.json();
    return !!json.success;
  } catch {
    return false;
  }
}

/**
 * Flushes all threads or a specific card thread via Vite API
 */
export async function apiFlushThreadsJson(cardId?: string, all?: boolean): Promise<{ success: boolean; data: CardThreadsConfig; message?: string } | null> {
  try {
    const url = all || !cardId ? '/api/workspace/threads?all=true' : `/api/workspace/threads?cardId=${encodeURIComponent(cardId)}`;
    const res = await fetch(url, { method: 'DELETE' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Reads notifications via Vite API
 */
export async function apiReadNotificationsJson(): Promise<{ success: boolean; data: AgentNotificationsConfig; location: string } | null> {
  try {
    const res = await fetch('/api/workspace/notifications', { method: 'GET', cache: 'no-cache' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Writes notifications via Vite API
 */
export async function apiWriteNotificationsJson(notifications: AgentNotificationsConfig): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: notifications })
    });
    if (!res.ok) return false;
    const json = await res.json();
    return !!json.success;
  } catch {
    return false;
  }
}

/**
 * Flushes or marks notifications as read via Vite API
 */
export async function apiFlushNotificationsJson(params?: { id?: string; markRead?: boolean; all?: boolean }): Promise<{ success: boolean; data: AgentNotificationsConfig; message?: string } | null> {
  try {
    const query = new URLSearchParams();
    if (params?.all) query.set('all', 'true');
    if (params?.markRead) query.set('markRead', 'true');
    if (params?.id) query.set('id', params.id);
    const res = await fetch(`/api/workspace/notifications?${query.toString()}`, { method: 'DELETE' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Reads threads.json from either Vite API or directory handle
 */
export async function readCardThreadsJson(dirHandle?: FileSystemDirectoryHandle | null): Promise<CardThreadsConfig | null> {
  try {
    const apiRes = await apiReadThreadsJson();
    if (apiRes && apiRes.data && typeof apiRes.data.threads === 'object') {
      return apiRes.data;
    }
  } catch {}

  if (!dirHandle) return null;

  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const fileHandle = await tasksDir.getFileHandle('threads.json');
      const file = await fileHandle.getFile();
      const text = await file.text();
      return JSON.parse(text);
    }
  } catch {}

  try {
    const fileHandle = await dirHandle.getFileHandle('threads.json');
    const file = await fileHandle.getFile();
    const text = await file.text();
    return JSON.parse(text);
  } catch {}

  return null;
}

/**
 * Writes threads.json to both Vite API and directory handle
 */
export async function writeCardThreadsJson(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  threads: CardThreadsConfig
): Promise<boolean> {
  let apiSuccess = false;
  try {
    apiSuccess = await apiWriteThreadsJson(threads);
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const text = JSON.stringify(threads, null, 2);
    try {
      const fileHandle = await dirHandle.getFileHandle('threads.json', { create: true });
      const writable = await (fileHandle as any).createWritable();
      await writable.write(text);
      await writable.close();
    } catch {}

    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        const tfHandle = await tasksDir.getFileHandle('threads.json', { create: true });
        const tw = await (tfHandle as any).createWritable();
        await tw.write(text);
        await tw.close();
      }
    } catch {}

    return true;
  } catch {
    return apiSuccess;
  }
}

/**
 * Reads notifications.json from either Vite API or directory handle
 */
export async function readAgentNotificationsJson(dirHandle?: FileSystemDirectoryHandle | null): Promise<AgentNotificationsConfig | null> {
  try {
    const apiRes = await apiReadNotificationsJson();
    if (apiRes && apiRes.data && Array.isArray(apiRes.data.notifications)) {
      return apiRes.data;
    }
  } catch {}

  if (!dirHandle) return null;

  try {
    const tasksDir = await getTasksDir(dirHandle, false);
    if (tasksDir) {
      const fileHandle = await tasksDir.getFileHandle('notifications.json');
      const file = await fileHandle.getFile();
      const text = await file.text();
      return JSON.parse(text);
    }
  } catch {}

  try {
    const fileHandle = await dirHandle.getFileHandle('notifications.json');
    const file = await fileHandle.getFile();
    const text = await file.text();
    return JSON.parse(text);
  } catch {}

  return null;
}

/**
 * Writes notifications.json to both Vite API and directory handle
 */
export async function writeAgentNotificationsJson(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  notifications: AgentNotificationsConfig
): Promise<boolean> {
  let apiSuccess = false;
  try {
    apiSuccess = await apiWriteNotificationsJson(notifications);
  } catch {}

  if (!dirHandle) return apiSuccess;

  try {
    const text = JSON.stringify(notifications, null, 2);
    try {
      const fileHandle = await dirHandle.getFileHandle('notifications.json', { create: true });
      const writable = await (fileHandle as any).createWritable();
      await writable.write(text);
      await writable.close();
    } catch {}

    try {
      const tasksDir = await getTasksDir(dirHandle, true);
      if (tasksDir) {
        const tfHandle = await tasksDir.getFileHandle('notifications.json', { create: true });
        const tw = await (tfHandle as any).createWritable();
        await tw.write(text);
        await tw.close();
      }
    } catch {}

    return true;
  } catch {
    return apiSuccess;
  }
}

/**
 * Ensures that needed workspace files (kanban.md, archive.md, sprint.json, quicklinks.json, events.json, threads.json, notifications.json) exist.
 * If pointing to a folder where they do not exist yet, creates the .tasks/ folder and files automatically.
 */
export async function ensureWorkspaceFiles(
  dirHandle: FileSystemDirectoryHandle | null | undefined,
  boardTitle: string,
  columns: BoardColumn[],
  defaultTasks: CardItem[],
  categories: string[],
  defaultBurndown: BurndownTrackerSchema,
  defaultQuicklinks?: QuickLinksConfig,
  defaultEvents?: GoogleCalendarEvent[]
): Promise<{ wasCreated: boolean; cards: CardItem[]; burndown: BurndownTrackerSchema }> {
  // Check if existing kanban.md exists
  const existingKanban = await readKanbanMd(dirHandle);
  const existingBurndown = await readBurndownJson(dirHandle);

  if (existingKanban && existingKanban.cards.length > 0) {
    return {
      wasCreated: false,
      cards: existingKanban.cards,
      burndown: existingBurndown || defaultBurndown,
    };
  }

  // Not found! Auto-create .tasks folder and files with starter template
  await writeKanbanMd(dirHandle, boardTitle, columns, defaultTasks, categories);
  await writeBurndownJson(dirHandle, defaultBurndown);
  await writeArchiveMd(dirHandle, boardTitle, []);

  if (defaultQuicklinks) {
    await writeQuicklinksJson(dirHandle, defaultQuicklinks);
  }
  if (defaultEvents && defaultEvents.length > 0) {
    await writeEventsJson(dirHandle, defaultEvents);
  }
  await writeCardThreadsJson(dirHandle, DEFAULT_CARD_THREADS);
  await writeAgentNotificationsJson(dirHandle, DEFAULT_AGENT_NOTIFICATIONS);

  return {
    wasCreated: true,
    cards: defaultTasks,
    burndown: defaultBurndown,
  };
}

export const DEFAULT_TUNNEL_CONFIG: TunnelConfig = {
  mode: 'persistent',
  token: '',
  vanityName: '',
  basicAuthEnabled: true,
  basicAuthUser: 'station',
  basicAuthPass: '',
  targetServices: [
    { id: 'station-hub', label: 'Station Hub UI', port: 3000, enabled: true, isStationHub: true, isRootFallback: true, subdirectory: 'stationhub', description: 'Primary Kanban board & routine dashboard' },
    { id: 'n8n', label: 'n8n Automation Engine', port: 5678, enabled: false, subdirectory: 'n8n', description: 'Universal workflow automation engine' },
    { id: 'api', label: 'Python / Backend API', port: 8000, enabled: false, subdirectory: 'api', description: 'Local FastAPI / Flask / Python service' },
  ],
  autoStartWithStation: false,
  allowAllHosts: true,
  allowedHosts: ['.shares.zrok.io', '.share.zrok.io', 'bongangubo.shares.zrok.io'],
};

export async function apiGetAllowedHosts(): Promise<{ success: boolean; config: AllowedHostsConfig; activeTunnelHost?: string }> {
  const res = await fetch('/api/workspace/allowed-hosts');
  if (!res.ok) throw new Error('Failed to fetch allowed hosts');
  return res.json();
}

export async function apiSaveAllowedHosts(config: AllowedHostsConfig): Promise<{ success: boolean; config: AllowedHostsConfig; message?: string }> {
  const res = await fetch('/api/workspace/allowed-hosts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config)
  });
  if (!res.ok) throw new Error('Failed to save allowed hosts');
  return res.json();
}


export async function apiGetTunnelStatus(): Promise<TunnelStatus> {
  const res = await fetch('/api/workspace/tunnel/status');
  if (!res.ok) throw new Error('Failed to fetch tunnel status');
  return res.json();
}

export async function apiGetTunnelConfig(): Promise<{ success: boolean; config: TunnelConfig }> {
  const res = await fetch('/api/workspace/tunnel/config');
  if (!res.ok) throw new Error('Failed to fetch tunnel config');
  return res.json();
}

export async function apiSaveTunnelConfig(config: Partial<TunnelConfig>): Promise<{ success: boolean; message?: string; config: TunnelConfig }> {
  const res = await fetch('/api/workspace/tunnel/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) throw new Error('Failed to save tunnel config');
  return res.json();
}

export async function apiStartTunnel(payload: {
  mode: string;
  token: string;
  vanityName: string;
  basicAuthEnabled: boolean;
  basicAuthUser: string;
  basicAuthPass: string;
  targetServices: TunnelTargetService[];
}): Promise<{ success: boolean; status: TunnelStatus; message?: string }> {
  const res = await fetch('/api/workspace/tunnel/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || data.message || 'Failed to start tunnel');
  }
  return data;
}

export async function apiStopTunnel(): Promise<{ success: boolean; status: TunnelStatus; message?: string }> {
  const res = await fetch('/api/workspace/tunnel/stop', { method: 'POST' });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || data.message || 'Failed to stop tunnel');
  }
  return data;
}

export async function apiInstallZrokBinary(): Promise<{ success: boolean; version?: string; binaryPath?: string; message?: string }> {
  const res = await fetch('/api/workspace/tunnel/install-binary', { method: 'POST' });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || data.message || 'Failed to install zrok binary');
  }
  return data;
}

// ==========================================
// Terminal Sessions API Helpers
// ==========================================

export async function apiGetTerminalSessions(): Promise<{ success: boolean; sessions: TerminalSessionInfo[] }> {
  const res = await fetch('/api/terminal/sessions');
  if (!res.ok) throw new Error('Failed to fetch terminal sessions');
  return res.json();
}

export async function apiSpawnTerminalSession(payload: TerminalSpawnPayload): Promise<{ success: boolean; session: TerminalSessionInfo }> {
  const res = await fetch('/api/terminal/spawn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to spawn terminal session');
  }
  return data;
}

export async function apiKillTerminalSession(sessionId: string): Promise<{ success: boolean; message?: string }> {
  const res = await fetch('/api/terminal/kill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId })
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to kill terminal session');
  }
  return data;
}


import React, { useState, useEffect, useRef } from 'react';
import { 
  Folder, 
  FolderPlus, 
  FolderCheck, 
  Globe, 
  ChevronDown, 
  Check, 
  Settings, 
  FileText, 
  Sparkles, 
  Clock, 
  Trash2, 
  Layers,
  FileCode2,
  ExternalLink,
  Calendar,
  RefreshCw,
  Search,
  Sliders,
  Terminal,
  Send,
  Bot,
  Archive
} from 'lucide-react';
import { WorkspaceSettings } from '../types';
import { CopyShortcutDropdown } from './CopyShortcutDropdown';
import { 
  RecentProject, 
  loadRecentProjects, 
  removeRecentProject,
  isFileSystemAccessSupported,
  apiGetWorkspaceInfo,
  apiSetWorkspacePath,
  apiCopyWorkspaceShortcut,
  apiUpdateWorkspaceLauncher,
  apiCopyAgentFiles,
  apiCopyTasksStarterFiles
} from '../utils/localWorkspaceStorage';

interface WorkspaceSwitcherProps {
  activeDirHandle: FileSystemDirectoryHandle | null;
  isLocalApiActive?: boolean;
  connectedWorkspacePath?: string | null;
  workspaceSettings: WorkspaceSettings;
  onSelectGlobalWorkspace: () => void;
  onImportStarterTemplates?: (mode: 'merge' | 'replace') => void;
  onSelectRecentProject: (project: RecentProject) => Promise<void>;
  onConnectNewFolder: () => Promise<void>;
  onConnectPath?: (folderPath: string) => Promise<void>;
  onOpenWorkspaceSettings: () => void;
  onOpenKanbanMd: () => void;
  onOpenWorkspaceFiles: () => void;
  onOpenSync?: (tab?: any) => void;
  onOpenArchive?: () => void;
  archivedCount?: number;
  onRefreshWorkspace?: () => Promise<void>;
}

const normalizePath = (p?: string | null): string => {
  if (!p) return '';
  return p.trim().replace(/\\/g, '/').toLowerCase().replace(/\/$/, '');
};

export const WorkspaceSwitcher: React.FC<WorkspaceSwitcherProps> = ({
  activeDirHandle,
  isLocalApiActive,
  connectedWorkspacePath,
  workspaceSettings,
  onSelectGlobalWorkspace,
  onImportStarterTemplates,
  onSelectRecentProject,
  onConnectNewFolder,
  onConnectPath,
  onOpenWorkspaceSettings,
  onOpenKanbanMd,
  onOpenWorkspaceFiles,
  onOpenSync,
  onOpenArchive,
  archivedCount = 0,
  onRefreshWorkspace,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [loading, setLoading] = useState(false);
  const [showPathInput, setShowPathInput] = useState(false);
  const [folderPathInput, setFolderPathInput] = useState('');
  const [apiInfo, setApiInfo] = useState<{ currentPath: string; name: string } | null>(null);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [workspaceSearch, setWorkspaceSearch] = useState('');
  const [relinkStatus, setRelinkStatus] = useState<string | null>(null);
  const [isUpdatingLauncher, setIsUpdatingLauncher] = useState(false);
  const [copyAgentsStatus, setCopyAgentsStatus] = useState<string | null>(null);
  const [isCopyingAgents, setIsCopyingAgents] = useState(false);
  const [copyTasksStatus, setCopyTasksStatus] = useState<string | null>(null);
  const [isCopyingTasks, setIsCopyingTasks] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Atomic fetch: load recent projects and API workspace info in a single coordinated pass
  const refreshWorkspaceData = async () => {
    try {
      const [indexedProjects, info] = await Promise.all([
        loadRecentProjects().catch(() => []),
        apiGetWorkspaceInfo().catch(() => null),
      ]);

      if (info) {
        setApiInfo(info);
      }

      const activePath = normalizePath(info?.currentPath || connectedWorkspacePath);
      const activeName = info?.name || (activeDirHandle?.name) || (connectedWorkspacePath ? connectedWorkspacePath.split(/[/\\]/).pop() : '') || 'unimind';

      const merged: RecentProject[] = [];

      // Guarantee the active workspace is always pre-seeded and listed at top
      if (activePath || activeDirHandle || isLocalApiActive) {
        merged.push({
          name: activeName,
          customName: activeName,
          path: info?.currentPath || connectedWorkspacePath || undefined,
          handle: activeDirHandle || undefined,
          lastAccessed: Date.now(),
        });
      }

      // Add projects from local server API
      if (info?.recent && Array.isArray(info.recent)) {
        info.recent.forEach(r => {
          const rNorm = normalizePath(r.path);
          if (!merged.some(m => (rNorm && normalizePath(m.path) === rNorm) || m.name === r.name)) {
            merged.push({
              name: r.name,
              customName: r.name,
              path: r.path,
              lastAccessed: r.lastAccessed,
            });
          }
        });
      }

      // Add projects from IndexedDB
      if (Array.isArray(indexedProjects)) {
        indexedProjects.forEach(p => {
          const pNorm = normalizePath(p.path);
          if (!merged.some(m => (pNorm && normalizePath(m.path) === pNorm) || m.name === p.name)) {
            merged.push(p);
          }
        });
      }

      setRecentProjects(merged);
    } catch (err) {
      console.warn('Error refreshing workspace data:', err);
    }
  };

  // Initial fetch on mount & path change
  useEffect(() => {
    refreshWorkspaceData();
  }, [connectedWorkspacePath, activeDirHandle, isLocalApiActive]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setShowImportConfirm(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Refresh data whenever dropdown opens
  useEffect(() => {
    if (isOpen) {
      refreshWorkspaceData();
    }
  }, [isOpen]);

  const isConnectedLocal = Boolean(activeDirHandle || isLocalApiActive || apiInfo?.currentPath || connectedWorkspacePath);
  const isGlobal = !isConnectedLocal;
  const currentTitle = workspaceSettings.name?.trim() || apiInfo?.name || activeDirHandle?.name || (connectedWorkspacePath ? connectedWorkspacePath.split(/[/\\]/).pop() : '') || 'Station Hub';

  const handleRemoveRecent = async (e: React.MouseEvent, name: string) => {
    e.stopPropagation();
    const updated = await removeRecentProject(name);
    setRecentProjects(updated);
  };

  const handleCopyShortcut = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsUpdatingLauncher(true);
    setRelinkStatus('Copying...');
    try {
      const activePath = apiInfo?.currentPath || connectedWorkspacePath;
      const res = await apiCopyWorkspaceShortcut(activePath || undefined);
      if (res.success) {
        setRelinkStatus('✅ Copied!');
        setTimeout(() => setRelinkStatus(null), 2500);
      } else {
        setRelinkStatus('❌ ' + (res.message || 'Error'));
        setTimeout(() => setRelinkStatus(null), 2500);
      }
    } catch {
      setRelinkStatus('❌ Error');
      setTimeout(() => setRelinkStatus(null), 2500);
    } finally {
      setIsUpdatingLauncher(false);
    }
  };

  const handleCopyAgentFiles = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsCopyingAgents(true);
    setCopyAgentsStatus('Copying...');
    try {
      const activePath = apiInfo?.currentPath || connectedWorkspacePath;
      const res = await apiCopyAgentFiles(activePath || undefined, true);
      if (res.success) {
        setCopyAgentsStatus('✅ Workflows Copied!');
        setTimeout(() => setCopyAgentsStatus(null), 3000);
      } else {
        setCopyAgentsStatus('❌ ' + (res.message || 'Error'));
        setTimeout(() => setCopyAgentsStatus(null), 3000);
      }
    } catch {
      setCopyAgentsStatus('❌ Error');
      setTimeout(() => setCopyAgentsStatus(null), 3000);
    } finally {
      setIsCopyingAgents(false);
    }
  };

  const handleCopyTasksFiles = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsCopyingTasks(true);
    setCopyTasksStatus('Copying...');
    try {
      const activePath = apiInfo?.currentPath || connectedWorkspacePath;
      const res = await apiCopyTasksStarterFiles(activePath || undefined);
      if (res.success) {
        setCopyTasksStatus('✅ .tasks Seeded!');
        setTimeout(() => setCopyTasksStatus(null), 3000);
        refreshWorkspaceData();
        if (onRefreshWorkspace) {
          await onRefreshWorkspace();
        }
      } else {
        setCopyTasksStatus('❌ ' + (res.message || 'Error'));
        setTimeout(() => setCopyTasksStatus(null), 3000);
      }
    } catch {
      setCopyTasksStatus('❌ Error');
      setTimeout(() => setCopyTasksStatus(null), 3000);
    } finally {
      setIsCopyingTasks(false);
    }
  };

  const handleSelectRecent = async (p: RecentProject) => {
    setLoading(true);
    try {
      if (p.path) {
        // Auto-copy open-station.lnk shortcut so user can easily open Station Hub from this workspace
        apiCopyWorkspaceShortcut(p.path).catch(() => {});
      }
      await onSelectRecentProject(p);
      setIsOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectFolder = async () => {
    if (!isFileSystemAccessSupported()) {
      setShowPathInput(true);
      return;
    }
    setLoading(true);
    try {
      await onConnectNewFolder();
      setIsOpen(false);
    } catch {
      setShowPathInput(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      {/* Trigger Button (Shows Active Workspace Identity & Selector) */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="group flex items-center gap-2.5 p-1.5 -m-1 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-all select-none text-left border border-transparent hover:border-[#e3e2e0] dark:hover:border-[#2e2e2e]"
        title="Switch Workspace, connect local folder, or edit station settings"
      >
        {/* Workspace Avatar/Icon Badge */}
        <div 
          className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg font-bold shrink-0 shadow-2xs transition-transform group-hover:scale-105 ${
            isGlobal ? (workspaceSettings.badgeBgClass || 'bg-red-500/10') : 'bg-emerald-500/15 text-emerald-600'
          }`}
          style={{ 
            backgroundColor: isGlobal && workspaceSettings.color ? `${workspaceSettings.color}15` : undefined,
            color: isGlobal ? workspaceSettings.color : undefined
          }}
        >
          {workspaceSettings.emoji || (isGlobal ? '⚡' : '📁')}
        </div>

        {/* Title and Workspace Label */}
        <div className="min-w-0 max-w-[200px] sm:max-w-[280px]">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold tracking-tight text-[#37352f] dark:text-[#e6e6e5] leading-tight truncate">
              {currentTitle}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-[#787774] dark:text-[#9b9a97] transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-[#787774] dark:text-[#9b9a97] truncate">
            {isGlobal ? (
              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
                <Globe className="w-2.5 h-2.5" />
                Global Workspace (Dummy Data)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Local Workspace (.tasks)
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Flyout Workspace Switcher Dropdown */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-[calc(100vw-1.5rem)] sm:w-96 max-w-md max-h-[calc(100vh-4rem)] flex flex-col rounded-2xl bg-white dark:bg-[#1e1e1e] shadow-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] z-[60] overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-150">
          {/* Header Banner */}
          <div className="px-4 py-3 bg-[#fafaf9] dark:bg-[#191919] border-b border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between shrink-0">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                Workspaces & Projects
              </div>
              <div className="text-xs text-[#37352f] dark:text-[#e6e6e5] font-semibold mt-0.5">
                {currentTitle}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-neutral-100 dark:bg-[#282828] text-[#555] dark:text-[#aaa] border border-[#e3e2e0] dark:border-[#333]">
              {isConnectedLocal ? '.tasks active' : 'Template Mode'}
            </span>
          </div>

          <div className="flex-1 max-h-72 sm:max-h-80 overflow-y-auto p-2 space-y-1">
            {/* 1. Starter Templates Import Item (Rebranded from misleading Global Workspace) */}
            <div
              onClick={() => setShowImportConfirm(true)}
              className="flex items-start justify-between p-2.5 rounded-xl cursor-pointer transition-colors hover:bg-[#f5f5f4] dark:hover:bg-[#282828] border border-transparent"
              title="Import standard 16-column starter cards, 6 life station blueprints & SOP templates"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 text-sm font-semibold border border-blue-100 dark:border-blue-900/50">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                      Import Starter Templates
                    </span>
                    <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                      Templates
                    </span>
                  </div>
                  <p className="text-[10px] text-[#787774] dark:text-[#9b9a97] mt-0.5 line-clamp-1">
                    16-Column Board • 6 Life Stations • Global Calendars & SOPs
                  </p>
                </div>
              </div>
            </div>

            {/* In-Menu Confirmation Panel before importing templates */}
            {showImportConfirm && (
              <div className="p-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 rounded-xl space-y-2 animate-in fade-in duration-150">
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-950 dark:text-blue-200">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <span>Import Starter Card Templates?</span>
                </div>
                <p className="text-[11px] text-blue-900/80 dark:text-blue-200/80 leading-relaxed">
                  This imports standard 16-column Ecomach starter cards and station templates. Choose <strong>Merge</strong> to keep your existing tasks, or <strong>Replace</strong> to reset.
                </p>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onImportStarterTemplates) {
                        onImportStarterTemplates('merge');
                      } else {
                        onSelectGlobalWorkspace();
                      }
                      setShowImportConfirm(false);
                      setIsOpen(false);
                    }}
                    className="flex-1 py-1.5 px-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-2xs text-center"
                  >
                    Merge Templates
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onImportStarterTemplates) {
                        onImportStarterTemplates('replace');
                      } else {
                        onSelectGlobalWorkspace();
                      }
                      setShowImportConfirm(false);
                      setIsOpen(false);
                    }}
                    className="py-1.5 px-2 border border-blue-300 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-200 text-xs font-medium rounded-lg transition-colors"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImportConfirm(false)}
                    className="py-1.5 px-2 text-xs text-[#787774] hover:text-[#37352f] dark:hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* 2. Recent Local Workspaces Header */}
            <div className="pt-2 pb-1 px-2.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
              <span>Local Workspace Folders</span>
              <span className="font-mono text-[9px]">{recentProjects.length} folders</span>
            </div>

            {/* Quick search input for filtering many workspaces */}
            {recentProjects.length >= 2 && (
              <div className="px-1 pt-0.5 pb-1">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Filter workspaces..."
                    value={workspaceSearch}
                    onChange={e => setWorkspaceSearch(e.target.value)}
                    className="w-full pl-7 pr-6 py-1 text-[11px] rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] text-[#37352f] dark:text-[#e6e6e5] placeholder-[#787774]/70 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-[#787774]" />
                  {workspaceSearch && (
                    <button
                      type="button"
                      onClick={() => setWorkspaceSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#787774] hover:text-red-500"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* List of Recent Local Folders */}
            {recentProjects.length === 0 ? (
              <div className="py-3 px-3 text-center rounded-xl bg-[#fafaf9] dark:bg-[#181818] border border-dashed border-[#e3e2e0] dark:border-[#2e2e2e]">
                <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                  No local folders connected yet.
                </p>
                <p className="text-[10px] text-[#787774]/80 dark:text-[#9b9a97]/80 mt-0.5">
                  Connect a project folder to sync localized kanban.md & sprint burndown data.
                </p>
              </div>
            ) : (() => {
              const filtered = recentProjects.filter(p => {
                if (!workspaceSearch.trim()) return true;
                const q = workspaceSearch.toLowerCase();
                return (
                  (p.name && p.name.toLowerCase().includes(q)) ||
                  (p.customName && p.customName.toLowerCase().includes(q)) ||
                  (p.path && p.path.toLowerCase().includes(q))
                );
              });

              if (filtered.length === 0) {
                return (
                  <div className="py-3 px-3 text-center rounded-xl bg-[#fafaf9] dark:bg-[#181818] border border-dashed border-[#e3e2e0] dark:border-[#2e2e2e]">
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                      No workspaces matching "{workspaceSearch}"
                    </p>
                    <button
                      type="button"
                      onClick={() => setWorkspaceSearch('')}
                      className="mt-1 text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Clear search
                    </button>
                  </div>
                );
              }

              return filtered.map(proj => {
                const activeNorm = normalizePath(apiInfo?.currentPath || connectedWorkspacePath);
                let isActive = false;
                if (activeNorm && proj.path) {
                  isActive = normalizePath(proj.path) === activeNorm;
                } else if (activeDirHandle) {
                  isActive = (proj.handle === activeDirHandle) || (proj.name === activeDirHandle.name);
                } else if (!isGlobal && currentTitle && proj.name) {
                  isActive = proj.name.toLowerCase() === currentTitle.toLowerCase();
                }

                return (
                  <div
                    key={proj.path || proj.name}
                    onClick={() => handleSelectRecent(proj)}
                    className={`group flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                      isActive 
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/90 dark:border-emerald-800/60' 
                        : 'hover:bg-[#f5f5f4] dark:hover:bg-[#282828] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        isActive 
                          ? 'bg-emerald-100/70 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300' 
                          : 'bg-neutral-100 dark:bg-[#262626] border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                      }`}>
                        <Folder className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] truncate">
                            {proj.customName || proj.name}
                          </span>
                          {isActive && (
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-emerald-600 text-white shrink-0">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-[#787774] dark:text-[#9b9a97] truncate">
                          <span className="font-mono text-emerald-700 dark:text-emerald-400">.tasks/</span>
                          <span>•</span>
                          <span className="truncate font-mono">{proj.path || new Date(proj.lastAccessed).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isActive && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mr-1" />}
                      <button
                        type="button"
                        onClick={(e) => handleRemoveRecent(e, proj.name)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-[#787774] hover:text-red-500 rounded transition-opacity"
                        title="Remove from recent list"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              });
            })()}
          </div>

          {/* Bottom Actions Section */}
          <div className="p-2.5 bg-[#fafaf9] dark:bg-[#181818] border-t border-[#e3e2e0] dark:border-[#2e2e2e] space-y-2 shrink-0">
            {/* Expandable Path Input for Brave / Universal Browser support */}
            {showPathInput && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!folderPathInput.trim()) return;
                  setLoading(true);
                  try {
                    if (onConnectPath) {
                      await onConnectPath(folderPathInput.trim());
                    } else {
                      await apiSetWorkspacePath(folderPathInput.trim());
                      window.location.reload();
                    }
                    apiUpdateWorkspaceLauncher(folderPathInput.trim()).catch(() => {});
                    setIsOpen(false);
                    setShowPathInput(false);
                  } catch (err: any) {
                    alert('Could not connect path: ' + err.message);
                  } finally {
                    setLoading(false);
                  }
                }}
                className="p-3 bg-white dark:bg-[#202020] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] space-y-2 shadow-xs"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                  <span>Local Workspace Path</span>
                  <button
                    type="button"
                    onClick={() => setShowPathInput(false)}
                    className="text-[#787774] hover:text-red-500 text-xs px-1"
                  >
                    ✕
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. C:\Users\... or /path/to/project"
                  value={folderPathInput}
                  onChange={e => setFolderPathInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] font-mono text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={loading || !folderPathInput.trim()}
                  className="w-full py-1.5 text-xs font-semibold rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 transition-opacity"
                >
                  {loading ? 'Connecting...' : 'Connect Workspace'}
                </button>
              </form>
            )}

            {/* Folder Connect Buttons */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleConnectFolder}
                disabled={loading}
                className="flex-1 flex items-center justify-between px-3 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium shadow-xs transition-colors"
                title="Pick a directory on disk. Station Hub will detect your workspace and .tasks/ files."
              >
                <div className="flex items-center gap-2">
                  <FolderPlus className="w-4 h-4" />
                  <span>Open Local Folder...</span>
                </div>
                <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-mono">
                  .tasks
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowPathInput(!showPathInput)}
                className="px-3 py-2 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#242424] hover:bg-[#f5f5f4] dark:hover:bg-[#2a2a2a] text-[#37352f] dark:text-[#e6e6e5] text-xs font-medium transition-colors"
                title="Direct path input for Brave Browser and all systems"
              >
                Path
              </button>
            </div>

            {/* Dedicated Webhooks & Automation Connector Button */}
            {onOpenSync && (
              <button
                type="button"
                onClick={() => {
                  onOpenSync('webhooks');
                  setIsOpen(false);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 hover:bg-purple-100/70 dark:hover:bg-purple-900/40 border border-purple-200/90 dark:border-purple-800/60 text-purple-900 dark:text-purple-200 text-xs font-medium transition-colors"
                title="Universal Webhook Connector for n8n, Zapier, Make & AI Agents"
              >
                <div className="flex items-center gap-2">
                  <Send className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>Webhooks & Automations (n8n)</span>
                </div>
                <span className="text-[10px] bg-purple-100 dark:bg-purple-900/60 px-1.5 py-0.5 rounded text-purple-700 dark:text-purple-300 font-mono">
                  Webhooks
                </span>
              </button>
            )}

            {/* Dedicated Copy open-station launcher Shortcut Dropdown */}
            {isConnectedLocal && (
              <CopyShortcutDropdown
                workspacePath={apiInfo?.currentPath || connectedWorkspacePath || undefined}
                variant="full"
              />
            )}

            {/* Dedicated Copy / Update Agent Workflows Button */}
            {isConnectedLocal && (
              <button
                type="button"
                onClick={handleCopyAgentFiles}
                disabled={isCopyingAgents}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 border border-blue-200/90 dark:border-blue-800/60 text-blue-900 dark:text-blue-200 text-xs font-medium transition-colors"
                title="Copy or update AGENTS.md and AI_WORKFLOW.md to the root of this workspace folder"
              >
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Copy AGENTS.md & AI_WORKFLOW.md</span>
                </div>
                <span className="text-[10px] bg-blue-100 dark:bg-blue-900/60 px-1.5 py-0.5 rounded text-blue-700 dark:text-blue-300 font-mono">
                  {copyAgentsStatus || 'Copy / Update'}
                </span>
              </button>
            )}

            {/* Dedicated Copy .tasks Starter Files Button */}
            {isConnectedLocal && (
              <button
                type="button"
                onClick={handleCopyTasksFiles}
                disabled={isCopyingTasks}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 border border-amber-200/90 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs font-medium transition-colors"
                title="Copy starter files (kanban.md, sprint.json, events.json, quicklinks.json) into the .tasks folder"
              >
                <div className="flex items-center gap-2">
                  <FolderPlus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>Copy .tasks Starter Files</span>
                </div>
                <span className="text-[10px] bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 rounded text-amber-700 dark:text-amber-300 font-mono">
                  {copyTasksStatus || 'Seed .tasks'}
                </span>
              </button>
            )}

            {/* Quick Actions Bar (5-Column Minimalist Grid) */}
            <div className="grid grid-cols-5 gap-1 pt-1">
              <button
                type="button"
                onClick={() => {
                  onOpenWorkspaceSettings();
                  setIsOpen(false);
                }}
                className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-white dark:bg-[#242424] hover:bg-[#f5f5f4] dark:hover:bg-[#2a2a2a] text-[#37352f] dark:text-[#e6e6e5] text-[11px] font-medium border border-[#e3e2e0] dark:border-[#2e2e2e] transition-colors"
                title="Edit name, emoji & color theme"
              >
                <Settings className="w-3 h-3 text-[#787774]" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenKanbanMd();
                  setIsOpen(false);
                }}
                className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-white dark:bg-[#242424] hover:bg-[#f5f5f4] dark:hover:bg-[#2a2a2a] text-[#37352f] dark:text-[#e6e6e5] text-[11px] font-medium border border-[#e3e2e0] dark:border-[#2e2e2e] transition-colors"
                title="View & edit kanban.md"
              >
                <FileText className="w-3 h-3 text-purple-600" />
                <span>kanban.md</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenWorkspaceFiles();
                  setIsOpen(false);
                }}
                className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-white dark:bg-[#242424] hover:bg-[#f5f5f4] dark:hover:bg-[#2a2a2a] text-[#37352f] dark:text-[#e6e6e5] text-[11px] font-medium border border-[#e3e2e0] dark:border-[#2e2e2e] transition-colors"
                title="Inspect and copy workspace data files"
              >
                <FileCode2 className="w-3 h-3 text-blue-500" />
                <span>Files</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onOpenSync) onOpenSync('webhooks');
                  setIsOpen(false);
                }}
                className="flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-white dark:bg-[#242424] hover:bg-[#f5f5f4] dark:hover:bg-[#2a2a2a] text-[#37352f] dark:text-[#e6e6e5] text-[11px] font-medium border border-[#e3e2e0] dark:border-[#2e2e2e] transition-colors"
                title="Configurations Hub — Universal Webhooks (n8n), Calendar Exports & Agent MCP"
              >
                <Sliders className="w-3 h-3 text-emerald-600" />
                <span>Configs</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onOpenArchive) onOpenArchive();
                  setIsOpen(false);
                }}
                className="relative flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-white dark:bg-[#242424] hover:bg-[#f5f5f4] dark:hover:bg-[#2a2a2a] text-[#37352f] dark:text-[#e6e6e5] text-[11px] font-medium border border-[#e3e2e0] dark:border-[#2e2e2e] transition-colors"
                title="View archived & deleted cards/events"
              >
                <Archive className="w-3 h-3 text-amber-500" />
                <span>Archive</span>
                {archivedCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-amber-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center leading-none">
                    {archivedCount > 99 ? '99+' : archivedCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { 
  Search, 
  Moon, 
  Sun, 
  Kanban, 
  Clock, 
  TrendingDown, 
  CalendarDays,
  Pin,
  Menu,
  Bell,
  User,
  Check,
  Trash2,
} from 'lucide-react';
import { CardItem, WorkspaceSettings, StickySectionsConfig, AgentNotificationItem } from '../types';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { RecentProject } from '../utils/localWorkspaceStorage';

export type ActiveViewMode = 'kanban' | 'burndown' | 'events' | 'gantt';

export interface ActiveTimerHeaderState {
  card: CardItem;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  isBreak: boolean;
  currentBurstIndex: number;
  totalBursts: number;
  totalDurationMins: number;
}

interface HeaderProps {
  boardTitle: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  viewMode: ActiveViewMode;
  onChangeViewMode: (mode: ActiveViewMode) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isFilterExpanded?: boolean;
  onToggleFilter?: () => void;
  isStationHubExpanded?: boolean;
  onToggleStationHub?: () => void;
  onOpenBurndown?: () => void;
  onOpenSync?: (tab?: any) => void;
  onNewCard?: () => void;
  activeDirName?: string | null;
  activeDirHandle?: FileSystemDirectoryHandle | null;
  workspaceSettings: WorkspaceSettings;
  onOpenWorkspaceSettings: () => void;
  onOpenWorkspaceFiles: () => void;
  onOpenKanbanMd: () => void;
  onSelectGlobalWorkspace?: () => void;
  onImportStarterTemplates?: (mode: 'merge' | 'replace') => void;
  onSelectRecentProject?: (project: RecentProject) => Promise<void>;
  onConnectNewFolder?: () => Promise<void>;
  onConnectPath?: (folderPath: string) => Promise<void>;
  isLocalApiActive?: boolean;
  connectedWorkspacePath?: string | null;
  activeTimer?: ActiveTimerHeaderState | null;
  onToggleTimerRunning?: () => void;
  onStopTimer?: () => void;
  onOpenActiveTimerModal?: () => void;
  onNavigateToActiveCard?: (cardId: string) => void;
  onOpenArchive?: () => void;
  archivedCount?: number;
  stickyConfig?: StickySectionsConfig;
  onUpdateStickyConfig?: (config: StickySectionsConfig) => void;
  onRefreshWorkspace?: () => Promise<void>;
  currentIdentity?: string;
  onSelectIdentity?: (identity: string) => void;
  teammates?: string[];
  notifications?: AgentNotificationItem[];
  onOpenNotificationCard?: (cardId: string) => void;
  onFlushNotifications?: () => void;
  onMarkAllNotificationsRead?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  viewMode,
  onChangeViewMode,
  searchQuery,
  onSearchChange,
  activeDirHandle,
  workspaceSettings,
  onOpenWorkspaceSettings,
  onOpenWorkspaceFiles,
  onOpenKanbanMd,
  onSelectGlobalWorkspace,
  onImportStarterTemplates,
  onSelectRecentProject,
  onConnectNewFolder,
  onConnectPath,
  isLocalApiActive,
  connectedWorkspacePath,
  onOpenSync = () => {},
  onOpenArchive,
  archivedCount = 0,
  stickyConfig,
  onUpdateStickyConfig,
  onRefreshWorkspace,
  currentIdentity = '@bonga (Human Lead)',
  onSelectIdentity,
  teammates = [],
  notifications = [],
  onOpenNotificationCard,
  onFlushNotifications,
  onMarkAllNotificationsRead,
}) => {
  const [isStickyMenuOpen, setIsStickyMenuOpen] = useState(false);
  const stickyMenuRef = useRef<HTMLDivElement>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const [isIdentityOpen, setIsIdentityOpen] = useState(false);
  const identityMenuRef = useRef<HTMLDivElement>(null);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  // Close popover on outside click
  useEffect(() => {
    if (!isStickyMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (stickyMenuRef.current && !stickyMenuRef.current.contains(e.target as Node)) {
        setIsStickyMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isStickyMenuOpen]);

  // Close mobile menu on outside click
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobileMenuOpen]);

  // Close identity menu on outside click
  useEffect(() => {
    if (!isIdentityOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (identityMenuRef.current && !identityMenuRef.current.contains(e.target as Node)) {
        setIsIdentityOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isIdentityOpen]);

  // Close notifications menu on outside click
  useEffect(() => {
    if (!isNotifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isNotifOpen]);

  const toggleSectionSticky = (key: keyof StickySectionsConfig) => {
    if (!stickyConfig || !onUpdateStickyConfig) return;
    onUpdateStickyConfig({
      ...stickyConfig,
      [key]: !stickyConfig[key],
    });
  };

  const handleApplyPreset = (preset: 'all' | 'headerOnly' | 'compact') => {
    if (!onUpdateStickyConfig) return;
    if (preset === 'all') {
      onUpdateStickyConfig({
        header: true,
        stations: true,
        links: true,
        scripts: true,
        pomodoro: true,
      });
    } else if (preset === 'headerOnly') {
      onUpdateStickyConfig({
        header: true,
        stations: false,
        links: false,
        scripts: false,
        pomodoro: false,
      });
    } else if (preset === 'compact') {
      onUpdateStickyConfig({
        header: true,
        stations: false,
        links: false,
        scripts: false,
        pomodoro: true,
      });
    }
  };

  const pinnedCount = stickyConfig
    ? Object.values(stickyConfig).filter(Boolean).length
    : 1;
  return (
    <header className="sticky top-0 z-50 bg-[#fbfbfa]/90 dark:bg-[#191919]/90 backdrop-blur-md border-b border-[#e3e2e0] dark:border-[#2e2e2e] px-4 py-2.5 overflow-visible">
      <div className="flex items-center justify-between gap-3">
        {/* Left: Workspace Switcher & Identity */}
        <div className="shrink-0">
          <WorkspaceSwitcher
            activeDirHandle={activeDirHandle || null}
            isLocalApiActive={isLocalApiActive}
            connectedWorkspacePath={connectedWorkspacePath}
            workspaceSettings={workspaceSettings}
            onSelectGlobalWorkspace={onSelectGlobalWorkspace || (() => {})}
            onImportStarterTemplates={onImportStarterTemplates}
            onSelectRecentProject={onSelectRecentProject || (async () => {})}
            onConnectNewFolder={onConnectNewFolder || (async () => {})}
            onConnectPath={onConnectPath}
            onOpenWorkspaceSettings={onOpenWorkspaceSettings}
            onOpenKanbanMd={onOpenKanbanMd}
            onOpenWorkspaceFiles={onOpenWorkspaceFiles}
            onOpenSync={onOpenSync}
            onOpenArchive={onOpenArchive}
            archivedCount={archivedCount}
            onRefreshWorkspace={onRefreshWorkspace}
          />
        </div>

        {/* Center: Large, Spacious Search Bar */}
        <div className="flex items-center flex-1 max-w-2xl min-w-[160px] mx-2">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#787774] dark:text-[#9b9a97]" />
            <input
              type="text"
              placeholder="Search cards, tags (#routine), or IDs..."
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] text-inherit placeholder-[#787774]/70 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs transition-all"
            />
          </div>
        </div>

        {/* Right: View Mode Tabs & Dark/Light Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {/* 4 View Mode Navigation Tabs: Timeblocks -> Board -> Timeline -> Burndown */}
          {/* Desktop: full tab strip */}
          <div className="hidden sm:flex border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg overflow-hidden bg-white dark:bg-[#202020] p-0.5 shrink-0 shadow-2xs">
            <button
              onClick={() => onChangeViewMode('events')}
              className={`px-2.5 py-1 flex items-center gap-1.5 text-xs rounded-md font-medium transition-colors ${
                viewMode === 'events'
                  ? 'bg-blue-600 text-white font-bold shadow-2xs'
                  : 'text-[#787774] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] hover:text-[#37352f] dark:hover:text-white'
              }`}
              title="Google Calendar Timeblocks & Event Manager"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Timeblocks</span>
            </button>

            <button
              onClick={() => onChangeViewMode('kanban')}
              className={`px-2.5 py-1 flex items-center gap-1.5 text-xs rounded-md font-medium transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-blue-600 text-white font-bold shadow-2xs'
                  : 'text-[#787774] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] hover:text-[#37352f] dark:hover:text-white'
              }`}
              title="Kanban Board View (16 columns)"
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>

            <button
              onClick={() => onChangeViewMode('gantt')}
              className={`px-2.5 py-1 flex items-center gap-1.5 text-xs rounded-md font-medium transition-colors ${
                viewMode === 'gantt'
                  ? 'bg-blue-600 text-white font-bold shadow-2xs'
                  : 'text-[#787774] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] hover:text-[#37352f] dark:hover:text-white'
              }`}
              title="Local Task Cards Gantt Schedule"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>

            <button
              onClick={() => onChangeViewMode('burndown')}
              className={`px-2.5 py-1 flex items-center gap-1.5 text-xs rounded-md font-medium transition-colors ${
                viewMode === 'burndown'
                  ? 'bg-blue-600 text-white font-bold shadow-2xs'
                  : 'text-[#787774] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] hover:text-[#37352f] dark:hover:text-white'
              }`}
              title="Burndown Charts & Velocity Dashboard"
            >
              <TrendingDown className="w-3.5 h-3.5" />
              <span>Burndown</span>
            </button>
          </div>

          {/* Mobile: hamburger dropdown */}
          <div className="relative sm:hidden" ref={mobileMenuRef}>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={`p-1.5 border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] rounded-lg transition-colors flex items-center gap-1 ${
                isMobileMenuOpen ? 'ring-1 ring-blue-500 text-blue-600 dark:text-blue-400' : 'text-[#787774] dark:text-[#9b9a97]'
              }`}
              title="Switch view"
            >
              <Menu className="w-4 h-4" />
            </button>
            {isMobileMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl shadow-lg z-50 overflow-hidden py-1">
                {([
                  { mode: 'events' as const, icon: <CalendarDays className="w-3.5 h-3.5" />, label: 'Timeblocks' },
                  { mode: 'kanban' as const, icon: <Kanban className="w-3.5 h-3.5" />, label: 'Board' },
                  { mode: 'gantt' as const, icon: <Clock className="w-3.5 h-3.5" />, label: 'Timeline' },
                  { mode: 'burndown' as const, icon: <TrendingDown className="w-3.5 h-3.5" />, label: 'Burndown' },
                ] as const).map(({ mode, icon, label }) => (
                  <button
                    key={mode}
                    onClick={() => { onChangeViewMode(mode); setIsMobileMenuOpen(false); }}
                    className={`w-full px-3 py-2 flex items-center gap-2 text-xs font-medium transition-colors ${
                      viewMode === mode
                        ? 'bg-blue-600 text-white'
                        : 'text-[#37352f] dark:text-[#e6e6e5] hover:bg-[#f1f1ef] dark:hover:bg-[#282828]'
                    }`}
                  >
                    {icon}
                    <span>{label}</span>
                    {viewMode === mode && <span className="ml-auto text-[10px] opacity-80">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Active Identity Selector */}
          {currentIdentity && (
            <div className="relative" ref={identityMenuRef}>
              <button
                type="button"
                onClick={() => setIsIdentityOpen(!isIdentityOpen)}
                className="px-2 py-1 border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer max-w-[170px]"
                title={`Active Persona: ${currentIdentity}. Click to switch identity.`}
              >
                <div className="w-4 h-4 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-[10px] shrink-0 font-bold">
                  {currentIdentity.replace('@', '').charAt(0).toUpperCase()}
                </div>
                <span className="truncate text-[#37352f] dark:text-[#e6e6e5]">
                  {currentIdentity.split(' ')[0]}
                </span>
                <span className="text-[10px] opacity-60">▾</span>
              </button>

              {isIdentityOpen && teammates.length > 0 && (
                <div className="absolute right-0 mt-2 w-64 p-2 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl shadow-xl z-50 animate-fadeIn text-xs">
                  <div className="px-2 py-1.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] mb-1">
                    <span className="text-[10px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                      Switch Active Identity
                    </span>
                    <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] mt-0.5">
                      Determines who you post as and which mentions notify you.
                    </p>
                  </div>
                  <div className="space-y-0.5 max-h-56 overflow-y-auto">
                    {teammates.map(t => {
                      const isCurrent = t === currentIdentity;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            if (onSelectIdentity) onSelectIdentity(t);
                            setIsIdentityOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between text-xs transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                              : 'text-[#37352f] dark:text-[#e6e6e5] hover:bg-[#f1f1ef] dark:hover:bg-[#282828]'
                          }`}
                        >
                          <span className="truncate">{t}</span>
                          {isCurrent && <Check className="w-3.5 h-3.5 shrink-0 text-indigo-600" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notification Bell Popover */}
          <div className="relative" ref={notifMenuRef}>
            <button
              type="button"
              onClick={() => setIsNotifOpen(!isNotifOpen)}
              className={`p-1.5 border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] rounded-lg transition-colors flex items-center justify-center cursor-pointer relative ${
                isNotifOpen ? 'ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400' : 'text-[#787774] dark:text-[#9b9a97]'
              }`}
              title={`Agent & Team Notifications (${notifications.filter(n => !n.read).length} unread)`}
            >
              <Bell className="w-4 h-4" />
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-indigo-600 text-white animate-pulse shadow-xs font-mono">
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl shadow-2xl z-50 animate-fadeIn text-xs overflow-hidden">
                <div className="p-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fafaf9] dark:bg-[#1e1e1e] flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-[#37352f] dark:text-[#e6e6e5]">
                    <Bell className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Agent & Team Alerts</span>
                    {notifications.filter(n => !n.read).length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                        {notifications.filter(n => !n.read).length} new
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {onMarkAllNotificationsRead && notifications.some(n => !n.read) && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline px-1 py-0.5 cursor-pointer font-medium"
                      >
                        Mark all read
                      </button>
                    )}
                    {onFlushNotifications && (
                      <button
                        type="button"
                        onClick={onFlushNotifications}
                        className="text-[10px] text-red-600 dark:text-red-400 hover:underline px-1 py-0.5 cursor-pointer font-medium"
                        title="Flush all notifications from .tasks/notifications.json"
                      >
                        Flush all
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-[#f0efed] dark:divide-[#2a2a2a]">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-[#787774] dark:text-[#9b9a97]">
                      <p className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5]">No notifications yet</p>
                      <p className="text-[11px] mt-0.5">When agents or teammates mention <code className="font-mono text-indigo-600">{currentIdentity.split(' ')[0]}</code> in a card thread, alerts appear here and in <code className="font-mono text-[10px]">.tasks/notifications.json</code>.</p>
                    </div>
                  ) : (
                    notifications.slice(0, 20).map(n => (
                      <div
                        key={n.id}
                        onClick={() => {
                          if (onOpenNotificationCard) onOpenNotificationCard(n.cardId);
                          setIsNotifOpen(false);
                        }}
                        className={`p-2.5 hover:bg-[#f7f6f3] dark:hover:bg-[#282828] cursor-pointer transition-colors flex items-start gap-2.5 ${
                          !n.read ? 'bg-indigo-50/50 dark:bg-indigo-950/25' : ''
                        }`}
                      >
                        <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${!n.read ? 'bg-indigo-600 animate-pulse' : 'bg-transparent'}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="font-bold text-[11px] text-[#37352f] dark:text-[#e6e6e5] truncate">
                              {n.sender}
                            </span>
                            <span className="text-[9px] text-indigo-600 dark:text-indigo-400 font-mono font-bold shrink-0">
                              {n.cardId}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] line-clamp-2">
                            {n.snippet}
                          </p>
                          <span className="text-[9px] text-[#b3b1ae] dark:text-[#666] mt-1 block font-mono">
                            {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Dark / Light Toggle */}
          <button
            onClick={onToggleTheme}
            className="p-1.5 border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] text-[#787774] dark:text-[#9b9a97] rounded-lg transition-colors"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-neutral-600" />}
          </button>

          {/* Sticky Pinned Sections Selector Popover */}
          <div className="relative" ref={stickyMenuRef}>
            <button
              type="button"
              onClick={() => setIsStickyMenuOpen(!isStickyMenuOpen)}
              className={`p-1.5 border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] rounded-lg transition-colors flex items-center gap-1 cursor-pointer ${
                isStickyMenuOpen ? 'ring-1 ring-blue-500 text-blue-600 dark:text-blue-400' : 'text-[#787774] dark:text-[#9b9a97]'
              }`}
              title="Pin & Sticky Sections: Choose what stays pinned on scroll"
            >
              <Pin className={`w-4 h-4 ${pinnedCount > 1 ? 'fill-current text-blue-600 dark:text-blue-400 rotate-45' : ''}`} />
              <span className="text-[10px] font-mono font-bold">{pinnedCount}</span>
            </button>

            {isStickyMenuOpen && stickyConfig && (
              <div className="absolute right-0 mt-2 w-72 p-3 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl shadow-xl z-50 animate-fadeIn text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#e3e2e0] dark:border-[#2e2e2e] mb-2">
                  <div className="flex items-center gap-1.5 font-bold text-[#37352f] dark:text-[#e6e6e5]">
                    <Pin className="w-3.5 h-3.5 text-blue-500 fill-current" />
                    <span>Sticky Pinned Sections</span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                    {pinnedCount}/5 pinned
                  </span>
                </div>

                <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] mb-2.5">
                  Checked sections stay fixed at the top when scrolling. Unchecked sections scroll away naturally:
                </p>

                <div className="space-y-1.5 mb-3">
                  {/* 1. Header Bar */}
                  <label className="flex items-center justify-between p-1.5 rounded-lg hover:bg-[#f7f6f3] dark:hover:bg-[#282828] cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={stickyConfig.header}
                        onChange={() => toggleSectionSticky('header')}
                        className="rounded border-[#e3e2e0] dark:border-[#3e3e3e] text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <span className="font-medium text-[#37352f] dark:text-[#e6e6e5]">Top Header</span>
                    </div>
                    <span className="text-[10px] text-[#787774]">Nav & Search</span>
                  </label>

                  {/* 2. Stations (Filters) */}
                  <label className="flex items-center justify-between p-1.5 rounded-lg hover:bg-[#f7f6f3] dark:hover:bg-[#282828] cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={stickyConfig.stations}
                        onChange={() => toggleSectionSticky('stations')}
                        className="rounded border-[#e3e2e0] dark:border-[#3e3e3e] text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <span className="font-medium text-[#37352f] dark:text-[#e6e6e5]">Stations Bar</span>
                    </div>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono">Filters</span>
                  </label>

                  {/* 3. Links (Quicklinks) */}
                  <label className="flex items-center justify-between p-1.5 rounded-lg hover:bg-[#f7f6f3] dark:hover:bg-[#282828] cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={stickyConfig.links}
                        onChange={() => toggleSectionSticky('links')}
                        className="rounded border-[#e3e2e0] dark:border-[#3e3e3e] text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <span className="font-medium text-[#37352f] dark:text-[#e6e6e5]">Quick Links Bar</span>
                    </div>
                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-mono">Bookmarks</span>
                  </label>

                  {/* 4. Custom Scripts */}
                  <label className="flex items-center justify-between p-1.5 rounded-lg hover:bg-[#f7f6f3] dark:hover:bg-[#282828] cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={stickyConfig.scripts}
                        onChange={() => toggleSectionSticky('scripts')}
                        className="rounded border-[#e3e2e0] dark:border-[#3e3e3e] text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <span className="font-medium text-[#37352f] dark:text-[#e6e6e5]">Custom Scripts Bar</span>
                    </div>
                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-mono">Shell</span>
                  </label>

                  {/* 5. Pomodoro Focus Burst Timer */}
                  <label className="flex items-center justify-between p-1.5 rounded-lg hover:bg-[#f7f6f3] dark:hover:bg-[#282828] cursor-pointer transition-colors">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={stickyConfig.pomodoro}
                        onChange={() => toggleSectionSticky('pomodoro')}
                        className="rounded border-[#e3e2e0] dark:border-[#3e3e3e] text-blue-600 focus:ring-0 cursor-pointer"
                      />
                      <span className="font-medium text-[#37352f] dark:text-[#e6e6e5]">Pomodoro Timer Bar</span>
                    </div>
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">Active Run</span>
                  </label>
                </div>

                {/* Presets */}
                <div className="pt-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('headerOnly')}
                    className="px-2 py-1 rounded bg-[#f1f1ef] dark:bg-[#282828] hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#37352f] dark:text-[#e6e6e5] font-medium transition-colors"
                  >
                    Header Only
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('compact')}
                    className="px-2 py-1 rounded bg-[#f1f1ef] dark:bg-[#282828] hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#37352f] dark:text-[#e6e6e5] font-medium transition-colors"
                  >
                    Header + Timer
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('all')}
                    className="px-2 py-1 rounded bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 font-medium transition-colors"
                  >
                    Pin All
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

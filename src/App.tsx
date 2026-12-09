import React, { useEffect, useState, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  BOARD_COLUMNS, 
  ECOMACHIAN_STATIONS, 
  INITIAL_BURNDOWN_TRACKER, 
  INITIAL_CARDS, 
  INITIAL_QUICK_LINKS 
} from './data/initialData';
import { INITIAL_GOOGLE_CALENDAR_EVENTS } from './data/initialEvents';
import { 
  BoardColumn, 
  BurndownTrackerSchema, 
  CardItem, 
  CardTimeLogEntry,
  GoogleCalendarEvent, 
  QuickLinksConfig,
  Subtask,
  WorkspaceSettings,
  CustomScript,
  StickySectionsConfig,
  DEFAULT_STICKY_SECTIONS,
  CardThreadsConfig,
  AgentNotificationsConfig,
  ThreadMessage,
  AgentNotificationItem,
} from './types';
import { X } from 'lucide-react';
import { 
  parseKanbanMetadata, 
  DEFAULT_WORKSPACE_USERS, 
  DEFAULT_WORKSPACE_TAGS 
} from './utils/fileSync';
import { Header, ActiveViewMode, ActiveTimerHeaderState } from './components/Header';
import { calculateCardBurstInfo, parseTimeToMinutes } from './utils/timerUtils';
import { TimeblockBanner } from './components/TimeblockBanner';
import { StationFilter } from './components/StationFilter';
import { QuickLinksBar } from './components/QuickLinksBar';
import { CustomScriptsBar } from './components/CustomScriptsBar';
import { WebTerminalModal } from './components/WebTerminalModal';
import { WebTerminalDock } from './components/WebTerminalDock';
import { PomodoroBar } from './components/PomodoroBar';
import { ColumnView } from './components/ColumnView';
import { GanttView } from './components/GanttView';
import { BurndownView } from './components/BurndownView';
import { EventsManagerView } from './components/EventsManagerView';
import { EventModal } from './components/EventModal';
import { BurndownModal } from './components/BurndownModal';
import { CardModal } from './components/CardModal';
import { CardPreviewModal } from './components/CardPreviewModal';
import { CardChatModal } from './components/CardChatModal';
import { ProblemSolvingModal } from './components/ProblemSolvingModal';
import { ActiveTimerModal } from './components/ActiveTimerModal';
import { SyncModal } from './components/SyncModal';
import { WorkspaceSettingsModal, DEFAULT_WORKSPACE_SETTINGS } from './components/WorkspaceSettingsModal';
import { WorkspaceFilesModal } from './components/WorkspaceFilesModal';
import { KanbanMarkdownModal } from './components/KanbanMarkdownModal';
import { ArchiveModal } from './components/ArchiveModal';
import { UndoToast, UndoAction } from './components/UndoToast';
import { WorkspaceSetupBanner } from './components/WorkspaceSetupBanner';
import { CALENDAR_STATIONS_META, CalendarMeta } from './data/initialEvents';
import { isStationMatch, getNextUpcomingEvent } from './utils/calendarSyncUtils';
import { 
  loadRecentProjects, 
  verifyPermission, 
  writeArchiveMd, 
  writeBurndownJson, 
  writeKanbanMd,
  ensureWorkspaceFiles,
  saveRecentProject,
  pickWorkspaceDirectory,
  apiGetWorkspaceInfo,
  apiSetWorkspacePath,
  readKanbanMd,
  readBurndownJson,
  listWorkspaceBurndownFiles,
  readQuicklinksJson,
  writeQuicklinksJson,
  readEventsJson,
  writeEventsJson,
  readWorkspaceSettings,
  writeWorkspaceSettings,
  readCardThreadsJson,
  writeCardThreadsJson,
  apiFlushThreadsJson,
  readAgentNotificationsJson,
  writeAgentNotificationsJson,
  apiFlushNotificationsJson,
  DEFAULT_CARD_THREADS,
  DEFAULT_AGENT_NOTIFICATIONS,
  apiGetCustomScripts,
  apiGetTerminalSessions,
  apiSpawnTerminalSession,
  apiKillTerminalSession,
  TerminalSessionInfo,
  RecentProject,
  WorkspaceInfo
} from './utils/localWorkspaceStorage';
import { 
  sendWebhookPayload, 
  buildWebhookEventPayload, 
  sendDesktopNotification, 
  playNotificationChime,
  notifyUpcomingEvent,
  notifyActiveEventStart,
  notifyExpiringTask,
  notifyTaskInReview,
  notifyTaskCompleted,
  DEFAULT_NOTIFICATION_PREFERENCES
} from './utils/notificationService';

const STORAGE_KEYS = {
  TASKS: 'ecomach_tasks_v2',
  EVENTS: 'ecomach_events_v2',
  BURNDOWN: 'ecomach_burndown_v2',
  LINKS: 'ecomach_quicklinks_v2',
  THEME: 'ecomach_theme_v2',
  ACTIVE_STATION: 'ecomach_station_v2',
  IDENTITY: 'unimind_current_identity_v1',
  FILTER_EXPANDED: 'ecomach_filter_expanded_v2',
  WORKSPACE_SETTINGS: 'ecomach_workspace_settings_v2',
  GLOBAL_TASKS: 'ecomach_global_tasks_v2',
  GLOBAL_BURNDOWN: 'ecomach_global_burndown_v2',
};

export default function App() {
  // 1. Task cards state (separate from Google Calendar events)
  const [tasks, setTasks] = useState<CardItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TASKS);
      return saved ? JSON.parse(saved) : INITIAL_CARDS;
    } catch {
      return INITIAL_CARDS;
    }
  });

  // 2. Google Calendar Events state (separate entities used for time blocking & category filtering)
  const [events, setEvents] = useState<GoogleCalendarEvent[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EVENTS);
      return saved ? JSON.parse(saved) : INITIAL_GOOGLE_CALENDAR_EVENTS;
    } catch {
      return INITIAL_GOOGLE_CALENDAR_EVENTS;
    }
  });

  // 3. Burndown tracker schema
  const [burndown, setBurndown] = useState<BurndownTrackerSchema>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BURNDOWN);
      return saved ? JSON.parse(saved) : INITIAL_BURNDOWN_TRACKER;
    } catch {
      return INITIAL_BURNDOWN_TRACKER;
    }
  });

  // 4. Station quicklinks (with backward-compat migration from old flat format)
  const [quickLinks, setQuickLinks] = useState<QuickLinksConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LINKS);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Migrate old flat format → new array format
        if (parsed && !parsed.links && typeof parsed.googleCalendar === 'string') {
          const migrated: QuickLinksConfig = {
            links: [
              { id: 'lnk-gcal', label: 'Google Calendar', url: parsed.googleCalendar || '', icon: '📅', tags: ['calendar', 'scheduling'], color: 'hover:border-blue-400' },
              { id: 'lnk-calcom', label: 'Cal.com', url: parsed.calcom || '', icon: '📞', tags: ['calendar', 'booking'], color: 'hover:border-neutral-500' },
              { id: 'lnk-trello', label: 'Trello', url: parsed.trello || '', icon: '📋', tags: ['tasks', 'kanban'], color: 'hover:border-sky-400' },
              { id: 'lnk-huly', label: 'Huly', url: parsed.huly || '', icon: '⚡', tags: ['tasks', 'project'], color: 'hover:border-purple-400' },
              { id: 'lnk-odoo', label: 'Odoo', url: parsed.odoo || '', icon: '🏢', tags: ['erp', 'business'], color: 'hover:border-teal-400' },
              { id: 'lnk-erpnext', label: 'ERPNext', url: parsed.erpnext || '', icon: '📊', tags: ['erp', 'finance'], color: 'hover:border-blue-500' },
              ...(parsed.customUrl && parsed.customTitle ? [{ id: 'lnk-custom', label: parsed.customTitle, url: parsed.customUrl, icon: '🔗', tags: ['custom'], color: 'hover:border-amber-400' }] : []),
            ].filter(l => l.url),
          };
          return migrated;
        }
        return parsed;
      }
      return INITIAL_QUICK_LINKS;
    } catch {
      return INITIAL_QUICK_LINKS;
    }
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [activeStation, setActiveStation] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.ACTIVE_STATION) || 'all';
    } catch {
      return 'all';
    }
  });

  const [isFilterExpanded, setIsFilterExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FILTER_EXPANDED);
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [isStationHubExpanded, setIsStationHubExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('unimind_station_hub_expanded_v1');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  // View modes: 'events' (Timeblocks) | 'kanban' | 'gantt' | 'burndown'
  const [viewMode, setViewMode] = useState<ActiveViewMode>('events');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Optimization Stations state (Dynamic & Editable)
  const [stations, setStations] = useState<CalendarMeta[]>(() => {
    try {
      const saved = localStorage.getItem('unimind_stations_v1');
      return saved ? JSON.parse(saved) : CALENDAR_STATIONS_META;
    } catch {
      return CALENDAR_STATIONS_META;
    }
  });

  // Archived items (Soft-deleted, Trello-style)
  const [archivedCards, setArchivedCards] = useState<CardItem[]>(() => {
    try {
      const saved = localStorage.getItem('unimind_archived_cards_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [archivedEvents, setArchivedEvents] = useState<GoogleCalendarEvent[]>(() => {
    try {
      const saved = localStorage.getItem('unimind_archived_events_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Floating Undo Toast action state
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);

  // Modals state
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [isBurndownOpen, setIsBurndownOpen] = useState(false);
  const [isSyncOpen, setIsSyncOpen] = useState(false);
  const [syncInitialTab, setSyncInitialTab] = useState<'local_files' | 'google_export' | 'webhooks' | 'google_cal' | 'vcalendar_json' | 'templates' | 'mcp' | 'notifications' | 'tunnel'>('local_files');
  const [selectedCard, setSelectedCard] = useState<CardItem | null>(null);
  const [previewCard, setPreviewCard] = useState<CardItem | null>(null);
  const [problemSolvingCard, setProblemSolvingCard] = useState<CardItem | null>(null);
  const [activeTimer, setActiveTimer] = useState<ActiveTimerHeaderState | null>(null);
  const [isTimerModalOpen, setIsTimerModalOpen] = useState(false);

  // Card Discussion Threads & Agent Notifications state
  const [cardThreads, setCardThreads] = useState<CardThreadsConfig>(DEFAULT_CARD_THREADS);
  const [agentNotifications, setAgentNotifications] = useState<AgentNotificationsConfig>(DEFAULT_AGENT_NOTIFICATIONS);
  const [activeChatCard, setActiveChatCard] = useState<CardItem | null>(null);
  const [isCardChatOpen, setIsCardChatOpen] = useState(false);
  const [currentIdentity, setCurrentIdentity] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.IDENTITY) || '@bonga (Human Lead)';
    } catch {
      return '@bonga (Human Lead)';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.IDENTITY, currentIdentity);
    } catch {}
  }, [currentIdentity]);

  // Web Terminal state (Multi-Session, Minimized Dock, Maximized Fullscreen)
  const [terminalSessions, setTerminalSessions] = useState<TerminalSessionInfo[]>([]);
  const [activeTerminalSessionId, setActiveTerminalSessionId] = useState<string | null>(null);
  const [isTerminalModalOpen, setIsTerminalModalOpen] = useState(false);
  const [isTerminalMinimized, setIsTerminalMinimized] = useState(false);

  const handleOpenWebTerminal = (session: TerminalSessionInfo) => {
    setTerminalSessions(prev => {
      const existing = prev.find(s => s.id === session.id);
      if (existing) return prev;
      return [...prev, session];
    });
    setActiveTerminalSessionId(session.id);
    setIsTerminalModalOpen(true);
    setIsTerminalMinimized(false);
  };

  const handleNewTerminal = async (runner: 'powershell' | 'cmd' = 'powershell') => {
    try {
      const res = await apiSpawnTerminalSession({ runner });
      if (res.success && res.session) {
        handleOpenWebTerminal(res.session);
      }
    } catch (err: any) {
      console.warn('Failed to spawn new terminal:', err);
    }
  };

  const handleCloseTerminalSession = async (id: string) => {
    try {
      await apiKillTerminalSession(id);
    } catch {}
    setTerminalSessions(prev => {
      const next = prev.filter(s => s.id !== id);
      if (activeTerminalSessionId === id) {
        setActiveTerminalSessionId(next.length > 0 ? next[next.length - 1].id : null);
      }
      if (next.length === 0) {
        setIsTerminalModalOpen(false);
        setIsTerminalMinimized(false);
      }
      return next;
    });
  };

  // Customizable Script Buttons state

  const [customScripts, setCustomScripts] = useState<CustomScript[]>([]);
  const [isScriptsBarExpanded, setIsScriptsBarExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('station_hub_scripts_expanded');
      return saved !== null ? JSON.parse(saved) : false; // hidden/collapsed by default
    } catch {
      return false;
    }
  });

  // Sticky Pinned Sections Configuration (User-controllable)
  const [stickyConfig, setStickyConfig] = useState<StickySectionsConfig>(() => {
    try {
      const saved = localStorage.getItem('station_hub_sticky_config_v1');
      return saved ? JSON.parse(saved) : DEFAULT_STICKY_SECTIONS;
    } catch {
      return DEFAULT_STICKY_SECTIONS;
    }
  });

  const handleUpdateStickyConfig = (newConfig: StickySectionsConfig) => {
    setStickyConfig(newConfig);
    try {
      localStorage.setItem('station_hub_sticky_config_v1', JSON.stringify(newConfig));
    } catch {}
  };

  // Notification deduplication tracking refs
  const firedRemindersRef = useRef<Set<string>>(new Set());
  const firedTaskNotifsRef = useRef<Set<string>>(new Set());

  // Workspace Teammates & Tags state (synced with kanban.md header)
  const [workspaceUsers, setWorkspaceUsers] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('unimind_workspace_users_v1');
      return saved ? JSON.parse(saved) : DEFAULT_WORKSPACE_USERS;
    } catch {
      return DEFAULT_WORKSPACE_USERS;
    }
  });

  const [workspaceTags, setWorkspaceTags] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('unimind_workspace_tags_v1');
      return saved ? JSON.parse(saved) : DEFAULT_WORKSPACE_TAGS;
    } catch {
      return DEFAULT_WORKSPACE_TAGS;
    }
  });

  // In-App Toast Notification & History
  const [activeInAppNotification, setActiveInAppNotification] = useState<{
    id: string;
    type: 'event' | 'task' | 'system';
    sourceId?: string;
    sourceTitle?: string;
    title: string;
    message?: string;
    body?: string;
    timestamp: string;
    card?: CardItem;
    event?: GoogleCalendarEvent;
  } | null>(null);

  const [notificationHistory, setNotificationHistory] = useState<Array<{
    id: string;
    type: 'event' | 'task' | 'system';
    sourceId?: string;
    sourceTitle?: string;
    title: string;
    message?: string;
    body?: string;
    timestamp: string;
    card?: CardItem;
    event?: GoogleCalendarEvent;
  }>>(() => {
    try {
      const saved = localStorage.getItem('station_hub_notification_history_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const triggerInAppNotification = (item: {
    type: 'event' | 'task' | 'system';
    sourceId?: string;
    sourceTitle?: string;
    title: string;
    message?: string;
    body?: string;
    card?: CardItem;
    event?: GoogleCalendarEvent;
  }) => {
    const fullItem = {
      ...item,
      id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setActiveInAppNotification(fullItem as any);

    setNotificationHistory(prev => {
      const updated = [fullItem, ...prev].slice(0, 50);
      try { localStorage.setItem('station_hub_notification_history_v1', JSON.stringify(updated)); } catch {}
      return updated;
    });
  };

  const handleClearNotificationHistory = () => {
    setNotificationHistory([]);
    try {
      localStorage.removeItem('station_hub_notification_history_v1');
    } catch {}
    setActiveInAppNotification(null);
  };

  const handleOpenSyncModal = (tab?: any) => {
    const validTabs = ['local_files', 'google_export', 'webhooks', 'google_cal', 'vcalendar_json', 'templates', 'mcp', 'notifications'];
    const resolvedTab = typeof tab === 'string' && validTabs.includes(tab) ? (tab as any) : 'local_files';
    setSyncInitialTab(resolvedTab);
    setIsSyncOpen(true);
  };

  // Workspace Settings (Name, Description, Color, Emoji)
  const [workspaceSettings, setWorkspaceSettings] = useState<WorkspaceSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WORKSPACE_SETTINGS);
      return saved ? JSON.parse(saved) : DEFAULT_WORKSPACE_SETTINGS;
    } catch {
      return DEFAULT_WORKSPACE_SETTINGS;
    }
  });

  // Inject Dynamic Workspace Accent Theme
  useEffect(() => {
    const accent = workspaceSettings.color || '#3b82f6';
    document.documentElement.style.setProperty('--workspace-accent', accent);
  }, [workspaceSettings.color]);

  // Auto-dismiss active toast notification
  useEffect(() => {
    if (!activeInAppNotification) return;
    const timer = setTimeout(() => {
      setActiveInAppNotification(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [activeInAppNotification]);

  const [isWorkspaceSettingsOpen, setIsWorkspaceSettingsOpen] = useState(false);
  const [isWorkspaceFilesOpen, setIsWorkspaceFilesOpen] = useState(false);
  const [isKanbanMdOpen, setIsKanbanMdOpen] = useState(false);

  // Google Calendar Event Editor Modal state
  const [selectedEventForEdit, setSelectedEventForEdit] = useState<GoogleCalendarEvent | null>(null);
  const [isEventModalOpen, setIsEventModalOpen] = useState<boolean>(false);

  // Local Workspace Directory Handle & Universal Local Server API State
  const [activeDirHandle, setActiveDirHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [isLocalApiActive, setIsLocalApiActive] = useState<boolean>(false);
  const [connectedWorkspacePath, setConnectedWorkspacePath] = useState<string | null>(null);
  const [workspaceInfo, setWorkspaceInfo] = useState<WorkspaceInfo | null>(null);
  const [showSetupBanner, setShowSetupBanner] = useState<boolean>(true);

  // Sync refs to prevent write collisions and detect external edits from AI agents
  const lastLoadedContentRef = useRef<string>('');
  const lastSavedCardsJsonRef = useRef<string>('');
  const lastSavedBurndownJsonRef = useRef<string>('');
  const lastLoadedQuicklinksRef = useRef<string>('');
  const lastSavedQuicklinksJsonRef = useRef<string>('');
  const lastLoadedEventsRef = useRef<string>('');
  const lastSavedEventsJsonRef = useRef<string>('');
  const lastLoadedScriptsRef = useRef<string>('');
  const lastLoadedThreadsRef = useRef<string>('');
  const lastLoadedNotificationsRef = useRef<string>('');
  const isWritingRef = useRef<boolean>(false);

  // Reusable loader: reloads workspace info, inspection flags, and data files from disk
  const reloadWorkspaceFiles = async (overridePath?: string) => {
    try {
      const info = await apiGetWorkspaceInfo();
      if (info && info.currentPath) {
        setWorkspaceInfo(info);
        setIsLocalApiActive(true);
        setConnectedWorkspacePath(overridePath || info.currentPath);

        // Auto-load .tasks/kanban.md directly into tasks state
        const kanbanData = await readKanbanMd(null);
        if (kanbanData && kanbanData.content) {
          lastLoadedContentRef.current = kanbanData.content;
          const meta = parseKanbanMetadata(kanbanData.content);
          if (meta.users && meta.users.length > 0) {
            setWorkspaceUsers(meta.users);
          }
          if (meta.tags && meta.tags.length > 0) {
            setWorkspaceTags(meta.tags);
          }
          if (kanbanData.cards && kanbanData.cards.length > 0) {
            lastSavedCardsJsonRef.current = JSON.stringify(kanbanData.cards);
            setTasks(kanbanData.cards);
          }
        }

        // Auto-load top sprint.json directly into burndown state
        const burndownFiles = await listWorkspaceBurndownFiles();
        const topFile = burndownFiles.find(f => f.isDefault) || burndownFiles[0];
        if (topFile) {
          const bData = await readBurndownJson(null, topFile.name);
          if (bData) {
            lastSavedBurndownJsonRef.current = JSON.stringify(bData);
            setBurndown(bData);
          }
        }

        // Auto-load .tasks/quicklinks.json directly into Station Hub state
        const qData = await readQuicklinksJson(null);
        if (qData && qData.links && qData.links.length > 0) {
          const qStr = JSON.stringify(qData);
          lastLoadedQuicklinksRef.current = qStr;
          lastSavedQuicklinksJsonRef.current = qStr;
          setQuickLinks(qData);
        }

        // Auto-load .tasks/events.json directly into Calendar Events state
        const eData = await readEventsJson(null);
        if (eData && eData.length > 0) {
          const eStr = JSON.stringify(eData);
          lastLoadedEventsRef.current = eStr;
          lastSavedEventsJsonRef.current = eStr;
          setEvents(eData);
        }

        // Auto-load .tasks/scripts.json directly into Custom Scripts state
        const sData = await apiGetCustomScripts();
        if (sData && sData.length > 0) {
          lastLoadedScriptsRef.current = JSON.stringify(sData);
          setCustomScripts(sData);
        }

        // Auto-load .tasks/workspace.json directly into Workspace Settings (Identity)
        const wsData = await readWorkspaceSettings(null);
        if (wsData && wsData.name) {
          setWorkspaceSettings(wsData);
        } else if (info.name) {
          setWorkspaceSettings(prev => ({ ...prev, name: info.name }));
        }

        // Auto-load .tasks/threads.json into Card Threads state
        const thData = await readCardThreadsJson(null);
        if (thData && thData.threads) {
          lastLoadedThreadsRef.current = JSON.stringify(thData);
          setCardThreads(thData);
        }

        // Auto-load .tasks/notifications.json into Agent Notifications state
        const notifData = await readAgentNotificationsJson(null);
        if (notifData && notifData.notifications) {
          lastLoadedNotificationsRef.current = JSON.stringify(notifData);
          setAgentNotifications(notifData);
        }

        return;
      }
    } catch (err) {
      console.warn('Could not reload workspace files:', err);
    }
  };

  // Restore & auto-load workspace files on boot
  useEffect(() => {
    (async () => {
      // 1. Primary: Use Vite local workspace API (works in Brave, Chrome, Firefox with ZERO permission friction)
      try {
        const info = await apiGetWorkspaceInfo();
        if (info && info.currentPath) {
          await reloadWorkspaceFiles();
          return;
        }
      } catch (err) {
        console.warn('Vite workspace API not available, trying File System Access API:', err);
      }

      // 2. Fallback: Browser File System Access API & IndexedDB
      try {
        const projects = await loadRecentProjects();
        if (projects.length > 0) {
          const mostRecent = projects[0];
          if (mostRecent.handle) {
            const hasPerm = await verifyPermission(mostRecent.handle, false);
            if (hasPerm) {
              setActiveDirHandle(mostRecent.handle);
              const kanbanData = await readKanbanMd(mostRecent.handle);
              if (kanbanData && kanbanData.content) {
                lastLoadedContentRef.current = kanbanData.content;
                const meta = parseKanbanMetadata(kanbanData.content);
                if (meta.users && meta.users.length > 0) {
                  setWorkspaceUsers(meta.users);
                }
                if (meta.tags && meta.tags.length > 0) {
                  setWorkspaceTags(meta.tags);
                }
                if (kanbanData.cards && kanbanData.cards.length > 0) {
                  lastSavedCardsJsonRef.current = JSON.stringify(kanbanData.cards);
                  setTasks(kanbanData.cards);
                }
              }
              const bData = await readBurndownJson(mostRecent.handle);
              if (bData) {
                lastSavedBurndownJsonRef.current = JSON.stringify(bData);
                setBurndown(bData);
              }
              const thData = await readCardThreadsJson(mostRecent.handle);
              if (thData && thData.threads) {
                lastLoadedThreadsRef.current = JSON.stringify(thData);
                setCardThreads(thData);
              }
              const notifData = await readAgentNotificationsJson(mostRecent.handle);
              if (notifData && notifData.notifications) {
                lastLoadedNotificationsRef.current = JSON.stringify(notifData);
                setAgentNotifications(notifData);
              }
            }
          }
        }
      } catch (e) {
        console.warn('Could not restore directory handle:', e);
      }
    })();
  }, []);

  // Live polling: automatically detect external agent edits to .tasks/kanban.md (every 2.5s and on window focus)
  useEffect(() => {
    if (!isLocalApiActive) return;
    let isMounted = true;

    const syncFromDisk = async () => {
      if (isWritingRef.current) return;
      try {
        const kanbanData = await readKanbanMd(null);
        if (!isMounted || !kanbanData) return;
        if (kanbanData.content && kanbanData.content !== lastLoadedContentRef.current) {
          lastLoadedContentRef.current = kanbanData.content;
          const meta = parseKanbanMetadata(kanbanData.content);
          if (meta.users && meta.users.length > 0) {
            setWorkspaceUsers(meta.users);
          }
          if (meta.tags && meta.tags.length > 0) {
            setWorkspaceTags(meta.tags);
          }
          if (kanbanData.cards && kanbanData.cards.length > 0) {
            lastSavedCardsJsonRef.current = JSON.stringify(kanbanData.cards);
            setTasks(kanbanData.cards);
          }
        }

        // Live sync Station Hub quicklinks from disk
        const qData = await readQuicklinksJson(null);
        if (qData && qData.links && isMounted) {
          const qStr = JSON.stringify(qData);
          if (qStr !== lastLoadedQuicklinksRef.current) {
            lastLoadedQuicklinksRef.current = qStr;
            lastSavedQuicklinksJsonRef.current = qStr;
            setQuickLinks(qData);
          }
        }

        // Live sync Calendar Events from disk
        const eData = await readEventsJson(null);
        if (eData && Array.isArray(eData) && isMounted) {
          const eStr = JSON.stringify(eData);
          if (eStr !== lastLoadedEventsRef.current) {
            lastLoadedEventsRef.current = eStr;
            lastSavedEventsJsonRef.current = eStr;
            setEvents(eData);
          }
        }

        // Live sync Custom Scripts from disk
        const sData = await apiGetCustomScripts();
        if (sData && Array.isArray(sData) && isMounted) {
          const sStr = JSON.stringify(sData);
          if (sStr !== lastLoadedScriptsRef.current) {
            lastLoadedScriptsRef.current = sStr;
            setCustomScripts(sData);
          }
        }

        // Live sync Card Discussion Threads from disk
        const thData = await readCardThreadsJson(null);
        if (thData && thData.threads && isMounted) {
          const thStr = JSON.stringify(thData);
          if (thStr !== lastLoadedThreadsRef.current) {
            lastLoadedThreadsRef.current = thStr;
            setCardThreads(thData);
          }
        }

        // Live sync Agent & Team Notifications from disk
        const notifData = await readAgentNotificationsJson(null);
        if (notifData && notifData.notifications && isMounted) {
          const nStr = JSON.stringify(notifData);
          if (nStr !== lastLoadedNotificationsRef.current) {
            lastLoadedNotificationsRef.current = nStr;
            setAgentNotifications(notifData);
          }
        }
      } catch (e) {
        console.warn('Sync from disk error:', e);
      }
    };

    const interval = setInterval(syncFromDisk, 2500);
    window.addEventListener('focus', syncFromDisk);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('focus', syncFromDisk);
    };
  }, [isLocalApiActive]);

  // In-Browser Audio & Native Desktop Notifications Watcher
  useEffect(() => {
    const prefs = workspaceSettings.notifications || DEFAULT_NOTIFICATION_PREFERENCES;
    if (!prefs.soundEnabled && !prefs.browserEnabled) return;

    const checkNotifications = () => {
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const todayStr = now.toISOString().split('T')[0];

      // 1. Calendar Routine / Event Reminders (15m, 5m, active start)
      events.forEach(evt => {
        if (!evt.startTime) return;
        const [h, m] = evt.startTime.split(':').map(Number);
        if (isNaN(h) || isNaN(m)) return;
        const evtStartMinutes = h * 60 + m;

        const diffMinutes = evtStartMinutes - currentMinutes;

        // 15-minute advance reminder
        const key15 = `${todayStr}-15m-${evt.id}`;
        if (diffMinutes >= 13 && diffMinutes <= 16 && !firedRemindersRef.current.has(key15)) {
          firedRemindersRef.current.add(key15);
          notifyUpcomingEvent(evt, 15, prefs);
          triggerInAppNotification({
            type: 'event',
            sourceId: evt.id,
            sourceTitle: evt.title,
            title: '⏰ Upcoming Routine (15m)',
            message: `"${evt.title}" starts at ${evt.startTime}`,
            event: evt
          });
        }

        // 5-minute wrap-up warning
        const key5 = `${todayStr}-5m-${evt.id}`;
        if (diffMinutes >= 3 && diffMinutes <= 6 && !firedRemindersRef.current.has(key5)) {
          firedRemindersRef.current.add(key5);
          notifyUpcomingEvent(evt, 5, prefs);
          triggerInAppNotification({
            type: 'event',
            sourceId: evt.id,
            sourceTitle: evt.title,
            title: '⏳ Routine Starting Soon (5m)',
            message: `"${evt.title}" starts in 5 minutes (${evt.startTime})`,
            event: evt
          });
        }

        // Active start announcement (when timeblock begins, up to +2m into it)
        const keyActive = `${todayStr}-active-${evt.id}`;
        if (currentMinutes >= evtStartMinutes && currentMinutes <= evtStartMinutes + 2 && !firedRemindersRef.current.has(keyActive)) {
          firedRemindersRef.current.add(keyActive);
          notifyActiveEventStart(evt, prefs);
          triggerInAppNotification({
            type: 'event',
            sourceId: evt.id,
            sourceTitle: evt.title,
            title: '🚀 Routine Active Now',
            message: `"${evt.title}" has begun (${evt.startTime} - ${evt.endTime})`,
            event: evt
          });
        }
      });

      // 2. Kanban Tasks: Soon Expiring Tasks (due today or overdue, not done/cancelled)
      if (prefs.expiringTasks) {
        tasks.forEach(card => {
          if (!card.due || card.status === 'done' || card.status === 'cancelled' || card.status === 'reached-objectives-milestones') return;
          const keyExp = `${todayStr}-exp-${card.id}`;
          if (firedTaskNotifsRef.current.has(keyExp)) return;

          // Check if due today or past due
          if (card.due <= todayStr) {
            firedTaskNotifsRef.current.add(keyExp);
            notifyExpiringTask(card, prefs);
            triggerInAppNotification({
              type: 'task',
              sourceId: card.id,
              sourceTitle: card.title,
              title: '⚠️ Task Due Today / Overdue',
              message: `"${card.title}" (${card.id}) is due on ${card.due}`,
              card: card
            });
          }
        });
      }

      // 3. Kanban Tasks: Tasks Under Review (needing user approval to move to Done)
      if (prefs.tasksInReview) {
        tasks.forEach(card => {
          if (card.status !== 'in-review' && card.status !== 'review') return;
          const keyRev = `${todayStr}-rev-${card.id}`;
          if (firedTaskNotifsRef.current.has(keyRev)) return;

          firedTaskNotifsRef.current.add(keyRev);
          notifyTaskInReview(card, prefs);
          triggerInAppNotification({
            type: 'task',
            sourceId: card.id,
            sourceTitle: card.title,
            title: '👀 Task Under Review',
            message: `"${card.title}" (${card.id}) is awaiting review & approval`,
            card: card
          });
        });
      }
    };

    // Run check immediately and on a 20s interval
    checkNotifications();
    const interval = setInterval(checkNotifications, 20000);
    return () => clearInterval(interval);
  }, [events, tasks, workspaceSettings.notifications]);

  // Webhook Reminder Dispatcher (dispatches reminders for upcoming timeblocks if webhook is configured)
  useEffect(() => {
    if (!workspaceSettings.webhook?.enabled || !workspaceSettings.webhook.url) return;

    const intervalMinutes = workspaceSettings.autoSyncIntervalMinutes || 15;
    const intervalMs = Math.max(1, intervalMinutes) * 60 * 1000;

    const runWebhookReminder = async () => {
      const nextEvt = getNextUpcomingEvent(events);
      if (nextEvt) {
        const payload = buildWebhookEventPayload('timeblock_reminder', {
          event: nextEvt,
          userEmail: workspaceSettings.webhook.notifyEmail || 'BongaKJ@gmail.com',
          notes: `Upcoming event starting soon: ${nextEvt.title} (${nextEvt.startTime} - ${nextEvt.endTime})`,
        });
        sendWebhookPayload(workspaceSettings.webhook.url, payload).catch(e => console.warn('Auto-sync webhook error:', e));
      }
    };

    const timer = setInterval(runWebhookReminder, intervalMs);
    return () => clearInterval(timer);
  }, [workspaceSettings.webhook, workspaceSettings.autoSyncIntervalMinutes, events]);

  // Auto-save to connected directory (.tasks/kanban.md, .tasks/archive.md, .tasks/sprint.json, .tasks/quicklinks.json, .tasks/events.json)
  useEffect(() => {
    if (!activeDirHandle && !isLocalApiActive) return;

    const currentTasksJson = JSON.stringify(tasks);
    const currentBurndownJson = JSON.stringify(burndown);
    const currentQuicklinksJson = JSON.stringify(quickLinks);
    const currentEventsJson = JSON.stringify(events);

    // Skip auto-save if state is identical to what was loaded from disk
    if (
      currentTasksJson === lastSavedCardsJsonRef.current &&
      currentBurndownJson === lastSavedBurndownJsonRef.current &&
      currentQuicklinksJson === lastSavedQuicklinksJsonRef.current &&
      currentEventsJson === lastSavedEventsJsonRef.current
    ) {
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        isWritingRef.current = true;
        await writeKanbanMd(
          activeDirHandle,
          workspaceSettings.name,
          BOARD_COLUMNS,
          tasks,
          ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System'],
          workspaceUsers,
          workspaceTags
        );
        await writeArchiveMd(
          activeDirHandle,
          workspaceSettings.name,
          archivedCards
        );
        await writeBurndownJson(activeDirHandle, burndown);
        await writeQuicklinksJson(activeDirHandle, quickLinks);
        await writeEventsJson(activeDirHandle, events);

        lastSavedCardsJsonRef.current = currentTasksJson;
        lastSavedBurndownJsonRef.current = currentBurndownJson;
        lastSavedQuicklinksJsonRef.current = currentQuicklinksJson;
        lastSavedEventsJsonRef.current = currentEventsJson;
      } catch (e) {
        console.warn('Background auto-save to directory failed:', e);
      } finally {
        setTimeout(() => {
          isWritingRef.current = false;
        }, 500);
      }
    }, 1500);

    return () => clearTimeout(timeout);

  }, [tasks, archivedCards, burndown, quickLinks, events, workspaceUsers, workspaceTags, activeDirHandle, isLocalApiActive, workspaceSettings.name]);

  // Synchronize localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    } catch (e) {
      console.warn('LocalStorage error saving tasks:', e);
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(events));
    } catch (e) {
      console.warn('LocalStorage error saving events:', e);
    }
  }, [events]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BURNDOWN, JSON.stringify(burndown));
    } catch (e) {
      console.warn('LocalStorage error saving burndown:', e);
    }
  }, [burndown]);

  useEffect(() => {
    try {
      localStorage.setItem('unimind_stations_v1', JSON.stringify(stations));
    } catch (e) {
      console.warn('LocalStorage error saving stations:', e);
    }
  }, [stations]);

  useEffect(() => {
    try {
      localStorage.setItem('unimind_archived_cards_v1', JSON.stringify(archivedCards));
    } catch (e) {
      console.warn('LocalStorage error saving archived cards:', e);
    }
  }, [archivedCards]);

  useEffect(() => {
    try {
      localStorage.setItem('unimind_archived_events_v1', JSON.stringify(archivedEvents));
    } catch (e) {
      console.warn('LocalStorage error saving archived events:', e);
    }
  }, [archivedEvents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LINKS, JSON.stringify(quickLinks));
    } catch (e) {
      console.warn('LocalStorage error saving links:', e);
    }
  }, [quickLinks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {
      console.warn('Theme storage error:', e);
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_STATION, activeStation);
    } catch (e) {
      console.warn('Station storage error:', e);
    }
  }, [activeStation]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FILTER_EXPANDED, JSON.stringify(isFilterExpanded));
    } catch (e) {
      console.warn('Filter expanded error:', e);
    }
  }, [isFilterExpanded]);

  useEffect(() => {
    try {
      localStorage.setItem('unimind_station_hub_expanded_v1', JSON.stringify(isStationHubExpanded));
    } catch (e) {
      console.warn('Station hub expanded error:', e);
    }
  }, [isStationHubExpanded]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WORKSPACE_SETTINGS, JSON.stringify(workspaceSettings));
      const titleName = workspaceSettings.name?.trim() || 'Station Hub';
      const titleEmoji = workspaceSettings.emoji || '⚡';
      document.title = titleName;

      // Dynamically update browser tab favicon with SVG emoji
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${titleEmoji}</text></svg>`;
      const faviconUrl = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'shortcut icon';
        document.head.appendChild(link);
      }
      link.href = faviconUrl;
    } catch (e) {
      console.warn('Workspace settings storage error:', e);
    }
  }, [workspaceSettings]);

  // Handle URL hash navigation (e.g. deep link #TASK-005 from Google Calendar)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash) {
        const found = tasks.find(t => t.id === hash);
        if (found) {
          setSelectedCard(found);
        }
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [tasks]);

  // Card Operations
  const handleSaveCard = (updated: CardItem) => {
    const existing = tasks.find(t => t.id === updated.id);
    const nowStr = new Date().toISOString().split('T')[0];
    const isDone = updated.status === 'done' || updated.status === 'reached-objectives-milestones';
    const isActive = updated.status === 'in-progress' || updated.status === 'to-do';

    const enriched: CardItem = {
      ...updated,
      updatedAt: nowStr,
      completedAt: isDone ? (updated.completedAt || nowStr) : updated.completedAt,
      startDate: (!updated.startDate && (isActive || isDone)) ? nowStr : updated.startDate,
      statusHistory: [
        ...(updated.statusHistory || []),
        { status: updated.status, timestamp: nowStr },
      ],
    };

    setTasks(prev => prev.map(t => (t.id === updated.id ? enriched : t)));

    // Notification triggers if status changed
    if (existing && existing.status !== updated.status) {
      const prefs = workspaceSettings.notifications || DEFAULT_NOTIFICATION_PREFERENCES;
      if (isDone) {
        const isOM = updated.status === 'reached-objectives-milestones';
        notifyTaskCompleted(enriched, isOM, prefs);
      } else if (updated.status === 'in-review' || updated.status === 'review') {
        notifyTaskInReview(enriched, prefs);
      }
    }
  };

  const handleDeleteCard = (cardId: string) => {
    const card = tasks.find(t => t.id === cardId);
    if (!card) return;
    // Unlink any events that reference this card
    setEvents(prev => prev.map(e => e.linkedCardId === cardId ? { ...e, linkedCardId: undefined } : e));
    // Move to archive
    setTasks(prev => prev.filter(t => t.id !== cardId));
    setArchivedCards(prev => [{ ...card, archivedAt: new Date().toISOString() } as CardItem, ...prev]);
    // Show undo toast
    setUndoAction({
      id: `undo-${Date.now()}`,
      type: 'card',
      message: `Card "${card.title}" moved to Archives`,
      onUndo: () => {
        setArchivedCards(prev => prev.filter(a => a.id !== cardId));
        setTasks(prev => [card, ...prev]);
      },
      timestamp: Date.now(),
    });
  };

  const handleRestoreCard = (cardId: string) => {
    const card = archivedCards.find(c => c.id === cardId);
    if (!card) return;
    setArchivedCards(prev => prev.filter(c => c.id !== cardId));
    setTasks(prev => [card, ...prev]);
  };

  const handlePermanentDeleteCard = (cardId: string) => {
    setArchivedCards(prev => prev.filter(c => c.id !== cardId));
  };

  const handleAddCard = (newCard: CardItem, insertAfterId?: string) => {
    setTasks(prev => {
      if (insertAfterId) {
        const idx = prev.findIndex(t => t.id === insertAfterId);
        if (idx !== -1) {
          const next = [...prev];
          next.splice(idx + 1, 0, newCard);
          return next;
        }
      }
      return [newCard, ...prev];
    });
  };

  const handleQuickAddCard = (columnId: string, title: string) => {
    const nextNum = tasks.length + 1;
    const newId = `TASK-${String(nextNum).padStart(3, '0')}`;
    const defaultStationName = activeStation === 'all' ? '1 Lifestyle & Career Optimization Station' : activeStation;

    const newCard: CardItem = {
      id: newId,
      title,
      type: 'task',
      status: columnId,
      station: defaultStationName,
      bursts: 1.0,
      burstsSpent: 0,
      priority: 'Medium',
      category: 'General',
      tags: ['#focus-burst'],
      description: '',
      notes: '',
      subtasks: [],
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0],
    };

    setTasks(prev => [newCard, ...prev]);
  };

  const handleCreateNewCardButton = () => {
    const nextNum = tasks.length + 1;
    const newId = `TASK-${String(nextNum).padStart(3, '0')}`;
    const defaultStationName = activeStation === 'all' ? '1 Lifestyle & Career Optimization Station' : activeStation;

    const newCard: CardItem = {
      id: newId,
      title: 'New Focus Burst Task',
      type: 'task',
      status: 'to-do',
      station: defaultStationName,
      bursts: 1.0,
      burstsSpent: 0,
      priority: 'Medium',
      category: 'General',
      tags: ['#focus-burst'],
      description: '',
      notes: '',
      subtasks: [],
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0],
    };

    setTasks(prev => [newCard, ...prev]);
    setSelectedCard(newCard);
  };

  // Google Calendar Event Operations (Events are separate entities from Cards)
  const handleSaveEvent = (updated: GoogleCalendarEvent) => {
    setEvents(prev => {
      const exists = prev.some(e => e.id === updated.id);
      return exists ? prev.map(e => (e.id === updated.id ? updated : e)) : [updated, ...prev];
    });

    // Propagate updated schedule to all non-overriding linked cards
    const cardIds = [
      ...(updated.linkedCardIds ?? []),
      ...(updated.linkedCardId && !updated.linkedCardIds?.includes(updated.linkedCardId)
        ? [updated.linkedCardId]
        : []),
    ];
    if (cardIds.length > 0) {
      const DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const derivedLabel = updated.daysOfWeek && updated.daysOfWeek.length > 0
        ? `Weekly on ${updated.daysOfWeek.map(d => DAY_ABBR[d]).join(', ')}`
        : updated.recurrenceLabel;
      setTasks(prev => prev.map(card => {
        if (!cardIds.includes(card.id)) return card;
        if (card.recurrenceOverride) return card; // don't overwrite user override
        return {
          ...card,
          recurrenceDays: updated.daysOfWeek ?? card.recurrenceDays,
          startTime: updated.startTime ?? card.startTime,
          endTime: updated.endTime ?? card.endTime,
          recurrence: derivedLabel ?? card.recurrence,
          updatedAt: new Date().toISOString().split('T')[0],
        };
      }));
    }
  };

  const handleDeleteEvent = (eventId: string) => {
    const evt = events.find(e => e.id === eventId);
    if (!evt) return;
    setEvents(prev => prev.filter(e => e.id !== eventId));
    setArchivedEvents(prev => [{ ...evt } as GoogleCalendarEvent, ...prev]);
    setUndoAction({
      id: `undo-${Date.now()}`,
      type: 'event',
      message: `Event "${evt.title}" moved to Archives`,
      onUndo: () => {
        setArchivedEvents(prev => prev.filter(a => a.id !== eventId));
        setEvents(prev => [evt, ...prev]);
      },
      timestamp: Date.now(),
    });
  };

  const handleRestoreEvent = (eventId: string) => {
    const evt = archivedEvents.find(e => e.id === eventId);
    if (!evt) return;
    setArchivedEvents(prev => prev.filter(e => e.id !== eventId));
    setEvents(prev => [evt, ...prev]);
  };

  const handlePermanentDeleteEvent = (eventId: string) => {
    setArchivedEvents(prev => prev.filter(e => e.id !== eventId));
  };

  const handleAddStation = (newStation: CalendarMeta) => {
    setStations(prev => {
      if (prev.some(s => s.name === newStation.name)) return prev;
      return [...prev, newStation];
    });
  };

  const handleUpdateStation = (updatedStation: CalendarMeta, oldStationName?: string) => {
    const targetName = oldStationName || updatedStation.name;

    setStations(prev =>
      prev.map(s => {
        const isTarget =
          s.name === targetName ||
          (updatedStation.id && s.id === updatedStation.id) ||
          isStationMatch(s.name, targetName);
        return isTarget ? { ...s, ...updatedStation } : s;
      })
    );

    // Cascade rename to events
    setEvents(prev =>
      prev.map(e => {
        if (isStationMatch(e.calendarStation, targetName) || e.calendarStation === targetName) {
          return {
            ...e,
            calendarStation: updatedStation.name,
            color: updatedStation.color || e.color,
          };
        }
        return e;
      })
    );

    // Cascade rename to tasks
    setTasks(prev =>
      prev.map(t => {
        if (isStationMatch(t.station, targetName) || t.station === targetName) {
          return {
            ...t,
            station: updatedStation.name,
          };
        }
        return t;
      })
    );

    // Cascade rename to active filter if currently filtering on this station
    if (isStationMatch(activeStation, targetName) || activeStation === targetName) {
      setActiveStation(updatedStation.name);
    }

    // Cascade to archived items
    setArchivedCards(prev =>
      prev.map(c =>
        isStationMatch(c.station, targetName) || c.station === targetName
          ? { ...c, station: updatedStation.name }
          : c
      )
    );
    setArchivedEvents(prev =>
      prev.map(e =>
        isStationMatch(e.calendarStation, targetName) || e.calendarStation === targetName
          ? { ...e, calendarStation: updatedStation.name, color: updatedStation.color || e.color }
          : e
      )
    );
  };

  const handleDeleteStation = (stationName: string) => {
    const target = stations.find(s => s.name === stationName || isStationMatch(s.name, stationName));
    if (!target) return;
    setStations(prev => prev.filter(s => s.name !== target.name));
    if (isStationMatch(activeStation, target.name) || activeStation === target.name) {
      setActiveStation('all');
    }
    setUndoAction({
      id: `undo-${Date.now()}`,
      type: 'station',
      message: `Station "${target.name}" deleted`,
      onUndo: () => {
        setStations(prev => [...prev, target]);
      },
      timestamp: Date.now(),
    });
  };

  const handleDuplicateEvent = (eventToDuplicate: GoogleCalendarEvent) => {
    const newId = `GCAL-EVT-${Date.now().toString().slice(-6)}`;
    const duplicated: GoogleCalendarEvent = {
      ...eventToDuplicate,
      id: newId,
      title: `${eventToDuplicate.title} (Copy)`,
      linkedCardId: undefined,
    };
    setEvents(prev => [duplicated, ...prev]);
  };

  const handleDuplicateCard = (cardToDuplicate: CardItem) => {
    const maxId = tasks.reduce((max, c) => {
      const num = parseInt(c.id.replace(/\D/g, ''), 10);
      return isNaN(num) ? max : Math.max(max, num);
    }, 0);
    const newId = `TASK-${String(maxId + 1).padStart(3, '0')}`;
    const today = new Date().toISOString().slice(0, 10);
    const duplicated: CardItem = {
      ...cardToDuplicate,
      id: newId,
      title: `Copy of ${cardToDuplicate.title}`,
      updatedAt: today,
      createdAt: today,
    };
    setTasks(prev => [duplicated, ...prev]);
  };

  const handleApplyTemplate = (templateEvents: GoogleCalendarEvent[], _templateName: string) => {
    setEvents(templateEvents);
  };

  const handleShiftEventTime = (eventId: string, deltaMinutes: number) => {
    setEvents(prev =>
      prev.map(evt => {
        if (evt.id !== eventId) return evt;
        const shift = (timeStr: string) => {
          const [h, m] = timeStr.split(':').map(Number);
          let totalMins = h * 60 + m + deltaMinutes;
          if (totalMins < 0) totalMins += 24 * 60;
          totalMins = totalMins % (24 * 60);
          const newH = String(Math.floor(totalMins / 60)).padStart(2, '0');
          const newM = String(totalMins % 60).padStart(2, '0');
          return `${newH}:${newM}`;
        };
        return {
          ...evt,
          startTime: shift(evt.startTime),
          endTime: shift(evt.endTime),
        };
      })
    );
  };

  const handleCreateCardFromEvent = (evt: GoogleCalendarEvent) => {
    const nextNum = tasks.length + 1;
    const newId = `TASK-${String(nextNum).padStart(3, '0')}`;
    const nowStr = new Date().toISOString().split('T')[0];

    const newCard: CardItem = {
      id: newId,
      title: evt.title,
      type: 'task',
      status: 'routines',
      station: evt.calendarStation,
      bursts: 1.0,
      burstsSpent: 0,
      priority: 'High',
      category: 'Timeblock Focus',
      tags: ['#routine', evt.calendarStation.split(' ')[0]],
      description:
        evt.description ||
        `Focused deep work block scheduled for ${evt.startTime} - ${evt.endTime}.`,
      notes: evt.linkedWorkspaceUrl ? `Workspace: ${evt.linkedWorkspaceUrl}` : '',
      subtasks: [],
      createdAt: nowStr,
      updatedAt: nowStr,
      startDate: nowStr,
      startTime: evt.startTime,
      endTime: evt.endTime,
      recurrence: evt.recurrenceLabel,
      recurrenceDays: evt.daysOfWeek || [],
      recurrenceOverride: false,
    };

    setTasks(prev => [newCard, ...prev]);

    // Link event to card (both linkedCardId and linkedCardIds)
    setEvents(prev =>
      prev.map(e => {
        if (e.id !== evt.id) return e;
        const currentIds = e.linkedCardIds || (e.linkedCardId ? [e.linkedCardId] : []);
        const nextIds = currentIds.includes(newId) ? currentIds : [...currentIds, newId];
        return {
          ...e,
          linkedCardId: newId,
          linkedCardIds: nextIds,
        };
      })
    );
    return newId;
  };

  // Option A: Cycle and reset completed routine cards back to Routines column for a fresh run
  const handleCycleRoutines = () => {
    let cycledCount = 0;
    const previousTasks = [...tasks];
    setTasks(prev => {
      return prev.map(card => {
        const isRoutine =
          card.status === 'done' &&
          (card.tags?.includes('#routine') ||
            card.tags?.some(t => t.toLowerCase().includes('routine')) ||
            card.category === 'Routine' ||
            card.category === 'Timeblock Focus' ||
            events.some(e => e.linkedCardId === card.id || e.linkedCardIds?.includes(card.id)));

        if (!isRoutine) return card;

        cycledCount++;
        // Find parent linked event if any to reset schedule inheritance
        const linkedEvt = events.find(e => e.linkedCardIds?.includes(card.id) || e.linkedCardId === card.id);
        const DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const inheritedLabel = linkedEvt?.daysOfWeek && linkedEvt.daysOfWeek.length > 0
          ? `Weekly on ${linkedEvt.daysOfWeek.map(d => DAY_ABBR[d]).join(', ')}`
          : linkedEvt?.recurrenceLabel;

        return {
          ...card,
          status: 'routines',
          recurrenceOverride: false, // Reset override on cycle back to Routines
          recurrenceDays: linkedEvt?.daysOfWeek ?? card.recurrenceDays,
          startTime: linkedEvt?.startTime ?? card.startTime,
          endTime: linkedEvt?.endTime ?? card.endTime,
          recurrence: inheritedLabel ?? card.recurrence,
          subtasks: (card.subtasks || []).map(st => ({ ...st, completed: false })),
          updatedAt: new Date().toISOString().split('T')[0],
        };
      });
    });

    if (cycledCount > 0) {
      setUndoAction({
        id: `cycle-${Date.now()}`,
        type: 'card',
        message: `Cycled ${cycledCount} routine card${cycledCount > 1 ? 's' : ''} back to Routines column for a fresh run`,
        onUndo: () => {
          setTasks(previousTasks);
        },
        timestamp: Date.now(),
      });
    } else {
      setUndoAction({
        id: `cycle-${Date.now()}`,
        type: 'card',
        message: 'All routine cards are already ready in the Routines column',
        onUndo: () => {},
        timestamp: Date.now(),
      });
    }
  };

  // Automated daily rollover: cycle completed routines when date changes
  const lastRoutineCycleDateRef = useRef<string>(new Date().toISOString().split('T')[0]);
  useEffect(() => {
    const checkDateChange = () => {
      const todayStr = new Date().toISOString().split('T')[0];
      if (todayStr > lastRoutineCycleDateRef.current) {
        lastRoutineCycleDateRef.current = todayStr;
        handleCycleRoutines();
      }
    };
    const t = setInterval(checkDateChange, 60000);
    return () => clearInterval(t);
  }, [events]);

  const handleNewEvent = (dayId?: number) => {
    const nextNum = events.length + 1;
    const initialDays = dayId !== undefined ? [dayId] : [1, 2, 3, 4, 5];
    const initialLabel = dayId !== undefined 
      ? `Weekly on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayId]}`
      : 'Weekly on weekdays';

    const newEvt: GoogleCalendarEvent = {
      id: `GCAL-EVT-${String(nextNum).padStart(3, '0')}`,
      title: 'NEW TIMEBLOCK EVENT',
      calendarStation: activeStation !== 'all' ? activeStation : '1 Lifestyle & Career Optimization Station',
      startTime: '09:00',
      endTime: '09:45',
      daysOfWeek: initialDays,
      recurrenceLabel: initialLabel,
      description: '',
      notifications: ['5 minutes before', '15 minutes before'],
      color: '#3b82f6',
      creator: 'Bonga Ngubo',
    };
    setSelectedEventForEdit(newEvt);
    setIsEventModalOpen(true);
  };

  // Convert SMART Objective Subtask -> Milestone Note Card
  const handleConvertSubtaskToMilestone = (parentObjective: CardItem, subtask: Subtask) => {
    const nextNum = tasks.length + 1;
    const newId = `TASK-${String(nextNum).padStart(3, '0')}`;
    const nowStr = new Date().toISOString().split('T')[0];

    const newMilestone: CardItem = {
      id: newId,
      title: subtask.text,
      type: 'note',
      status: 'milestones',
      station: parentObjective.station,
      bursts: 2.0,
      burstsSpent: 0,
      parentObjectiveId: parentObjective.id,
      priority: 'Medium',
      category: parentObjective.category || 'Milestone',
      tags: ['#milestone', `#obj-${parentObjective.id}`],
      description: `Milestone spawned from SMART Objective [${parentObjective.id}]: "${parentObjective.title}".`,
      notes: `## Milestone Details\nLinked to parent objective: [${parentObjective.id}] ${parentObjective.title}.\nTracks focus bursts and milestone subtasks (converted to backlog tasks).`,
      subtasks: [],
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    const updatedParentSubtasks = (parentObjective.subtasks || []).map(s => 
      s.id === subtask.id ? { ...s, convertedCardId: newId, convertedType: 'milestone' as const } : s
    );

    const updatedParent: CardItem = {
      ...parentObjective,
      subtasks: updatedParentSubtasks,
      updatedAt: nowStr,
    };

    setTasks(prev => [newMilestone, ...prev.map(t => t.id === parentObjective.id ? updatedParent : t)]);
    setSelectedCard(newMilestone);
  };

  // Convert Milestone Subtask -> Backlog Task Card
  const handleConvertSubtaskToTask = (parentMilestone: CardItem, subtask: Subtask) => {
    const nextNum = tasks.length + 1;
    const newId = `TASK-${String(nextNum).padStart(3, '0')}`;
    const nowStr = new Date().toISOString().split('T')[0];

    const newTask: CardItem = {
      id: newId,
      title: subtask.text,
      type: 'task',
      status: 'backlog',
      station: parentMilestone.station,
      bursts: 1.0,
      burstsSpent: 0,
      parentMilestoneId: parentMilestone.id,
      parentObjectiveId: parentMilestone.parentObjectiveId,
      priority: 'Medium',
      category: parentMilestone.category || 'Backlog Task',
      tags: ['#backlog', `#milestone-${parentMilestone.id}`],
      description: `Backlog task spawned from Milestone [${parentMilestone.id}]: "${parentMilestone.title}".`,
      notes: `## Task Specifications\nDerived from Milestone: [${parentMilestone.id}] ${parentMilestone.title}.`,
      subtasks: [],
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    const updatedMilestoneSubtasks = (parentMilestone.subtasks || []).map(s => 
      s.id === subtask.id ? { ...s, convertedCardId: newId, convertedType: 'task' as const } : s
    );

    const updatedParent: CardItem = {
      ...parentMilestone,
      subtasks: updatedMilestoneSubtasks,
      updatedAt: nowStr,
    };

    setTasks(prev => [newTask, ...prev.map(t => t.id === parentMilestone.id ? updatedParent : t)]);
    setSelectedCard(newTask);
  };

  // Convert Single Subtask to Linked Card in any designated column
  const handleConvertSubtaskToCard = (
    parentCard: CardItem,
    subtask: Subtask,
    targetColumnId: string
  ) => {
    const isTargetMilestone = targetColumnId === 'milestones';
    const isTargetBacklog = targetColumnId === 'backlog';

    const runningTaskIdMax = tasks.reduce((max, t) => {
      const match = t.id.match(/^TASK-(\d+)$/);
      return match ? Math.max(max, parseInt(match[1], 10)) : max;
    }, tasks.length);

    const newId = `TASK-${String(runningTaskIdMax + 1).padStart(3, '0')}`;
    const nowStr = new Date().toISOString().split('T')[0];

    const cardType = isTargetMilestone ? ('note' as const) : ('task' as const);
    const bursts = isTargetMilestone ? 2.0 : (isTargetBacklog ? 1.0 : (parentCard.bursts || 1.0));

    const newCard: CardItem = {
      id: newId,
      title: subtask.text,
      type: cardType,
      status: targetColumnId,
      station: parentCard.station,
      bursts,
      burstsSpent: 0,
      parentObjectiveId: parentCard.status === 'smart-objective' 
        ? parentCard.id 
        : (parentCard.parentObjectiveId || undefined),
      parentMilestoneId: parentCard.status === 'milestones' 
        ? parentCard.id 
        : (parentCard.parentMilestoneId || undefined),
      priority: parentCard.priority || 'Medium',
      category: parentCard.category || (isTargetMilestone ? 'Milestone' : isTargetBacklog ? 'Backlog Task' : 'Linked Item'),
      tags: [
        `#${targetColumnId}`,
        `#linked-${parentCard.id}`,
        ...(parentCard.tags || []).filter(t => !t.startsWith('#obj-') && !t.startsWith('#milestone-')),
      ],
      description: `Linked ${isTargetMilestone ? 'Milestone' : 'Item'} spawned from [${parentCard.id}]: "${parentCard.title}".`,
      notes: `## Linked Details\nDerived from parent: [${parentCard.id}] ${parentCard.title}.\nStatus: ${targetColumnId}`,
      subtasks: [],
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    const updatedParentSubtasks = (parentCard.subtasks || []).map(s => 
      s.id === subtask.id ? { ...s, convertedCardId: newId, convertedType: (isTargetMilestone ? 'milestone' : 'task') as 'milestone' | 'task' } : s
    );

    const updatedParent: CardItem = {
      ...parentCard,
      subtasks: updatedParentSubtasks,
      updatedAt: nowStr,
    };

    const newTaskList = [newCard, ...tasks.map(t => t.id === parentCard.id ? updatedParent : t)];
    setTasks(newTaskList);
    setSelectedCard(updatedParent);

    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(newTaskList));
    } catch {}

    if (activeDirHandle) {
      writeKanbanMd(
        activeDirHandle,
        workspaceSettings.name,
        BOARD_COLUMNS,
        newTaskList,
        ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System']
      ).catch(() => {});
    }

    confetti({ particleCount: 35, spread: 55, origin: { y: 0.6 } });
  };

  // Convert ALL Subtasks in Card to Linked Cards in Target Column
  const handleConvertAllSubtasksToCards = (
    parentCard: CardItem,
    targetColumnId: string,
    extraSubtaskText?: string
  ) => {
    let currentSubtasks = [...(parentCard.subtasks || [])];
    if (extraSubtaskText && extraSubtaskText.trim()) {
      currentSubtasks.push({
        id: `sub-${Date.now()}`,
        text: extraSubtaskText.trim(),
        completed: false,
      });
    }

    const unconverted = currentSubtasks.filter(s => !s.convertedCardId);
    if (unconverted.length === 0) return;

    const nowStr = new Date().toISOString().split('T')[0];
    let runningTaskIdMax = tasks.reduce((max, t) => {
      const match = t.id.match(/^TASK-(\d+)$/);
      return match ? Math.max(max, parseInt(match[1], 10)) : max;
    }, tasks.length);

    const isTargetMilestone = targetColumnId === 'milestones';
    const isTargetBacklog = targetColumnId === 'backlog';

    const newCards: CardItem[] = [];
    const updatedSubtasks = currentSubtasks.map(subtask => {
      if (subtask.convertedCardId) return subtask;

      runningTaskIdMax += 1;
      const newId = `TASK-${String(runningTaskIdMax).padStart(3, '0')}`;
      const cardType = isTargetMilestone ? ('note' as const) : ('task' as const);
      const bursts = isTargetMilestone ? 2.0 : (isTargetBacklog ? 1.0 : (parentCard.bursts || 1.0));

      const newCard: CardItem = {
        id: newId,
        title: subtask.text,
        type: cardType,
        status: targetColumnId,
        station: parentCard.station,
        bursts,
        burstsSpent: 0,
        parentObjectiveId: parentCard.status === 'smart-objective' 
          ? parentCard.id 
          : (parentCard.parentObjectiveId || undefined),
        parentMilestoneId: parentCard.status === 'milestones' 
          ? parentCard.id 
          : (parentCard.parentMilestoneId || undefined),
        priority: parentCard.priority || 'Medium',
        category: parentCard.category || (isTargetMilestone ? 'Milestone' : isTargetBacklog ? 'Backlog Task' : 'Linked Item'),
        tags: [
          `#${targetColumnId}`,
          `#linked-${parentCard.id}`,
          ...(parentCard.tags || []).filter(t => !t.startsWith('#obj-') && !t.startsWith('#milestone-')),
        ],
        description: `Linked ${isTargetMilestone ? 'Milestone' : 'Task'} spawned from [${parentCard.id}]: "${parentCard.title}".`,
        notes: `## Linked Details\nDerived from parent: [${parentCard.id}] ${parentCard.title}.\nStatus: ${targetColumnId}`,
        subtasks: [],
        createdAt: nowStr,
        updatedAt: nowStr,
      };

      newCards.push(newCard);

      return {
        ...subtask,
        convertedCardId: newId,
        convertedType: (isTargetMilestone ? 'milestone' : 'task') as 'milestone' | 'task',
      };
    });

    const updatedParent: CardItem = {
      ...parentCard,
      subtasks: updatedSubtasks,
      updatedAt: nowStr,
    };

    const newTaskList = [...newCards, ...tasks.map(t => t.id === parentCard.id ? updatedParent : t)];
    setTasks(newTaskList);
    setSelectedCard(updatedParent);

    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(newTaskList));
    } catch {}

    if (activeDirHandle) {
      writeKanbanMd(
        activeDirHandle,
        workspaceSettings.name,
        BOARD_COLUMNS,
        newTaskList,
        ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System']
      ).catch(() => {});
    }

    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.5 },
    });
  };

  // Switch to Global Workspace (Default Dummy Data)
  const handleSelectGlobalWorkspace = () => {
    if (activeDirHandle) {
      writeKanbanMd(
        activeDirHandle,
        workspaceSettings.name,
        BOARD_COLUMNS,
        tasks,
        ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System']
      ).catch(() => {});
    }

    setActiveDirHandle(null);
    try {
      const savedGlobal = localStorage.getItem(STORAGE_KEYS.GLOBAL_TASKS);
      if (savedGlobal) {
        setTasks(JSON.parse(savedGlobal));
      } else {
        setTasks(INITIAL_CARDS);
      }
      const savedBurndown = localStorage.getItem(STORAGE_KEYS.GLOBAL_BURNDOWN);
      if (savedBurndown) {
        setBurndown(JSON.parse(savedBurndown));
      } else {
        setBurndown(INITIAL_BURNDOWN_TRACKER);
      }
    } catch {
      setTasks(INITIAL_CARDS);
      setBurndown(INITIAL_BURNDOWN_TRACKER);
    }
  };

  // Import Starter Card Templates (Confirmed Merge or Replace)
  const handleImportStarterTemplates = (mode: 'merge' | 'replace' = 'merge') => {
    if (mode === 'replace') {
      setTasks(INITIAL_CARDS);
      setBurndown(INITIAL_BURNDOWN_TRACKER);
    } else {
      const existingIds = new Set(tasks.map(t => t.id));
      const existingTitles = new Set(tasks.map(t => t.title.toLowerCase().trim()));
      const toAdd = INITIAL_CARDS.filter(
        c => !existingIds.has(c.id) && !existingTitles.has(c.title.toLowerCase().trim())
      );
      setTasks(prev => [...prev, ...toAdd]);
    }
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
  };

  // Switch to a recent local project directory
  const handleSelectRecentProject = async (project: RecentProject) => {
    // If project has a path from Vite API, switch directly (100% universal across all browsers)
    if (project.path) {
      await handleConnectPath(project.path);
      return;
    }

    if (!project.handle) return;

    try {
      const hasPerm = await verifyPermission(project.handle, true);
      if (!hasPerm) {
        const requested = await verifyPermission(project.handle, true);
        if (!requested) return;
      }

      // Save previous global state if transitioning from global
      if (!activeDirHandle) {
        try {
          localStorage.setItem(STORAGE_KEYS.GLOBAL_TASKS, JSON.stringify(tasks));
          localStorage.setItem(STORAGE_KEYS.GLOBAL_BURNDOWN, JSON.stringify(burndown));
        } catch {}
      }

      // Ensure files & .tasks/ exist or load existing
      const result = await ensureWorkspaceFiles(
        project.handle,
        project.customName || project.name,
        BOARD_COLUMNS,
        tasks,
        ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System'],
        burndown
      );

      setActiveDirHandle(project.handle);
      setTasks(result.cards);
      setBurndown(result.burndown);
      await saveRecentProject(project.handle, project.customName);
    } catch (e) {
      console.error('Failed to open recent project:', e);
      alert('Could not open workspace folder. Please verify permissions.');
    }
  };

  // Connect a local folder by directory path (Brave & Universal Browser support via Vite API)
  const handleConnectPath = async (folderPath: string) => {
    try {
      const ok = await apiSetWorkspacePath(folderPath);
      if (!ok) {
        alert('Could not open workspace path. Please ensure the directory exists on disk.');
        return;
      }
      setShowSetupBanner(true);
      await reloadWorkspaceFiles(folderPath);

      const folderName = folderPath.split(/[/\\]/).filter(Boolean).pop() || 'Station Hub';
      setActiveInAppNotification({
        id: `toast-${Date.now()}`,
        type: 'system',
        title: `Switched Workspace`,
        body: `Now active: ${folderName}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });

      confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    } catch (e: any) {
      alert('Error connecting workspace path: ' + e.message);
    }
  };

  // Open and connect a new local folder on disk
  const handleConnectNewFolder = async () => {
    try {
      const handle = await pickWorkspaceDirectory();
      if (!handle) return;

      const hasPerm = await verifyPermission(handle, true);
      if (!hasPerm) return;

      // Save previous global state if transitioning from global
      if (!activeDirHandle) {
        try {
          localStorage.setItem(STORAGE_KEYS.GLOBAL_TASKS, JSON.stringify(tasks));
          localStorage.setItem(STORAGE_KEYS.GLOBAL_BURNDOWN, JSON.stringify(burndown));
        } catch {}
      }

      // Check / auto-create .tasks/ folder and files (kanban.md, sprint.json, archive.md)
      const result = await ensureWorkspaceFiles(
        handle,
        handle.name,
        BOARD_COLUMNS,
        tasks,
        ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System'],
        burndown
      );

      setActiveDirHandle(handle);
      setTasks(result.cards);
      setBurndown(result.burndown);
      await saveRecentProject(handle);

      if (result.wasCreated) {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Error connecting folder:', err);
        alert(err.message || 'Failed to connect local folder');
      }
    }
  };

  // Drag and Drop card between columns
  const handleDropCard = (cardId: string, targetColumnId: string) => {
    const targetCard = tasks.find(t => t.id === cardId);
    if (!targetCard) return;

    // Check if moving to Surrendered O/M (Roadblock Issue Log)
    if (targetColumnId === 'surrendered-milestones-objectives') {
      const updated = {
        ...targetCard,
        status: targetColumnId,
        updatedAt: new Date().toISOString().split('T')[0],
      };
      setTasks(prev => prev.map(t => (t.id === cardId ? updated : t)));
      // Open problem solving modal automatically to guide user through D-I-E-S-C
      setProblemSolvingCard(updated);
      return;
    }

    // Check if moving to Reached O/M or Done (Victory celebration!)
    const isNowDone = targetColumnId === 'done' || targetColumnId === 'reached-objectives-milestones';
    const isNowActive = targetColumnId === 'in-progress' || targetColumnId === 'to-do';
    const nowStr = new Date().toISOString().split('T')[0];

    if (isNowDone) {
      confetti({
        particleCount: 70,
        spread: 70,
        origin: { y: 0.6 },
      });
      const isOM = targetColumnId === 'reached-objectives-milestones';
      const prefs = workspaceSettings.notifications || DEFAULT_NOTIFICATION_PREFERENCES;
      notifyTaskCompleted(targetCard, isOM, prefs);
      triggerInAppNotification({
        type: 'task',
        sourceId: targetCard.id,
        sourceTitle: targetCard.title,
        title: isOM ? '🎉 Milestone Reached!' : '✅ Task Completed!',
        message: `"${targetCard.title}" has been completed`,
        card: targetCard
      });
    } else if (targetColumnId === 'in-review' || targetColumnId === 'review') {
      const prefs = workspaceSettings.notifications || DEFAULT_NOTIFICATION_PREFERENCES;
      notifyTaskInReview(targetCard, prefs);
      triggerInAppNotification({
        type: 'task',
        sourceId: targetCard.id,
        sourceTitle: targetCard.title,
        title: '👀 Task Under Review',
        message: `"${targetCard.title}" moved to In Review`,
        card: targetCard
      });
    }

    setTasks(prev =>
      prev.map(t => {
        if (t.id !== cardId) return t;
        return {
          ...t,
          status: targetColumnId,
          updatedAt: nowStr,
          completedAt: isNowDone ? (t.completedAt || nowStr) : (targetColumnId === 'done' ? t.completedAt : undefined),
          startDate: (!t.startDate && (isNowActive || isNowDone)) ? nowStr : t.startDate,
          statusHistory: [
            ...(t.statusHistory || []),
            { status: targetColumnId, timestamp: nowStr },
          ],
        };
      })
    );
  };

  // Intra-column & cross-column card reordering with visual midpoint insertion
  const handleReorderCard = (draggedCardId: string, targetCardId: string, position: 'before' | 'after') => {
    if (draggedCardId === targetCardId) return;

    setTasks(prev => {
      const dragged = prev.find(t => t.id === draggedCardId);
      const target = prev.find(t => t.id === targetCardId);
      if (!dragged || !target) return prev;

      const isCrossColumn = dragged.status !== target.status;
      const nowStr = new Date().toISOString().split('T')[0];
      const isNowDone = target.status === 'done' || target.status === 'reached-objectives-milestones';
      const isNowActive = target.status === 'in-progress' || target.status === 'to-do';

      const updatedDragged: CardItem = isCrossColumn
        ? {
            ...dragged,
            status: target.status,
            updatedAt: nowStr,
            completedAt: isNowDone ? (dragged.completedAt || nowStr) : (target.status === 'done' ? dragged.completedAt : undefined),
            startDate: (!dragged.startDate && (isNowActive || isNowDone)) ? nowStr : dragged.startDate,
            statusHistory: [
              ...(dragged.statusHistory || []),
              { status: target.status, timestamp: nowStr }
            ]
          }
        : dragged;

      if (isCrossColumn && isNowDone) {
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
        const isOM = target.status === 'reached-objectives-milestones';
        const prefs = workspaceSettings.notifications || DEFAULT_NOTIFICATION_PREFERENCES;
        notifyTaskCompleted(updatedDragged, isOM, prefs);
        triggerInAppNotification({
          type: 'task',
          sourceId: updatedDragged.id,
          sourceTitle: updatedDragged.title,
          title: isOM ? '🎉 Milestone Reached!' : '✅ Task Completed!',
          message: `"${updatedDragged.title}" moved to ${target.status}`,
          card: updatedDragged
        });
      } else if (isCrossColumn && (target.status === 'in-review' || target.status === 'review')) {
        const prefs = workspaceSettings.notifications || DEFAULT_NOTIFICATION_PREFERENCES;
        notifyTaskInReview(updatedDragged, prefs);
        triggerInAppNotification({
          type: 'task',
          sourceId: updatedDragged.id,
          sourceTitle: updatedDragged.title,
          title: '👀 Task Under Review',
          message: `"${updatedDragged.title}" moved to In Review`,
          card: updatedDragged
        });
      }

      // Remove dragged from array
      const withoutDragged = prev.filter(t => t.id !== draggedCardId);
      const targetIdx = withoutDragged.findIndex(t => t.id === targetCardId);
      if (targetIdx === -1) return prev;

      const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
      const reordered = [...withoutDragged];
      reordered.splice(insertIdx, 0, updatedDragged);
      return reordered;
    });
  };

  // Teammates and Tags update handlers (synced with kanban.md and localStorage)
  const handleUpdateUsers = (newUsers: string[]) => {
    setWorkspaceUsers(newUsers);
    try {
      localStorage.setItem('unimind_workspace_users_v1', JSON.stringify(newUsers));
    } catch {}
    if (activeDirHandle || isLocalApiActive) {
      writeKanbanMd(
        activeDirHandle,
        workspaceSettings.name,
        BOARD_COLUMNS,
        tasks,
        ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System'],
        newUsers,
        workspaceTags
      ).catch(e => console.warn('Failed to sync users to kanban.md:', e));
    }
  };

  const handleUpdateTags = (newTags: string[]) => {
    setWorkspaceTags(newTags);
    try {
      localStorage.setItem('unimind_workspace_tags_v1', JSON.stringify(newTags));
    } catch {}
    if (activeDirHandle || isLocalApiActive) {
      writeKanbanMd(
        activeDirHandle,
        workspaceSettings.name,
        BOARD_COLUMNS,
        tasks,
        ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System'],
        workspaceUsers,
        newTags
      ).catch(e => console.warn('Failed to sync tags to kanban.md:', e));
    }
  };

  // Structured Problem Solving Decision Handler (Proceed vs Pivot vs Surrender)
  const handleProblemSolvingDecision = (
    updatedCard: CardItem,
    decision: 'Pivot' | 'Proceed' | 'Surrender',
    spawnedTitle?: string
  ) => {
    let newTasks = [...tasks];

    if (decision === 'Pivot') {
      const pivotedCard: CardItem = {
        ...updatedCard,
        status: 'surrendered-milestones-objectives',
      };
      newTasks = newTasks.map(t => (t.id === updatedCard.id ? pivotedCard : t));

      const spawnedNum = newTasks.length + 1;
      const spawnedCard: CardItem = {
        id: `TASK-${String(spawnedNum).padStart(3, '0')}`,
        title: spawnedTitle || `[PIVOT from ${updatedCard.id}] ${updatedCard.title}`,
        type: 'task',
        status: 'milestones',
        station: updatedCard.station,
        bursts: updatedCard.bursts || 2.0,
        burstsSpent: 0,
        priority: 'Critical',
        category: updatedCard.category || 'Pivoted Milestone',
        tags: ['#pivoted', '#re-engineered', '#focus-burst'],
        description: `Spawned from root cause analysis of ${updatedCard.id}.\nCountermeasure: ${updatedCard.problemSolving?.countermeasure || ''}`,
        notes: `### Pivot Lineage:\n- Ancestor: ${updatedCard.id}\n- Root Cause: ${updatedCard.problemSolving?.rootCause || ''}\n- Countermeasure SOP: ${updatedCard.problemSolving?.countermeasure || ''}`,
        subtasks: [],
        createdAt: new Date().toISOString().split('T')[0],
        updatedAt: new Date().toISOString().split('T')[0],
      };

      newTasks.push(spawnedCard);

      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#3b82f6', '#10b981'],
      });
    } else if (decision === 'Proceed') {
      const proceededCard: CardItem = {
        ...updatedCard,
        status: 'sprint',
      };
      newTasks = newTasks.map(t => (t.id === updatedCard.id ? proceededCard : t));
    } else {
      newTasks = newTasks.map(t => (t.id === updatedCard.id ? updatedCard : t));
    }

    setTasks(newTasks);

    const updatedBurndown: BurndownTrackerSchema = {
      ...burndown,
      objectives_milestones: {
        ...burndown.objectives_milestones,
        surrendered: [
          ...(burndown.objectives_milestones.surrendered || []).filter(s => s.card_id !== updatedCard.id),
          {
            card_id: updatedCard.id,
            title: updatedCard.title,
            date_logged: new Date().toISOString().split('T')[0],
            status_in_log: decision === 'Pivot' ? 'Pivoted' : decision === 'Proceed' ? 'Proceed' : 'Surrendered',
            problem_solving: {
              step_1_describe: {
                problem_definition: updatedCard.problemSolving?.problemDefinition || '',
                is_what: updatedCard.problemSolving?.isWhat,
                is_not_what: updatedCard.problemSolving?.isNotWhat,
                timeline: updatedCard.problemSolving?.timeline,
              },
              step_2_identify_causes: {
                category_6m: updatedCard.problemSolving?.category6M || 'Man / Willpower',
                potential_causes: updatedCard.problemSolving?.potentialCauses,
              },
              step_4_root_cause: updatedCard.problemSolving?.rootCause || '',
              step_5_corrective_action: {
                action_type: updatedCard.problemSolving?.actionType,
                countermeasure: updatedCard.problemSolving?.countermeasure || '',
                error_proofing: updatedCard.problemSolving?.errorProofing,
              },
              step_6_decision: decision,
              spawned_card_id: updatedCard.problemSolving?.spawnedCardId,
              lessons_learned: updatedCard.problemSolving?.lessonsLearned || '',
            },
          },
        ],
      },
    };

    setBurndown(updatedBurndown);
  };

  // Focus Burst Completed from Timer Modal or Stop Action
  const handleCompleteBurst = (cardId: string, deepWorkMins: number) => {
    const burstFraction = Number((deepWorkMins / 45).toFixed(2));
    const targetCard = tasks.find(t => t.id === cardId);

    setTasks(prev =>
      prev.map(t =>
        t.id === cardId
          ? {
              ...t,
              burstsSpent: Number(((t.burstsSpent || 0) + burstFraction).toFixed(2)),
              status: t.status === 'to-do' ? 'in-progress' : t.status,
            }
          : t
      )
    );

    const todayStr = new Date().toISOString().split('T')[0];
    const cardLogEntry: CardTimeLogEntry = {
      card_id: cardId,
      title: targetCard?.title || cardId,
      minutes: deepWorkMins,
      bursts: burstFraction,
      timestamp: new Date().toISOString(),
    };

    const updatedSprints = burndown.sprints.map((sprint, idx) => {
      if (idx === 0) {
        const logs = sprint.daily_log || [];
        const existingLog = logs.find(l => l.date === todayStr);
        const lastLog = logs[logs.length - 1];

        if (existingLog) {
          const updatedLog = {
            ...existingLog,
            bursts_completed: Number((existingLog.bursts_completed + burstFraction).toFixed(2)),
            bursts_remaining: Math.max(0, Number((existingLog.bursts_remaining - burstFraction).toFixed(2))),
            deep_work_minutes: (existingLog.deep_work_minutes || 0) + deepWorkMins,
            card_logs: [...(existingLog.card_logs || []), cardLogEntry],
            notes: existingLog.notes ? `${existingLog.notes}; [${cardId}] ${deepWorkMins}m` : `Worked on [${cardId}] (${deepWorkMins}m)`,
          };
          return {
            ...sprint,
            daily_log: sprint.daily_log.map(l => (l.date === todayStr ? updatedLog : l)),
          };
        } else {
          const prevRemaining = lastLog ? lastLog.bursts_remaining : sprint.total_bursts_planned;
          const newLog = {
            date: todayStr,
            bursts_completed: burstFraction,
            bursts_remaining: Math.max(0, Number((prevRemaining - burstFraction).toFixed(2))),
            tasks_completed: 0,
            tasks_remaining: lastLog ? lastLog.tasks_remaining : sprint.total_tasks_planned,
            deep_work_minutes: deepWorkMins,
            card_logs: [cardLogEntry],
            notes: `Worked on [${cardId}] (${deepWorkMins}m)`,
          };
          return {
            ...sprint,
            daily_log: [...sprint.daily_log, newLog],
          };
        }
      }
      return sprint;
    });

    const updatedBurndown = {
      ...burndown,
      sprints: updatedSprints,
      focus_discipline_tracker: {
        ...burndown.focus_discipline_tracker,
        total_bursts_all_time: Number(((burndown.focus_discipline_tracker?.total_bursts_all_time || 0) + burstFraction).toFixed(2)),
        last_active_date: todayStr,
      },
    };

    setBurndown(updatedBurndown);
  };

  // Timer Tick Effect: runs every second when activeTimer is running
  useEffect(() => {
    if (!activeTimer || !activeTimer.isRunning) return;

    const timerInterval = setInterval(() => {
      setActiveTimer(prev => {
        if (!prev || !prev.isRunning) return prev;
        if (prev.secondsLeft > 1) {
          return { ...prev, secondsLeft: prev.secondsLeft - 1 };
        }

        // Timer hits 0!
        if (!prev.isBreak) {
          // Focus burst complete!
          playNotificationChime();
          confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });
          sendDesktopNotification('Focus Burst Complete! ⚡', {
            body: `Great work on "${prev.card.title}"! Take a 15-minute active recovery break.`,
          });

          // Log deep work to card and burndown
          const burstMins = Math.round(prev.totalSeconds / 60);
          handleCompleteBurst(prev.card.id, burstMins);

          // Transition to 15-min Break
          return {
            ...prev,
            isBreak: true,
            secondsLeft: 15 * 60,
            totalSeconds: 15 * 60,
            isRunning: true,
          };
        } else {
          // Recovery break finished!
          playNotificationChime();
          sendDesktopNotification('Recovery Break Finished ☕', {
            body: `Ready to resume focus burst for "${prev.card.title}"?`,
          });

          if (prev.currentBurstIndex < prev.totalBursts) {
            const nextBurstIndex = prev.currentBurstIndex + 1;
            const priorCompletedMins = (nextBurstIndex - 1) * 45;
            const remainingMins = Math.max(15, prev.totalDurationMins - priorCompletedMins);
            const nextBurstDurationMins = Math.min(45, remainingMins);

            return {
              ...prev,
              isBreak: false,
              currentBurstIndex: nextBurstIndex,
              secondsLeft: nextBurstDurationMins * 60,
              totalSeconds: nextBurstDurationMins * 60,
              isRunning: true,
            };
          } else {
            // All bursts complete for this card!
            return {
              ...prev,
              isBreak: false,
              secondsLeft: 0,
              isRunning: false,
            };
          }
        }
      });
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [activeTimer?.isRunning]);

  const handleStartTimer = (card: CardItem) => {
    // Only cards in to-do or in-progress columns are allowed to start focus bursts
    if (card.status !== 'to-do' && card.status !== 'in-progress') {
      return;
    }

    let cardToTrack = card;
    if (card.status === 'to-do') {
      const updatedCard: CardItem = {
        ...card,
        status: 'in-progress',
        updatedAt: new Date().toISOString().split('T')[0],
      };
      cardToTrack = updatedCard;
      setTasks(prev => prev.map(t => (t.id === card.id ? updatedCard : t)));
    }

    const burstInfo = calculateCardBurstInfo(cardToTrack);
    setActiveTimer({
      card: cardToTrack,
      secondsLeft: burstInfo.sessionDurationMins * 60,
      totalSeconds: burstInfo.sessionDurationMins * 60,
      isRunning: true,
      isBreak: false,
      currentBurstIndex: burstInfo.currentBurstIndex,
      totalBursts: burstInfo.totalBursts,
      totalDurationMins: burstInfo.totalDurationMins,
    });
    setIsTimerModalOpen(true);
  };

  const handleStopTimer = (saveTime: boolean = true) => {
    if (!activeTimer) return;
    if (saveTime && !activeTimer.isBreak) {
      const elapsedSeconds = activeTimer.totalSeconds - activeTimer.secondsLeft;
      const elapsedMins = Math.max(1, Math.round(elapsedSeconds / 60));
      if (elapsedSeconds >= 30) {
        handleCompleteBurst(activeTimer.card.id, elapsedMins);
      }
    }
    setActiveTimer(null);
    setIsTimerModalOpen(false);
  };

  const handleToggleTimerRunning = () => {
    setActiveTimer(prev => prev ? { ...prev, isRunning: !prev.isRunning } : null);
  };

  const handleResetTimer = (breakMode: boolean = false) => {
    setActiveTimer(prev => {
      if (!prev) return null;
      if (breakMode) {
        return {
          ...prev,
          isBreak: true,
          secondsLeft: 15 * 60,
          totalSeconds: 15 * 60,
          isRunning: false,
        };
      } else {
        const priorCompletedMins = (prev.currentBurstIndex - 1) * 45;
        const remainingMins = Math.max(15, prev.totalDurationMins - priorCompletedMins);
        const burstMins = Math.min(45, remainingMins);
        return {
          ...prev,
          isBreak: false,
          secondsLeft: burstMins * 60,
          totalSeconds: burstMins * 60,
          isRunning: false,
        };
      }
    });
  };

  const handleSkipBreakAndResumeNext = () => {
    setActiveTimer(prev => {
      if (!prev) return null;
      const nextBurstIndex = Math.min(prev.totalBursts, prev.currentBurstIndex + 1);
      const priorCompletedMins = (nextBurstIndex - 1) * 45;
      const remainingMins = Math.max(15, prev.totalDurationMins - priorCompletedMins);
      const nextBurstDurationMins = Math.min(45, remainingMins);
      return {
        ...prev,
        isBreak: false,
        currentBurstIndex: nextBurstIndex,
        secondsLeft: nextBurstDurationMins * 60,
        totalSeconds: nextBurstDurationMins * 60,
        isRunning: true,
      };
    });
  };

  const handleCompleteAndLogCurrentBurst = () => {
    if (!activeTimer) return;
    const elapsedMins = Math.max(15, Math.round((activeTimer.totalSeconds - activeTimer.secondsLeft) / 60));
    handleCompleteBurst(activeTimer.card.id, elapsedMins);
    // Transition to break
    setActiveTimer(prev => prev ? {
      ...prev,
      isBreak: true,
      secondsLeft: 15 * 60,
      totalSeconds: 15 * 60,
      isRunning: false,
    } : null);
  };

  const handleNavigateToActiveCard = (cardId: string) => {
    if (viewMode === 'kanban') {
      const cardEl = document.getElementById(`card-${cardId}`) || document.querySelector(`[data-card-id="${cardId}"]`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        cardEl.classList.add('ring-4', 'ring-blue-500', 'animate-pulse');
        setTimeout(() => {
          cardEl.classList.remove('ring-4', 'ring-blue-500', 'animate-pulse');
        }, 3000);
      } else {
        const found = tasks.find(t => t.id === cardId);
        if (found) setSelectedCard(found);
      }
    } else if (viewMode === 'gantt') {
      const timelineCardEl = document.getElementById(`timeline-card-${cardId}`) || document.querySelector(`[data-card-id="${cardId}"]`);
      const scrollContainer = document.getElementById('timeline-scroll-container');
      const card = tasks.find(t => t.id === cardId);
      if (timelineCardEl && scrollContainer) {
        timelineCardEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        timelineCardEl.classList.add('ring-4', 'ring-amber-400', 'animate-pulse');
        setTimeout(() => {
          timelineCardEl.classList.remove('ring-4', 'ring-amber-400', 'animate-pulse');
        }, 3000);
      } else if (card && card.startTime && scrollContainer) {
        const startMins = parseTimeToMinutes(card.startTime);
        if (startMins >= 0) {
          const targetX = (startMins / 1440) * 2880 - scrollContainer.clientWidth / 2;
          scrollContainer.scrollTo({ left: Math.max(0, targetX), behavior: 'smooth' });
        }
      } else if (card) {
        setSelectedCard(card);
      }
    } else {
      setViewMode('kanban');
      setTimeout(() => {
        const cardEl = document.getElementById(`card-${cardId}`) || document.querySelector(`[data-card-id="${cardId}"]`);
        if (cardEl) {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
          cardEl.classList.add('ring-4', 'ring-blue-500', 'animate-pulse');
          setTimeout(() => {
            cardEl.classList.remove('ring-4', 'ring-blue-500', 'animate-pulse');
          }, 3000);
        }
      }, 250);
    }
  };
  // -------------------------------------------------------------
  // Card Discussion Threads & Agent Notifications Handlers
  // -------------------------------------------------------------

  // Filter notifications directed at the active identity
  const relevantNotifications = React.useMemo(() => {
    const handle = currentIdentity.toLowerCase().replace(/^@/, '').split(/[\s(]/)[0];
    return agentNotifications.notifications.filter(n => {
      if (!n.recipient) return true;
      const rec = n.recipient.toLowerCase();
      if (rec === '@all' || rec === 'all') return true;
      return rec.includes(handle);
    });
  }, [agentNotifications.notifications, currentIdentity]);

  // Set of cardIds with unread notifications for active identity
  const unreadCardsSet = React.useMemo(() => {
    const set = new Set<string>();
    relevantNotifications.forEach(n => {
      if (!n.read && n.cardId) {
        set.add(n.cardId);
      }
    });
    return set;
  }, [relevantNotifications]);

  const handleOpenCardChat = async (card: CardItem) => {
    setActiveChatCard(card);
    setIsCardChatOpen(true);

    // Mark unread notifications for this card as read for active identity
    const handle = currentIdentity.toLowerCase().replace(/^@/, '').split(/[\s(]/)[0];
    const hasUnread = agentNotifications.notifications.some(
      n => n.cardId === card.id && !n.read && (!n.recipient || n.recipient.toLowerCase().includes(handle) || n.recipient === '@all')
    );

    if (hasUnread) {
      const updated = agentNotifications.notifications.map(n => {
        if (n.cardId === card.id && (!n.recipient || n.recipient.toLowerCase().includes(handle) || n.recipient === '@all')) {
          return { ...n, read: true };
        }
        return n;
      });
      const newConfig: AgentNotificationsConfig = {
        ...agentNotifications,
        lastUpdated: new Date().toISOString(),
        notifications: updated,
      };
      setAgentNotifications(newConfig);
      await writeAgentNotificationsJson(activeDirHandle || null, newConfig);
    }
  };

  const handleSendMessage = async (
    cardId: string,
    content: string,
    sender: string,
    mentions: string[]
  ) => {
    const nowIso = new Date().toISOString();
    const targetCard = tasks.find(t => t.id === cardId);
    const cardTitle = targetCard?.title || cardId;

    const newMsg: ThreadMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sender,
      timestamp: nowIso,
      content,
      mentions: mentions.length > 0 ? mentions : undefined,
    };

    const existingThread = cardThreads.threads[cardId] || {
      cardId,
      cardTitle,
      createdAt: nowIso,
      lastUpdated: nowIso,
      messages: [],
    };

    const updatedThread: CardThread = {
      ...existingThread,
      cardTitle,
      lastUpdated: nowIso,
      messages: [...existingThread.messages, newMsg],
    };

    const updatedThreadsConfig: CardThreadsConfig = {
      version: 1,
      lastUpdated: nowIso,
      threads: {
        ...cardThreads.threads,
        [cardId]: updatedThread,
      },
    };

    setCardThreads(updatedThreadsConfig);
    await writeCardThreadsJson(activeDirHandle || null, updatedThreadsConfig);

    // Generate notifications for mentioned agents/users
    if (mentions.length > 0) {
      const newNotifications: AgentNotificationItem[] = mentions.map(mention => ({
        id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        timestamp: nowIso,
        cardId,
        cardTitle,
        sender,
        recipient: mention,
        snippet: content.length > 120 ? `${content.slice(0, 117)}...` : content,
        read: false,
      }));

      const updatedNotifsConfig: AgentNotificationsConfig = {
        version: 1,
        lastUpdated: nowIso,
        notifications: [...newNotifications, ...agentNotifications.notifications],
      };

      setAgentNotifications(updatedNotifsConfig);
      await writeAgentNotificationsJson(activeDirHandle || null, updatedNotifsConfig);

      playNotificationChime();
    }
  };

  const handleFlushCardThread = async (cardId: string) => {
    const nowIso = new Date().toISOString();
    const newThreads = { ...cardThreads.threads };
    delete newThreads[cardId];

    const updatedThreadsConfig: CardThreadsConfig = {
      ...cardThreads,
      lastUpdated: nowIso,
      threads: newThreads,
    };
    setCardThreads(updatedThreadsConfig);
    await writeCardThreadsJson(activeDirHandle || null, updatedThreadsConfig);

    // Also clear notifications associated with this card
    const updatedNotifs = agentNotifications.notifications.filter(n => n.cardId !== cardId);
    const updatedNotifsConfig: AgentNotificationsConfig = {
      ...agentNotifications,
      lastUpdated: nowIso,
      notifications: updatedNotifs,
    };
    setAgentNotifications(updatedNotifsConfig);
    await writeAgentNotificationsJson(activeDirHandle || null, updatedNotifsConfig);
  };

  const handleFlushAllThreads = async () => {
    await apiFlushThreadsJson();
    await writeCardThreadsJson(activeDirHandle || null, DEFAULT_CARD_THREADS);
    setCardThreads(DEFAULT_CARD_THREADS);
  };

  const handleFlushAllNotifications = async () => {
    await apiFlushNotificationsJson();
    await writeAgentNotificationsJson(activeDirHandle || null, DEFAULT_AGENT_NOTIFICATIONS);
    setAgentNotifications(DEFAULT_AGENT_NOTIFICATIONS);
  };

  const handleMarkAllNotificationsRead = async () => {
    const updatedNotifs = agentNotifications.notifications.map(n => ({ ...n, read: true }));
    const updatedConfig: AgentNotificationsConfig = {
      ...agentNotifications,
      lastUpdated: new Date().toISOString(),
      notifications: updatedNotifs,
    };
    setAgentNotifications(updatedConfig);
    await writeAgentNotificationsJson(activeDirHandle || null, updatedConfig);
  };

  const handleOpenNotificationCard = (cardId: string) => {
    const foundCard = tasks.find(t => t.id === cardId);
    if (foundCard) {
      handleOpenCardChat(foundCard);
    }
  };

  // Filter cards by calendar station and search query
  const filteredCards = tasks.filter(card => {
    // Calendar category station match
    if (activeStation !== 'all') {
      const match = isStationMatch(card.station, activeStation);
      if (!match) return false;
    }

    // Search query match
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const inTitle = card.title.toLowerCase().includes(q);
      const inId = card.id.toLowerCase().includes(q);
      const inDesc = (card.description || '').toLowerCase().includes(q);
      const inTags = (card.tags || []).some(t => t.toLowerCase().includes(q));
      if (!inTitle && !inId && !inDesc && !inTags) return false;
    }

    return true;
  });

  // Sub-header Strips Definitions
  const stationsStrip = (
    <div className="bg-[#f7f6f3]/80 dark:bg-[#181818]/80 border-b border-[#e3e2e0] dark:border-[#2e2e2e] px-4 py-1.5 animate-fadeIn">
      <StationFilter
        activeStation={activeStation}
        onSelectStation={setActiveStation}
        cards={tasks}
        events={events}
        stations={stations}
        isExpanded={isFilterExpanded}
        onToggleExpanded={() => {
          const next = !isFilterExpanded;
          setIsFilterExpanded(next);
          try { localStorage.setItem(STORAGE_KEYS.FILTER_EXPANDED, JSON.stringify(next)); } catch {}
        }}
      />
    </div>
  );

  const linksStrip = (
    <div className="bg-[#f7f6f3]/60 dark:bg-[#161616]/60 border-b border-[#e3e2e0]/80 dark:border-[#2a2a2a] px-4 py-1.5 animate-fadeIn">
      <QuickLinksBar
        links={quickLinks}
        onUpdateLinks={setQuickLinks}
        isExpanded={isStationHubExpanded}
        onToggleExpanded={() => {
          const next = !isStationHubExpanded;
          setIsStationHubExpanded(next);
          try { localStorage.setItem('unimind_station_hub_expanded_v1', JSON.stringify(next)); } catch {}
        }}
      />
    </div>
  );

  const scriptsStrip = (
    <div className="bg-[#f7f6f3]/60 dark:bg-[#161616]/60 border-b border-[#e3e2e0]/80 dark:border-[#2a2a2a] px-4 py-1.5 animate-fadeIn">
      <CustomScriptsBar
        scripts={customScripts}
        onUpdateScripts={setCustomScripts}
        isExpanded={isScriptsBarExpanded}
        onToggleExpanded={() => {
          const next = !isScriptsBarExpanded;
          setIsScriptsBarExpanded(next);
          try { localStorage.setItem('station_hub_scripts_expanded', JSON.stringify(next)); } catch {}
        }}
        connectedWorkspacePath={connectedWorkspacePath}
        onOpenWebTerminal={handleOpenWebTerminal}
      />
    </div>
  );

  const pomodoroBar = (
    <PomodoroBar
      activeTimer={activeTimer}
      onToggleTimerRunning={handleToggleTimerRunning}
      onStopTimer={handleStopTimer}
      onOpenActiveTimerModal={() => setIsTimerModalOpen(true)}
      onNavigateToActiveCard={handleNavigateToActiveCard}
    />
  );

  const headerComponent = (
    <Header
      boardTitle={workspaceSettings.name}
      theme={theme}
      onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      viewMode={viewMode}
      onChangeViewMode={setViewMode}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      isFilterExpanded={isFilterExpanded}
      onToggleFilter={() => {
        const next = !isFilterExpanded;
        setIsFilterExpanded(next);
        try { localStorage.setItem(STORAGE_KEYS.FILTER_EXPANDED, JSON.stringify(next)); } catch {}
      }}
      isStationHubExpanded={isStationHubExpanded}
      onToggleStationHub={() => {
        const next = !isStationHubExpanded;
        setIsStationHubExpanded(next);
        try { localStorage.setItem('unimind_station_hub_expanded_v1', JSON.stringify(next)); } catch {}
      }}
      onOpenBurndown={() => setIsBurndownOpen(true)}
      onOpenSync={handleOpenSyncModal}
      onNewCard={handleCreateNewCardButton}
      activeDirName={
        activeDirHandle?.name ||
        (connectedWorkspacePath ? (connectedWorkspacePath.split(/[/\\]/).pop() || 'unimind') : null) ||
        (isLocalApiActive ? 'unimind' : null)
      }
      activeDirHandle={activeDirHandle}
      workspaceSettings={workspaceSettings}
      onOpenWorkspaceSettings={() => setIsWorkspaceSettingsOpen(true)}
      onOpenWorkspaceFiles={() => setIsWorkspaceFilesOpen(true)}
      onOpenKanbanMd={() => setIsKanbanMdOpen(true)}
      onSelectGlobalWorkspace={handleSelectGlobalWorkspace}
      onImportStarterTemplates={handleImportStarterTemplates}
      onSelectRecentProject={handleSelectRecentProject}
      onConnectNewFolder={handleConnectNewFolder}
      onConnectPath={handleConnectPath}
      isLocalApiActive={isLocalApiActive}
      connectedWorkspacePath={connectedWorkspacePath}
      activeTimer={activeTimer}
      onToggleTimerRunning={handleToggleTimerRunning}
      onStopTimer={handleStopTimer}
      onOpenActiveTimerModal={() => setIsTimerModalOpen(true)}
      onNavigateToActiveCard={handleNavigateToActiveCard}
      onOpenArchive={() => setIsArchiveModalOpen(true)}
      archivedCount={archivedCards.length + archivedEvents.length}
      stickyConfig={stickyConfig}
      onUpdateStickyConfig={handleUpdateStickyConfig}
      onRefreshWorkspace={reloadWorkspaceFiles}
      currentIdentity={currentIdentity}
      onSelectIdentity={setCurrentIdentity}
      teammates={workspaceUsers}
      notifications={relevantNotifications}
      onOpenNotificationCard={handleOpenNotificationCard}
      onFlushNotifications={handleFlushAllNotifications}
      onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
    />
  );

  // -------------------------------------------------------------
  // Horizontal Drag-to-Scroll Pan Engine for Kanban Board
  // -------------------------------------------------------------
  const boardScrollRef = useRef<HTMLDivElement | null>(null);
  const isDraggingBoardRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollLeftRef = useRef(0);
  const lastDragXRef = useRef(0);
  const lastDragTimeRef = useRef(0);
  const dragVelocityRef = useRef(0);
  const momentumAnimIdRef = useRef<number | null>(null);
  const [isBoardGrabbed, setIsBoardGrabbed] = useState(false);

  useEffect(() => {
    return () => {
      if (momentumAnimIdRef.current) {
        cancelAnimationFrame(momentumAnimIdRef.current);
      }
    };
  }, []);

  const handleBoardMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only primary left-click triggers pan
    if (e.button !== 0) return;

    // Guard: ignore clicks on cards, draggable elements, buttons, inputs, links, or custom no-drag targets
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-card-id], [draggable="true"], button, input, textarea, select, a, [data-no-drag-scroll="true"]')) {
      return;
    }

    if (momentumAnimIdRef.current) {
      cancelAnimationFrame(momentumAnimIdRef.current);
      momentumAnimIdRef.current = null;
    }

    if (!boardScrollRef.current) return;

    isDraggingBoardRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartScrollLeftRef.current = boardScrollRef.current.scrollLeft;
    lastDragXRef.current = e.clientX;
    lastDragTimeRef.current = performance.now();
    dragVelocityRef.current = 0;
    setIsBoardGrabbed(true);
  };

  const handleBoardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingBoardRef.current || !boardScrollRef.current) return;

    const deltaX = e.clientX - dragStartXRef.current;

    // Apply 4px threshold before engaging scroll to differentiate clicks from drags
    if (Math.abs(deltaX) > 4) {
      e.preventDefault();
      boardScrollRef.current.scrollLeft = dragStartScrollLeftRef.current - deltaX;

      const now = performance.now();
      const dt = now - lastDragTimeRef.current;
      if (dt > 0) {
        dragVelocityRef.current = (e.clientX - lastDragXRef.current) / dt;
        lastDragTimeRef.current = now;
        lastDragXRef.current = e.clientX;
      }
    }
  };

  const handleBoardMouseUpOrLeave = () => {
    if (!isDraggingBoardRef.current) return;
    isDraggingBoardRef.current = false;
    setIsBoardGrabbed(false);

    // Apply smooth inertia momentum deceleration
    if (boardScrollRef.current && Math.abs(dragVelocityRef.current) > 0.1) {
      let vel = dragVelocityRef.current * 16; // px per ~16ms frame
      const friction = 0.94; // Deceleration rate

      const step = () => {
        if (!boardScrollRef.current || Math.abs(vel) < 0.5) {
          momentumAnimIdRef.current = null;
          return;
        }
        boardScrollRef.current.scrollLeft -= vel;
        vel *= friction;
        momentumAnimIdRef.current = requestAnimationFrame(step);
      };

      momentumAnimIdRef.current = requestAnimationFrame(step);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fbfbfa] text-[#37352f] dark:bg-[#191919] dark:text-[#e6e6e5]">
      {/* 1. If Header is Unpinned, render it in normal document flow */}
      {!stickyConfig.header && headerComponent}

      {/* 2. Sticky Container: Keeps pinned sections fixed at top on scroll */}
      <div className="sticky top-0 z-40 bg-[#fbfbfa] dark:bg-[#191919] shadow-xs">
        {stickyConfig.header && headerComponent}
        {stickyConfig.stations && stationsStrip}
        {stickyConfig.links && linksStrip}
        {stickyConfig.scripts && scriptsStrip}
        {stickyConfig.pomodoro && pomodoroBar}
      </div>

      {/* 3. Non-Sticky (Unpinned) Strips: Scroll away naturally on scroll */}
      <div className="relative z-30">
        {!stickyConfig.stations && stationsStrip}
        {!stickyConfig.links && linksStrip}
        {!stickyConfig.scripts && scriptsStrip}
        {!stickyConfig.pomodoro && pomodoroBar}
      </div>

      {/* Main Content Area */}
      <main 
        className={`flex-1 p-3 sm:p-4 flex flex-col space-y-3 min-h-0 relative ${viewMode === 'kanban' ? 'overflow-hidden' : 'overflow-y-auto'}`}
        style={{
          backgroundColor: workspaceSettings.backgroundColor || undefined,
          backgroundImage: workspaceSettings.backgroundImage ? `url(${workspaceSettings.backgroundImage})` : undefined,
          backgroundSize: workspaceSettings.backgroundImage ? 'cover' : undefined,
          backgroundPosition: workspaceSettings.backgroundImage ? 'center' : undefined,
          backgroundRepeat: 'no-repeat',
        }}
      >
        {/* Background Contrast Overlay */}
        {workspaceSettings.backgroundImage && (
          <div 
            className="absolute inset-0 pointer-events-none z-0 transition-opacity duration-300"
            style={{
              backgroundColor: workspaceSettings.backgroundColor || '#000000',
              opacity: (workspaceSettings.backgroundOverlayOpacity ?? 20) / 100,
            }}
          />
        )}
        <div className="relative z-10 flex-1 flex flex-col space-y-3 min-h-0">
          {/* Workspace Setup Banner: shown when connected to a local workspace where .tasks/ or kanban.md is missing */}
          {showSetupBanner && (isLocalApiActive || connectedWorkspacePath) && workspaceInfo && !workspaceInfo.isConfigured && (
            <WorkspaceSetupBanner
              workspacePath={connectedWorkspacePath || workspaceInfo.currentPath}
              workspaceInfo={workspaceInfo}
              onRefresh={reloadWorkspaceFiles}
              onDismiss={() => setShowSetupBanner(false)}
            />
          )}

          {/* Active Focus Timeblock Banner driven by Google Calendar Events */}
          <TimeblockBanner
          events={events}
          allCards={tasks}
          activeStationFilter={activeStation}
          onSelectStationFilter={setActiveStation}
          onEditEvent={evt => {
            setSelectedEventForEdit(evt);
            setIsEventModalOpen(true);
          }}
          onOpenCard={card => setSelectedCard(card)}
          onStartTimer={handleStartTimer}
        />

        {/* Dynamic Views: 
            1. Kanban Board (16 columns)
            2. Burndown Charts (Direct on-screen interactive view)
            3. Google Calendar Timeblocks & Events Manager
            4. Local Gantt Schedule
        */}
        {viewMode === 'kanban' && (
          <div
            ref={boardScrollRef}
            onMouseDown={handleBoardMouseDown}
            onMouseMove={handleBoardMouseMove}
            onMouseUp={handleBoardMouseUpOrLeave}
            onMouseLeave={handleBoardMouseUpOrLeave}
            className={`flex-1 overflow-x-auto pb-2 pt-1 min-h-0 ${
              isBoardGrabbed ? 'cursor-grabbing select-none' : 'cursor-grab'
            }`}
          >
            <div className="inline-flex gap-3 items-stretch h-full pb-1">
              {BOARD_COLUMNS.map(column => {
                const columnCards = filteredCards.filter(c => c.status === column.id);
                return (
                  <ColumnView
                    key={column.id}
                    column={column}
                    cards={columnCards}
                    onCardClick={card => setSelectedCard(card)}
                    onQuickAddCard={handleQuickAddCard}
                    onStartTimer={handleStartTimer}
                    onDropCard={handleDropCard}
                    onReorderCard={handleReorderCard}
                    onPreviewCard={card => setPreviewCard(card)}
                    onDuplicateCard={handleDuplicateCard}
                    onChatCard={handleOpenCardChat}
                    onCycleRoutines={handleCycleRoutines}
                    threadsMap={cardThreads.threads}
                    unreadCardsSet={unreadCardsSet}
                  />
                );
              })}
            </div>
          </div>
        )}

        {viewMode === 'burndown' && (
          <div className="flex-1 overflow-y-auto pb-6">
            <BurndownView
              burndown={burndown}
              cards={tasks}
              onUpdateCards={setTasks}
              onUpdateBurndown={setBurndown}
              activeStationFilter={activeStation}
              onSelectStationFilter={setActiveStation}
              onOpenCard={card => setSelectedCard(card)}
              workspaceSettings={workspaceSettings}
              stations={stations}
            />
          </div>
        )}

        {viewMode === 'events' && (
          <div className="flex-1 overflow-y-auto pb-6">
            <EventsManagerView
              events={events}
              allCards={tasks}
              activeStationFilter={activeStation}
              onSelectStationFilter={setActiveStation}
              onSaveEvent={handleSaveEvent}
              onEditEvent={evt => {
                setSelectedEventForEdit(evt);
                setIsEventModalOpen(true);
              }}
              onDuplicateEvent={handleDuplicateEvent}
              onNewEvent={handleNewEvent}
              onApplyTemplate={handleApplyTemplate}
              onShiftEventTime={handleShiftEventTime}
              onCreateCardFromEvent={handleCreateCardFromEvent}
              onOpenLinkedCard={cardId => {
                const found = tasks.find(t => t.id === cardId);
                if (found) setSelectedCard(found);
              }}
              stations={stations}
              onAddStation={handleAddStation}
              onUpdateStation={handleUpdateStation}
              onDeleteStation={handleDeleteStation}
              onOpenArchive={() => setIsArchiveModalOpen(true)}
              onOpenSync={handleOpenSyncModal}
            />
          </div>
        )}

        {viewMode === 'gantt' && (
          <div className="flex-1">
            <GanttView
              cards={filteredCards}
              events={events}
              allCards={tasks}
              onCardClick={card => setSelectedCard(card)}
              onUpdateCard={handleSaveCard}
              onAddCard={handleAddCard}
              onUpdateEvent={handleSaveEvent}
              activeStationFilter={activeStation}
              stations={stations}
            />
          </div>
        )}
        </div>
      </main>

      {/* Modals */}
      {/* 1. Google Calendar Event Editor Modal */}
      <EventModal
        isOpen={isEventModalOpen}
        onClose={() => {
          setIsEventModalOpen(false);
          setSelectedEventForEdit(null);
        }}
        event={selectedEventForEdit}
        allCards={tasks}
        stations={stations}
        onSaveEvent={handleSaveEvent}
        onDeleteEvent={handleDeleteEvent}
        onDuplicateEvent={handleDuplicateEvent}
        onCreateCardFromEvent={handleCreateCardFromEvent}
        onOpenLinkedCard={cardId => {
          const found = tasks.find(t => t.id === cardId);
          if (found) {
            setIsEventModalOpen(false);
            setSelectedCard(found);
          }
        }}
      />

      {/* 2. Downloadable Burndown Charts Modal */}
      <BurndownModal
        isOpen={isBurndownOpen}
        onClose={() => setIsBurndownOpen(false)}
        burndown={burndown}
        onUpdateBurndown={setBurndown}
        activeStationTitle={
          activeStation === 'all'
            ? 'All Ecomachian Life Stations'
            : ECOMACHIAN_STATIONS.find(s => s.id === activeStation)?.name || activeStation
        }
        cards={tasks}
        onUpdateCards={setTasks}
      />

      {/* 3. Card Details / Edit Modal */}
      <CardModal
        isOpen={selectedCard !== null}
        onClose={() => setSelectedCard(null)}
        card={selectedCard}
        columns={BOARD_COLUMNS}
        stations={stations}
        onOpenChat={handleOpenCardChat}
        threadMessageCount={selectedCard ? (cardThreads.threads[selectedCard.id]?.messages?.length || 0) : 0}
        onSaveCard={handleSaveCard}
        onDeleteCard={handleDeleteCard}
        onOpenProblemSolving={card => setProblemSolvingCard(card)}
        onStartTimer={handleStartTimer}
        allCards={tasks}
        allEvents={events}
        workspaceUsers={workspaceUsers}
        workspaceTags={workspaceTags}
        quickLinks={quickLinks}
        onUpdateUsers={handleUpdateUsers}
        onUpdateTags={handleUpdateTags}
        onOpenCard={card => setSelectedCard(card)}
        onOpenEvent={evt => {
          setSelectedEventForEdit(evt);
          setIsEventModalOpen(true);
        }}
        onConvertSubtaskToMilestone={handleConvertSubtaskToMilestone}
        onConvertSubtaskToTask={handleConvertSubtaskToTask}
        onConvertSubtaskToCard={handleConvertSubtaskToCard}
        onConvertAllSubtasks={handleConvertAllSubtasksToCards}
      />

      {/* 3b. Direct Standalone Card Popout Preview Modal (Mermaid, Markdown SOP & Media) */}
      {previewCard && (
        <CardPreviewModal
          card={previewCard}
          isOpen={previewCard !== null}
          onClose={() => setPreviewCard(null)}
          allCards={tasks}
          allEvents={events}
          onOpenCard={card => {
            setPreviewCard(null);
            setSelectedCard(card);
          }}
          onOpenEvent={evt => {
            setPreviewCard(null);
            setSelectedEventForEdit(evt);
            setIsEventModalOpen(true);
          }}
          onDeleteAttachment={(cardId, attachmentId) => {
            setTasks(prev => prev.map(c => {
              if (c.id !== cardId) return c;
              const updatedAtts = (c.attachments || []).filter(a => a.id !== attachmentId);
              const updatedCard = { ...c, attachments: updatedAtts };
              if (previewCard && previewCard.id === cardId) {
                setPreviewCard(updatedCard);
              }
              return updatedCard;
            }));
          }}
        />
      )}

      {/* 4. Structured Problem Solving Modal (Surrendered O/M Roadblock Issue Log) */}
      {problemSolvingCard && (
        <ProblemSolvingModal
          isOpen={problemSolvingCard !== null}
          onClose={() => setProblemSolvingCard(null)}
          card={problemSolvingCard}
          onSaveProblemSolving={handleProblemSolvingDecision}
        />
      )}

      {/* 5. Active Focus Burst Countdown Timer */}
      {activeTimer && (
        <ActiveTimerModal
          isOpen={isTimerModalOpen}
          onClose={() => setIsTimerModalOpen(false)}
          card={activeTimer.card}
          secondsLeft={activeTimer.secondsLeft}
          totalSeconds={activeTimer.totalSeconds}
          isRunning={activeTimer.isRunning}
          isBreak={activeTimer.isBreak}
          currentBurstIndex={activeTimer.currentBurstIndex}
          totalBursts={activeTimer.totalBursts}
          totalDurationMins={activeTimer.totalDurationMins}
          onToggleRunning={handleToggleTimerRunning}
          onResetTimer={handleResetTimer}
          onSkipBreakAndResumeNext={handleSkipBreakAndResumeNext}
          onCompleteAndLog={handleCompleteAndLogCurrentBurst}
          onStopTimer={handleStopTimer}
        />
      )}

      {/* 6. Local File Synchronization & Google Calendar Modal */}
      <SyncModal
        isOpen={isSyncOpen}
        onClose={() => setIsSyncOpen(false)}
        cards={tasks}
        columns={BOARD_COLUMNS}
        categories={['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System']}
        boardTitle={workspaceSettings.name}
        burndown={burndown}
        events={events}
        onImportCards={(imported, mode) => {
          if (mode === 'replace') {
            setTasks(imported);
          } else {
            const existingIds = new Set(tasks.map(t => t.id));
            const newOnes = imported.filter(t => !existingIds.has(t.id));
            setTasks([...tasks, ...newOnes]);
          }
        }}
        onImportBurndown={newBurndown => setBurndown(newBurndown)}
        onUpdateEvents={newEvts => setEvents(newEvts)}
        activeDirHandle={activeDirHandle}
        onSetActiveDirHandle={handle => {
          setActiveDirHandle(handle);
        }}
        workspaceSettings={workspaceSettings}
        onUpdateWorkspaceSettings={updated => setWorkspaceSettings(updated)}
        initialTab={syncInitialTab}
        notificationHistory={notificationHistory as any}
        onClearNotificationHistory={handleClearNotificationHistory}
        onOpenCard={card => setSelectedCard(card)}
        onOpenEvent={evt => {
          setSelectedEventForEdit(evt);
          setIsEventModalOpen(true);
        }}
      />

      {/* 7. Workspace Settings Modal (Name, Color Theme, Description, Emoji) */}
      <WorkspaceSettingsModal
        isOpen={isWorkspaceSettingsOpen}
        onClose={() => setIsWorkspaceSettingsOpen(false)}
        settings={workspaceSettings}
        onSave={async (updated) => {
          setWorkspaceSettings(updated);
          try {
            await writeWorkspaceSettings(activeDirHandle, updated);
            const info = await apiGetWorkspaceInfo();
            if (info?.currentPath) {
              await apiSetWorkspacePath(info.currentPath, updated.name);
            }
            setActiveInAppNotification({
              id: `toast-${Date.now()}`,
              type: 'system',
              title: `✓ Workspace Identity Saved`,
              body: `Station Hub is now identified as "${updated.name}" (${updated.emoji || '💼'})`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });
          } catch (e) {
            console.warn('Could not sync workspace name to active workspace config:', e);
          }
        }}
        onOpenSync={handleOpenSyncModal}
      />

      {/* 8. Workspace Files Hub Modal (Real .tasks Workspace Data Files) */}
      <WorkspaceFilesModal
        isOpen={isWorkspaceFilesOpen}
        onClose={() => setIsWorkspaceFilesOpen(false)}
        tasks={tasks}
        events={events}
        burndown={burndown}
        quickLinks={quickLinks}
        workspaceSettings={workspaceSettings}
        archivedCards={archivedCards}
        customScripts={customScripts}
        threads={cardThreads}
        notifications={agentNotifications}
        onFlushThreads={handleFlushAllThreads}
        onFlushNotifications={handleFlushAllNotifications}
      />

      {/* 9. Live kanban.md Modal (Human & AI Agent Collaborative Source of Truth) */}
      <KanbanMarkdownModal
        isOpen={isKanbanMdOpen}
        onClose={() => setIsKanbanMdOpen(false)}
        tasks={tasks}
        columns={BOARD_COLUMNS}
        boardTitle={workspaceSettings.name}
        onSyncTasksFromMarkdown={newTasks => {
          setTasks(newTasks);
          try {
            localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(newTasks));
          } catch (e) {
            console.warn('Could not save to localStorage:', e);
          }
          if (activeDirHandle) {
            writeKanbanMd(
              activeDirHandle,
              workspaceSettings.name,
              BOARD_COLUMNS,
              newTasks,
              ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System'],
              workspaceUsers,
              workspaceTags
            ).catch(err => console.warn('Could not write to local folder:', err));
          }
        }}
      />

      {/* 10. Trello-Style Archive & Trash Modal */}
      <ArchiveModal
        isOpen={isArchiveModalOpen}
        onClose={() => setIsArchiveModalOpen(false)}
        archivedCards={archivedCards}
        archivedEvents={archivedEvents}
        onRestoreCard={handleRestoreCard}
        onPermanentDeleteCard={handlePermanentDeleteCard}
        onRestoreEvent={handleRestoreEvent}
        onPermanentDeleteEvent={handlePermanentDeleteEvent}
      />

      {/* Card Discussion Chat Modal */}
      <CardChatModal
        isOpen={isCardChatOpen}
        onClose={() => {
          setIsCardChatOpen(false);
          setActiveChatCard(null);
        }}
        card={activeChatCard}
        thread={activeChatCard ? (cardThreads.threads[activeChatCard.id] || null) : null}
        currentIdentity={currentIdentity}
        teammates={workspaceUsers}
        allCards={tasks}
        allEvents={events}
        onSendMessage={handleSendMessage}
        onFlushThread={handleFlushCardThread}
        onSelectIdentity={setCurrentIdentity}
      />

      {/* 11. Embedded Web Terminal Modal & Dock */}
      <WebTerminalModal
        isOpen={isTerminalModalOpen}
        isMinimized={isTerminalMinimized}
        sessions={terminalSessions}
        activeSessionId={activeTerminalSessionId}
        onSelectSession={setActiveTerminalSessionId}
        onCloseSession={handleCloseTerminalSession}
        onMinimize={() => setIsTerminalMinimized(true)}
        onCloseModal={() => setIsTerminalModalOpen(false)}
        onNewTerminal={handleNewTerminal}
      />

      {isTerminalMinimized && (
        <WebTerminalDock
          sessions={terminalSessions}
          activeSessionId={activeTerminalSessionId}
          onSelectSession={setActiveTerminalSessionId}
          onRestoreModal={() => {
            setIsTerminalMinimized(false);
            setIsTerminalModalOpen(true);
          }}
          onCloseSession={(id, e) => {
            e.stopPropagation();
            handleCloseTerminalSession(id);
          }}
          onNewTerminal={handleNewTerminal}
        />
      )}

      {/* 12. Floating Undo Toast Notification */}
      <UndoToast

        action={undoAction}
        onDismiss={() => setUndoAction(null)}
      />

      {/* 12. Floating In-App Toast Notification Banner */}
      {activeInAppNotification && (
        <div 
          className="fixed top-4 right-4 z-[9999] max-w-sm w-full bg-white/95 dark:bg-[#202020]/95 backdrop-blur-md rounded-xl shadow-2xl border border-neutral-200 dark:border-neutral-700 p-4 animate-slideInRight text-[#37352f] dark:text-[#e6e6e5] flex flex-col gap-2.5"
          role="alert"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider ${
                activeInAppNotification.type === 'event' 
                  ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300' 
                  : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
              }`}>
                {activeInAppNotification.type === 'event' ? '📅 Routine' : '⚡ Task'}
              </span>
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 truncate max-w-[180px]">
                {activeInAppNotification.sourceTitle}
              </span>
            </div>
            <button 
              onClick={() => setActiveInAppNotification(null)}
              className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1 rounded-md transition-colors"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div>
            <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100">{activeInAppNotification.title}</div>
            <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">{activeInAppNotification.message}</div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1 border-t border-neutral-100 dark:border-neutral-800">
            {activeInAppNotification.type === 'task' && (
              <button
                onClick={() => {
                  const found = activeInAppNotification.card || tasks.find(t => t.id === activeInAppNotification.sourceId);
                  if (found) setSelectedCard(found);
                  setActiveInAppNotification(null);
                }}
                className="px-2.5 py-1 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow-sm transition-colors"
              >
                Open Task
              </button>
            )}
            {activeInAppNotification.type === 'event' && (
              <button
                onClick={() => {
                  const found = activeInAppNotification.event || events.find(e => e.id === activeInAppNotification.sourceId);
                  if (found) {
                    setSelectedEventForEdit(found);
                    setIsEventModalOpen(true);
                  }
                  setActiveInAppNotification(null);
                }}
                className="px-2.5 py-1 text-xs font-medium bg-purple-600 hover:bg-purple-700 text-white rounded-md shadow-sm transition-colors"
              >
                Open Routine
              </button>
            )}
            <button
              onClick={() => setActiveInAppNotification(null)}
              className="px-2.5 py-1 text-xs font-medium text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

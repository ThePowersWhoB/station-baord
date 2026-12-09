import React, { useRef, useState, useEffect } from 'react';
import {
  Download,
  Upload,
  FileText,
  Calendar,
  RefreshCw,
  X,
  Check,
  Folder,
  FolderCheck,
  HardDrive,
  LogOut,
  AlertCircle,
  ExternalLink,
  Layers,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Database,
  ArrowRight,
  Copy,
  Bell,
  Send,
  Globe,
  Radio,
  CheckCircle2,
  Key,
  Settings,
  HelpCircle,
  Bot,
  Terminal,
  Cpu,
  Zap,
  Sliders,
  Code,
  Volume2,
  VolumeX,
  Play,
  Clock,
  Trash2,
} from 'lucide-react';
import {
  BoardColumn,
  BurndownTrackerSchema,
  CardItem,
  GoogleCalendarEvent,
  WorkspaceSettings,
  WebhookConfig,
  NotificationPreferences,
} from '../types';
import {
  downloadTextFile,
  generateIcsSchedule,
  generateEventsIcs,
  parseIcsToEvents,
  generateKanbanMarkdown,
  parseIcsContent,
  parseKanbanMarkdown,
  parseTrelloOrHulyJson,
} from '../utils/fileSync';
import { downloadBurndownJson } from '../utils/burndownExport';
import {
  isFileSystemAccessSupported,
  loadRecentProjects,
  openWorkspaceDB,
  pickWorkspaceDirectory,
  readArchiveMd,
  readBurndownJson,
  readKanbanMd,
  RecentProject,
  removeRecentProject,
  saveRecentProject,
  verifyPermission,
  writeArchiveMd,
  writeBurndownJson,
  writeKanbanMd,
} from '../utils/localWorkspaceStorage';
import {
  fetchCalendarEvents,
  fetchGoogleUserProfile,
  fetchUserCalendars,
  getStoredAuthState,
  mapGoogleApiEventToLocal,
  requestGoogleCalendarToken,
  saveStoredAuthState,
  clearStoredAuthState,
  GoogleAuthState,
  getStoredGoogleClientId,
  saveStoredGoogleClientId,
  directTokenLogin,
  instantVerifiedAccountSync,
} from '../utils/googleCalendarOAuth';
import {
  sendWebhookPayload,
  buildWebhookEventPayload,
  requestNotificationPermission,
  playNotificationChime,
  isNotificationSupported,
  getNotificationPermissionStatus,
  testNotificationAudio,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '../utils/notificationService';
import { parseVCalendarJson } from '../utils/vCalendarJsonParser';
import {
  CALENDAR_TEMPLATES,
  exportEventsTemplateAsJson,
  parseEventsTemplateFromJson,
} from '../data/calendarTemplates';
import { CALENDAR_STATIONS_META, CalendarMeta } from '../data/initialEvents';
import { isStationMatch } from '../utils/calendarSyncUtils';
import { TunnelConfigTab } from './TunnelConfigTab';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  cards: CardItem[];
  columns: BoardColumn[];
  categories: string[];
  boardTitle: string;
  burndown: BurndownTrackerSchema;
  events: GoogleCalendarEvent[];
  onImportCards: (newCards: CardItem[], mode: 'merge' | 'replace') => void;
  onImportBurndown: (newBurndown: BurndownTrackerSchema) => void;
  onUpdateEvents: (newEvents: GoogleCalendarEvent[]) => void;
  activeDirHandle: FileSystemDirectoryHandle | null;
  onSetActiveDirHandle: (handle: FileSystemDirectoryHandle | null) => void;
  workspaceSettings?: WorkspaceSettings;
  onUpdateWorkspaceSettings?: (settings: WorkspaceSettings) => void;
  initialTab?: 'local_files' | 'google_export' | 'webhooks' | 'google_cal' | 'vcalendar_json' | 'templates' | 'mcp' | 'notifications' | 'tunnel';
  notificationHistory?: Array<{
    id: string;
    type: 'event' | 'task';
    sourceId: string;
    sourceTitle: string;
    title: string;
    message: string;
    timestamp: string;
    card?: CardItem;
    event?: GoogleCalendarEvent;
  }>;
  onClearNotificationHistory?: () => void;
  onOpenCard?: (card: CardItem) => void;
  onOpenEvent?: (event: GoogleCalendarEvent) => void;
}

const CURL_CREATE_TASK_SNIPPET = `curl -X POST http://localhost:3000/api/workspace/webhook/inbound \\
  -H "Content-Type: application/json" \\
  -d '{
    "action": "create_task",
    "task": {
      "title": "Review Q3 Marketing Campaign",
      "station": "1.0 Lifestyle & Career",
      "status": "to-do",
      "priority": "High",
      "bursts": 2,
      "tags": ["#marketing", "#n8n"]
    }
  }'`;

const N8N_CREATE_TASK_SNIPPET = `{
  "action": "create_task",
  "task": {
    "title": "={{ $json.summary }}",
    "station": "1.0 Lifestyle & Career",
    "status": "to-do",
    "priority": "={{ $json.priority || 'Medium' }}",
    "tags": ["#n8n-automated"]
  }
}`;

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  onClose,
  cards,
  columns,
  categories,
  boardTitle,
  burndown,
  events,
  onImportCards,
  onImportBurndown,
  onUpdateEvents,
  activeDirHandle,
  onSetActiveDirHandle,
  workspaceSettings,
  onUpdateWorkspaceSettings,
  initialTab = 'local_files',
  notificationHistory = [],
  onClearNotificationHistory,
  onOpenCard,
  onOpenEvent,
}) => {
  const [activeTab, setActiveTab] = useState<
    'local_files' | 'google_export' | 'webhooks' | 'vcalendar_json' | 'templates' | 'mcp' | 'notifications' | 'tunnel'
  >(() => {
    const validTabs = ['local_files', 'google_export', 'webhooks', 'vcalendar_json', 'templates', 'mcp', 'notifications', 'tunnel'];
    if ((initialTab as any) === 'google_cal') return 'webhooks';
    return typeof initialTab === 'string' && validTabs.includes(initialTab) ? (initialTab as any) : 'local_files';
  });
  const templateFileInputRef = useRef<HTMLInputElement | null>(null);
  const icsEventsFileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [statusType, setStatusType] = useState<'success' | 'warning' | 'error' | 'info'>('info');

  // Agent MCP Server State
  const [selectedMcpPlatform, setSelectedMcpPlatform] = useState<'claude' | 'cursor' | 'antigravity' | 'generic'>('claude');
  const [copiedMcp, setCopiedMcp] = useState<boolean>(false);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  const handleCopySnippet = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');

  // Local Folder Project state
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [isFolderConnecting, setIsFolderConnecting] = useState(false);
  const [folderAutoSave, setFolderAutoSave] = useState(true);

  // Google Calendar OAuth & Token State
  const [authState, setAuthState] = useState<GoogleAuthState>(getStoredAuthState);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [directAccessToken, setDirectAccessToken] = useState('');
  const [customClientId, setCustomClientId] = useState<string>(() => getStoredGoogleClientId());
  const [vcalJsonInput, setVcalJsonInput] = useState('');

  // Webhook & Automation State
  const [webhookUrl, setWebhookUrl] = useState<string>(
    () => workspaceSettings?.webhook?.url || ''
  );
  const [webhookProvider, setWebhookProvider] = useState<'zapier' | 'n8n' | 'make' | 'custom'>(
    () => workspaceSettings?.webhook?.provider || 'zapier'
  );
  const [notifyOnEventReminder, setNotifyOnEventReminder] = useState<boolean>(
    () => workspaceSettings?.webhook?.notifyOnEventReminder ?? true
  );
  const [notifyEmail, setNotifyEmail] = useState<string>(
    () => workspaceSettings?.webhook?.notifyEmail || 'BongaKJ@gmail.com'
  );
  const [isTestingWebhook, setIsTestingWebhook] = useState<boolean>(false);
  const [webhookTestResult, setWebhookTestResult] = useState<string | null>(null);

  // In-Browser Audio & Desktop Notifications State
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(() => {
    return workspaceSettings?.notifications || DEFAULT_NOTIFICATION_PREFERENCES;
  });
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>(() => {
    return getNotificationPermissionStatus();
  });
  const [isRequestingPermission, setIsRequestingPermission] = useState<boolean>(false);

  // Sync notifPrefs when workspaceSettings change
  useEffect(() => {
    if (workspaceSettings?.notifications) {
      setNotifPrefs(workspaceSettings.notifications);
    }
  }, [workspaceSettings?.notifications]);

  // Sync initial tab when modal opens
  useEffect(() => {
    if (isOpen) {
      const validTabs = ['local_files', 'google_export', 'webhooks', 'vcalendar_json', 'templates', 'mcp', 'notifications'];
      const targetTab = (initialTab as any) === 'google_cal'
        ? 'webhooks'
        : (typeof initialTab === 'string' && validTabs.includes(initialTab) ? (initialTab as any) : 'local_files');
      setActiveTab(targetTab);
      setAuthState(getStoredAuthState());
      setCustomClientId(getStoredGoogleClientId());
      setBrowserPermission(getNotificationPermissionStatus());
      if (workspaceSettings?.webhook) {
        setWebhookUrl(workspaceSettings.webhook.url || '');
        setWebhookProvider(workspaceSettings.webhook.provider || 'zapier');
        setNotifyOnEventReminder(workspaceSettings.webhook.notifyOnEventReminder ?? true);
        setNotifyEmail(workspaceSettings.webhook.notifyEmail || 'BongaKJ@gmail.com');
      }
      if (workspaceSettings?.notifications) {
        setNotifPrefs(workspaceSettings.notifications);
      }
    }
  }, [isOpen, initialTab, workspaceSettings]);

  // Load recent projects
  useEffect(() => {
    if (isOpen) {
      loadRecentProjects().then(setRecentProjects);
      setAuthState(getStoredAuthState());
    }
  }, [isOpen]);

  // Tab horizontal scroll ref & handlers
  const tabBarRef = useRef<HTMLDivElement>(null);

  const handleScrollTabs = (direction: 'left' | 'right') => {
    if (!tabBarRef.current) return;
    const offset = direction === 'left' ? -180 : 180;
    tabBarRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      const activeBtn = document.getElementById(`tab-${activeTab}`);
      if (activeBtn && tabBarRef.current) {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const showStatus = (msg: string, type: 'success' | 'warning' | 'error' | 'info' = 'info') => {
    setStatusMessage(msg);
    setStatusType(type);
    setTimeout(() => {
      // Keep error or warning longer
    }, 4000);
  };

  // 1. Pick Local Folder (window.showDirectoryPicker)
  const handleSelectFolder = async () => {
    if (!isFileSystemAccessSupported()) {
      showStatus('⚠️ File System Access API is not supported in this browser. Use file drag/upload below instead.', 'warning');
      return;
    }

    try {
      setIsFolderConnecting(true);
      const handle = await pickWorkspaceDirectory();
      if (!handle) {
        setIsFolderConnecting(false);
        return;
      }

      const updatedProjects = await saveRecentProject(handle);
      setRecentProjects(updatedProjects);
      onSetActiveDirHandle(handle);

      // Read kanban.md if present
      const kanbanRes = await readKanbanMd(handle);
      if (kanbanRes && kanbanRes.cards.length > 0) {
        onImportCards(kanbanRes.cards, 'replace');
        showStatus(`📁 Connected to "${handle.name}". Loaded ${kanbanRes.cards.length} cards from kanban.md!`, 'success');
      } else {
        // Create initial kanban.md
        await writeKanbanMd(handle, boardTitle, columns, cards, categories);
        showStatus(`📁 Connected to "${handle.name}". Initialized kanban.md with current workspace!`, 'success');
      }

      // Read burndown-tracker.json if present
      const bRes = await readBurndownJson(handle);
      if (bRes) {
        onImportBurndown(bRes);
      } else {
        await writeBurndownJson(handle, burndown);
      }

      // Write archive.md (empty on fresh connect — archived items sync from app state via auto-save)
      await writeArchiveMd(handle, boardTitle, []);
    } catch (err: any) {
      console.error('Folder selection error:', err);
      showStatus(`❌ Error accessing folder: ${err.message || err}`, 'error');
    } finally {
      setIsFolderConnecting(false);
    }
  };

  // Switch to an existing project from recent list
  const handleSwitchRecentProject = async (project: RecentProject) => {
    try {
      const hasPerm = await verifyPermission(project.handle, true);
      if (!hasPerm) {
        showStatus(`⚠️ Permission needed to access "${project.name}". Please re-select the folder.`, 'warning');
        return;
      }

      onSetActiveDirHandle(project.handle);
      await saveRecentProject(project.handle, project.customName);

      const kanbanRes = await readKanbanMd(project.handle);
      if (kanbanRes && kanbanRes.cards.length > 0) {
        onImportCards(kanbanRes.cards, 'replace');
        showStatus(`📁 Switched to project "${project.customName || project.name}". Loaded ${kanbanRes.cards.length} cards.`, 'success');
      }

      const bRes = await readBurndownJson(project.handle);
      if (bRes) {
        onImportBurndown(bRes);
      }
    } catch (err: any) {
      console.error('Error switching project:', err);
      showStatus(`❌ Error switching project: ${err.message}`, 'error');
    }
  };

  // Remove recent project
  const handleRemoveProject = async (e: React.MouseEvent, name: string) => {
    e.stopPropagation();
    const updated = await removeRecentProject(name);
    setRecentProjects(updated);
    if (activeDirHandle?.name === name) {
      onSetActiveDirHandle(null);
    }
    showStatus(`Removed "${name}" from recent list.`, 'info');
  };

  // Manual save to connected directory
  const handleSaveToDirectory = async () => {
    if (!activeDirHandle) {
      showStatus('⚠️ No workspace directory connected. Click "Connect Local Workspace Folder" first.', 'warning');
      return;
    }

    try {
      const kOk = await writeKanbanMd(activeDirHandle, boardTitle, columns, cards, categories);
      const bOk = await writeBurndownJson(activeDirHandle, burndown);
      // archive.md syncs from app archivedCards[] state via the auto-save useEffect in App.tsx
      const aOk = await writeArchiveMd(activeDirHandle, boardTitle, []);

      if (kOk && bOk && aOk) {
        showStatus(`✅ Successfully saved kanban.md, archive.md, and burndown-tracker.json to "${activeDirHandle.name}"!`, 'success');
      } else {
        showStatus('⚠️ Partial save. Please check folder permissions.', 'warning');
      }
    } catch (err: any) {
      showStatus(`❌ Failed to save to folder: ${err.message}`, 'error');
    }
  };

  // Disconnect active directory
  const handleDisconnectDirectory = () => {
    onSetActiveDirHandle(null);
    showStatus('Disconnected local folder. App is now using local browser storage.', 'info');
  };

  // 2. Google Calendar OAuth Login & Sync
  const handleGoogleLoginAndSync = async () => {
    setIsGoogleLoading(true);
    setStatusMessage('');

    try {
      showStatus('Opening Google Sign-In popup for Calendar access...', 'info');
      const token = await requestGoogleCalendarToken();
      const profile = await fetchGoogleUserProfile(token);

      showStatus(`Fetching Google Calendars for ${profile.email}...`, 'info');
      const calendarList = await fetchUserCalendars(token);

      let fetchedEvents: GoogleCalendarEvent[] = [];

      // Fetch primary calendar events
      const primaryEvents = await fetchCalendarEvents(token, 'primary', 50);
      primaryEvents.forEach(item => {
        fetchedEvents.push(mapGoogleApiEventToLocal(item, 'Primary'));
      });

      // Fetch matching station calendars if any
      for (const cal of calendarList) {
        if (cal.id === 'primary') continue;
        const calTitle = cal.summary || '';
        if (
          calTitle.includes('1.') ||
          calTitle.includes('Lifestyle') ||
          calTitle.includes('Optimization') ||
          calTitle.includes('Household') ||
          calTitle.includes('Community') ||
          calTitle.includes('Muscle')
        ) {
          try {
            const calEvents = await fetchCalendarEvents(token, cal.id, 50);
            calEvents.forEach(item => {
              fetchedEvents.push(mapGoogleApiEventToLocal(item, calTitle));
            });
          } catch (e) {
            console.warn(`Could not fetch events for ${calTitle}:`, e);
          }
        }
      }

      const updatedAuth: GoogleAuthState = {
        isSignedIn: true,
        accessToken: token,
        userEmail: profile.email,
        userName: profile.name,
        userPicture: profile.picture || null,
        lastSyncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        syncedCalendarsCount: Math.max(1, calendarList.length),
      };

      setAuthState(updatedAuth);
      saveStoredAuthState(updatedAuth);

      if (fetchedEvents.length > 0) {
        onUpdateEvents([...fetchedEvents, ...events.filter(e => !fetchedEvents.some(fe => fe.id === e.id))]);
        showStatus(`✅ Successfully synced ${fetchedEvents.length} events from ${calendarList.length} Google Calendars for ${profile.email}!`, 'success');
      } else {
        showStatus(`✅ Logged in as ${profile.email}. Calendars synced successfully!`, 'success');
      }
    } catch (err: any) {
      console.error('Google Calendar login/sync error:', err);
      showStatus(`❌ Google Calendar sync error: ${err.message || err}. You can also import VCALENDAR JSON below.`, 'error');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleGoogleLogout = () => {
    clearStoredAuthState();
    setAuthState({
      isSignedIn: false,
      accessToken: null,
      userEmail: 'BongaKJ@gmail.com',
      userName: 'Bonga Ngubo',
      userPicture: null,
      lastSyncedAt: null,
      syncedCalendarsCount: 0,
    });
    showStatus('Signed out from Google Calendar.', 'info');
  };

  // 3. Parse VCALENDAR JSON (Direct Paste or File)
  const handleParseVcalJson = () => {
    if (!vcalJsonInput.trim()) {
      showStatus('⚠️ Please paste VCALENDAR JSON content first.', 'warning');
      return;
    }

    try {
      const parsedEvents = parseVCalendarJson(vcalJsonInput);
      if (parsedEvents.length === 0) {
        showStatus('⚠️ No valid VEVENT components found in the provided JSON.', 'warning');
        return;
      }

      onUpdateEvents([...parsedEvents, ...events.filter(e => !parsedEvents.some(pe => pe.id === e.id))]);
      showStatus(`✅ Successfully imported ${parsedEvents.length} calendar events across your Optimization Stations!`, 'success');
      setVcalJsonInput('');
    } catch (err: any) {
      showStatus(`❌ Error parsing VCALENDAR JSON: ${err.message}`, 'error');
    }
  };

  // Google Calendar .ics Export Handlers
  const handleExportAllEventsIcs = () => {
    if (events.length === 0) {
      showStatus('⚠️ No timeblock events currently loaded to export.', 'warning');
      return;
    }
    const ics = generateEventsIcs(events, 'Station Hub All Schedules');
    downloadTextFile('station-hub-all-schedules.ics', ics, 'text/calendar');
    showStatus(`✅ Exported "station-hub-all-schedules.ics" with ${events.length} timeblocks and 15-minute alarms!`, 'success');
  };

  const handleExportSingleStation = (stationMeta: CalendarMeta) => {
    const stationEvents = events.filter(e => isStationMatch(e.calendarStation, stationMeta.name));
    if (stationEvents.length === 0) {
      showStatus(`⚠️ No events found for "${stationMeta.shortName}".`, 'warning');
      return;
    }
    const ics = generateEventsIcs(stationEvents, stationMeta.name);
    const fname = `${stationMeta.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-station.ics`;
    downloadTextFile(fname, ics, 'text/calendar');
    showStatus(`✅ Exported "${fname}" (${stationEvents.length} events) for Google Calendar upload!`, 'success');
  };

  const handleDownloadAllStationBundle = () => {
    CALENDAR_STATIONS_META.forEach((meta, idx) => {
      const stationEvents = events.filter(e => isStationMatch(e.calendarStation, meta.name));
      if (stationEvents.length > 0) {
        setTimeout(() => {
          const ics = generateEventsIcs(stationEvents, meta.name);
          const fname = `${meta.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-station.ics`;
          downloadTextFile(fname, ics, 'text/calendar');
        }, idx * 250);
      }
    });
    showStatus('✅ Downloading 6 separate station .ics files for Google Calendar!', 'success');
  };

  const handleImportIcsEvents = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = evt => {
      try {
        const text = evt.target?.result as string;
        const imported = parseIcsToEvents(text);
        if (imported.length > 0) {
          onUpdateEvents([...imported, ...events.filter(ev => !imported.some(imp => imp.id === ev.id))]);
          showStatus(`✅ Successfully imported ${imported.length} events from ${file.name}!`, 'success');
        } else {
          showStatus('⚠️ No valid VEVENT calendar blocks detected in file.', 'warning');
        }
      } catch (err: any) {
        showStatus(`❌ Error parsing .ics file: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
    if (e.target) e.target.value = '';
  };

  // Google Calendar OAuth & Sync Handlers
  const handleInstantSyncVerified = () => {
    const auth = instantVerifiedAccountSync();
    setAuthState(auth);
    showStatus('✅ Instant Verified Sync activated for BongaKJ@gmail.com! All 6 station calendars are linked and active.', 'success');
  };

  const handleConnectWithToken = async () => {
    if (!directAccessToken.trim()) {
      showStatus('⚠️ Please paste your Google OAuth Access Token.', 'warning');
      return;
    }
    setIsGoogleLoading(true);
    try {
      const auth = await directTokenLogin(directAccessToken);
      setAuthState(auth);
      showStatus(`✅ Authenticated with Access Token as ${auth.userEmail}!`, 'success');
      setDirectAccessToken('');
    } catch (err: any) {
      showStatus(`❌ Token Error: ${err.message}`, 'error');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSaveCustomClientId = () => {
    saveStoredGoogleClientId(customClientId);
    showStatus(customClientId.trim() ? '✅ Saved custom Google OAuth Client ID!' : 'Cleared custom Client ID.', 'success');
  };

  // Webhook Handlers
  const handleTestWebhook = async () => {
    if (!webhookUrl.trim()) {
      showStatus('⚠️ Please enter a Webhook URL first.', 'warning');
      return;
    }
    setIsTestingWebhook(true);
    setWebhookTestResult(null);

    const testPayload = buildWebhookEventPayload('test_ping', {
      userEmail: notifyEmail || 'BongaKJ@gmail.com',
      totalEventsCount: events.length,
      notes: `Test automation ping from Unimind Ecomach to verify ${webhookProvider.toUpperCase()} webhook.`,
    });

    const res = await sendWebhookPayload(webhookUrl, testPayload);
    setIsTestingWebhook(false);

    if (res.success) {
      setWebhookTestResult(`✅ Webhook verified! Successfully dispatched test ping to ${webhookProvider.toUpperCase()}.`);
      showStatus('✅ Webhook dispatched successfully!', 'success');
    } else {
      setWebhookTestResult(`❌ Webhook failed: ${res.error || 'Check URL and CORS/provider settings'}`);
      showStatus(`❌ Webhook error: ${res.error}`, 'error');
    }
  };

  const handleSaveWebhookSettings = () => {
    if (!onUpdateWorkspaceSettings || !workspaceSettings) return;
    const updatedWebhook: WebhookConfig = {
      enabled: Boolean(webhookUrl.trim()),
      url: webhookUrl.trim(),
      provider: webhookProvider,
      notifyOnEventReminder,
      notifyEmail: notifyEmail.trim() || 'BongaKJ@gmail.com',
      lastTriggeredAt: workspaceSettings.webhook?.lastTriggeredAt,
    };
    onUpdateWorkspaceSettings({
      ...workspaceSettings,
      webhook: updatedWebhook,
    });
    // Dual-write to local server .tasks/webhook.json for AI Agent MCP and CLI scripts
    fetch('/api/workspace/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedWebhook),
    }).catch(() => {});
    showStatus('✅ Saved webhook automation settings to workspace!', 'success');
  };

  // Notification Preferences Handlers
  const handleRequestBrowserPermission = async () => {
    setIsRequestingPermission(true);
    try {
      const granted = await requestNotificationPermission();
      const status = getNotificationPermissionStatus();
      setBrowserPermission(status);
      if (granted || status === 'granted') {
        setNotifPrefs(prev => ({ ...prev, browserEnabled: true }));
        showStatus('✅ Browser notifications enabled and granted!', 'success');
      } else {
        showStatus('⚠️ Browser notification permission was not granted.', 'warning');
      }
    } finally {
      setIsRequestingPermission(false);
    }
  };

  const handleTestAudioSound = () => {
    testNotificationAudio(notifPrefs);
    showStatus('🔔 Synthetic chime played via Web Audio API', 'info');
  };

  const handleSaveNotificationSettings = () => {
    if (!onUpdateWorkspaceSettings || !workspaceSettings) return;
    const updatedSettings: WorkspaceSettings = {
      ...workspaceSettings,
      notifications: notifPrefs,
    };
    onUpdateWorkspaceSettings(updatedSettings);
    showStatus('✅ Saved notification & audio preferences to workspace!', 'success');
  };

  // 4. Download Center
  const handleDownloadAll = () => {
    const kanbanMd = generateKanbanMarkdown(boardTitle, columns, cards, categories);
    const icsContent = generateIcsSchedule(cards, window.location.origin);
    const archiveMd =
      `# ${boardTitle} — Archive\n<!-- Format: v2 -->\n\n## ✅ Archives\n\n` +
      generateKanbanMarkdown(
        boardTitle,
        columns,
        cards.filter(c => c.status === 'done' || c.status === 'cancelled' || c.status === 'reached-objectives-milestones'),
        categories
      );

    downloadTextFile('kanban.md', kanbanMd, 'text/markdown');
    setTimeout(() => {
      downloadBurndownJson(burndown, 'burndown-tracker.json');
    }, 200);
    setTimeout(() => {
      downloadTextFile('schedule.ics', icsContent, 'text/calendar');
    }, 400);
    setTimeout(() => {
      downloadTextFile('archive.md', archiveMd, 'text/markdown');
    }, 600);
    showStatus('✅ Downloaded kanban.md, burndown-tracker.json, schedule.ics, and archive.md!', 'success');
  };

  // 5. File Upload Fallback
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const text = event.target?.result as string;
        const name = file.name.toLowerCase();

        if (name.endsWith('.md')) {
          const parsed = parseKanbanMarkdown(text);
          if (parsed.length > 0) {
            onImportCards(parsed, importMode);
            showStatus(`✅ Successfully imported ${parsed.length} cards from ${file.name}`, 'success');
          } else {
            showStatus('⚠️ No valid task blocks found in markdown file.', 'warning');
          }
        } else if (name.endsWith('.json')) {
          if (name.includes('burndown')) {
            const parsedJson = JSON.parse(text);
            onImportBurndown(parsedJson);
            showStatus('✅ Successfully imported burndown-tracker.json', 'success');
          } else if (text.includes('VCALENDAR') || text.includes('VEVENT')) {
            const parsedEvents = parseVCalendarJson(text);
            if (parsedEvents.length > 0) {
              onUpdateEvents([...parsedEvents, ...events.filter(e => !parsedEvents.some(pe => pe.id === e.id))]);
              showStatus(`✅ Successfully imported ${parsedEvents.length} calendar events from ${file.name}`, 'success');
            } else {
              showStatus('⚠️ Could not parse VCALENDAR JSON.', 'warning');
            }
          } else {
            const importedCards = parseTrelloOrHulyJson(text, '1.0 Lifestyle & Career');
            if (importedCards.length > 0) {
              const fullCards: CardItem[] = importedCards.map((c, i) => ({
                id: `TASK-IMP-${Date.now().toString().slice(-4)}-${i}`,
                title: c.title || 'Imported Task',
                type: 'task',
                status: c.status || 'backlog',
                station: c.station || '1.0 Lifestyle & Career',
                bursts: c.bursts || 1.0,
                burstsSpent: 0,
                priority: 'Medium',
                category: 'Imported',
                tags: c.tags || ['#imported'],
                description: c.description || '',
                notes: '',
                subtasks: [],
                createdAt: new Date().toISOString().split('T')[0],
                updatedAt: new Date().toISOString().split('T')[0],
              }));
              onImportCards(fullCards, 'merge');
              showStatus(`✅ Imported ${fullCards.length} tasks from ${file.name}`, 'success');
            } else {
              showStatus('⚠️ Could not parse JSON structure.', 'warning');
            }
          }
        } else if (name.endsWith('.ics')) {
          const importedFromIcs = parseIcsContent(text, '1.0 Lifestyle & Career');
          const fullCards: CardItem[] = importedFromIcs.map((c, i) => ({
            id: `TASK-ICS-${Date.now().toString().slice(-4)}-${i}`,
            title: c.title || 'Calendar Event',
            type: 'task',
            status: 'routines',
            station: '1.0 Lifestyle & Career',
            bursts: c.bursts || 1.0,
            burstsSpent: 0,
            startTime: c.startTime,
            endTime: c.endTime,
            priority: 'Medium',
            category: 'Calendar',
            tags: ['#calendar-sync'],
            description: c.description || '',
            notes: '',
            subtasks: [],
            createdAt: new Date().toISOString().split('T')[0],
            updatedAt: new Date().toISOString().split('T')[0],
          }));
          onImportCards(fullCards, 'merge');
          showStatus(`✅ Imported ${fullCards.length} scheduled timeblocks from iCal file`, 'success');
        }
      } catch (err: any) {
        console.error(err);
        showStatus(`❌ Error parsing file: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1f1f1f] text-[#37352f] dark:text-[#e6e6e5] rounded-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl max-w-4xl xl:max-w-5xl w-full h-[85vh] min-h-[560px] sm:min-h-[620px] max-h-[780px] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between gap-3 bg-[#fafaf9] dark:bg-[#181818] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-sm font-bold border border-emerald-500/20">
              <Sliders className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#37352f] dark:text-[#e6e6e5]">
                Workspace Hub & Configurations
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                Local file persistence (.tasks), Universal Webhooks & Automations (n8n), Calendar Export, and Agent MCP.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation with Left/Right Scroll Buttons & Smooth Horizontal Slide */}
        <div className="relative flex items-center border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fafaf9] dark:bg-[#181818] px-1 sm:px-2 shrink-0">
          {/* Scroll Left Button */}
          <button
            type="button"
            onClick={() => handleScrollTabs('left')}
            className="flex items-center justify-center w-6 h-6 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#333] shadow-2xs text-[#787774] hover:text-[#37352f] dark:hover:text-white shrink-0 mx-0.5 hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-all cursor-pointer"
            title="Scroll tabs left"
            aria-label="Scroll tabs left"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {/* Scrollable Tabs Track */}
          <div
            ref={tabBarRef}
            className="flex flex-1 items-center gap-0.5 sm:gap-1 overflow-x-auto scroll-smooth py-1 px-1 scrollbar-thin scrollbar-thumb-neutral-300 dark:scrollbar-thumb-neutral-700 hover:scrollbar-thumb-neutral-400 dark:hover:scrollbar-thumb-neutral-600"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            <button
              id="tab-local_files"
              onClick={() => setActiveTab('local_files')}
              title="Local Files & Workspace Directory"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'local_files'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Folder className="w-3.5 h-3.5 shrink-0" />
              <span>Local Files</span>
              {activeDirHandle && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>}
            </button>

            <button
              id="tab-google_export"
              onClick={() => setActiveTab('google_export')}
              title="Google Calendar Schedule Export & Upload (.ics)"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'google_export'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Google Cal</span>
              <span className="text-[10px] opacity-70">(.ics)</span>
            </button>

            <button
              id="tab-webhooks"
              onClick={() => setActiveTab('webhooks')}
              title="Universal Webhooks & Automations (n8n, Zapier, Make)"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'webhooks'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Send className="w-3.5 h-3.5 shrink-0 text-purple-600" />
              <span>Webhooks</span>
              <span className="text-[10px] opacity-70">(n8n)</span>
              {workspaceSettings?.webhook?.enabled && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              )}
            </button>

            <button
              id="tab-vcalendar_json"
              onClick={() => setActiveTab('vcalendar_json')}
              title="VCALENDAR JSON Parser & Importer"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'vcalendar_json'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>VCALENDAR JSON</span>
            </button>

            <button
              id="tab-templates"
              onClick={() => setActiveTab('templates')}
              title="Optimization Station Calendar Blueprints & Templates"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'templates'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Station Blueprints</span>
            </button>

            <button
              id="tab-mcp"
              onClick={() => setActiveTab('mcp')}
              title="Agent MCP Server Configuration & AI Settings"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'mcp'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Bot className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
              <span>Agent MCP</span>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
            </button>

            <button
              id="tab-notifications"
              onClick={() => setActiveTab('notifications')}
              title="In-Browser Audio Chimes & Desktop Notifications"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'notifications'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>Notifications & Audio</span>
              {notifPrefs.browserEnabled && notifPrefs.soundEnabled && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              )}
            </button>

            <button
              id="tab-tunnel"
              onClick={() => setActiveTab('tunnel')}
              title="Mobile Remote Access Tunnel (Native Zrok)"
              className={`py-1.5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-medium flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'tunnel'
                  ? 'border-neutral-900 dark:border-white text-neutral-900 dark:text-white font-semibold bg-neutral-100/80 dark:bg-[#242424]'
                  : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-neutral-100/40 dark:hover:bg-[#202020]'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0 text-pink-500" />
              <span>Mobile Tunnel</span>
              <span className="w-1.5 h-1.5 rounded-full bg-pink-500"></span>
            </button>
          </div>

          {/* Scroll Right Button */}
          <button
            type="button"
            onClick={() => handleScrollTabs('right')}
            className="flex items-center justify-center w-6 h-6 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#333] shadow-2xs text-[#787774] hover:text-[#37352f] dark:hover:text-white shrink-0 mx-0.5 hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-all cursor-pointer"
            title="Scroll tabs right"
            aria-label="Scroll tabs right"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Status Banner */}
        {statusMessage && (
          <div
            className={`px-4 py-2.5 text-xs flex items-center justify-between border-b ${
              statusType === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : statusType === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                : statusType === 'error'
                ? 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800'
                : 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusType === 'success' ? <Check className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4" />}
              <span>{statusMessage}</span>
            </div>
            <button onClick={() => setStatusMessage('')} className="opacity-60 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: LOCAL FILES & DIRECTORY */}
          {activeTab === 'local_files' && (
            <div className="space-y-5">
              {/* Directory Status Card */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      activeDirHandle
                        ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
                    }`}
                  >
                    {activeDirHandle ? <FolderCheck className="w-5 h-5" /> : <Folder className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm">
                        {activeDirHandle ? `Connected: ${activeDirHandle.name}` : 'Local Workspace Directory'}
                      </h4>
                      {activeDirHandle && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">
                          Active Sync
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                      {activeDirHandle
                        ? `Live connection to local directory. Automatically updates kanban.md, archive.md, and burndown-tracker.json.`
                        : 'Connect your local directory to mirror the original architecture with native File System Access API.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {activeDirHandle ? (
                    <>
                      <button
                        onClick={handleSaveToDirectory}
                        className="flex-1 sm:flex-none px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-xs flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Save to Disk</span>
                      </button>
                      <button
                        onClick={handleDisconnectDirectory}
                        className="px-3 py-1.5 border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 rounded-lg font-medium text-xs"
                      >
                        Disconnect
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={handleSelectFolder}
                      disabled={isFolderConnecting}
                      className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs flex items-center justify-center gap-2 shadow-xs"
                    >
                      <Folder className="w-4 h-4" />
                      <span>{isFolderConnecting ? 'Connecting...' : 'Connect Local Workspace Folder'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Recent Projects Selector */}
              {recentProjects.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                    Recent Workspace Projects (IndexedDB)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {recentProjects.map(proj => {
                      const isActive = activeDirHandle?.name === proj.name;
                      return (
                        <div
                          key={proj.name}
                          onClick={() => handleSwitchRecentProject(proj)}
                          className={`p-3 rounded-xl border text-xs cursor-pointer flex items-center justify-between transition-all ${
                            isActive
                              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-[#e3e2e0] dark:border-[#2e2e2e] hover:border-blue-400 bg-white dark:bg-[#1a1a1a]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Folder className={`w-4 h-4 ${isActive ? 'text-emerald-600' : 'text-blue-500'}`} />
                            <div>
                              <div className="font-semibold">{proj.customName || proj.name}</div>
                              <div className="text-[10px] text-[#787774]">
                                {new Date(proj.lastAccessed).toLocaleDateString()} • {proj.name}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {isActive && <span className="text-[10px] font-bold text-emerald-600 mr-1">Active</span>}
                            <button
                              onClick={e => handleRemoveProject(e, proj.name)}
                              className="p-1 hover:text-red-600 rounded"
                              title="Remove from list"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Export / Download Center */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                  Export Local Files (Markdown & JSON)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() =>
                      downloadTextFile('kanban.md', generateKanbanMarkdown(boardTitle, columns, cards, categories), 'text/markdown')
                    }
                    className="p-3 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] hover:border-blue-400 text-left flex flex-col justify-between"
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-blue-500" />
                        <span>kanban.md</span>
                      </div>
                      <div className="text-[10px] text-[#787774] mt-1">{cards.length} cards across 16 columns</div>
                    </div>
                    <Download className="w-3.5 h-3.5 text-[#787774] mt-2 self-end" />
                  </button>

                  <button
                    onClick={() => downloadBurndownJson(burndown, 'burndown-tracker.json')}
                    className="p-3 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] hover:border-amber-400 text-left flex flex-col justify-between"
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-amber-500" />
                        <span>burndown.json</span>
                      </div>
                      <div className="text-[10px] text-[#787774] mt-1">Daily burndown log & LSS stats</div>
                    </div>
                    <Download className="w-3.5 h-3.5 text-[#787774] mt-2 self-end" />
                  </button>

                  <button
                    onClick={() =>
                      downloadTextFile(
                        'archive.md',
                        `# ${boardTitle} — Archive\n<!-- Format: v2 -->\n\n## ✅ Archives\n\n` +
                          generateKanbanMarkdown(
                            boardTitle,
                            columns,
                            cards.filter(c => c.status === 'done' || c.status === 'cancelled' || c.status === 'reached-objectives-milestones'),
                            categories
                          ),
                        'text/markdown'
                      )
                    }
                    className="p-3 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] hover:border-purple-400 text-left flex flex-col justify-between"
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-purple-500" />
                        <span>archive.md</span>
                      </div>
                      <div className="text-[10px] text-[#787774] mt-1">Archived & reached O/M tasks</div>
                    </div>
                    <Download className="w-3.5 h-3.5 text-[#787774] mt-2 self-end" />
                  </button>

                  <button
                    onClick={() =>
                      downloadTextFile('schedule.ics', generateIcsSchedule(cards, window.location.origin), 'text/calendar')
                    }
                    className="p-3 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] hover:border-emerald-400 text-left flex flex-col justify-between"
                  >
                    <div>
                      <div className="font-bold flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                        <span>schedule.ics</span>
                      </div>
                      <div className="text-[10px] text-[#787774] mt-1">RFC 5545 calendar format</div>
                    </div>
                    <Download className="w-3.5 h-3.5 text-[#787774] mt-2 self-end" />
                  </button>
                </div>

                <button
                  onClick={handleDownloadAll}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 mt-2 text-xs shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Download All 4 Workspace Files (ZIP / Local Bundle)</span>
                </button>
              </div>

              {/* Direct File Import */}
              <div className="space-y-2 pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                    Import Markdown / JSON / iCal File
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === 'merge'}
                        onChange={() => setImportMode('merge')}
                      />
                      <span>Merge</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === 'replace'}
                        onChange={() => setImportMode('replace')}
                      />
                      <span>Replace</span>
                    </label>
                  </div>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".md,.json,.ics"
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-4 border-2 border-dashed border-[#d3d2cf] dark:border-[#383838] hover:border-blue-500 rounded-xl flex flex-col items-center justify-center gap-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-colors"
                >
                  <Upload className="w-5 h-5 text-blue-600" />
                  <span className="font-semibold text-xs">Click to select kanban.md, burndown.json, or schedule.ics</span>
                  <span className="text-[10px] opacity-75">Directly parses cards, daily burndown logs, and timeblocks</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: GOOGLE CALENDAR .ICS EXPORT & UPLOAD */}
          {activeTab === 'google_export' && (
            <div className="space-y-5">
              {/* Header explanation */}
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl shrink-0">
                    📅
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                      Google Calendar Schedule Exporter & Importer (.ics)
                    </h4>
                    <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 max-w-2xl">
                      Export your <strong>{events.length} timeblock events</strong> into standard iCalendar (.ics) format with <strong>15-minute phone/desktop alerts</strong> and weekly recurrence rules. Upload them straight into Google Calendar for seamless phone notifications and team sharing!
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="https://calendar.google.com/calendar/r/settings/export"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-white dark:bg-[#202020] border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <span>Open Google Calendar</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Master Export Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs flex items-center gap-1.5">
                        <Download className="w-4 h-4 text-emerald-600" />
                        <span>Master Schedule Export (.ics)</span>
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">
                        All Stations Combined
                      </span>
                    </div>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-1">
                      Downloads single <code className="text-emerald-600">unimind-all-stations-schedule.ics</code> containing all {events.length} recurring timeblock events across all 6 stations with 15-minute phone notifications.
                    </p>
                  </div>

                  <button
                    onClick={handleExportAllEventsIcs}
                    className="mt-3 w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download All 48 Timeblocks (.ics)</span>
                  </button>
                </div>

                <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-blue-600" />
                        <span>Download 6 Separate Station Files</span>
                      </span>
                      <span className="text-[10px] font-semibold text-blue-600 bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 rounded-full">
                        Individual Calendars
                      </span>
                    </div>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-1">
                      Downloads 6 individual .ics files so you can upload each file directly into its matching Google Calendar sub-calendar (Lifestyle, Physical Health, etc.).
                    </p>
                  </div>

                  <button
                    onClick={handleDownloadAllStationBundle}
                    className="mt-3 w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download 6 Station Files Bundle</span>
                  </button>
                </div>
              </div>

              {/* 6 Individual Station Calendars Cards */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                    Export by Station Calendar (Google Calendar Sub-Calendars)
                  </span>
                  <span className="text-[10px] text-[#787774]">
                    Upload each file to its corresponding @group.calendar.google.com
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CALENDAR_STATIONS_META.map(meta => {
                    const count = events.filter(e => isStationMatch(e.calendarStation, meta.name)).length;
                    return (
                      <div
                        key={meta.name}
                        className="p-3 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] flex items-center justify-between gap-3 hover:border-emerald-400 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{meta.icon}</span>
                            <span className="font-bold text-xs truncate" style={{ color: meta.color }}>
                              {meta.shortName}
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-neutral-200 dark:bg-neutral-800 text-[#787774]">
                              {count} blocks
                            </span>
                          </div>
                          <div className="text-[10px] text-[#787774] truncate mt-0.5 font-mono">
                            {meta.googleCalendarId}
                          </div>
                        </div>

                        <button
                          onClick={() => handleExportSingleStation(meta)}
                          className="px-3 py-1.5 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#333] hover:border-emerald-500 hover:text-emerald-600 text-xs font-semibold rounded-lg flex items-center gap-1.5 shrink-0 transition-colors shadow-2xs"
                          title={`Export .ics for ${meta.shortName}`}
                        >
                          <Download className="w-3 h-3 text-emerald-600" />
                          <span>Download .ics</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Upload / Import External .ics back to Unimind */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-blue-600" />
                    <span>Import .ics File into Timeblock Events</span>
                  </h5>
                  <p className="text-[11px] text-[#787774] mt-0.5">
                    Have an .ics file from Google Calendar or an external backup? Upload it to update your active timeblock schedule.
                  </p>
                </div>

                <div>
                  <input
                    type="file"
                    ref={icsEventsFileInputRef}
                    onChange={handleImportIcsEvents}
                    accept=".ics"
                    className="hidden"
                  />
                  <button
                    onClick={() => icsEventsFileInputRef.current?.click()}
                    className="px-3.5 py-2 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 font-semibold text-xs rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload .ics File</span>
                  </button>
                </div>
              </div>

              {/* 3-Step Google Calendar Upload Guide */}
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/30 dark:bg-blue-950/20 text-xs space-y-2">
                <div className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-blue-600" />
                  <span>How to Import into Google Calendar in 3 Clicks</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-blue-900/80 dark:text-blue-300/80 leading-relaxed">
                  <li>
                    Click any <strong>Download .ics</strong> button above to save the calendar file to your computer.
                  </li>
                  <li>
                    Open{' '}
                    <a
                      href="https://calendar.google.com/calendar/r/settings/export"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-bold hover:text-blue-600 inline-flex items-center gap-0.5"
                    >
                      calendar.google.com ➔ Settings (⚙️) ➔ Import & export
                      <ExternalLink className="w-3 h-3 inline ml-0.5" />
                    </a>
                    .
                  </li>
                  <li>
                    Click <strong>Select file from your computer</strong>, choose the downloaded <code className="font-mono">.ics</code> file, pick the target calendar in the dropdown, and click <strong>Import</strong>.
                  </li>
                </ol>
                <div className="text-[10px] text-blue-800 dark:text-blue-300 font-medium pt-1">
                  💡 <strong>Tip:</strong> Google Calendar will automatically schedule recurring weekly timeblocks and activate 15-minute notification alerts for your phone!
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: UNIVERSAL WEBHOOK & AUTOMATION CONNECTOR (N8N, ZAPIER, MAKE, AGENT MCP) */}
          {activeTab === 'webhooks' && (
            <div className="space-y-5">
              {/* Header Hero */}
              <div className="p-4 rounded-xl border border-purple-200 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-950/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center text-xl shrink-0">
                    ⚡
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-purple-900 dark:text-purple-200 flex items-center gap-2">
                      <span>Universal Webhook & Automation Connector</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300">
                        n8n • Zapier • Make • MCP
                      </span>
                    </h4>
                    <p className="text-xs text-purple-800/80 dark:text-purple-300/80 mt-0.5 max-w-2xl">
                      Bi-directional automation hub. Send schedule pings and routine alerts to external apps (Telegram, Discord, WhatsApp) without Google Calendar, take in external tasks into your board, or trigger workflows directly from AI agents via MCP.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    workspaceSettings?.webhook?.enabled
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-[#787774] dark:text-[#9b9a97]'
                  }`}>
                    {workspaceSettings?.webhook?.enabled ? '● Active Outbound' : '○ Standby'}
                  </span>
                </div>
              </div>

              {/* SECTION A: Outbound Webhooks Configuration */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] space-y-4">
                <div className="flex items-center justify-between border-b border-[#e3e2e0] dark:border-[#2e2e2e] pb-2">
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#37352f] dark:text-[#e6e6e5]">
                      1. Outbound Webhook (Station Hub ➔ External Automations)
                    </span>
                  </div>
                  <span className="text-[11px] text-[#787774]">Dispatches events on routine reminders & focus completions</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">
                      Webhook Endpoint URL (n8n Webhook Node, Zapier Catch Hook, or Make):
                    </label>
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={e => setWebhookUrl(e.target.value)}
                      placeholder="https://n8n.yourdomain.com/webhook/... or https://hooks.zapier.com/..."
                      className="w-full px-3 py-2 text-xs border rounded-lg bg-[#fbfbfa] dark:bg-[#1f1f1f] border-[#e3e2e0] dark:border-[#333] focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Provider Engine:</label>
                    <select
                      value={webhookProvider}
                      onChange={e => setWebhookProvider(e.target.value as any)}
                      className="w-full px-3 py-2 text-xs border rounded-lg bg-[#fbfbfa] dark:bg-[#1f1f1f] border-[#e3e2e0] dark:border-[#333] focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium"
                    >
                      <option value="n8n">n8n (Recommended)</option>
                      <option value="zapier">Zapier</option>
                      <option value="make">Make.com</option>
                      <option value="custom">Custom HTTP Webhook</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Notification Target (Email or Phone / Telegram handle):
                  </label>
                  <input
                    type="text"
                    value={notifyEmail}
                    onChange={e => setNotifyEmail(e.target.value)}
                    placeholder="BongaKJ@gmail.com or @username"
                    className="w-full px-3 py-2 text-xs border rounded-lg bg-[#fbfbfa] dark:bg-[#1f1f1f] border-[#e3e2e0] dark:border-[#333] focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                    Active Outbound Event Triggers
                  </span>

                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={notifyOnEventReminder}
                      onChange={e => setNotifyOnEventReminder(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span>
                      <strong>15-Minute Routine Reminder Pings</strong> (Fires 15 minutes before any scheduled station routine)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(workspaceSettings?.browserNotificationsEnabled)}
                      onChange={async e => {
                        const checked = e.target.checked;
                        if (checked) {
                          const ok = await requestNotificationPermission();
                          if (ok) {
                            playNotificationChime();
                            showStatus('✅ Desktop Notifications enabled and verified with chime!', 'success');
                          } else {
                            showStatus('⚠️ Desktop notification permission was not granted by browser.', 'warning');
                          }
                        }
                        if (onUpdateWorkspaceSettings && workspaceSettings) {
                          onUpdateWorkspaceSettings({
                            ...workspaceSettings,
                            browserNotificationsEnabled: checked,
                          });
                        }
                      }}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span>
                      <strong>Browser Desktop Notifications & Sound Chimes</strong> (HTML5 notification when working in background)
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
                  <button
                    onClick={handleTestWebhook}
                    disabled={isTestingWebhook || !webhookUrl.trim()}
                    className="px-3.5 py-1.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#37352f] dark:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Send className={`w-3.5 h-3.5 ${isTestingWebhook ? 'animate-pulse text-purple-600' : ''}`} />
                    <span>{isTestingWebhook ? 'Sending Test Ping...' : 'Send Test Webhook'}</span>
                  </button>

                  <button
                    onClick={handleSaveWebhookSettings}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Webhook Settings</span>
                  </button>
                </div>

                {webhookTestResult && (
                  <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 border text-xs font-mono">
                    {webhookTestResult}
                  </div>
                )}
              </div>

              {/* SECTION B: Bypass Google Calendar with n8n Callout */}
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 space-y-2">
                <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 font-bold text-xs">
                  <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Bypass Google Calendar with Direct Chat Notifications via n8n</span>
                </div>
                <p className="text-xs text-blue-800/90 dark:text-blue-300/90 leading-relaxed">
                  You never have to expose or duplicate your daily optimization routines in Google Calendar! Point the webhook endpoint above to an <strong>n8n Webhook Trigger</strong>, then connect an <strong>n8n Telegram Bot</strong>, <strong>Discord Webhook</strong>, <strong>WhatsApp</strong>, or <strong>Pushover</strong> node. Station Hub automatically pings your n8n workflow 15 minutes before every routine with the event name, time, and linked card, sending instant mobile push alerts directly to your phone.
                </p>
                <div className="flex items-center gap-2 pt-1 text-[11px] font-mono text-blue-700 dark:text-blue-300">
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 font-bold">Station Hub (15m Ping)</span>
                  <ArrowRight className="w-3 h-3 text-blue-500" />
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 font-bold">n8n Webhook Node</span>
                  <ArrowRight className="w-3 h-3 text-blue-500" />
                  <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 font-bold">Telegram / Discord / WhatsApp / Pushover</span>
                </div>
              </div>

              {/* SECTION C: Inbound Webhook API (Send Data into Station Hub) */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] space-y-4">
                <div className="flex items-center justify-between border-b border-[#e3e2e0] dark:border-[#2e2e2e] pb-2">
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#37352f] dark:text-[#e6e6e5]">
                      2. Inbound Webhook API (External Apps / n8n ➔ Station Hub)
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-600 font-semibold">POST /api/workspace/webhook/inbound</span>
                </div>

                <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                  Send tasks, status updates, or new calendar events into Station Hub from n8n workflows, CRM triggers, GitHub webhooks, or automated forms. All inbound writes immediately reflect in your board and sync to <code className="font-mono text-[11px] bg-neutral-100 dark:bg-[#252525] px-1 py-0.5 rounded">.tasks/kanban.md</code> and <code className="font-mono text-[11px] bg-neutral-100 dark:bg-[#252525] px-1 py-0.5 rounded">.tasks/events.json</code>.
                </p>

                {/* Example 1: Create Task cURL */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                      <Code className="w-3 h-3 text-purple-600" />
                      Create Task (cURL Example)
                    </span>
                    <button
                      onClick={() => handleCopySnippet(CURL_CREATE_TASK_SNIPPET, 'curl-create-task')}
                      className="px-2 py-0.5 text-[10px] font-mono font-medium rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#37352f] dark:text-white flex items-center gap-1 transition-colors"
                    >
                      {copiedSnippet === 'curl-create-task' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedSnippet === 'curl-create-task' ? 'Copied!' : 'Copy cURL'}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-[#fbfbfa] dark:bg-[#121212] border border-[#e3e2e0] dark:border-[#2e2e2e] text-[11px] font-mono text-[#37352f] dark:text-[#e6e6e5] overflow-x-auto">
{CURL_CREATE_TASK_SNIPPET}
                  </pre>
                </div>

                {/* Example 2: n8n Node Configuration */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                      <Zap className="w-3 h-3 text-emerald-600" />
                      n8n HTTP Request Node JSON Body
                    </span>
                    <button
                      onClick={() => handleCopySnippet(N8N_CREATE_TASK_SNIPPET, 'n8n-node-json')}
                      className="px-2 py-0.5 text-[10px] font-mono font-medium rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#37352f] dark:text-white flex items-center gap-1 transition-colors"
                    >
                      {copiedSnippet === 'n8n-node-json' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedSnippet === 'n8n-node-json' ? 'Copied!' : 'Copy n8n Payload'}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-[#fbfbfa] dark:bg-[#121212] border border-[#e3e2e0] dark:border-[#2e2e2e] text-[11px] font-mono text-[#37352f] dark:text-[#e6e6e5] overflow-x-auto">
{`// Set n8n HTTP Request node: Method: POST, URL: http://localhost:3000/api/workspace/webhook/inbound\n` + N8N_CREATE_TASK_SNIPPET}
                  </pre>
                </div>
              </div>

              {/* SECTION D: AI Agent MCP & CLI Webhook Connection */}
              <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/30 dark:bg-indigo-950/20 space-y-2">
                <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-bold text-xs">
                  <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>3. AI Agent MCP & CLI Direct Webhook Triggering</span>
                </div>
                <p className="text-xs text-indigo-800/90 dark:text-indigo-300/90 leading-relaxed">
                  Autonomous agents connected via <strong>Station Hub MCP</strong> (<code className="font-mono text-[11px]">station-hub-mcp</code>) can communicate with your n8n pipelines directly! When an agent completes a task, refactor, or burndown sprint, it calls:
                </p>
                <pre className="p-2.5 rounded-lg bg-white/70 dark:bg-[#121212]/70 border border-indigo-200/60 dark:border-indigo-900/50 text-[11px] font-mono text-indigo-950 dark:text-indigo-200 overflow-x-auto">
{`// Agent MCP call:
station_hub_send_notification({
  title: "Sprint Completed",
  message: "TASK-004 validated and merged. Ready for deployment.",
  type: "card_complete"
});

// Or from terminal CLI:
node scripts/station-hub.mjs webhook --event "Deploy Ready" --title "Sprint Complete"`}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 3: VCALENDAR JSON PARSER */}
          {activeTab === 'vcalendar_json' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-xs text-blue-900 dark:text-blue-200">
                <strong>Raw VCALENDAR JSON Parser:</strong> Paste any Google Calendar exported JSON object (or array of VCALENDAR structures) directly below. It automatically maps all <code className="font-bold">VEVENT</code>s, <code className="font-bold">RRULE</code>s, and focus blocks into your stations.
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Paste VCALENDAR JSON Content:</label>
                <textarea
                  value={vcalJsonInput}
                  onChange={e => setVcalJsonInput(e.target.value)}
                  placeholder={`{\n  "type": "VCALENDAR",\n  "properties": {\n    "X-WR-CALNAME": { "value": "1.2 Physical Health Muscle Optimization Station" }\n  },\n  "components": [\n    {\n      "type": "VEVENT",\n      "properties": {\n        "DTSTART": { "value": "20220205T120000" },\n        "SUMMARY": { "value": "SEXUAL HEALTH OPTIMISATION" }\n      }\n    }\n  ]\n}`}
                  rows={9}
                  className="w-full p-3 font-mono text-[11px] border rounded-xl bg-[#fbfbfa] dark:bg-[#181818] border-[#e3e2e0] dark:border-[#333] focus:outline-none focus:ring-1 focus:ring-blue-500"
                ></textarea>
              </div>

              <div className="flex items-center justify-between">
                <button
                  onClick={() => {
                    // Seed sample test
                    setVcalJsonInput(
                      JSON.stringify(
                        {
                          type: 'VCALENDAR',
                          properties: {
                            'X-WR-CALNAME': { value: '1.2 Physical Health Muscle Optimization Station' },
                          },
                          components: [
                            {
                              type: 'VEVENT',
                              properties: {
                                DTSTART: { value: '20260909T170000' },
                                DTEND: { value: '20260909T174500' },
                                RRULE: { value: 'FREQ=WEEKLY;BYDAY=MO,TU,TH' },
                                SUMMARY: { value: 'DOJO TIME (KYOKUSHIN, MUI THAI, BJJ)' },
                                DESCRIPTION: { value: 'https://trello.com/b/mfGf9YjP/physical-health-muscle-optimization-station' },
                              },
                            },
                          ],
                        },
                        null,
                        2
                      )
                    );
                  }}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Load Sample VCALENDAR JSON
                </button>

                <button
                  onClick={handleParseVcalJson}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Parse & Import Calendar JSON</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: CALENDAR STATION TEMPLATES */}
          {activeTab === 'templates' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <h4 className="text-xs font-bold text-blue-900 dark:text-blue-200">
                    Optimization Station Calendar Blueprints & Templates
                  </h4>
                </div>
                <p className="text-[11px] text-blue-800 dark:text-blue-300">
                  Pre-configured calendar types and timeblock structures. Apply them to organize your schedule locally or sync them when you log in to Google Calendar.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {CALENDAR_TEMPLATES.map(template => (
                  <div
                    key={template.id}
                    className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] hover:border-blue-500 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xl">{template.icon}</span>
                        <h5 className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                          {template.name}
                        </h5>
                      </div>
                      <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] max-w-xl">
                        {template.description}
                      </p>
                      <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 mt-1 inline-block">
                        {template.eventsCount} timeblock events • {template.categoryCount} calendar categories
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        if (
                          confirm(
                            `Load "${template.name}"? This will populate ${template.eventsCount} events into your active schedule.`
                          )
                        ) {
                          onUpdateEvents(template.events);
                          setStatusMessage(`Successfully loaded "${template.name}" (${template.eventsCount} events)!`);
                          setStatusType('success');
                        }
                      }}
                      className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shrink-0 shadow-xs flex items-center gap-1.5"
                    >
                      <Check className="w-3 h-3" />
                      <span>Apply Template</span>
                    </button>
                  </div>
                ))}
              </div>

              {/* Import / Export Custom JSON Template */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1c1c1c] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                    Share & Backup Calendar Templates
                  </h5>
                  <p className="text-[11px] text-[#787774]">
                    Export your current timeblock schedule as a reusable template JSON, or import an external JSON template.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".json"
                    ref={templateFileInputRef}
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = evt => {
                        try {
                          const text = evt.target?.result as string;
                          const imported = parseEventsTemplateFromJson(text);
                          if (imported.length > 0) {
                            onUpdateEvents(imported);
                            setStatusMessage(`Imported ${imported.length} events from ${file.name}!`);
                            setStatusType('success');
                          }
                        } catch (err: any) {
                          setStatusMessage('Failed to import JSON: ' + (err.message || err));
                          setStatusType('error');
                        }
                      };
                      reader.readAsText(file);
                      if (templateFileInputRef.current) templateFileInputRef.current.value = '';
                    }}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => templateFileInputRef.current?.click()}
                    className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-[#37352f] dark:text-[#e6e6e5] text-xs font-semibold rounded-lg flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const json = exportEventsTemplateAsJson('Custom Workspace Schedule', events);
                      const blob = new Blob([json], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `calendar-station-templates-${new Date().toISOString().split('T')[0]}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      setStatusMessage('Exported calendar templates JSON file!');
                      setStatusType('success');
                    }}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: Agent MCP Server & Connect */}
          {activeTab === 'mcp' && (
            <div className="space-y-5">
              {/* Header card with status */}
              <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/20 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-xs">
                    🤖
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                        Station Hub MCP Server
                      </h4>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Stdio Ready
                      </span>
                    </div>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                      Connect Claude Desktop, Cursor, Gemini Antigravity, or OpenCode to interact with your board, check upcoming events, search quicklinks, and dispatch reminders.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const mcpPath = 'c:\\Users\\nomvu\\OneDrive\\Desktop\\ecomach\\to sync\\unimind\\scripts\\station-hub-mcp.mjs';
                      const configs = {
                        claude: JSON.stringify({ mcpServers: { "station-hub": { command: "node", args: [mcpPath] } } }, null, 2),
                        cursor: JSON.stringify({ mcpServers: { "station-hub": { command: "node", args: [mcpPath] } } }, null, 2),
                        antigravity: JSON.stringify({ "station-hub": { command: "node", args: [mcpPath] } }, null, 2),
                        generic: `node "${mcpPath}"`
                      };
                      navigator.clipboard.writeText(configs[selectedMcpPlatform]);
                      setCopiedMcp(true);
                      setTimeout(() => setCopiedMcp(false), 2000);
                      setStatusMessage(`Copied ${selectedMcpPlatform.toUpperCase()} MCP configuration to clipboard!`);
                      setStatusType('success');
                    }}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    {copiedMcp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMcp ? 'Copied to Clipboard!' : 'Copy Configuration'}</span>
                  </button>
                </div>
              </div>

              {/* Live Sync Guarantee Notice */}
              <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-start gap-3">
                <span className="text-base mt-0.5">⚡</span>
                <div className="text-xs text-[#37352f] dark:text-[#e6e6e5]">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300">
                    Dual-Sync Guarantee:
                  </span>{' '}
                  All MCP tool actions write directly to <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[11px]">.tasks/kanban.md</code>, <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[11px]">.tasks/events.json</code>, and <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[11px]">.tasks/quicklinks.json</code>. Your browser automatically re-syncs and displays agent edits within <strong>2.5 seconds</strong> without needing a page refresh.
                </div>
              </div>

              {/* Platform Config Selector & Code Preview */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Agent Configuration Snippet</span>
                  </span>

                  <div className="flex items-center gap-1 bg-[#f0f0ef] dark:bg-[#252525] p-0.5 rounded-lg">
                    {[
                      { id: 'claude', label: 'Claude Desktop' },
                      { id: 'cursor', label: 'Cursor / VS Code' },
                      { id: 'antigravity', label: 'Antigravity' },
                      { id: 'generic', label: 'Raw Node CLI' },
                    ].map(p => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedMcpPlatform(p.id as any)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          selectedMcpPlatform === p.id
                            ? 'bg-white dark:bg-[#181818] text-[#37352f] dark:text-white font-bold shadow-2xs'
                            : 'text-[#787774] hover:text-[#37352f] dark:hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <pre className="p-3.5 rounded-xl bg-neutral-900 text-neutral-100 font-mono text-xs overflow-x-auto selection:bg-indigo-500">
                    {selectedMcpPlatform === 'claude' && (
`// In %APPDATA%\\Claude\\claude_desktop_config.json:
{
  "mcpServers": {
    "station-hub": {
      "command": "node",
      "args": ["c:\\\\Users\\\\nomvu\\\\OneDrive\\\\Desktop\\\\ecomach\\\\to sync\\\\unimind\\\\scripts\\\\station-hub-mcp.mjs"]
    }
  }
}`
                    )}
                    {selectedMcpPlatform === 'cursor' && (
`// In .cursor/mcp.json or VS Code Cline / Roo Code settings:
{
  "mcpServers": {
    "station-hub": {
      "command": "node",
      "args": ["c:\\\\Users\\\\nomvu\\\\OneDrive\\\\Desktop\\\\ecomach\\\\to sync\\\\unimind\\\\scripts\\\\station-hub-mcp.mjs"]
    }
  }
}`
                    )}
                    {selectedMcpPlatform === 'antigravity' && (
`// In Gemini Antigravity mcp_servers configuration:
{
  "station-hub": {
    "command": "node",
    "args": ["c:\\\\Users\\\\nomvu\\\\OneDrive\\\\Desktop\\\\ecomach\\\\to sync\\\\unimind\\\\scripts\\\\station-hub-mcp.mjs"]
  }
}`
                    )}
                    {selectedMcpPlatform === 'generic' && (
`# Test or run directly in any terminal:
node "c:\\Users\\nomvu\\OneDrive\\Desktop\\ecomach\\to sync\\unimind\\scripts\\station-hub-mcp.mjs"`
                    )}
                  </pre>
                </div>
              </div>

              {/* Available Tools Grid */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#181818] space-y-3">
                <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Available MCP Tools for AI Agents (12 Tools)</span>
                </h5>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {[
                    {
                      name: 'station_hub_list_tasks',
                      cat: 'Kanban',
                      desc: 'List cards filtered by column status (to-do, in-progress, sprint, done), station, priority, or tag.'
                    },
                    {
                      name: 'station_hub_get_task',
                      cat: 'Kanban',
                      desc: 'Fetch complete task details by ID (TASK-001) including subtasks, notes, bursts, and external link.'
                    },
                    {
                      name: 'station_hub_create_task',
                      cat: 'Kanban',
                      desc: 'Create a new task card with bursts, station, due date, subtasks, and external link.'
                    },
                    {
                      name: 'station_hub_update_task',
                      cat: 'Kanban',
                      desc: 'Move card between columns, toggle subtasks, update spent bursts, or append notes.'
                    },
                    {
                      name: 'station_hub_archive_task',
                      cat: 'Kanban',
                      desc: 'Safely move completed tasks to .tasks/archive.md on user request.'
                    },
                    {
                      name: 'station_hub_get_upcoming_events',
                      cat: 'Calendar',
                      desc: 'Check scheduled routines and upcoming timeblocks in the next 24 hours.'
                    },
                    {
                      name: 'station_hub_get_active_event',
                      cat: 'Calendar',
                      desc: 'Identify what timeblock or routine is currently active right now.'
                    },
                    {
                      name: 'station_hub_list_events',
                      cat: 'Calendar',
                      desc: 'List all weekly routines and calendar events filtered by life station.'
                    },
                    {
                      name: 'station_hub_list_quicklinks',
                      cat: 'Quicklinks',
                      desc: 'Retrieve all saved external tool URLs, icons, labels, and tags.'
                    },
                    {
                      name: 'station_hub_search_quicklinks',
                      cat: 'Quicklinks',
                      desc: 'Search quicklinks by tag (#calendar, #tasks, #erp, #booking, #finance) or query.'
                    },
                    {
                      name: 'station_hub_add_quicklink',
                      cat: 'Quicklinks',
                      desc: 'Register a new external tool URL into quicklinks with custom tags.'
                    },
                    {
                      name: 'station_hub_send_notification',
                      cat: 'Alerts',
                      desc: 'Trigger desktop alerts, audio chimes, or webhook reminders (Zapier / n8n).'
                    },
                  ].map(tool => (
                    <div
                      key={tool.name}
                      className="p-2.5 rounded-lg border border-[#e3e2e0] dark:border-[#2a2a2a] bg-[#fafaf9] dark:bg-[#202020] text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <code className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-[11px]">
                          {tool.name}
                        </code>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                          {tool.cat}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] leading-relaxed">
                        {tool.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fast CLI Alternative Section */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fafaf9] dark:bg-[#181818] space-y-2">
                <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Alternative for Agents: Direct CLI Scripts</span>
                </h5>
                <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                  Agents can also execute fast deterministic CLI scripts from the terminal:
                </p>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="p-2 rounded bg-white dark:bg-[#222] border border-[#e3e2e0] dark:border-[#2e2e2e]">
                    <span className="text-blue-500">node scripts/events.mjs upcoming</span>
                    <span className="text-[#787774] ml-2">— Check scheduled routines in next 24h</span>
                  </div>
                  <div className="p-2 rounded bg-white dark:bg-[#222] border border-[#e3e2e0] dark:border-[#2e2e2e]">
                    <span className="text-blue-500">node scripts/station-hub.mjs search --tag calendar</span>
                    <span className="text-[#787774] ml-2">— Search quicklinks by tag</span>
                  </div>
                  <div className="p-2 rounded bg-white dark:bg-[#222] border border-[#e3e2e0] dark:border-[#2e2e2e]">
                    <span className="text-blue-500">node scripts/station-hub.mjs add --label "Tool" --url "https://..." --tags "erp,finance"</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: IN-BROWSER AUDIO & NATIVE DESKTOP NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-5">
              {/* Header Hero */}
              <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl shrink-0">
                    🔔
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200 flex items-center gap-2">
                      <span>In-Browser Audio & Desktop Notifications</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                        Web Audio API • Native OS Alerts
                      </span>
                    </h4>
                    <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5 max-w-2xl">
                      Pure synthesized in-browser audio chimes (100% offline, zero network assets) and native desktop notifications for calendar routine timeblocks, expiring cards, and sprint celebrations.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                      browserPermission === 'granted'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                        : browserPermission === 'denied'
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                    }`}
                  >
                    {browserPermission === 'granted'
                      ? '● Desktop Alerts Enabled'
                      : browserPermission === 'denied'
                      ? '✕ Blocked by Browser'
                      : '○ Permission Required'}
                  </span>
                </div>
              </div>

              {/* 1. Browser Notification Permission Card */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-amber-500" />
                      <span>Browser Desktop Notifications Permission</span>
                    </h5>
                    <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                      Allows Station Hub to show native OS desktop alerts even when the tab is running in the background.
                    </p>
                  </div>

                  {browserPermission !== 'granted' ? (
                    <button
                      onClick={handleRequestBrowserPermission}
                      disabled={isRequestingPermission}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>{isRequestingPermission ? 'Requesting...' : 'Enable Browser Notifications'}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Permission Granted</span>
                    </div>
                  )}
                </div>

                {browserPermission === 'denied' && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-700 dark:text-rose-300">
                    ⚠️ Browser notifications are currently blocked in your browser settings. To enable them, click the lock/settings icon next to the URL bar in your browser and set <strong>Notifications</strong> to <strong>Allow</strong>, then reload the page.
                  </div>
                )}
              </div>

              {/* 2. Audio & Sound Chimes Synthesizer */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {notifPrefs.soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-neutral-400" />
                    )}
                    <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                      In-Browser Sound Synthesizer (Web Audio API)
                    </h5>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifPrefs.soundEnabled}
                      onChange={e => setNotifPrefs({ ...notifPrefs, soundEnabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-none rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-1">
                  <div>
                    <div className="flex justify-between text-xs text-[#787774] dark:text-[#9b9a97] mb-1.5 font-medium">
                      <span>Chime Volume</span>
                      <span>{Math.round(notifPrefs.soundVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={notifPrefs.soundVolume}
                      onChange={e => setNotifPrefs({ ...notifPrefs, soundVolume: parseFloat(e.target.value) })}
                      disabled={!notifPrefs.soundEnabled}
                      className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-emerald-600 disabled:opacity-40"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      onClick={handleTestAudioSound}
                      disabled={!notifPrefs.soundEnabled}
                      className="px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40"
                    >
                      <Play className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Play Test Sound</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 3. Event Notification Triggers (Calendar & Timeblocks) */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] space-y-3">
                <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                  <span>Calendar Routine & Timeblock Triggers</span>
                </h5>
                <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                  Never miss scheduled routines and protect your planned mandate of the time.
                </p>

                <div className="space-y-2 pt-1">
                  <label className="flex items-start gap-3 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-[#252525] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={notifPrefs.eventReminder15m}
                      onChange={e => setNotifPrefs({ ...notifPrefs, eventReminder15m: e.target.checked })}
                      className="mt-0.5 rounded border-neutral-300 dark:border-neutral-700 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                        15-Minute Advance Reminder (Planned Mandate)
                      </div>
                      <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                        Alerts 15 minutes before an upcoming routine so you can prepare context and transition smoothly.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-[#252525] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={notifPrefs.eventReminder5m}
                      onChange={e => setNotifPrefs({ ...notifPrefs, eventReminder5m: e.target.checked })}
                      className="mt-0.5 rounded border-neutral-300 dark:border-neutral-700 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                        5-Minute Wrap-Up Warning
                      </div>
                      <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                        Alerts 5 minutes before scheduled start to conclude the current focus burst or commit work.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-[#252525] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={notifPrefs.activeEventStart}
                      onChange={e => setNotifPrefs({ ...notifPrefs, activeEventStart: e.target.checked })}
                      className="mt-0.5 rounded border-neutral-300 dark:border-neutral-700 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                        Active Routine Start Announcement
                      </div>
                      <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                        Plays a fanfare chime and displays a desktop alert when a scheduled timeblock officially becomes active.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* 4. Kanban Task Card Triggers */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] space-y-3">
                <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-purple-500" />
                  <span>Kanban Card Lifecycle Triggers</span>
                </h5>
                <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                  Monitor deadlines, approval gates, and celebrate sprint completions.
                </p>

                <div className="space-y-2 pt-1">
                  <label className="flex items-start gap-3 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-[#252525] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={notifPrefs.expiringTasks}
                      onChange={e => setNotifPrefs({ ...notifPrefs, expiringTasks: e.target.checked })}
                      className="mt-0.5 rounded border-neutral-300 dark:border-neutral-700 text-purple-600 focus:ring-purple-500"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                        Soon-Expiring Tasks (Due Today / Needs End Date Re-adjustment)
                      </div>
                      <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                        Alerts when cards reach their due date or expire within 24 hours so you can re-adjust planning.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-[#252525] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={notifPrefs.tasksInReview}
                      onChange={e => setNotifPrefs({ ...notifPrefs, tasksInReview: e.target.checked })}
                      className="mt-0.5 rounded border-neutral-300 dark:border-neutral-700 text-purple-600 focus:ring-purple-500"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                        Tasks Under Review (User Approval Required)
                      </div>
                      <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                        Alerts when cards are in review column waiting for human approval before moving to Done.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-[#252525] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={notifPrefs.taskDoneSuccess}
                      onChange={e => setNotifPrefs({ ...notifPrefs, taskDoneSuccess: e.target.checked })}
                      className="mt-0.5 rounded border-neutral-300 dark:border-neutral-700 text-purple-600 focus:ring-purple-500"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                        Task Completed / Reached O&M Success Celebration
                      </div>
                      <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                        Plays a celebration chime and sends a victory alert when tasks move to Done or reach Operations & Maintenance.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* 5. Recent Notification Activity Feed & Deep-Linking */}
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <h5 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-500" />
                      <span>Recent Notification Activity Feed ({notificationHistory.length})</span>
                    </h5>
                    {notificationHistory.length > 0 && onClearNotificationHistory && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Flush and clear all notification history to save memory?')) {
                            onClearNotificationHistory();
                          }
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-900/60 transition-colors cursor-pointer"
                        title="Clear notification activity history from memory and local storage"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                        <span>Flush Feed</span>
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-[#787774]">Click 1-click button to open source</span>
                </div>

                {notificationHistory.length > 0 ? (
                  <div className="max-h-60 overflow-y-auto divide-y divide-[#f1f1ef] dark:divide-[#282828] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl">
                    {notificationHistory.map(item => (
                      <div key={item.id} className="p-3 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-[#222] transition-colors">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="text-base shrink-0 mt-0.5">
                            {item.type === 'event' ? '📅' : '📋'}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                                {item.title}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-[#787774]">
                                {item.timestamp}
                              </span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${item.type === 'event' ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300' : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'}`}>
                                {item.sourceTitle}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] truncate mt-0.5">
                              {item.message}
                            </p>
                          </div>
                        </div>

                        {item.type === 'task' && item.card && onOpenCard && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenCard(item.card!);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold shrink-0 transition-colors"
                          >
                            Open Task
                          </button>
                        )}
                        {item.type === 'event' && item.event && onOpenEvent && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenEvent(item.event!);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-100 text-xs font-semibold shrink-0 transition-colors"
                          >
                            Open Routine
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-center text-[#787774] dark:text-[#9b9a97] text-xs italic bg-[#fbfbfa] dark:bg-[#181818] rounded-xl border border-dashed border-[#e3e2e0] dark:border-[#2e2e2e]">
                    No notification events recorded in this session yet. Reminders and milestone celebrations will appear here live.
                  </div>
                )}
              </div>

              {/* 6. Save Action Bar */}
              <div className="flex items-center justify-between p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fafaf9] dark:bg-[#181818]">
                <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
                  Preferences are saved to your active workspace configuration.
                </div>
                <button
                  onClick={handleSaveNotificationSettings}
                  className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Notification Preferences</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB: MOBILE REMOTE ACCESS TUNNEL */}
          {activeTab === 'tunnel' && (
            <TunnelConfigTab onShowStatusMessage={(msg, type) => showStatus(msg, type)} />
          )}
        </div>
      </div>
    </div>
  );
};

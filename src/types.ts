export type CardType = 'task' | 'note';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low' | '';

export type CalendarStationName =
  | '1 Lifestyle & Career Optimization Station'
  | '1.1 Mental & Spiritual Wealth Muscle Optimization Station'
  | '1.2 Physical Health Muscle Optimization Station'
  | '1.3 Relationships Optimization Station'
  | '2 Household ecomach Optimization Station'
  | '3 Community ecomach Optimization Station';

export type StationType =
  | CalendarStationName
  | '1.0 Lifestyle & Career'
  | '1.1 Mental & Spiritual Wealth'
  | '1.2 Physical Health'
  | '1.3 Relationships'
  | '2.0 Household Ecomach'
  | '3.0 Community Ecomach'
  | 'Birthdays'
  | string;

export interface GoogleCalendarEvent {
  id: string;
  title: string;
  calendarStation: CalendarStationName | string;
  startTime: string; // e.g. "04:00"
  endTime: string;   // e.g. "04:45"
  daysOfWeek: number[]; // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  recurrenceLabel: string; // e.g. "Weekly on Monday, Wednesday, Thursday"
  description?: string;
  linkedWorkspaceUrl?: string; // Direct link to Trello, workstation, or workspace URL
  notifications?: string[]; // e.g. ["5 minutes before", "15 minutes before"]
  color?: string; // Hex or theme color for the calendar badge
  creator?: string; // "Bonga Ngubo"
  location?: string;
  linkedCardId?: string; // LEGACY: single linked card — bootstrapped to linkedCardIds on read
  linkedCardIds?: string[]; // Multi-card linking — all linked Routines cards
  createdAt?: string;
  updatedAt?: string;
}

// A single link entry stored on a card (replaces the old single externalLink string)
export interface ExternalCardLink {
  id: string;           // nanoid or slug
  label: string;        // display label e.g. "Trello Board", "Cal.com Booking"
  url: string;          // https://...
  source: 'custom' | 'quicklink'; // origin of the link
}

export interface Subtask {
  id: string;
  text: string;
  completed: boolean;
  convertedCardId?: string; // Linked converted Milestone or Backlog Task Card
  convertedType?: 'milestone' | 'task';
}

export interface ProblemSolvingLog {
  problemDefinition: string;
  isWhat: string;
  isNotWhat: string;
  timeline: string;
  category6M: 'Methods / SOP' | 'Mother Nature / Environment' | 'Man / Willpower' | 'Measurement' | 'Machine / Tools' | 'Material';
  potentialCauses: string[];
  factsEvaluation: string;
  rootCause: string;
  actionType: 'Elimination' | 'Mitigation' | 'Error-Proofing / Facilitation';
  countermeasure: string;
  errorProofing: string;
  decision: 'Pivot' | 'Proceed' | 'Surrender';
  lessonsLearned: string;
  dateLogged: string;
  spawnedCardId?: string;
}

export interface CardAttachment {
  id: string;
  name: string;
  type: 'image' | 'file';
  url: string; // Base64 data URL or external URL
  size?: number;
  createdAt?: string;
}

export interface CardItem {
  id: string;
  title: string;
  type: CardType;
  status: string; // Column ID
  station: StationType;
  bursts: number; // Estimated 45-min bursts (Projected Focus Bursts)
  burstsSpent: number; // Actual Focus Bursts Spent
  parentObjectiveId?: string; // Links Milestone or Task to parent SMART Objective
  parentMilestoneId?: string; // Links Backlog Task to parent Milestone
  focusBurstsProjected?: number; // Explicit projected bursts alias
  focusBurstsActual?: number; // Explicit actual bursts spent alias
  startTime?: string; // e.g. "04:00"
  endTime?: string; // e.g. "04:45"
  recurrence?: string; // Derived display label e.g. "Weekly on Mon, Wed, Fri"
  recurrenceDays?: number[]; // 0=Sun,1=Mon...6=Sat — structured day array (source of truth)
  recurrenceOverride?: boolean; // true = user manually overrode inherited event schedule
  priority: PriorityLevel;
  category: string;
  tags: string[];
  due?: string;
  assignee?: string;
  externalLink?: string; // LEGACY: single URL — bootstrapped to externalLinks on read
  externalLinks?: ExternalCardLink[]; // Multi-link array (canonical)
  description: string;
  notes: string;
  subtasks: Subtask[];
  attachments?: CardAttachment[];
  startDate?: string; // Date work actively started in sprint
  completedAt?: string; // Date moved to Done / Reached O/M
  statusHistory?: Array<{ status: string; timestamp: string }>;
  problemSolving?: ProblemSolvingLog;
  reachedReport?: {
    dmaicNotes: string;
    lessonsLearned: string;
    rewardAwarded: string;
    completedDate: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BoardColumn {
  id: string;
  name: string;
  icon: string;
  type: 'Reference' | 'Planning' | 'Execution' | 'Completion' | 'Outcome';
  description: string;
}

export interface CardTimeLogEntry {
  card_id: string;
  title: string;
  minutes: number;
  bursts: number;
  timestamp: string;
}

export interface DailyBurndownLog {
  date: string;
  bursts_completed: number;
  bursts_remaining: number;
  tasks_completed: number;
  tasks_remaining: number;
  deep_work_minutes: number;
  break_minutes?: number;
  reward_awarded?: string;
  notes?: string;
  card_logs?: CardTimeLogEntry[];
}

export interface SprintStationAllocation {
  station: CalendarStationName | string;
  target_bursts: number;
  actual_bursts_spent: number;
  completed_bursts: number;
  allocation_percentage: number;
  forecast_status: 'On Track' | 'At Risk' | 'Behind' | 'Achieved';
}

export interface SprintData {
  sprint_id: string;
  name: string;
  objective_ref?: string;
  milestone_ref?: string;
  start_date: string;
  end_date: string;
  total_bursts_planned: number;
  total_tasks_planned: number;
  station_allocations?: SprintStationAllocation[];
  retrospective?: {
    what_went_well: string;
    what_to_improve: string;
    action_items: string;
  };
  daily_log: DailyBurndownLog[];
}

export interface DisciplineTracker {
  total_bursts_all_time: number;
  streak_days: number;
  daily_target_bursts: number;
  last_active_date?: string;
}

export interface BurndownTrackerSchema {
  _readme: string[];
  station: string;
  unit: 'bursts' | 'hours' | 'tasks';
  burst_duration_minutes: number;
  sprints: SprintData[];
  focus_discipline_tracker: DisciplineTracker;
  objectives_milestones: {
    reached: Array<{
      id: string;
      title: string;
      parent_objective?: string;
      completed_date: string;
      lss_post_analysis: {
        dmaic_notes: string;
        lessons_learned: string;
        decision: string;
        reward: string;
      };
    }>;
    surrendered: Array<{
      card_id: string;
      title: string;
      date_logged: string;
      status_in_log: string;
      problem_solving: {
        step_1_describe: {
          problem_definition: string;
          is_what?: string;
          is_not_what?: string;
          timeline?: string;
        };
        step_2_identify_causes: {
          category_6m: string;
          potential_causes?: string[];
        };
        step_3_evaluate_facts?: {
          contradiction_check?: string;
        };
        step_4_root_cause: string;
        step_5_corrective_action: {
          action_type?: string;
          countermeasure: string;
          error_proofing?: string;
        };
        step_6_decision: string;
        spawned_card_id?: string;
        lessons_learned: string;
      };
    }>;
  };
}

export interface StationHubLink {
  id: string;
  label: string;
  url: string;
  icon: string;
  tags: string[];
  color?: string;
}

export interface QuickLinksConfig {
  links: StationHubLink[];
}

export interface WebhookConfig {
  enabled: boolean;
  url: string;
  provider: 'zapier' | 'n8n' | 'make' | 'custom';
  notifyOnEventReminder?: boolean;
  notifyOnCardComplete?: boolean;
  notifyEmail?: string;
  lastTriggeredAt?: string;
}

export interface TunnelTargetService {
  id: string;
  label: string;
  port: number;
  enabled: boolean;
  isStationHub?: boolean;
  isRootFallback?: boolean;
  subdirectory?: string;
  description?: string;
}

export interface AllowedHostsConfig {
  allowAll: boolean;
  hosts: string[];
}

export interface TunnelConfig {
  mode: 'persistent' | 'quick';
  token: string;
  vanityName: string;
  basicAuthEnabled: boolean;
  basicAuthUser: string;
  basicAuthPass: string;
  targetServices: TunnelTargetService[];
  autoStartWithStation?: boolean;
  customPort?: number;
  allowedHosts?: string[];
  allowAllHosts?: boolean;
}


export interface TunnelStatus {
  isRunning: boolean;
  pid?: number;
  mode?: 'persistent' | 'quick';
  publicUrl?: string;
  targetPort?: number;
  targetServiceLabel?: string;
  startedAt?: string;
  binaryInstalled: boolean;
  binaryPath?: string;
  version?: string;
  error?: string;
  lastLogs?: string[];
  enabledServices?: { id: string; label: string; port: number; subdirectory?: string; url?: string }[];
  isMultiPort?: boolean;
}


export interface ScriptRunnerInfo {
  type: ScriptRunnerType;
  label: string;
  icon: string;
  defaultExt: string;
}

export type ScriptRunnerType = 'powershell' | 'cmd' | 'python' | 'go' | 'bash' | 'auto';
export type ScriptExecutionMode = 'window' | 'background';
export type ScriptCategory = 'file' | 'command';

export interface CustomScript {
  id: string;
  label: string;
  command: string;
  runner: ScriptRunnerType;
  category?: ScriptCategory;
  icon?: string;
  executionMode?: ScriptExecutionMode;
  cwd?: string;
  description?: string;
  color?: string;
  tags?: string[];
}

export interface CustomScriptsConfig {
  scripts: CustomScript[];
  isExpanded?: boolean;
}

export interface ScriptExecutionResult {
  success: boolean;
  command: string;
  runner: ScriptRunnerType;
  resolvedRunner: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
  mode: ScriptExecutionMode;
  cwd?: string;
  message?: string;
}

export interface NotificationPreferences {
  browserEnabled: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  eventReminder15m: boolean;
  eventReminder5m: boolean;
  activeEventStart: boolean;
  expiringTasks: boolean;
  tasksInReview: boolean;
  taskDoneSuccess: boolean;
  webhookDispatch: boolean;
}

export interface WorkspaceSettings {
  name: string;
  description: string;
  emoji: string;
  color: string;
  badgeBgClass?: string;
  badgeTextClass?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  backgroundOverlayOpacity?: number;
  autoSyncGoogleCalendar?: boolean;
  googleCalendarSyncIntervalMinutes?: number;
  autoSyncIntervalMinutes?: number;
  googleClientId?: string;
  webhook?: WebhookConfig;
  tunnel?: TunnelConfig;
  browserNotificationsEnabled?: boolean;
  notificationSoundEnabled?: boolean;
  notifications?: NotificationPreferences;
}

export interface StationAppState {
  boardTitle: string;
  activeStation: string;
  theme: 'light' | 'dark';
  tasks: CardItem[];
  columns: BoardColumn[];
  categories: string[];
  burndown: BurndownTrackerSchema;
  quickLinks: QuickLinksConfig;
  customScripts?: CustomScriptsConfig;
  workspaceSettings?: WorkspaceSettings;
}

export interface StickySectionsConfig {
  header: boolean;
  stations: boolean;
  links: boolean;
  scripts: boolean;
  pomodoro: boolean;
}

export const DEFAULT_STICKY_SECTIONS: StickySectionsConfig = {
  header: true,
  stations: false,
  links: false,
  scripts: false,
  pomodoro: true,
};

export type TerminalMode = 'auto' | 'window' | 'web';

export interface TerminalSessionInfo {
  id: string;
  title: string;
  runner: ScriptRunnerType;
  status: 'running' | 'exited';
  cwd?: string;
  createdAt: number;
  pid?: number;
  exitCode?: number;
}

export interface TerminalSpawnPayload {
  runner?: ScriptRunnerType;
  command?: string;
  title?: string;
  cwd?: string;
}

// ==========================================
// Card Chat Threads & Agent Notifications
// ==========================================

export interface ThreadMessage {
  id: string;
  cardId: string;
  sender: string; // e.g. "@bonga (Human Lead)", "@architect", "@focus-coach"
  senderType: 'user' | 'agent' | 'system';
  content: string; // Markdown supported
  timestamp: string; // ISO 8601
  mentions?: string[]; // e.g. ["@bonga", "@architect"]
  attachments?: CardAttachment[];
  reactions?: Record<string, string[]>;
}

export interface CardThread {
  cardId: string;
  cardTitle: string;
  messages: ThreadMessage[];
  updatedAt: string;
}

export interface CardThreadsConfig {
  threads: Record<string, CardThread>;
  lastUpdated: string;
}

export interface AgentNotificationItem {
  id: string;
  type: 'mention' | 'assignment' | 'reply' | 'system';
  recipient: string; // e.g. "@bonga", "@architect"
  sender: string; // e.g. "@architect", "Bonga"
  cardId: string;
  cardTitle: string;
  messageId?: string;
  snippet: string;
  timestamp: string;
  read: boolean;
  readAt?: string;
}

export interface AgentNotificationsConfig {
  notifications: AgentNotificationItem[];
  lastUpdated: string;
}



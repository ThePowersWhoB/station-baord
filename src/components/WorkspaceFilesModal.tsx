import React, { useState } from 'react';
import { 
  X, 
  FileText, 
  FileCode, 
  Download, 
  Copy, 
  Check, 
  ExternalLink,
  FolderTree,
  Eye,
  Code,
  Trash2,
  MessageSquare,
  Bell,
} from 'lucide-react';
import { MarkdownContent } from './MarkdownContent';
import { CardItem, GoogleCalendarEvent, BurndownTrackerSchema, QuickLinksConfig, WorkspaceSettings, CustomScript, CardThreadsConfig, AgentNotificationsConfig } from '../types';
import { apiUpdateWorkspaceLauncher, apiCopyWorkspaceShortcut } from '../utils/localWorkspaceStorage';
import { CopyShortcutDropdown } from './CopyShortcutDropdown';

interface WorkspaceFilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: CardItem[];
  events: GoogleCalendarEvent[];
  burndown: BurndownTrackerSchema;
  quickLinks: QuickLinksConfig;
  workspaceSettings: WorkspaceSettings;
  archivedCards?: CardItem[];
  customScripts?: CustomScript[];
  threads?: CardThreadsConfig;
  notifications?: AgentNotificationsConfig;
  onFlushThreads?: () => Promise<void>;
  onFlushNotifications?: () => Promise<void>;
}

type FileTabKey = 
  | 'kanban.md'
  | 'archive.md'
  | 'events.json' 
  | 'sprint.json' 
  | 'quicklinks.json'
  | 'threads.json'
  | 'notifications.json'
  | 'scripts.json'
  | 'webhook.json'
  | 'workspace.json';

export const WorkspaceFilesModal: React.FC<WorkspaceFilesModalProps> = ({
  isOpen,
  onClose,
  tasks,
  events,
  burndown,
  quickLinks,
  workspaceSettings,
  archivedCards = [],
  customScripts = [],
  threads,
  notifications,
  onFlushThreads,
  onFlushNotifications,
}) => {
  const [activeTab, setActiveTab] = useState<FileTabKey>('kanban.md');
  const [viewMode, setViewMode] = useState<'preview' | 'raw'>('preview');
  const [copied, setCopied] = useState(false);
  const [isUpdatingLauncher, setIsUpdatingLauncher] = useState(false);
  const [relinkMsg, setRelinkMsg] = useState<string | null>(null);
  const [isConfirmingFlushFile, setIsConfirmingFlushFile] = useState(false);

  const handleFlushFile = async () => {
    if (activeTab === 'threads.json' && onFlushThreads) {
      await onFlushThreads();
    } else if (activeTab === 'notifications.json' && onFlushNotifications) {
      await onFlushNotifications();
    }
    setIsConfirmingFlushFile(false);
  };

  const handleCopyShortcut = async () => {
    setIsUpdatingLauncher(true);
    setRelinkMsg('Copying...');
    try {
      const res = await apiCopyWorkspaceShortcut();
      if (res.success) {
        setRelinkMsg('✅ Shortcut Copied!');
        setTimeout(() => setRelinkMsg(null), 3000);
      } else {
        setRelinkMsg('❌ ' + (res.message || 'Error'));
        setTimeout(() => setRelinkMsg(null), 3000);
      }
    } catch (e: any) {
      setRelinkMsg('❌ ' + e.message);
      setTimeout(() => setRelinkMsg(null), 3000);
    } finally {
      setIsUpdatingLauncher(false);
    }
  };

  const handleOverwriteLauncher = async () => {
    setIsUpdatingLauncher(true);
    setRelinkMsg('Overwriting...');
    try {
      const res = await apiUpdateWorkspaceLauncher();
      if (res.success) {
        setRelinkMsg('✅ Overwritten!');
        setTimeout(() => setRelinkMsg(null), 3000);
      } else {
        setRelinkMsg('❌ ' + (res.message || 'Error'));
        setTimeout(() => setRelinkMsg(null), 3000);
      }
    } catch (e: any) {
      setRelinkMsg('❌ ' + e.message);
      setTimeout(() => setRelinkMsg(null), 3000);
    } finally {
      setIsUpdatingLauncher(false);
    }
  };

  if (!isOpen) return null;

  // Generate serialized string representation of each file based on live state
  const getFileContent = (tab: FileTabKey): string => {
    switch (tab) {
      case 'kanban.md': {
        const columns = [
          { id: 'about-workspace', name: 'About Workspace', icon: '💡' },
          { id: 'workspace-tools', name: 'Workspace Tools', icon: '💼' },
          { id: 'smart-objective', name: 'SMART Objective', icon: '🧭' },
          { id: 'milestones', name: 'Milestones', icon: '📍' },
          { id: 'backlog', name: 'Backlog', icon: '📋' },
          { id: 'sprint', name: 'Sprint', icon: '🗓️' },
          { id: 'routines', name: 'Routines', icon: '📥' },
          { id: 'to-do', name: 'To Do', icon: '📝' },
          { id: 'on-hold', name: 'On Hold', icon: '📁' },
          { id: 'in-progress', name: 'In Progress', icon: '🚀' },
          { id: 'under-review', name: 'Under Review', icon: '🔍' },
          { id: 'done', name: 'Done', icon: '✅' },
          { id: 'cancelled', name: 'Cancelled', icon: '🗑️' },
          { id: 'reached-objectives-milestones', name: 'Reached O/M', icon: '🏆' },
          { id: 'surrendered-milestones-objectives', name: 'Surrendered O/M', icon: '🏴' },
          { id: 'report', name: 'O/M Reports', icon: '🧑‍🎓' },
        ];
        let md = `# ${workspaceSettings.name}\n\n`;
        md += `<!-- Config: Last Task ID: ${tasks.length} -->\n`;
        md += `<!-- Format: v2 -->\n\n`;
        md += `## ⚙️ Configuration\n\n`;
        md += `**Columns**: ${columns.map(c => `${c.icon} ${c.name} (${c.id})`).join(' | ')}\n\n`;
        md += `**Categories**: Lifestyle, Career, Mental Wealth, Physical Health, Relationships, Household, Community, SOP, Tools, Routine\n\n`;
        md += `**Users**: @bonga (Human Lead), @architect (System Architecture Agent), @focus-specialist (Focus Bursts Agent), @calendar-agent (Google Cal Sync Agent), @qa-specialist (Review Agent), @alice, @bob\n\n`;
        md += `**Priorities**: 🔴 Critical | 🟠 High | 🟡 Medium | 🟢 Low\n\n`;
        md += `**Tags**: #urgent #routine #habit #health #deepwork #burndown #milestone #career #optimization\n\n`;
        md += `---\n\n## Tasks\n\n`;
        tasks.forEach(t => {
          md += `### ${t.id} | ${t.title}\n`;
          md += `**Status**: ${t.status}\n`;
          md += `**Type**: ${t.type || 'task'}\n`;
          md += `**Station**: ${t.station || '1.0 Lifestyle & Career'}\n`;
          if (t.bursts !== undefined) {
            md += `**Bursts**: ${t.bursts} | **BurstsSpent**: ${t.burstsSpent || 0}\n`;
          }
          if (t.startTime && t.endTime) {
            md += `**Time**: ${t.startTime} - ${t.endTime}`;
            if (t.recurrence) md += ` | **Recurrence**: ${t.recurrence}`;
            md += `\n`;
          }
          if (t.priority) md += `**Priority**: ${t.priority}`;
          if (t.category) md += ` | **Category**: ${t.category}`;
          if (t.priority || t.category) md += `\n`;
          if (t.due) md += `**Due**: ${t.due}\n`;
          if (t.assignee) md += `**Assigned**: ${t.assignee}\n`;
          if (t.tags && t.tags.length > 0) md += `**Tags**: ${t.tags.join(' ')}\n`;
          if (t.description) md += `\n${t.description}\n`;
          if (t.subtasks && t.subtasks.length > 0) {
            md += `\n**Subtasks**:\n${t.subtasks.map(s => `- [${s.completed ? 'x' : ' '}] ${s.text || (s as any).title || ''}`).join('\n')}\n`;
          }
          md += `\n`;
        });
        return md;
      }

      case 'archive.md': {
        const cardBlocks = archivedCards.map(card => {
          const tags = card.tags?.length ? `\n**Tags**: ${card.tags.map((t: string) => `#${t}`).join(' ')}` : '';
          const archivedAt = (card as any).archivedAt ? `\n**Archived**: ${(card as any).archivedAt}` : '';
          const notes = card.notes ? `\n\n${card.notes}` : '';
          return `### ${card.id} | ${card.title}\n**Status**: ${card.status} **Type**: ${card.type || 'task'} **Station**: ${card.station || ''} **Bursts**: ${card.bursts || 0} | **BurstsSpent**: ${card.burstsSpent || 0} **Priority**: ${card.priority || 'Medium'}${tags}${archivedAt}${notes}`;
        }).join('\n\n');
        return `# ${workspaceSettings.name} — Archive\n<!-- Format: v2 -->\n\n> Archived tasks from Station Hub\n> Format: v2\n\n## ✅ Archives\n\n${cardBlocks || '_No archived items._'}\n`;
      }

      case 'events.json':
        return JSON.stringify(events, null, 2);

      case 'sprint.json':
        return JSON.stringify(burndown, null, 2);

      case 'quicklinks.json':
        return JSON.stringify(quickLinks, null, 2);

      case 'threads.json':
        return JSON.stringify(threads || { threads: {}, lastUpdated: new Date().toISOString() }, null, 2);

      case 'notifications.json':
        return JSON.stringify(notifications || { notifications: [], lastUpdated: new Date().toISOString() }, null, 2);

      case 'scripts.json':
        return JSON.stringify(customScripts, null, 2);

      case 'webhook.json':
        return JSON.stringify(workspaceSettings.webhook || { enabled: false, url: '', provider: 'n8n' }, null, 2);

      case 'workspace.json':
        return JSON.stringify({
          name: workspaceSettings.name,
          description: workspaceSettings.description,
          emoji: workspaceSettings.emoji,
          color: workspaceSettings.color,
          badgeBgClass: workspaceSettings.badgeBgClass,
          webhook: workspaceSettings.webhook
        }, null, 2);
    }
  };

  const currentContent = getFileContent(activeTab);

  const handleCopy = () => {
    navigator.clipboard.writeText(currentContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([currentContent], { 
      type: activeTab.endsWith('.json') 
        ? 'application/json' 
        : activeTab.endsWith('.md') 
          ? 'text/markdown' 
          : 'text/plain' 
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeTab;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#202020] rounded-2xl max-w-4xl w-full h-[85vh] flex flex-col border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FolderTree className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                Workspace Data Files
              </h2>
              <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                Inspect, copy, or download workspace Markdown and JSON datasets.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Files Navigation Tabs */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] gap-2 shrink-0 relative z-30">
          <div className="flex items-center gap-1 overflow-x-auto py-0.5 min-w-0">
            <button
              onClick={() => { setActiveTab('kanban.md'); setViewMode('preview'); }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'kanban.md'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-purple-400" />
              <span>kanban.md</span>
            </button>

            <button
              onClick={() => { setActiveTab('archive.md'); setViewMode('preview'); }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'archive.md'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-purple-400" />
              <span>archive.md</span>
            </button>

            <button
              onClick={() => setActiveTab('events.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'events.json'
                  ? 'bg-white dark:bg-[#252525] text-amber-600 dark:text-amber-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-amber-500" />
              <span>events.json</span>
            </button>

            <button
              onClick={() => setActiveTab('sprint.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'sprint.json'
                  ? 'bg-white dark:bg-[#252525] text-purple-600 dark:text-purple-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-purple-500" />
              <span>sprint.json</span>
            </button>

            <button
              onClick={() => setActiveTab('quicklinks.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'quicklinks.json'
                  ? 'bg-white dark:bg-[#252525] text-cyan-600 dark:text-cyan-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-cyan-500" />
              <span>quicklinks.json</span>
            </button>

            <button
              onClick={() => setActiveTab('threads.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'threads.json'
                  ? 'bg-white dark:bg-[#252525] text-indigo-600 dark:text-indigo-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
              <span>threads.json</span>
            </button>

            <button
              onClick={() => setActiveTab('notifications.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'notifications.json'
                  ? 'bg-white dark:bg-[#252525] text-rose-600 dark:text-rose-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-rose-500" />
              <span>notifications.json</span>
            </button>

            <button
              onClick={() => setActiveTab('scripts.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'scripts.json'
                  ? 'bg-white dark:bg-[#252525] text-emerald-600 dark:text-emerald-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-emerald-500" />
              <span>scripts.json</span>
            </button>

            <button
              onClick={() => setActiveTab('webhook.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'webhook.json'
                  ? 'bg-white dark:bg-[#252525] text-rose-600 dark:text-rose-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-rose-500" />
              <span>webhook.json</span>
            </button>

            <button
              onClick={() => setActiveTab('workspace.json')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === 'workspace.json'
                  ? 'bg-white dark:bg-[#252525] text-blue-600 dark:text-blue-400 shadow-xs border border-[#e3e2e0] dark:border-[#333]'
                  : 'text-[#787774] hover:text-inherit'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-blue-500" />
              <span>workspace.json</span>
            </button>
          </div>

          {/* Action Toolbar for current file */}
          <div className="flex items-center gap-1.5 shrink-0 relative z-40">
            {activeTab.endsWith('.md') && (
              <div className="flex border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg overflow-hidden bg-white dark:bg-[#202020] p-0.5">
                <button
                  onClick={() => setViewMode('preview')}
                  className={`px-2 py-0.5 text-[11px] rounded flex items-center gap-1 ${
                    viewMode === 'preview' ? 'bg-blue-600 text-white font-medium' : 'text-[#787774]'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>Preview</span>
                </button>
                <button
                  onClick={() => setViewMode('raw')}
                  className={`px-2 py-0.5 text-[11px] rounded flex items-center gap-1 ${
                    viewMode === 'raw' ? 'bg-blue-600 text-white font-medium' : 'text-[#787774]'
                  }`}
                >
                  <Code className="w-3 h-3" />
                  <span>Raw MD</span>
                </button>
              </div>
            )}

            {(activeTab === 'threads.json' || activeTab === 'notifications.json') && (
              isConfirmingFlushFile ? (
                <div className="flex items-center gap-1 bg-red-50 dark:bg-red-950/60 p-0.5 rounded-lg border border-red-200 dark:border-red-900">
                  <span className="text-[10px] text-red-600 dark:text-red-400 font-semibold px-1">Flush {activeTab}?</span>
                  <button
                    onClick={handleFlushFile}
                    className="px-2 py-0.5 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-bold cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    onClick={() => setIsConfirmingFlushFile(false)}
                    className="px-1.5 py-0.5 text-neutral-500 hover:text-neutral-800 dark:hover:text-white text-[10px] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsConfirmingFlushFile(true)}
                  className="px-2.5 py-1 text-xs border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60 font-semibold rounded-lg flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                  title={`Flush all records from ${activeTab}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Flush {activeTab.replace('.json', '')}</span>
                </button>
              )
            )}

            <button
              onClick={handleCopy}
              className="px-2.5 py-1 text-xs border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg hover:bg-white dark:hover:bg-[#252525] flex items-center gap-1 text-[#787774] hover:text-inherit transition-colors"
              title="Copy file contents to clipboard"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <CopyShortcutDropdown variant="modal" />

            <button
              onClick={handleDownload}
              className="px-2.5 py-1 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg flex items-center gap-1 shadow-xs transition-colors"
              title={`Download ${activeTab} to disk`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download {activeTab}</span>
            </button>
          </div>
        </div>

        {/* Content Viewer Body */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#fafafa] dark:bg-[#151515] font-mono text-xs">
          {activeTab.endsWith('.md') && viewMode === 'preview' ? (
            <div className="bg-white dark:bg-[#1e1e1e] p-6 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xs font-sans text-xs leading-relaxed max-w-3xl mx-auto space-y-4">
              <MarkdownContent content={currentContent} />
            </div>
          ) : (
            <pre className="p-4 bg-white dark:bg-[#1e1e1e] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#37352f] dark:text-[#d4d4d4] overflow-x-auto text-[11.5px] leading-relaxed shadow-2xs selection:bg-blue-500/20">
              <code>{currentContent}</code>
            </pre>
          )}
        </div>

        {/* Footer Info */}
        <div className="px-5 py-2.5 border-t border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] flex items-center justify-between text-[11px] text-[#787774] shrink-0">
          <div className="flex items-center gap-2">
            <span>Location: <code className="font-mono bg-gray-100 dark:bg-[#282828] px-1 py-0.5 rounded text-[10px]">.tasks/{activeTab}</code></span>
            <span>•</span>
            <span>Shortcut: <code className="font-mono bg-gray-100 dark:bg-[#282828] px-1 py-0.5 rounded text-[10px]">open-station.lnk</code> starts Station Hub targeting this workspace</span>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] hover:bg-gray-100 dark:hover:bg-[#303030]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

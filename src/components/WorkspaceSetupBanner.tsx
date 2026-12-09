import React, { useState } from 'react';
import { 
  FolderPlus, 
  FolderCheck, 
  FileText, 
  Terminal, 
  Sparkles, 
  RefreshCw, 
  Bot, 
  ArrowRight,
  ShieldCheck,
  Copy
} from 'lucide-react';
import { 
  WorkspaceInfo, 
  apiCopyTasksStarterFiles, 
  apiCopyWorkspaceShortcut, 
  apiCopyAgentFiles, 
  apiOpenShell, 
  apiGetWorkspaceInfo,
  ScriptRunnerType
} from '../utils/localWorkspaceStorage';
import { CopyShortcutDropdown } from './CopyShortcutDropdown';

interface WorkspaceSetupBannerProps {
  workspacePath: string;
  workspaceInfo: WorkspaceInfo | null;
  onRefresh: () => Promise<void>;
  onDismiss?: () => void;
}

export const WorkspaceSetupBanner: React.FC<WorkspaceSetupBannerProps> = ({
  workspacePath,
  workspaceInfo,
  onRefresh,
  onDismiss,
}) => {
  const [localInfo, setLocalInfo] = useState<WorkspaceInfo | null>(workspaceInfo);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCopyingTasks, setIsCopyingTasks] = useState(false);
  const [copyTasksStatus, setCopyTasksStatus] = useState<string | null>(null);
  const [isCopyingShortcut, setIsCopyingShortcut] = useState(false);
  const [copyShortcutStatus, setCopyShortcutStatus] = useState<string | null>(null);
  const [isCopyingAgents, setIsCopyingAgents] = useState(false);
  const [copyAgentsStatus, setCopyAgentsStatus] = useState<string | null>(null);
  const [terminalStatus, setTerminalStatus] = useState<string | null>(null);

  const currentInfo = localInfo || workspaceInfo;
  const detected = currentInfo?.detected;
  const isConfigured = Boolean(currentInfo?.isConfigured);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const info = await apiGetWorkspaceInfo();
      if (info) {
        setLocalInfo(info);
      }
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCopyTasks = async () => {
    setIsCopyingTasks(true);
    setCopyTasksStatus('Copying...');
    try {
      const res = await apiCopyTasksStarterFiles(workspacePath);
      if (res.success) {
        setCopyTasksStatus('✅ .tasks Seeded!');
        await handleRefresh();
        setTimeout(() => setCopyTasksStatus(null), 3500);
      } else {
        setCopyTasksStatus('❌ ' + (res.message || 'Error'));
        setTimeout(() => setCopyTasksStatus(null), 3500);
      }
    } catch {
      setCopyTasksStatus('❌ Error copying files');
      setTimeout(() => setCopyTasksStatus(null), 3500);
    } finally {
      setIsCopyingTasks(false);
    }
  };

  const handleCopyShortcut = async () => {
    setIsCopyingShortcut(true);
    setCopyShortcutStatus('Copying...');
    try {
      const res = await apiCopyWorkspaceShortcut(workspacePath);
      if (res.success) {
        setCopyShortcutStatus('✅ Shortcut Added!');
        await handleRefresh();
        setTimeout(() => setCopyShortcutStatus(null), 3000);
      } else {
        setCopyShortcutStatus('❌ ' + (res.message || 'Error'));
        setTimeout(() => setCopyShortcutStatus(null), 3000);
      }
    } catch {
      setCopyShortcutStatus('❌ Error');
      setTimeout(() => setCopyShortcutStatus(null), 3000);
    } finally {
      setIsCopyingShortcut(false);
    }
  };

  const handleCopyAgents = async () => {
    setIsCopyingAgents(true);
    setCopyAgentsStatus('Copying...');
    try {
      const res = await apiCopyAgentFiles(workspacePath, true);
      if (res.success) {
        setCopyAgentsStatus('✅ Workflows Copied!');
        await handleRefresh();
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

  const handleOpenShellWithCommand = async (command: string, runner: ScriptRunnerType = 'powershell') => {
    try {
      if (navigator.clipboard && command) {
        await navigator.clipboard.writeText(command);
      }
      await apiOpenShell(runner, workspacePath);
      setTerminalStatus(command ? `📋 Copied '${command}' to clipboard & opened ${runner.toUpperCase()}!` : `💻 Opened ${runner.toUpperCase()}!`);
      setTimeout(() => setTerminalStatus(null), 4000);
    } catch {
      setTerminalStatus('❌ Could not launch shell');
      setTimeout(() => setTerminalStatus(null), 3000);
    }
  };

  return (
    <div className="bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl shadow-xs overflow-hidden mb-4 transition-all">
      {/* Top Banner Header */}
      <div className="p-4 sm:p-5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-gradient-to-r from-blue-50/50 via-white to-indigo-50/30 dark:from-blue-950/20 dark:via-[#202020] dark:to-indigo-950/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg shrink-0 mt-0.5">
            {isConfigured ? <FolderCheck className="w-5 h-5" /> : <FolderPlus className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                {isConfigured ? 'Workspace Configured & Connected' : 'Workspace Connected — Setup .tasks Folder'}
              </h3>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                isConfigured 
                  ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-300/40' 
                  : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-300/40'
              }`}>
                {isConfigured ? 'Ready to Use' : 'Action Required'}
              </span>
            </div>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-1 break-all">
              Root: <span className="font-mono text-[11px] text-[#37352f] dark:text-[#d4d4d4] bg-[#f1f1ef] dark:bg-[#2b2b2b] px-1.5 py-0.5 rounded">{workspacePath}</span>
            </p>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-1">
              Station Hub safely inspects your workspace without auto-mutating or deleting files. Use the buttons below to copy starter files or run terminal commands yourself.
            </p>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap self-start md:self-center">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#787774] hover:text-[#37352f] dark:text-[#9b9a97] dark:hover:text-[#e6e6e5] bg-[#f1f1ef] dark:bg-[#2b2b2b] hover:bg-[#e3e2e0] dark:hover:bg-[#383838] rounded-lg transition-colors"
            title="Re-inspect workspace files on disk"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh Check
          </button>

          {isConfigured && onDismiss && (
            <button
              onClick={onDismiss}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              Open Kanban Board
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Terminal Command Status Notification Toast */}
      {terminalStatus && (
        <div className="px-5 py-2.5 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-800/40 text-blue-700 dark:text-blue-300 text-xs font-medium flex items-center gap-2 animate-in fade-in duration-200">
          <Terminal className="w-4 h-4 shrink-0 text-blue-500" />
          <span>{terminalStatus}</span>
        </div>
      )}

      {/* Main Checklist & Action Panels */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Column: .tasks Folder & Starter Files */}
        <div className="bg-[#fbfbfa] dark:bg-[#1c1c1c] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                  .tasks/ Data Files
                </h4>
              </div>
              <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                Stores tasks, routines & sprints
              </span>
            </div>

            <p className="text-xs text-[#37352f] dark:text-[#d4d4d4] mb-3 leading-relaxed">
              Station Hub reads its Kanban board from <span className="font-mono font-medium">.tasks/kanban.md</span>. Click below to copy clean starter templates, or run <span className="font-mono bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-1 py-0.5 rounded">mkdir .tasks</span> manually in your shell.
            </p>

            {/* .tasks Checklist */}
            <div className="space-y-1.5 mb-4">
              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.tasksDir ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/ folder</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.tasksDir ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.tasksDir ? 'Detected' : 'Missing'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.kanban ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/kanban.md</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.kanban ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.kanban ? 'Detected' : 'Missing'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.archive ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/archive.md</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.archive ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.archive ? 'Detected' : 'Optional'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.sprint ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/sprint.json</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.sprint ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.sprint ? 'Detected' : 'Optional'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.events ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/events.json</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.events ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.events ? 'Detected' : 'Optional'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.quicklinks ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/quicklinks.json</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.quicklinks ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.quicklinks ? 'Detected' : 'Optional'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.scripts ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/scripts.json</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.scripts ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.scripts ? 'Detected' : 'Optional'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.workspaceJson ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/workspace.json</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.workspaceJson ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.workspaceJson ? 'Detected' : 'Optional'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.tunnel ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">.tasks/tunnel.json</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.tunnel ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.tunnel ? 'Detected' : 'Optional'}
                </span>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e3e2e0]/60 dark:border-[#2e2e2e]">
            <button
              onClick={handleCopyTasks}
              disabled={isCopyingTasks}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-all shadow-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {copyTasksStatus || (isCopyingTasks ? 'Copying Files...' : 'Copy .tasks Starter Files')}
            </button>

            <button
              onClick={() => handleOpenShellWithCommand('mkdir .tasks; echo "Created .tasks"')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#383838] hover:bg-[#f1f1ef] dark:hover:bg-[#303030] rounded-lg transition-colors cursor-pointer"
              title="Copy 'mkdir .tasks' to clipboard and open PowerShell at workspace root"
            >
              <Terminal className="w-3.5 h-3.5 text-blue-500" />
              <span>Shell mkdir .tasks</span>
            </button>
          </div>
        </div>

        {/* Right Column: Root Files & Agents Integration */}
        <div className="bg-[#fbfbfa] dark:bg-[#1c1c1c] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                  Root Launchers & AI Workflows
                </h4>
              </div>
              <span className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                Safe non-destructive shortcuts
              </span>
            </div>

            <p className="text-xs text-[#37352f] dark:text-[#d4d4d4] mb-3 leading-relaxed">
              Launchers let you double-click from Windows Explorer to open Station Hub directly to this workspace. AI workflow files teach Antigravity and Cursor how to update cards without conflicts.
            </p>

            {/* Root Checklist */}
            <div className="space-y-1.5 mb-4">
              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.openStationLnk ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">open-station.lnk</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.openStationLnk ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.openStationLnk ? 'Detected' : 'Missing'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.agentsMd ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">AGENTS.md</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.agentsMd ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.agentsMd ? 'Detected' : 'Missing'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-white dark:bg-[#252525] border border-[#e3e2e0]/60 dark:border-[#333]">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${detected?.aiWorkflowMd ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  <span className="font-mono text-[11px] text-[#37352f] dark:text-[#e6e6e5]">AI_WORKFLOW.md</span>
                </div>
                <span className={`text-[11px] font-medium ${detected?.aiWorkflowMd ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#787774] dark:text-[#9b9a97]'}`}>
                  {detected?.aiWorkflowMd ? 'Detected' : 'Missing'}
                </span>
              </div>


            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e3e2e0]/60 dark:border-[#2e2e2e]">
            <CopyShortcutDropdown
              workspacePath={workspacePath}
              variant="compact"
              onSuccess={handleRefresh}
            />

            <button
              onClick={handleCopyAgents}
              disabled={isCopyingAgents}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#383838] hover:bg-[#f1f1ef] dark:hover:bg-[#303030] rounded-lg transition-colors cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 text-indigo-500" />
              {copyAgentsStatus || 'Copy AGENTS & Workflows'}
            </button>

            <button
              onClick={() => handleOpenShellWithCommand('', 'powershell')}
              className="p-2 text-[#37352f] dark:text-[#e6e6e5] bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#383838] hover:bg-[#f1f1ef] dark:hover:bg-[#303030] rounded-lg transition-colors cursor-pointer"
              title="Open PowerShell terminal at workspace root"
            >
              <Terminal className="w-4 h-4 text-purple-500" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { 
  X, 
  FileText, 
  Download, 
  Copy, 
  Check, 
  Save, 
  RefreshCw, 
  Bot, 
  UserCheck, 
  Sparkles, 
  AlertCircle, 
  Code2, 
  Eye
} from 'lucide-react';
import { CardItem, BoardColumn } from '../types';
import { generateKanbanMarkdown, parseKanbanMarkdown, downloadTextFile } from '../utils/fileSync';

interface KanbanMarkdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: CardItem[];
  columns: BoardColumn[];
  boardTitle: string;
  onSyncTasksFromMarkdown: (newTasks: CardItem[]) => void;
}

export const KanbanMarkdownModal: React.FC<KanbanMarkdownModalProps> = ({
  isOpen,
  onClose,
  tasks,
  columns,
  boardTitle,
  onSyncTasksFromMarkdown,
}) => {
  const [activeTab, setActiveTab] = useState<'kanban' | 'archive'>('kanban');
  const [markdownContent, setMarkdownContent] = useState('');
  const [archiveContent, setArchiveContent] = useState('');
  const [copied, setCopied] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Generate initial markdown from board state whenever modal opens
  useEffect(() => {
    if (isOpen) {
      const initialMd = generateKanbanMarkdown(
        boardTitle,
        columns,
        tasks,
        ['Lifestyle', 'Career', 'Mental Wealth', 'Physical Health', 'Relationships', 'Household', 'Community', 'SOP', 'Tools', 'Routine']
      );
      setMarkdownContent(initialMd);

      const sampleArchive = `# Task Archive\n\n> Archived tasks from ${boardTitle}\n> Format: v2\n\n## ✅ Archives\n\n### TASK-000 | Baseline Station Blueprint & Infrastructure Architecture\n**Status**: done\n**Type**: task\n**Station**: 1.0 Lifestyle & Career\n**Bursts**: 3 | **BurstsSpent**: 3\n**Priority**: High | **Category**: System\n**Assigned**: @architect (System Architecture Agent)\n**Tags**: #archive #initialization\n\nInitial sprint zero setup, directory scaffold, and markdown schema specification.\n`;
      setArchiveContent(sampleArchive);

      setSyncSuccess(null);
      setErrorMsg(null);
    }
  }, [isOpen, boardTitle, columns, tasks]);

  if (!isOpen) return null;

  const currentContent = activeTab === 'kanban' ? markdownContent : archiveContent;
  const setCurrentContent = activeTab === 'kanban' ? setMarkdownContent : setArchiveContent;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    const filename = activeTab === 'kanban' ? 'kanban.md' : 'archive.md';
    downloadTextFile(filename, currentContent, 'text/markdown');
  };

  const handleSyncToBoard = () => {
    try {
      setErrorMsg(null);
      const parsedTasks = parseKanbanMarkdown(markdownContent);
      if (parsedTasks.length === 0) {
        setErrorMsg('No tasks found in markdown. Please ensure tasks use the "### TASK-XXX | Title" format.');
        return;
      }

      onSyncTasksFromMarkdown(parsedTasks);
      setSyncSuccess(`Successfully synced ${parsedTasks.length} task cards from kanban.md directly into the Kanban Board!`);
      setTimeout(() => setSyncSuccess(null), 4000);
    } catch (err: any) {
      setErrorMsg(`Failed to parse markdown: ${err?.message || String(err)}`);
    }
  };

  const handleResetToCurrentBoard = () => {
    const freshMd = generateKanbanMarkdown(
      boardTitle,
      columns,
      tasks,
      ['Lifestyle', 'Career', 'Mental Wealth', 'Physical Health', 'Relationships', 'Household', 'Community', 'SOP', 'Tools', 'Routine']
    );
    setMarkdownContent(freshMd);
    setSyncSuccess('Reset markdown to current live board tasks.');
    setTimeout(() => setSyncSuccess(null), 2500);
  };

  // Extract task count from current markdown
  const detectedTaskCount = (markdownContent.match(/^###\s+TASK-\d+/gm) || []).length;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1f1f1f] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between bg-[#fafaf9] dark:bg-[#181818]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#37352f] dark:text-[#e6e6e5]">
                  Local Workspace Markdown File (kanban.md)
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
                  v2 Format
                </span>
              </div>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                Human and AI Agent collaborative single source of truth for the local workspace.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#787774] hover:bg-[#eae9e6] dark:hover:bg-[#2c2c2c] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector & Agent Callout */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('kanban')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'kanban'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-[#787774] hover:bg-[#efedea] dark:hover:bg-[#282828]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>kanban.md ({detectedTaskCount} Tasks)</span>
            </button>

            <button
              onClick={() => setActiveTab('archive')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'archive'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-[#787774] hover:bg-[#efedea] dark:hover:bg-[#282828]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>archive.md</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#787774] dark:text-[#9b9a97] font-mono">
              {currentContent.length} chars • {currentContent.split('\n').length} lines
            </span>
          </div>
        </div>

        {/* Informational Banner on Agentic Architecture */}
        <div className="px-4 sm:px-5 py-2.5 bg-blue-50/70 dark:bg-blue-950/20 border-b border-blue-100 dark:border-blue-900/40 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
          <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong>Agentic & Human Workspace Integration:</strong> Humans and autonomous agent specialists assign tasks by name (e.g. <code>@bonga (Human Lead)</code>, <code>@architect (System Specialist)</code>, <code>@focus-specialist (Routine Agent)</code>). Edit tasks, subtasks, or estimates below and click <strong>Sync Markdown to Board</strong> to push changes directly into the live board!
          </div>
        </div>

        {/* Success / Error Alerts */}
        {syncSuccess && (
          <div className="mx-4 sm:mx-5 mt-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{syncSuccess}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mx-4 sm:mx-5 mt-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Live Markdown Textarea */}
        <div className="flex-1 p-4 sm:p-5 overflow-hidden flex flex-col min-h-[350px]">
          <div className="flex-1 border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl overflow-hidden flex flex-col bg-[#1e1e1e] text-[#d4d4d4]">
            <div className="bg-[#2d2d2d] px-3 py-1.5 border-b border-[#3e3e3e] flex items-center justify-between text-xs text-[#9b9a97]">
              <span className="font-mono text-[11px] flex items-center gap-1.5 text-purple-300">
                <FileText className="w-3 h-3" />
                {activeTab === 'kanban' ? '/kanban.md' : '/archive.md'}
              </span>
              <span>Edit raw Markdown or copy/paste from external agent sessions</span>
            </div>
            <textarea
              value={currentContent}
              onChange={e => setCurrentContent(e.target.value)}
              spellCheck={false}
              className="flex-1 p-3 bg-[#1e1e1e] text-[#d4d4d4] font-mono text-xs leading-relaxed resize-none focus:outline-none focus:ring-1 focus:ring-purple-500 overflow-y-auto"
              placeholder="# Kanban Board..."
            />
          </div>
        </div>

        {/* Action Footer */}
        <div className="p-4 sm:p-5 border-t border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fafaf9] dark:bg-[#181818] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={handleResetToCurrentBoard}
              className="px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-[#eae9e6] dark:hover:bg-[#2a2a2a] text-xs text-[#787774] dark:text-[#9b9a97] flex items-center gap-1.5 transition-colors"
              title="Discard edits and reload current cards from board"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate from Live Board</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-[#eae9e6] dark:hover:bg-[#2a2a2a] text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#787774]" />}
              <span>{copied ? 'Copied!' : 'Copy Markdown'}</span>
            </button>

            <button
              onClick={handleDownload}
              className="px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-[#eae9e6] dark:hover:bg-[#2a2a2a] text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#787774]" />
              <span>Download .{activeTab === 'kanban' ? 'md' : 'md'}</span>
            </button>

            {activeTab === 'kanban' && (
              <button
                onClick={handleSyncToBoard}
                className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                title="Parse edited markdown and update live board cards immediately"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Sync Markdown to Board</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

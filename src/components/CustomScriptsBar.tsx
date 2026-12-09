import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  Play,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  X,
  Check,
  Code2,
  ExternalLink,
  Copy,
  AlertCircle,
  Clock,
  Sparkles,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  CustomScript,
  ScriptExecutionResult,
  ScriptRunnerType,
  ScriptExecutionMode,
  ScriptCategory,
  TerminalMode,
  TerminalSessionInfo,
} from '../types';
import {
  apiOpenShell,
  apiSaveCustomScripts,
  apiGetTunnelStatus,
  apiSpawnTerminalSession,
} from '../utils/localWorkspaceStorage';

interface CustomScriptsBarProps {
  scripts: CustomScript[];
  onUpdateScripts: (scripts: CustomScript[]) => void;
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
  connectedWorkspacePath?: string | null;
  onOpenWebTerminal?: (session: TerminalSessionInfo) => void;
}


const RUNNER_METAS: Record<ScriptRunnerType, { label: string; badge: string; color: string; icon: string }> = {
  powershell: { label: 'PowerShell', badge: 'PS', color: 'bg-blue-600 text-white', icon: '⚡' },
  cmd: { label: 'CMD / Batch', badge: 'CMD', color: 'bg-neutral-700 text-white', icon: '⚙️' },
  python: { label: 'Python', badge: 'PY', color: 'bg-amber-600 text-white', icon: '🐍' },
  go: { label: 'Go', badge: 'GO', color: 'bg-cyan-600 text-white', icon: '🔷' },
  bash: { label: 'Bash', badge: 'SH', color: 'bg-emerald-600 text-white', icon: '🐧' },
  auto: { label: 'Auto-Detect', badge: 'AUTO', color: 'bg-purple-600 text-white', icon: '🔍' },
};

const SUGGESTED_EMOJIS_COMMANDS = ['💻', '⚡', '🚀', '🌐', '🐙', '🔨', '📦', '🔍', '⚙️', '📊', '🧪', '🔄'];
const SUGGESTED_EMOJIS_FILES = ['📁', '⚡', '🐍', '🔷', '🐧', '📜', '🚀', '⚙️', '🔨', '📦', '🧪', '🛠️'];

/**
 * Categorizes a script into 'file' (runs a script file) or 'command' (direct terminal CLI command)
 */
export function getScriptCategory(script: CustomScript): ScriptCategory {
  if (script.category) return script.category;
  const clean = (script.command || '').replace(/["']/g, '').trim();
  const parts = clean.split(/\s+/);
  const firstToken = parts[0]?.toLowerCase() || '';
  const secondToken = parts[1]?.toLowerCase() || '';

  // 1. Direct file execution ending with known script extensions
  if (
    firstToken.endsWith('.bat') ||
    firstToken.endsWith('.cmd') ||
    firstToken.endsWith('.ps1') ||
    firstToken.endsWith('.py') ||
    firstToken.endsWith('.sh') ||
    firstToken.endsWith('.go')
  ) {
    return 'file';
  }

  // 2. Interpreter followed by script path (e.g. "python station-hub.py", "node scripts/events.mjs")
  if (
    (firstToken === 'python' || firstToken === 'py' || firstToken === 'node' || firstToken === 'bash' || firstToken === 'sh') &&
    (secondToken.endsWith('.py') || secondToken.endsWith('.js') || secondToken.endsWith('.mjs') || secondToken.endsWith('.sh') || secondToken.endsWith('.ps1') || secondToken.endsWith('.bat'))
  ) {
    return 'file';
  }

  return 'command';
}

/**
 * Reusable Horizontal Scrolling Row for a Script Category Section
 */
interface ScriptSectionRowProps {
  category: ScriptCategory;
  title: string;
  iconBadge: string;
  badgeCount: number;
  subtitle: string;
  scripts: CustomScript[];
  runningScriptId: string | null;
  copiedScriptId?: string | null;
  onRunScript: (script: CustomScript) => void;
  onEditScript: (script: CustomScript) => void;
  onAddClick: () => void;
  addBtnText: string;
  emptyText: string;
}

const ScriptSectionRow: React.FC<ScriptSectionRowProps> = ({
  category,
  title,
  iconBadge,
  badgeCount,
  subtitle,
  scripts,
  runningScriptId,
  copiedScriptId,
  onRunScript,
  onEditScript,
  onAddClick,
  addBtnText,
  emptyText,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();

    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    el.addEventListener('scroll', updateScrollState, { passive: true });

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollBy({ left: e.deltaY, behavior: 'auto' });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', updateScrollState);
      el.removeEventListener('wheel', onWheel);
    };
  }, [updateScrollState, scripts]);

  const scroll = (dir: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: dir === 'left' ? -200 : 200, behavior: 'smooth' });
  };

  return (
    <div className="space-y-1">
      {/* Section Sub-header */}
      <div className="flex items-center gap-2 px-1">
        <div className="flex items-center gap-1.5 font-bold text-[11px] text-[#37352f] dark:text-[#e6e6e5]">
          <span className="text-xs">{iconBadge}</span>
          <span>{title}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
            {badgeCount}
          </span>
        </div>
        <span className="hidden sm:inline text-[10px] text-[#787774] dark:text-[#9b9a97]">
          • {subtitle}
        </span>
      </div>

      {/* Horizontal Strip of Script / Command Buttons */}
      <div className="relative flex items-center">
        {canScrollLeft && (
          <button
            onClick={() => scroll('left')}
            className="flex-shrink-0 z-10 flex items-center justify-center w-5 h-5 rounded-full bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-xs text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-all mr-1 cursor-pointer"
            title="Scroll left"
          >
            <ChevronLeft className="w-3 h-3" />
          </button>
        )}

        <div
          ref={scrollRef}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 py-1"
        >
          {scripts.length === 0 ? (
            <div className="w-full py-1.5 px-3 rounded-xl bg-purple-50/30 dark:bg-purple-950/10 border border-dashed border-purple-200/70 dark:border-purple-900/30 text-purple-900/70 dark:text-purple-300/70 flex items-center text-[11px]">
              <span>{emptyText}</span>
            </div>
          ) : (
            scripts.map((script) => {
              const meta = RUNNER_METAS[script.runner || 'auto'];
              const isRunning = runningScriptId === script.id;
              const isCopied = copiedScriptId === script.id;

              return (
                <div
                  key={script.id}
                  className={`group relative inline-flex items-center rounded-xl border bg-white dark:bg-[#1e1e1e] shadow-2xs hover:shadow-xs transition-all overflow-hidden shrink-0 ${
                    isCopied
                      ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'border-[#e3e2e0] dark:border-[#333] hover:border-purple-400 dark:hover:border-purple-600'
                  }`}
                >
                  {/* Main Trigger Action Button */}
                  <button
                    type="button"
                    onClick={() => onRunScript(script)}
                    disabled={isRunning}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] hover:bg-purple-50/60 dark:hover:bg-purple-950/30 transition-colors focus:outline-none cursor-pointer"
                    title={`${script.description || script.command} — Copies command to clipboard and opens ${meta.label} terminal`}
                  >
                    {isRunning ? (
                      <Loader2 className="w-3.5 h-3.5 text-purple-600 animate-spin" />
                    ) : isCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                    ) : (
                      <span className="text-sm select-none">{script.icon || (category === 'command' ? '💻' : '⚡')}</span>
                    )}
                    <span className="max-w-[160px] truncate">
                      {isCopied ? 'Copied & Opened!' : script.label}
                    </span>

                    <span
                      className={`ml-1 px-1 py-0.2 rounded text-[9px] font-mono uppercase font-bold ${
                        isCopied ? 'bg-emerald-600 text-white' : meta.color
                      }`}
                    >
                      {isCopied ? 'COPIED' : meta.badge}
                    </span>

                    <span className="text-[10px] text-[#787774]" title="Copies to clipboard and opens terminal shell">
                      📋
                    </span>
                  </button>

                  {/* Edit Pencil on Hover */}
                  <button
                    type="button"
                    onClick={() => onEditScript(script)}
                    className="opacity-0 group-hover:opacity-100 px-1.5 py-1.5 text-[#787774] hover:text-purple-600 dark:hover:text-purple-400 border-l border-[#e3e2e0] dark:border-[#333] transition-opacity cursor-pointer"
                    title="Edit script configuration"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {canScrollRight && (
          <button
            onClick={() => scroll('right')}
            className="flex-shrink-0 z-10 flex items-center justify-center w-5 h-5 rounded-full bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-xs text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-all ml-1 cursor-pointer"
            title="Scroll right"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};

export const CustomScriptsBar: React.FC<CustomScriptsBarProps> = ({
  scripts,
  onUpdateScripts,
  isExpanded = true,
  onToggleExpanded,
  connectedWorkspacePath,
  onOpenWebTerminal,
}) => {
  const [runningScriptId, setRunningScriptId] = useState<string | null>(null);
  const [copiedScriptId, setCopiedScriptId] = useState<string | null>(null);
  const [shellNotification, setShellNotification] = useState<string | null>(null);
  const [testResultMsg, setTestResultMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ScriptExecutionResult | null>(null);
  const [showResultModal, setShowResultModal] = useState<boolean>(false);
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [editingScript, setEditingScript] = useState<CustomScript | null>(null);

  // Terminal Execution Destination Mode
  const [terminalMode, setTerminalMode] = useState<TerminalMode>(() => {
    try {
      return (localStorage.getItem('station_hub_terminal_mode_v1') as TerminalMode) || 'auto';
    } catch {
      return 'auto';
    }
  });
  const [isTunnelActive, setIsTunnelActive] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const checkTunnel = async () => {
      try {
        const stat = await apiGetTunnelStatus();
        if (isMounted) {
          setIsTunnelActive(Boolean(stat?.isRunning || (stat as any)?.status?.isRunning));
        }
      } catch {}
    };
    checkTunnel();
    const interval = setInterval(checkTunnel, 8000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);


  // Tab filter: 'all' | 'file' | 'command'
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<'all' | 'file' | 'command'>('all');

  // Editor Form State
  const [category, setCategory] = useState<ScriptCategory>('command');
  const [label, setLabel] = useState('');
  const [command, setCommand] = useState('');
  const [runner, setRunner] = useState<ScriptRunnerType>('auto');
  const [icon, setIcon] = useState('⚡');
  const [executionMode, setExecutionMode] = useState<ScriptExecutionMode>('window');
  const [cwd, setCwd] = useState('');
  const [description, setDescription] = useState('');
  const [testRunning, setTestRunning] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);

  // Categorize scripts into script files vs direct commands
  const fileScripts = useMemo(() => scripts.filter(s => getScriptCategory(s) === 'file'), [scripts]);
  const commandScripts = useMemo(() => scripts.filter(s => getScriptCategory(s) === 'command'), [scripts]);

  // Auto-detect runner when user types or pastes file path
  const handleCommandChange = (newCmd: string) => {
    setCommand(newCmd);
    const clean = newCmd.replace(/["']/g, '').trim();
    const firstToken = clean.split(/\s+/)[0];
    const lower = firstToken.toLowerCase();

    if (lower.endsWith('.bat') || lower.endsWith('.cmd')) {
      setRunner('cmd');
      if (icon === '⚡' || icon === '💻') setIcon('⚙️');
    } else if (lower.endsWith('.ps1')) {
      setRunner('powershell');
      if (icon === '⚙️') setIcon('⚡');
    } else if (lower.endsWith('.py')) {
      setRunner('python');
      if (icon === '⚡' || icon === '⚙️' || icon === '💻') setIcon('🐍');
    } else if (lower.endsWith('.go')) {
      setRunner('go');
      if (icon === '⚡' || icon === '⚙️' || icon === '💻') setIcon('🔷');
    } else if (lower.endsWith('.sh')) {
      setRunner('bash');
      if (icon === '⚡' || icon === '⚙️' || icon === '💻') setIcon('🐧');
    }
  };

  const handleOpenEditor = (script?: CustomScript, defaultCategory?: ScriptCategory) => {
    if (script) {
      const cat = getScriptCategory(script);
      setEditingScript(script);
      setCategory(cat);
      setLabel(script.label);
      setCommand(script.command);
      setRunner(script.runner || (cat === 'command' ? 'powershell' : 'auto'));
      setIcon(script.icon || (cat === 'command' ? '💻' : '⚡'));
      setExecutionMode(script.executionMode || (cat === 'command' ? 'window' : 'background'));
      setCwd(script.cwd || '');
      setDescription(script.description || '');
    } else {
      const cat = defaultCategory || (activeCategoryFilter !== 'all' ? activeCategoryFilter : 'command');
      setEditingScript(null);
      setCategory(cat);
      setLabel('');
      setCommand('');
      setRunner(cat === 'command' ? 'powershell' : 'auto');
      setIcon(cat === 'command' ? '💻' : '⚡');
      setExecutionMode(cat === 'command' ? 'window' : 'background');
      setCwd('');
      setDescription('');
    }
    setIsEditorOpen(true);
  };

  const handleSaveScript = async () => {
    if (!label.trim() || !command.trim()) return;

    const newScript: CustomScript = {
      id: editingScript?.id || `script-${Date.now()}`,
      label: label.trim(),
      command: command.trim(),
      runner,
      category,
      icon: icon.trim() || (category === 'command' ? '💻' : '⚡'),
      executionMode,
      cwd: cwd.trim() || undefined,
      description: description.trim() || undefined,
    };

    let updatedList: CustomScript[];
    if (editingScript) {
      updatedList = scripts.map(s => (s.id === editingScript.id ? newScript : s));
    } else {
      updatedList = [...scripts, newScript];
    }

    onUpdateScripts(updatedList);
    await apiSaveCustomScripts(updatedList);
    setIsEditorOpen(false);
  };

  const handleDeleteScript = async (id: string) => {
    const updatedList = scripts.filter(s => s.id !== id);
    onUpdateScripts(updatedList);
    await apiSaveCustomScripts(updatedList);
    setIsEditorOpen(false);
  };

  const isRemoteClient = typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
  const shouldUseWebTerminal = terminalMode === 'web' || (terminalMode === 'auto' && (isTunnelActive || isRemoteClient));

  const handleRunScript = async (script: CustomScript) => {
    setRunningScriptId(script.id);
    try {
      if (navigator.clipboard) {
        try { await navigator.clipboard.writeText(script.command); } catch {}
      }
      setCopiedScriptId(script.id);

      if (shouldUseWebTerminal && onOpenWebTerminal) {
        const runnerLabel = RUNNER_METAS[script.runner || 'powershell']?.label || 'terminal';
        setShellNotification(`⚡ Opening Web Terminal for "${script.label}"...`);
        const res = await apiSpawnTerminalSession({
          runner: script.runner,
          command: script.command,
          title: script.label,
          cwd: script.cwd
        });
        if (res.success && res.session) {
          onOpenWebTerminal(res.session);
          setShellNotification(`📋 Copied command & opened in Web Terminal!`);
        } else {
          // Fallback to local shell if spawn failed
          await apiOpenShell(script.runner, script.cwd);
          setShellNotification(`📋 Copied "${script.command}" & opened ${runnerLabel}!`);
        }
      } else {
        const runnerLabel = RUNNER_METAS[script.runner || 'powershell']?.label || 'terminal';
        setShellNotification(`📋 Copied "${script.command}" to clipboard & opened ${runnerLabel}!`);
        await apiOpenShell(script.runner, script.cwd);
      }
      setTimeout(() => setCopiedScriptId(null), 3000);
      setTimeout(() => setShellNotification(null), 4500);
    } catch (err: any) {
      console.warn('Could not copy command or open shell:', err);
    } finally {
      setRunningScriptId(null);
    }
  };


  const handleTestRunInEditor = async () => {
    if (!command.trim()) return;
    setTestRunning(true);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(command.trim());
      }
      await apiOpenShell(runner, cwd.trim() || undefined);
      const runnerLabel = RUNNER_METAS[runner]?.label || 'terminal';
      setTestResultMsg(`✅ Command copied to clipboard & ${runnerLabel} opened!`);
      setTimeout(() => setTestResultMsg(null), 3500);
    } catch (err: any) {
      alert('Test failed: ' + err.message);
    } finally {
      setTestRunning(false);
    }
  };

  const copyResultOutput = () => {
    if (!lastResult) return;
    const text = `=== Command: ${lastResult.command} ===\nExit Code: ${lastResult.exitCode} (${lastResult.durationMs}ms)\n\nSTDOUT:\n${lastResult.stdout}\n\nSTDERR:\n${lastResult.stderr}`;
    navigator.clipboard.writeText(text);
    setCopiedOutput(true);
    setTimeout(() => setCopiedOutput(false), 2000);
  };

  return (
    <div className="w-full text-xs font-sans">
      {/* 1. Bar Header & Controls */}
      <div className="flex items-center justify-between gap-2 py-0.5 flex-wrap">
        <div className="flex items-center gap-3">
          {/* Collapse Toggle */}
          <button
            type="button"
            onClick={onToggleExpanded}
            className="flex items-center gap-1.5 text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] hover:opacity-80 transition-opacity focus:outline-none group cursor-pointer shrink-0"
            title={isExpanded ? "Click to collapse Scripts bar" : "Click to expand Scripts bar"}
          >
            <div className="w-4 h-4 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center text-[10px] font-mono">
              ⚡
            </div>
            <span>Scripts</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-purple-100/70 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
              {scripts.length}
            </span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-[#787774] group-hover:-translate-y-0.5 transition-transform" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[#787774] group-hover:translate-y-0.5 transition-transform" />
            )}
          </button>

          {/* Section Filter Pills */}
          {isExpanded && (
            <div className="hidden sm:flex items-center gap-1 bg-[#f1f1ef] dark:bg-[#202020] p-0.5 rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e]">
              <button
                type="button"
                onClick={() => setActiveCategoryFilter('all')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                  activeCategoryFilter === 'all'
                    ? 'bg-white dark:bg-[#151515] text-[#37352f] dark:text-[#e6e6e5] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                }`}
              >
                All ({scripts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveCategoryFilter('file')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                  activeCategoryFilter === 'file'
                    ? 'bg-white dark:bg-[#151515] text-[#37352f] dark:text-[#e6e6e5] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                }`}
              >
                <span>📁 Files</span>
                <span className="opacity-70">({fileScripts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCategoryFilter('command')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                  activeCategoryFilter === 'command'
                    ? 'bg-white dark:bg-[#151515] text-[#37352f] dark:text-[#e6e6e5] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                }`}
              >
                <span>💻 Commands</span>
                <span className="opacity-70">({commandScripts.length})</span>
              </button>
            </div>
          )}
        </div>

        {/* Shell Notification Pill & Single Add Script Button */}
        <div className="flex items-center gap-2">
          {shellNotification && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-750 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold animate-pulse shadow-2xs">
              <span>{shellNotification}</span>
            </div>
          )}

          {/* Execution Destination Toggle (Auto / Web / Desktop) */}
          {isExpanded && (
            <button
              type="button"
              onClick={() => {
                const modes: TerminalMode[] = ['auto', 'web', 'window'];
                const nextIdx = (modes.indexOf(terminalMode) + 1) % modes.length;
                const nextMode = modes[nextIdx];
                setTerminalMode(nextMode);
                try { localStorage.setItem('station_hub_terminal_mode_v1', nextMode); } catch {}
              }}
              className={`px-2 py-0.5 rounded-lg border text-[10px] font-mono font-bold flex items-center gap-1 transition-all cursor-pointer ${
                terminalMode === 'web'
                  ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700'
                  : terminalMode === 'window'
                  ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                  : 'bg-neutral-100 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700'
              }`}
              title="Execution Destination: Click to cycle between Auto (Tunnel-aware), Web Terminal, and Desktop Window"
            >
              {terminalMode === 'auto' ? (
                <>
                  <span>⚡ Auto</span>
                  <span className="opacity-75 font-sans">({isTunnelActive || isRemoteClient ? 'Web' : 'Desktop'})</span>
                </>
              ) : terminalMode === 'web' ? (
                <span>🌐 Web Terminal</span>
              ) : (
                <span>💻 Desktop Window</span>
              )}
            </button>
          )}

          {isExpanded && (
            <button
              type="button"
              onClick={() => handleOpenEditor(undefined)}
              className="px-2 py-0.5 rounded-lg border border-purple-300 dark:border-purple-800 bg-purple-100/60 dark:bg-purple-950/40 hover:bg-purple-200/80 dark:hover:bg-purple-900/50 text-purple-800 dark:text-purple-200 text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
              title="Add a new script file or direct command"
            >
              <Plus className="w-3 h-3 text-purple-600 dark:text-purple-400" />
              <span>Add Script</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Expanded Dual-Section Layout: Script Files & Direct Commands */}
      {isExpanded && (
        <div className="mt-1.5 pt-1.5 border-t border-[#e3e2e0]/60 dark:border-[#2a2a2a] space-y-2.5">
          {/* Section A: Script Files */}
          {(activeCategoryFilter === 'all' || activeCategoryFilter === 'file') && (
            <ScriptSectionRow
              category="file"
              title="Script Files"
              iconBadge="📁"
              badgeCount={fileScripts.length}
              subtitle="Executable script files (.bat, .ps1, .py, .sh, .go)"
              scripts={fileScripts}
              runningScriptId={runningScriptId}
              copiedScriptId={copiedScriptId}
              onRunScript={handleRunScript}
              onEditScript={handleOpenEditor}
              onAddClick={() => handleOpenEditor(undefined, 'file')}
              addBtnText="Add Script File"
              emptyText="No script files configured yet. Add executable batch, python, or powershell files."
            />
          )}

          {/* Section Divider when viewing All and both sections are present */}
          {activeCategoryFilter === 'all' && (
            <div className="border-t border-[#e3e2e0]/40 dark:border-[#2a2a2a]/60 my-1" />
          )}

          {/* Section B: Direct Commands */}
          {(activeCategoryFilter === 'all' || activeCategoryFilter === 'command') && (
            <ScriptSectionRow
              category="command"
              title="Direct Commands"
              iconBadge="💻"
              badgeCount={commandScripts.length}
              subtitle="Terminal commands executed in PowerShell or CMD (e.g. dsh web --port 3080)"
              scripts={commandScripts}
              runningScriptId={runningScriptId}
              copiedScriptId={copiedScriptId}
              onRunScript={handleRunScript}
              onEditScript={handleOpenEditor}
              onAddClick={() => handleOpenEditor(undefined, 'command')}
              addBtnText="Add Command"
              emptyText="No direct commands configured yet. Add commands like dsh web --port 3080 or git status."
            />
          )}
        </div>
      )}

      {/* 3. SCRIPT & COMMAND EDITOR MODAL (Pushed down from top so it is not cut off) */}
      {isEditorOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-start justify-center p-4 sm:p-6 pt-16 sm:pt-20 z-[100] overflow-y-auto animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsEditorOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#1e1e1e] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col mb-8 max-h-[82vh]">
            {/* Header */}
            <div className="px-5 py-3.5 bg-[#fafaf9] dark:bg-[#181818] border-b border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center text-base">
                  {icon || (category === 'command' ? '💻' : '⚡')}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                    {editingScript
                      ? category === 'command'
                        ? 'Edit Direct Command'
                        : 'Edit Script File'
                      : 'Add Script'}
                  </h3>
                  <p className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
                    {editingScript
                      ? category === 'command'
                        ? 'Configure a terminal command to open and execute in PowerShell / CMD'
                        : 'Configure an executable script file to run with one click'
                      : 'Add a direct command or an executable script file'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="text-[#787774] hover:text-[#37352f] dark:hover:text-white p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Category Segmented Switcher */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1.5">
                  Type / Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('command');
                      if (!editingScript) {
                        setRunner('powershell');
                        setExecutionMode('window');
                        if (icon === '⚡') setIcon('💻');
                      }
                    }}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      category === 'command'
                        ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-950 dark:text-purple-200 ring-2 ring-purple-600/30 font-bold shadow-xs'
                        : 'border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-50 dark:hover:bg-neutral-800/60 text-[#787774]'
                    }`}
                  >
                    <span className="text-xl">💻</span>
                    <div>
                      <div className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">Direct Command</div>
                      <div className="text-[10px] text-[#787774]">Run in PowerShell/CMD (e.g. dsh web)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCategory('file');
                      if (!editingScript) {
                        setRunner('auto');
                        setExecutionMode('background');
                        if (icon === '💻') setIcon('⚡');
                      }
                    }}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      category === 'file'
                        ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-950 dark:text-purple-200 ring-2 ring-purple-600/30 font-bold shadow-xs'
                        : 'border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-50 dark:hover:bg-neutral-800/60 text-[#787774]'
                    }`}
                  >
                    <span className="text-xl">📁</span>
                    <div>
                      <div className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">Script File</div>
                      <div className="text-[10px] text-[#787774]">Run file (.bat, .ps1, .py, .sh, .go)</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Button Label & Emoji Icon */}
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
                    Icon
                  </label>
                  <input
                    type="text"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    className="w-full text-center py-1.5 text-base rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818]"
                    maxLength={2}
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
                    Button Label *
                  </label>
                  <input
                    type="text"
                    placeholder={
                      category === 'command'
                        ? 'e.g. DSH Web Server / Git Pull / Run Tests'
                        : 'e.g. Start Station Hub / Deploy Script / Run Tests'
                    }
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] font-semibold text-[#37352f] dark:text-[#e6e6e5]"
                  />
                </div>
              </div>

              {/* Quick Icon Selector */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-[#787774]">Presets:</span>
                {(category === 'command' ? SUGGESTED_EMOJIS_COMMANDS : SUGGESTED_EMOJIS_FILES).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setIcon(em)}
                    className={`w-6 h-6 rounded flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 text-sm cursor-pointer ${
                      icon === em ? 'ring-2 ring-purple-500' : ''
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              {/* Runner Selector */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                    Shell / Runner Runtime
                  </label>
                  {category === 'command' && (
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                      PowerShell recommended for commands
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(RUNNER_METAS) as ScriptRunnerType[]).map((r) => {
                    const m = RUNNER_METAS[r];
                    const isSelected = runner === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRunner(r)}
                        className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 ring-1 ring-purple-600 shadow-2xs'
                            : 'border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <span className="text-base">{m.icon}</span>
                        <div>
                          <div className="font-bold text-[11px]">{m.label}</div>
                          <div className="text-[9px] text-[#787774]">{m.badge}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Command or File Link Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97]">
                    {category === 'command' ? 'Direct Terminal Command *' : 'Script File Path or Invocation *'}
                  </label>
                  <span className="text-[10px] text-purple-600 dark:text-purple-400 font-mono">
                    {category === 'command' ? 'Runs directly in terminal shell' : 'Auto-detects .bat, .py, .ps1, .go, .sh'}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={command}
                  onChange={(e) => handleCommandChange(e.target.value)}
                  placeholder={
                    category === 'command'
                      ? 'e.g. dsh web --port 3080\ne.g. git status\ne.g. npm run dev'
                      : 'e.g. python station-hub.py start\ne.g. scripts/deploy.ps1\ne.g. start.bat'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] font-mono text-xs text-[#37352f] dark:text-[#e6e6e5]"
                />
              </div>



              {/* Working Directory (Optional) */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
                  Working Directory (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Defaults to active workspace directory"
                  value={cwd}
                  onChange={(e) => setCwd(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] font-mono text-xs text-[#37352f] dark:text-[#e6e6e5]"
                />
              </div>

              {/* Short Description */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
                  Description / Tooltip (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Start web server at port 3080 with live reloading"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] text-xs text-[#37352f] dark:text-[#e6e6e5]"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-[#fafaf9] dark:bg-[#181818] border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between">
              <div>
                {editingScript && (
                  <button
                    type="button"
                    onClick={() => handleDeleteScript(editingScript.id)}
                    className="px-3 py-1.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl flex items-center gap-1 font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {testResultMsg && (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold animate-pulse mr-1">
                    {testResultMsg}
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleTestRunInEditor}
                  disabled={testRunning || !command.trim()}
                  className="px-3 py-1.5 rounded-xl border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-[#787774] flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  title="Copies command to clipboard and opens terminal shell"
                >
                  {testRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5 text-purple-600" />}
                  <span>Copy & Open Shell</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveScript}
                  disabled={!label.trim() || !command.trim()}
                  className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  {editingScript ? 'Save Changes' : 'Save Button'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. SCRIPT EXECUTION RESULT MODAL (Pushed down from top so it is not cut off) */}
      {showResultModal && lastResult && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-start justify-center p-4 sm:p-6 pt-14 sm:pt-16 z-[110] overflow-y-auto animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowResultModal(false);
          }}
        >
          <div className="bg-white dark:bg-[#191919] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col mb-8 max-h-[82vh]">
            <div className="px-5 py-3.5 bg-[#fafaf9] dark:bg-[#151515] border-b border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                    lastResult.success
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                  }`}
                >
                  {lastResult.success ? '✓' : '!'}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                    {lastResult.success ? 'Command Executed Successfully' : 'Command Failed with Non-Zero Exit Code'}
                  </h4>
                  <p className="text-[10px] text-[#787774] font-mono">
                    Exit code: {lastResult.exitCode} • Duration: {lastResult.durationMs}ms • Runner: {lastResult.runner}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyResultOutput}
                  className="px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {copiedOutput ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedOutput ? 'Copied' : 'Copy Output'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowResultModal(false)}
                  className="text-[#787774] hover:text-[#37352f] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Terminal Output Viewer */}
            <div className="p-4 overflow-y-auto flex-1 bg-black text-neutral-200 font-mono text-xs space-y-3 select-text">
              <div>
                <span className="text-neutral-500">$ {lastResult.command}</span>
              </div>

              {lastResult.stdout && (
                <div>
                  <div className="text-[10px] text-emerald-400 font-bold uppercase mb-1">Output (stdout):</div>
                  <pre className="whitespace-pre-wrap leading-relaxed text-emerald-300/90 text-[11px]">
                    {lastResult.stdout}
                  </pre>
                </div>
              )}

              {lastResult.stderr && (
                <div>
                  <div className="text-[10px] text-red-400 font-bold uppercase mb-1">Errors / Warnings (stderr):</div>
                  <pre className="whitespace-pre-wrap leading-relaxed text-red-300 text-[11px]">
                    {lastResult.stderr}
                  </pre>
                </div>
              )}

              {!lastResult.stdout && !lastResult.stderr && (
                <div className="text-neutral-500 italic">
                  Command executed with no terminal output.
                </div>
              )}
            </div>

            <div className="px-5 py-2.5 bg-[#fafaf9] dark:bg-[#151515] border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex justify-end">
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="px-4 py-1.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
              >
                Close Output
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

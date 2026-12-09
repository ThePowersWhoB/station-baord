import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { TerminalSessionInfo } from '../types';
import { apiKillTerminalSession } from '../utils/localWorkspaceStorage';
import {
  Minimize2,
  Maximize2,
  X,
  Plus,
  Trash2,
  Copy,
  Check,
  RotateCw,
  Terminal as TermIcon,
  ChevronDown,
  CornerDownLeft,
  ArrowUp,
  ArrowDown
} from 'lucide-react';

interface WebTerminalModalProps {
  isOpen: boolean;
  isMinimized: boolean;
  sessions: TerminalSessionInfo[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onCloseSession: (id: string) => void;
  onMinimize: () => void;
  onCloseModal: () => void;
  onNewTerminal: (runner?: 'powershell' | 'cmd') => void;
}

export const WebTerminalModal: React.FC<WebTerminalModalProps> = ({
  isOpen,
  isMinimized,
  sessions,
  activeSessionId,
  onSelectSession,
  onCloseSession,
  onMinimize,
  onCloseModal,
  onNewTerminal,
}) => {
  const [isMaximized, setIsMaximized] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [mobileInputText, setMobileInputText] = useState('');

  const terminalContainerRef = useRef<HTMLDivElement>(null);
  const xtermInstanceRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0] || null;

  // Initialize or connect WebSocket when activeSessionId changes
  useEffect(() => {
    if (!isOpen || isMinimized || !activeSession) return;

    const container = terminalContainerRef.current;
    if (!container) return;

    // Clean up previous terminal instance and socket
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (xtermInstanceRef.current) {
      xtermInstanceRef.current.dispose();
      xtermInstanceRef.current = null;
    }

    // Create fresh xterm instance
    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'block',
      fontFamily: 'Consolas, "Cascadia Code", "Fira Code", monospace',
      fontSize: 13,
      lineHeight: 1.25,
      theme: {
        background: '#121212',
        foreground: '#e5e5e5',
        cursor: '#a855f7',
        cursorAccent: '#121212',
        selectionBackground: 'rgba(168, 85, 247, 0.35)',
        black: '#1e1e1e',
        red: '#ef4444',
        green: '#10b981',
        yellow: '#f59e0b',
        blue: '#3b82f6',
        magenta: '#a855f7',
        cyan: '#06b6d4',
        white: '#f3f4f6',
        brightBlack: '#6b7280',
        brightRed: '#f87171',
        brightGreen: '#34d399',
        brightYellow: '#fbbf24',
        brightBlue: '#60a5fa',
        brightMagenta: '#c084fc',
        brightCyan: '#22d3ee',
        brightWhite: '#ffffff',
      },
      convertEol: true,
      allowTransparency: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(container);

    xtermInstanceRef.current = term;
    fitAddonRef.current = fitAddon;

    // Trigger initial fit
    setTimeout(() => {
      try { fitAddon.fit(); } catch {}
    }, 60);

    // Build WebSocket URL
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/terminal/ws?sessionId=${encodeURIComponent(activeSession.id)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      term.focus();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'history' || msg.type === 'output') {
          term.write(msg.data);
        } else if (msg.type === 'exit') {
          term.write(msg.message || `\r\n[Process exited with code ${msg.code}]\r\n`);
        } else if (msg.type === 'error') {
          term.write(`\r\n\x1b[31m[Error: ${msg.message}]\x1b[0m\r\n`);
        }
      } catch {
        term.write(event.data);
      }
    };

    // Forward typing from xterm to websocket
    const onDataDisposable = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const handleResize = () => {
      try { fitAddon.fit(); } catch {}
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      onDataDisposable.dispose();
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
      term.dispose();
    };
  }, [isOpen, isMinimized, activeSession?.id]);

  // Refit terminal when toggling maximize
  useEffect(() => {
    const timer = setTimeout(() => {
      try { fitAddonRef.current?.fit(); } catch {}
    }, 150);
    return () => clearTimeout(timer);
  }, [isMaximized]);

  // Send raw input helper
  const sendRawInput = useCallback((data: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'input', data }));
    }
  }, []);

  // Send string command helper
  const sendCommand = useCallback((cmd: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'run', command: cmd }));
    }
  }, []);

  // Mobile command submit
  const handleMobileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobileInputText.trim()) return;
    sendCommand(mobileInputText.trim());
    setMobileInputText('');
  };

  // Copy terminal contents
  const handleCopyBuffer = () => {
    if (!terminalContainerRef.current) return;
    const text = terminalContainerRef.current.innerText || '';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Paste from clipboard to terminal
  const handlePasteClipboard = async () => {
    if (!navigator.clipboard) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        sendRawInput(text);
      }
    } catch {}
  };

  if (!isOpen || isMinimized || sessions.length === 0) return null;

  return (
    <div
      className={`fixed z-50 flex flex-col shadow-2xl border transition-all duration-200 overflow-hidden ${
        isMaximized
          ? 'inset-0 w-full h-full rounded-none bg-neutral-950 border-neutral-800'
          : 'bottom-6 right-6 w-[94vw] max-w-[820px] h-[540px] max-h-[85vh] rounded-2xl bg-neutral-950/95 dark:bg-[#141414]/98 border-neutral-700/80 backdrop-blur-xl ring-1 ring-purple-500/20'
      }`}
    >
      {/* 1. Window Titlebar & Tab Bar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-neutral-900/90 dark:bg-[#1b1b1b] border-b border-neutral-800 shrink-0 select-none">
        {/* Left: Terminal Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-[70%]">
          {sessions.map(s => {
            const isActive = s.id === (activeSession?.id || '');
            const isRunning = s.status === 'running';

            return (
              <div
                key={s.id}
                onClick={() => onSelectSession(s.id)}
                className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer border shrink-0 ${
                  isActive
                    ? 'bg-neutral-800/90 text-white border-purple-500/60 font-semibold shadow-xs'
                    : 'bg-neutral-900/40 text-neutral-400 border-transparent hover:text-white hover:bg-neutral-800/50'
                }`}
                title={s.title}
              >
                <span className="text-xs">
                  {s.runner === 'cmd' ? '⚙️' : s.runner === 'python' ? '🐍' : s.runner === 'bash' ? '🐧' : '⚡'}
                </span>
                <span className="max-w-[120px] truncate">{s.title}</span>

                {/* Status Dot */}
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-500'
                  }`}
                />

                {/* Close Tab Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseSession(s.id);
                  }}
                  className="opacity-60 hover:opacity-100 p-0.5 rounded text-neutral-400 hover:text-red-400 transition-opacity ml-0.5 cursor-pointer"
                  title="Close Terminal"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          {/* New Tab Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNewMenu(!showNewMenu)}
              className="p-1 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
              title="Spawn New Terminal"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            {showNewMenu && (
              <div className="absolute top-full left-0 mt-1 w-36 py-1 rounded-xl bg-neutral-900 border border-neutral-700 shadow-xl z-50 text-xs animate-fadeIn">
                <button
                  type="button"
                  onClick={() => {
                    onNewTerminal('powershell');
                    setShowNewMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-purple-600/30 text-white flex items-center gap-2 cursor-pointer"
                >
                  <span>⚡</span> PowerShell
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNewTerminal('cmd');
                    setShowNewMenu(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-purple-600/30 text-white flex items-center gap-2 cursor-pointer"
                >
                  <span>⚙️</span> CMD / Batch
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Window Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Copy Buffer */}
          <button
            type="button"
            onClick={handleCopyBuffer}
            className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            title="Copy Terminal Screen"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {/* Minimize */}
          <button
            type="button"
            onClick={onMinimize}
            className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            title="Minimize to Dock"
          >
            <span className="text-sm font-bold leading-none block px-0.5">—</span>
          </button>

          {/* Maximize / Restore */}
          <button
            type="button"
            onClick={() => setIsMaximized(!isMaximized)}
            className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            title={isMaximized ? "Restore Window" : "Maximize to Fullscreen"}
          >
            {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          {/* Close Window */}
          <button
            type="button"
            onClick={onCloseModal}
            className="p-1.5 rounded-lg hover:bg-red-500/20 text-neutral-400 hover:text-red-400 transition-colors cursor-pointer"
            title="Close Window"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Main Terminal Canvas */}
      <div className="flex-1 min-h-0 relative p-2 bg-[#121212] overflow-hidden">
        <div
          ref={terminalContainerRef}
          className="w-full h-full"
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/* 3. Mobile Virtual Keys & Input Bar */}
      <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 bg-neutral-900/90 dark:bg-[#1a1a1a] border-t border-neutral-800 text-xs shrink-0 select-none overflow-x-auto no-scrollbar">
        {/* Quick Touch Keys for Mobile Browsers */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => sendRawInput('\x03')}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-red-600/80 text-neutral-200 hover:text-white font-mono font-bold text-[11px] transition-colors cursor-pointer"
            title="Send Ctrl+C"
          >
            Ctrl+C
          </button>

          <button
            type="button"
            onClick={() => sendRawInput('\t')}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white font-mono text-[11px] transition-colors cursor-pointer"
            title="Send Tab"
          >
            Tab
          </button>

          <button
            type="button"
            onClick={() => sendRawInput('\x1b[A')}
            className="p-1.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white transition-colors cursor-pointer"
            title="Previous Command (Up Arrow)"
          >
            <ArrowUp className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => sendRawInput('\x1b[B')}
            className="p-1.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white transition-colors cursor-pointer"
            title="Next Command (Down Arrow)"
          >
            <ArrowDown className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={handlePasteClipboard}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white text-[11px] transition-colors cursor-pointer"
            title="Paste Clipboard Content"
          >
            📋 Paste
          </button>

          <button
            type="button"
            onClick={() => xtermInstanceRef.current?.clear()}
            className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white text-[11px] transition-colors cursor-pointer"
            title="Clear Screen"
          >
            Clear
          </button>
        </div>

        {/* Mobile Input Field Fallback (convenient when phone keyboard doesn't capture terminal keydown) */}
        <form onSubmit={handleMobileSubmit} className="flex items-center gap-1.5 flex-1 max-w-[280px] ml-auto">
          <input
            type="text"
            value={mobileInputText}
            onChange={(e) => setMobileInputText(e.target.value)}
            placeholder="Type command..."
            className="w-full px-2 py-1 rounded bg-neutral-950 border border-neutral-700 text-neutral-100 placeholder-neutral-500 font-mono text-xs focus:outline-none focus:border-purple-500"
          />
          <button
            type="submit"
            className="p-1 rounded bg-purple-600 hover:bg-purple-500 text-white cursor-pointer shrink-0"
            title="Send Command"
          >
            <CornerDownLeft className="w-3 h-3" />
          </button>
        </form>
      </div>
    </div>
  );
};

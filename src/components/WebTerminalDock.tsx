import React from 'react';
import { TerminalSessionInfo } from '../types';
import { Terminal, Maximize2, X, Plus } from 'lucide-react';

interface WebTerminalDockProps {
  sessions: TerminalSessionInfo[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onRestoreModal: () => void;
  onCloseSession: (id: string, e: React.MouseEvent) => void;
  onNewTerminal: (runner?: 'powershell' | 'cmd') => void;
}

export const WebTerminalDock: React.FC<WebTerminalDockProps> = ({
  sessions,
  activeSessionId,
  onSelectSession,
  onRestoreModal,
  onCloseSession,
  onNewTerminal,
}) => {
  if (sessions.length === 0) return null;

  const runningCount = sessions.filter(s => s.status === 'running').length;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 p-1.5 rounded-2xl bg-neutral-900/90 dark:bg-[#1e1e1e]/95 text-white shadow-2xl border border-neutral-700/80 backdrop-blur-md animate-slideUp transition-all text-xs select-none max-w-[90vw] overflow-x-auto no-scrollbar">
      {/* Dock Header & Restore Button */}
      <button
        type="button"
        onClick={onRestoreModal}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-all cursor-pointer shadow-xs shrink-0"
        title="Restore Terminal Window"
      >
        <Terminal className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Terminals</span>
        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-purple-900/80 text-purple-200">
          {sessions.length}
        </span>
        {runningCount > 0 && (
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
        )}
      </button>

      {/* Session Pills */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-[500px]">
        {sessions.map(s => {
          const isActive = s.id === activeSessionId;
          const isRunning = s.status === 'running';

          return (
            <div
              key={s.id}
              onClick={() => {
                onSelectSession(s.id);
                onRestoreModal();
              }}
              className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-xl transition-all cursor-pointer border shrink-0 ${
                isActive
                  ? 'bg-neutral-800 text-white border-purple-500/80 shadow-xs ring-1 ring-purple-500/30'
                  : 'bg-neutral-950/40 text-neutral-300 border-neutral-800 hover:bg-neutral-800/80 hover:text-white'
              }`}
              title={`${s.title} (${s.runner}) - Click to restore`}
            >
              <span className="text-xs">
                {s.runner === 'cmd' ? '⚙️' : s.runner === 'python' ? '🐍' : s.runner === 'bash' ? '🐧' : '⚡'}
              </span>
              <span className="max-w-[110px] truncate font-medium text-[11px]">
                {s.title}
              </span>

              {/* Status Dot */}
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-500'
                }`}
              />

              {/* Quick Close button on pill */}
              <button
                type="button"
                onClick={(e) => onCloseSession(s.id, e)}
                className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-neutral-700 rounded text-neutral-400 hover:text-red-400 transition-opacity ml-0.5"
                title="Kill & Close Terminal"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Quick New Terminal Button */}
      <button
        type="button"
        onClick={() => onNewTerminal('powershell')}
        className="p-1.5 rounded-xl hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer shrink-0"
        title="Spawn New PowerShell Terminal"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>

      {/* Expand Fullscreen Button */}
      <button
        type="button"
        onClick={onRestoreModal}
        className="p-1.5 rounded-xl hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer shrink-0"
        title="Restore Window"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

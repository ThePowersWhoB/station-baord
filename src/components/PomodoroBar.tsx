import React, { useState } from 'react';
import {
  Play,
  Pause,
  Square,
  Maximize2,
  Zap,
  Coffee,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { ActiveTimerHeaderState } from './Header';
import { formatSecondsToMMSS } from '../utils/timerUtils';

interface PomodoroBarProps {
  activeTimer: ActiveTimerHeaderState | null;
  onToggleTimerRunning?: () => void;
  onStopTimer?: () => void;
  onOpenActiveTimerModal?: () => void;
  onNavigateToActiveCard?: (cardId: string) => void;
}

export const PomodoroBar: React.FC<PomodoroBarProps> = ({
  activeTimer,
  onToggleTimerRunning,
  onStopTimer,
  onOpenActiveTimerModal,
  onNavigateToActiveCard,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Hidden when no pomodoro session is active
  if (!activeTimer) return null;

  const isBreak = activeTimer.isBreak;
  const isRunning = activeTimer.isRunning;

  // Collapsed Minimal State: slim centered pill
  if (isCollapsed) {
    return (
      <div className="w-full bg-[#f7f6f3]/90 dark:bg-[#161616]/90 border-b border-[#e3e2e0] dark:border-[#2a2a2a] py-1 px-4 flex items-center justify-center animate-fadeIn">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-[#202020] border border-blue-300 dark:border-blue-800 shadow-sm text-xs">
          <button
            type="button"
            onClick={() => onNavigateToActiveCard?.(activeTimer.card.id)}
            className="flex items-center gap-1.5 font-semibold text-[#37352f] dark:text-[#e6e6e5] hover:text-blue-600 transition-colors cursor-pointer"
            title={`${activeTimer.card.id}: ${activeTimer.card.title} (Click to jump)`}
          >
            {isBreak ? (
              <Coffee className="w-3.5 h-3.5 text-amber-500" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-blue-500 fill-blue-500 animate-pulse" />
            )}
            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
              {formatSecondsToMMSS(activeTimer.secondsLeft)}
            </span>
            <span className="text-[11px] text-[#787774] truncate max-w-[140px]">
              {activeTimer.card.id}
            </span>
          </button>

          <span className="w-px h-3 bg-neutral-300 dark:bg-neutral-700"></span>

          {/* Quick Play/Pause */}
          <button
            type="button"
            onClick={onToggleTimerRunning}
            className="p-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            title={isRunning ? 'Pause timer' : 'Resume timer'}
          >
            {isRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
          </button>

          {/* Quick Stop */}
          {onStopTimer && (
            <button
              type="button"
              onClick={onStopTimer}
              className="p-1 text-rose-500 hover:text-rose-700 transition-colors"
              title="Stop timer & log time"
            >
              <Square className="w-3 h-3 fill-rose-500" />
            </button>
          )}

          {/* Expand Details */}
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className="p-1 text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-colors"
            title="Expand Pomodoro Bar"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // Expanded Dedicated Centered Pomodoro Bar
  return (
    <div className="w-full bg-[#f7f6f3]/95 dark:bg-[#161616]/95 border-b border-[#e3e2e0] dark:border-[#2a2a2a] py-2 px-4 flex items-center justify-center animate-fadeIn shadow-2xs">
      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 max-w-4xl w-full">
        {/* Active Task Link & Details */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateToActiveCard?.(activeTimer.card.id)}
            className="group flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xs hover:border-blue-400 dark:hover:border-blue-600 transition-colors cursor-pointer text-left"
            title="Jump to active task card"
          >
            <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
              {activeTimer.card.id}
            </span>
            <span className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] truncate max-w-[160px] sm:max-w-[240px]">
              {activeTimer.card.title}
            </span>
          </button>

          {/* Stage badge */}
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 ${
              isBreak
                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
            }`}
          >
            {isBreak ? (
              <>
                <Coffee className="w-3 h-3" />
                <span>Break</span>
              </>
            ) : (
              <>
                <Zap className="w-3 h-3 fill-current animate-pulse" />
                <span>
                  Burst {activeTimer.currentBurstIndex}/{activeTimer.totalBursts}
                </span>
              </>
            )}
          </span>
        </div>

        {/* Large Centered Digital Clock */}
        <div className="flex items-center gap-1 font-mono text-2xl font-black tracking-widest text-[#37352f] dark:text-[#f3f3f2]">
          <span className={`${isRunning ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400'}`}>
            {formatSecondsToMMSS(activeTimer.secondsLeft)}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Pause / Resume Button */}
          <button
            type="button"
            onClick={onToggleTimerRunning}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs ${
              isRunning
                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 hover:bg-blue-100'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
            title={isRunning ? 'Pause countdown' : 'Resume countdown'}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Resume</span>
              </>
            )}
          </button>

          {/* Stop Button */}
          {onStopTimer && (
            <button
              type="button"
              onClick={onStopTimer}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 flex items-center gap-1.5 transition-colors shadow-2xs"
              title="Stop timer & log completed focus time"
            >
              <Square className="w-3 h-3 fill-rose-500" />
              <span>Stop</span>
            </button>
          )}

          {/* Maximize Full-Screen Modal */}
          {onOpenActiveTimerModal && (
            <button
              type="button"
              onClick={onOpenActiveTimerModal}
              className="p-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-colors"
              title="Open Full Focus Timer Modal"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Collapse Bar Toggle */}
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="p-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-colors"
            title="Collapse Pomodoro Bar"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

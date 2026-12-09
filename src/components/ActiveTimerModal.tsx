import React from 'react';
import { Play, Pause, RotateCcw, CheckCircle, X, Coffee, Clock, Zap, Minimize2, ChevronRight, Square } from 'lucide-react';
import { CardItem } from '../types';
import { formatSecondsToMMSS } from '../utils/timerUtils';

export interface ActiveTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CardItem;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  isBreak: boolean;
  currentBurstIndex: number;
  totalBursts: number;
  totalDurationMins: number;
  onToggleRunning: () => void;
  onResetTimer: (breakMode?: boolean) => void;
  onSkipBreakAndResumeNext: () => void;
  onCompleteAndLog: () => void;
  onStopTimer?: () => void;
}

export const ActiveTimerModal: React.FC<ActiveTimerModalProps> = ({
  isOpen,
  onClose,
  card,
  secondsLeft,
  totalSeconds,
  isRunning,
  isBreak,
  currentBurstIndex,
  totalBursts,
  totalDurationMins,
  onToggleRunning,
  onResetTimer,
  onSkipBreakAndResumeNext,
  onCompleteAndLog,
  onStopTimer,
}) => {
  if (!isOpen) return null;

  const timeFormatted = formatSecondsToMMSS(secondsLeft);
  const safeTotalSeconds = totalSeconds > 0 ? totalSeconds : (isBreak ? 15 * 60 : 45 * 60);
  const progressPct = Math.min(100, Math.max(0, ((safeTotalSeconds - secondsLeft) / safeTotalSeconds) * 100));

  const durationFormatted = totalDurationMins >= 60
    ? `${Math.floor(totalDurationMins / 60)}h${totalDurationMins % 60 ? ` ${totalDurationMins % 60}m` : ''}`
    : `${totalDurationMins}m`;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1c1c1c] text-[#37352f] dark:text-[#e6e6e5] rounded-2xl max-w-md w-full border border-[#e3e2e0] dark:border-[#2c2c2c] shadow-2xl p-6 flex flex-col items-center text-center overflow-hidden">
        {/* Header */}
        <div className="w-full flex items-center justify-between pb-3 mb-4 border-b border-[#e3e2e0]/80 dark:border-[#2c2c2c]">
          <div className="flex items-center gap-2">
            <span className="text-lg">{isBreak ? '☕' : '⚡'}</span>
            <div className="text-left">
              <span className="text-xs font-bold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] block">
                {isBreak ? 'Active Recovery Break' : `Focus Burst: Session ${currentBurstIndex} of ${totalBursts}`}
              </span>
              <span className="text-[10px] text-[#787774] dark:text-[#888]">
                {totalBursts > 1 ? `Allocated Card Time: ${durationFormatted}` : 'Standard 45-minute Focus Session'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-colors"
              title="Minimize to menu bar (timer continues running)"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-colors"
              title="Close window"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Card Info */}
        <div className="mb-5 w-full bg-[#fafaf9] dark:bg-[#181818] p-3 rounded-xl border border-[#e3e2e0]/60 dark:border-[#2a2a2a]">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/50">
              {card.station}
            </span>
            <span className="text-[10px] font-mono text-[#787774] dark:text-[#9b9a97]">
              {card.id}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-[#37352f] dark:text-[#e6e6e5] line-clamp-1 text-left">
            {card.title}
          </h3>
          <div className="flex items-center justify-between text-xs text-[#787774] dark:text-[#9b9a97] mt-1.5 pt-1.5 border-t border-[#e3e2e0]/40 dark:border-[#2a2a2a]">
            <span>Card Bursts: <strong className="text-blue-600 dark:text-blue-400">{card.burstsSpent || 0}</strong> of {card.bursts || totalBursts} completed</span>
            <span>Total: {durationFormatted}</span>
          </div>
        </div>

        {/* Circular Countdown Progress */}
        <div className="relative w-48 h-48 flex items-center justify-center mb-5">
          <svg className="w-full h-full -rotate-90">
            <circle
              cx="96"
              cy="96"
              r="84"
              stroke="currentColor"
              strokeWidth="10"
              className="text-[#f1f1ef] dark:text-[#282828]"
              fill="transparent"
            />
            <circle
              cx="96"
              cy="96"
              r="84"
              stroke="currentColor"
              strokeWidth="10"
              strokeDasharray={2 * Math.PI * 84}
              strokeDashoffset={2 * Math.PI * 84 * (1 - progressPct / 100)}
              strokeLinecap="round"
              className={isBreak ? 'text-amber-500 transition-all duration-500' : 'text-blue-600 transition-all duration-500'}
              fill="transparent"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="text-4xl font-mono font-bold tracking-tight">
              {timeFormatted}
            </span>
            <span className="text-[11px] text-[#787774] dark:text-[#9b9a97] mt-1 font-medium">
              {isBreak
                ? 'Active Recovery in Progress'
                : isRunning
                ? 'Irreversible Energy in Motion'
                : 'Ready for Deep Work'}
            </span>
            <span className="text-[10px] text-[#787774]/70 dark:text-[#888] mt-0.5">
              {isBreak ? '15m Break' : `Burst ${currentBurstIndex} of ${totalBursts}`}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2.5 mb-4">
          <button
            type="button"
            onClick={onToggleRunning}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 text-white shadow-xs transition-colors ${
              isRunning
                ? 'bg-amber-600 hover:bg-amber-700'
                : isBreak
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isRunning ? 'Pause' : isBreak ? 'Start Break' : 'Start Burst'}</span>
          </button>

          <button
            type="button"
            onClick={() => onResetTimer(false)}
            className="p-2.5 border border-[#e3e2e0] dark:border-[#2c2c2c] rounded-xl hover:bg-[#f1f1ef] dark:hover:bg-[#2c2c2c] text-[#787774] transition-colors"
            title="Reset Session Timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onResetTimer(true)}
            className="p-2.5 border border-[#e3e2e0] dark:border-[#2c2c2c] rounded-xl hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600 transition-colors"
            title="Switch to 15-min Recovery Break"
          >
            <Coffee className="w-4 h-4" />
          </button>
        </div>

        {/* If in Break mode: Resume next burst button */}
        {isBreak && (
          <button
            type="button"
            onClick={onSkipBreakAndResumeNext}
            className="w-full py-2 mb-2 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-blue-100 transition-colors"
          >
            <span>Skip Break & Resume Burst {Math.min(totalBursts, currentBurstIndex + 1)} of {totalBursts}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {/* Log and Stop Action Buttons */}
        <div className="w-full space-y-1.5 pt-1">
          {onStopTimer && (
            <button
              type="button"
              onClick={onStopTimer}
              className="w-full py-2 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-rose-100 transition-colors shadow-2xs"
            >
              <Square className="w-4 h-4 fill-rose-600 text-rose-600" />
              <span>Stop Focus Burst & Save Time</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCompleteAndLog}
            className="w-full py-2 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-emerald-100 transition-colors shadow-2xs"
          >
            <CheckCircle className="w-4 h-4" />
            <span>Log Completed Burst to Burndown</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-1.5 text-[11px] text-[#787774] dark:text-[#9b9a97] hover:text-[#37352f] dark:hover:text-white flex items-center justify-center gap-1 transition-colors"
          >
            <Minimize2 className="w-3 h-3" />
            <span>Minimize to Menu Bar (Keep Running in Background)</span>
          </button>
        </div>
      </div>
    </div>
  );
};


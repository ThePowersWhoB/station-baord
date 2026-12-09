import React from 'react';
import { Clock, ExternalLink, CheckSquare, Zap, FileText, AlertCircle, ArrowUpRight, Eye, Paperclip, Copy, MessageSquare } from 'lucide-react';
import { CardItem } from '../types';
import { isTimeblockActiveNow } from '../utils/timeUtils';

interface CardItemViewProps {
  card: CardItem;
  onClick: () => void;
  onStartTimer: (e: React.MouseEvent) => void;
  onPreviewClick?: (e: React.MouseEvent) => void;
  onDuplicateClick?: (e: React.MouseEvent) => void;
  onChatClick?: (e: React.MouseEvent) => void;
  threadMessageCount?: number;
  hasUnreadNotification?: boolean;
}

export const CardItemView: React.FC<CardItemViewProps> = ({
  card,
  onClick,
  onStartTimer,
  onPreviewClick,
  onDuplicateClick,
  onChatClick,
  threadMessageCount,
  hasUnreadNotification,
}) => {
  const isTask = card.type !== 'note';
  const isActiveNow = isTimeblockActiveNow(card);
  const completedSubs = card.subtasks?.filter(s => s.completed).length || 0;
  const totalSubs = card.subtasks?.length || 0;

  // Station label short version
  const stationShort = card.station ? card.station.split(' ')[0] : '1.0';

  const priorityColors = {
    Critical: 'bg-red-500/10 text-red-600 border-red-200 dark:border-red-900/40',
    High: 'bg-orange-500/10 text-orange-600 border-orange-200 dark:border-orange-900/40',
    Medium: 'bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-900/40',
    Low: 'bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-900/40',
    '': 'hidden',
  };

  return (
    <div
      id={`card-${card.id}`}
      data-card-id={card.id}
      draggable
      onDragStart={e => {
        e.dataTransfer.setData('text/plain', card.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onClick={onClick}
      className={`group relative rounded-xl p-3 bg-white dark:bg-[#202020] border transition-all duration-200 shadow-xs hover:shadow-md cursor-grab active:cursor-grabbing select-none ${
        isActiveNow
          ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/20 dark:bg-blue-950/20'
          : card.type === 'note'
          ? 'border-amber-300/80 dark:border-amber-700/60 border-dashed bg-amber-50/15 dark:bg-amber-950/15 hover:border-amber-400'
          : 'border-[#e3e2e0] dark:border-[#2e2e2e] hover:border-blue-400 dark:hover:border-blue-500/60'
      }`}
      style={{
        borderColor: !isActiveNow && card.type === 'task' ? 'var(--workspace-accent, #e3e2e0)' : undefined
      }}
    >
      {/* Active Timeblock Pulse Badge */}
      {isActiveNow && (
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 mb-1.5 uppercase tracking-wider animate-pulse">
          <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400"></span>
          <span>Active Focus Timeblock Right Now</span>
        </div>
      )}

      {/* Card Header: Type Badge, ID, Priority */}
      <div className="flex items-center justify-between gap-1.5 mb-1.5">
        <div className="flex items-center gap-1.5">
          {card.type === 'note' ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
              <FileText className="w-2.5 h-2.5" />
              <span>Note</span>
            </span>
          ) : (
            <span className="font-mono text-[10px] font-medium text-[#787774] dark:text-[#9b9a97] bg-[#f1f1ef] dark:bg-[#282828] px-1.5 py-0.5 rounded">
              {card.id}
            </span>
          )}

          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 truncate max-w-[110px]">
            {stationShort}
          </span>
        </div>

        {card.priority && (
          <span
            className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border uppercase tracking-wider ${
              priorityColors[card.priority]
            }`}
          >
            {card.priority}
          </span>
        )}
      </div>

      {/* Title */}
      <h4 className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] leading-snug mb-1.5 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
        {card.title}
      </h4>

      {/* Hierarchy tags if linked to Milestone or Objective */}
      {(card.parentMilestoneId || card.parentObjectiveId) && (
        <div className="flex items-center gap-1.5 flex-wrap mb-2">
          {card.parentMilestoneId && (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-mono px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/50 dark:border-blue-900/40">
              <span>📍</span>
              <span>{card.parentMilestoneId}</span>
            </span>
          )}
          {card.parentObjectiveId && (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-mono px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/50 dark:border-purple-900/40">
              <span>🎯</span>
              <span>{card.parentObjectiveId}</span>
            </span>
          )}
        </div>
      )}

      {/* Description Snippet if exists */}
      {card.description && (
        <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] line-clamp-2 mb-2 leading-relaxed">
          {card.description}
        </p>
      )}

      {/* Subtask Mini Progress Bar */}
      {totalSubs > 0 && (
        <div className="mb-2">
          <div className="flex items-center justify-between text-[10px] text-[#787774] dark:text-[#9b9a97] mb-1">
            <span className="flex items-center gap-1">
              <CheckSquare className="w-3 h-3" />
              <span>{completedSubs}/{totalSubs} subtasks</span>
            </span>
            <span>{Math.round((completedSubs / totalSubs) * 100)}%</span>
          </div>
          <div className="w-full h-1 bg-[#f1f1ef] dark:bg-[#2c2c2c] rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${(completedSubs / totalSubs) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Time & Recurrence Chip */}
      {(card.startTime || card.recurrence) && (
        <div className="flex items-center gap-1.5 text-[10px] text-[#787774] dark:text-[#9b9a97] mb-2 bg-[#fbfbfa] dark:bg-[#1a1a1a] px-2 py-1 rounded border border-[#e3e2e0]/60 dark:border-[#2e2e2e]/60">
          <Clock className="w-3 h-3 text-blue-500 shrink-0" />
          <span className="truncate">
            {card.startTime && card.endTime ? `${card.startTime} - ${card.endTime}` : card.startTime || ''}
            {card.recurrence ? ` • ${card.recurrence}` : ''}
          </span>
        </div>
      )}

      {/* Roadblock Problem Solving Badge if card has problem solving */}
      {card.problemSolving && (
        <div className="mb-2 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] font-medium text-amber-800 dark:text-amber-300 flex items-center justify-between">
          <span>🏴 {card.problemSolving.decision}: {card.problemSolving.category6M}</span>
          <span className="text-[9px] opacity-75">{card.problemSolving.dateLogged}</span>
        </div>
      )}

      {/* Card Footer: Focus Bursts, Due, Quick Actions */}
      <div className="flex items-center justify-between pt-1 border-t border-[#f1f1ef] dark:border-[#2a2a2a] text-[10px] text-[#787774] dark:text-[#9b9a97]">
        {/* Left: Bursts or Note indicator */}
        {isTask ? (
          <div className="flex items-center gap-1 font-mono font-medium text-blue-600 dark:text-blue-400">
            <Zap className="w-3 h-3" />
            <span>
              {card.burstsSpent || 0}/{card.bursts || 1}B ({( (card.bursts || 1) * 45)}m)
            </span>
          </div>
        ) : (
          <span className="text-[10px] text-[#787774] dark:text-[#9b9a97] italic">
            Reference Note
          </span>
        )}

        {/* Right: Quick Action Buttons */}
        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
          {onPreviewClick && (
            <button
              type="button"
              onClick={onPreviewClick}
              className="p-1 hover:bg-[#f1f1ef] dark:hover:bg-[#2c2c2c] rounded text-[#787774] hover:text-blue-600"
              title="Popout Preview (Markdown & Flowcharts)"
            >
              <Eye className="w-3 h-3" />
            </button>
          )}

          {onDuplicateClick && (
            <button
              type="button"
              onClick={onDuplicateClick}
              className="p-1 hover:bg-[#f1f1ef] dark:hover:bg-[#2c2c2c] rounded text-[#787774] hover:text-emerald-600"
              title="Duplicate card"
            >
              <Copy className="w-3 h-3" />
            </button>
          )}

          {onChatClick && (
            <button
              type="button"
              onClick={onChatClick}
              className={`p-1 rounded transition-all flex items-center gap-0.5 cursor-pointer ${
                hasUnreadNotification
                  ? 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-300 dark:border-indigo-700 ring-2 ring-indigo-400/40 animate-pulse font-bold shadow-xs'
                  : threadMessageCount && threadMessageCount > 0
                  ? 'hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20'
                  : 'hover:bg-[#f1f1ef] dark:hover:bg-[#2c2c2c] text-[#787774] hover:text-indigo-600'
              }`}
              title={
                hasUnreadNotification
                  ? 'New reply or mention directed at you in this card thread!'
                  : threadMessageCount && threadMessageCount > 0
                  ? `Card discussion thread (${threadMessageCount} message${threadMessageCount > 1 ? 's' : ''})`
                  : 'Open card discussion thread'
              }
            >
              <MessageSquare className="w-3 h-3" />
              {threadMessageCount && threadMessageCount > 0 && (
                <span className="text-[9px] font-mono font-bold px-0.5">
                  {threadMessageCount}
                </span>
              )}
            </button>
          )}

          {card.externalLink && (
            <a
              href={card.externalLink}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="p-1 hover:bg-[#f1f1ef] dark:hover:bg-[#2c2c2c] rounded text-[#787774] hover:text-blue-600"
              title="Open external resource"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          )}

          {isTask && (card.status === 'to-do' || card.status === 'in-progress') && (
            <button
              type="button"
              onClick={onStartTimer}
              className="p-1 hover:bg-blue-100 dark:hover:bg-blue-900/40 rounded text-blue-600 dark:text-blue-400"
              title="Start 45m Focus Burst"
            >
              <Zap className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

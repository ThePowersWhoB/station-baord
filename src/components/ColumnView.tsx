import React, { useState } from 'react';
import { Plus, MoreHorizontal, HelpCircle, Zap, RotateCcw } from 'lucide-react';
import { BoardColumn, CardItem } from '../types';
import { CardItemView } from './CardItemView';

interface ColumnViewProps {
  column: BoardColumn;
  cards: CardItem[];
  onCardClick: (card: CardItem) => void;
  onQuickAddCard: (columnId: string, title: string) => void;
  onStartTimer: (card: CardItem) => void;
  onDropCard: (cardId: string, targetColumnId: string) => void;
  onReorderCard?: (draggedCardId: string, targetCardId: string, position: 'before' | 'after') => void;
  onPreviewCard?: (card: CardItem) => void;
  onDuplicateCard?: (card: CardItem) => void;
  onChatCard?: (card: CardItem) => void;
  onCycleRoutines?: () => void;
  threadsMap?: Record<string, { messages: any[] }>;
  unreadCardsSet?: Set<string>;
}

export const ColumnView: React.FC<ColumnViewProps> = ({
  column,
  cards,
  onCardClick,
  onQuickAddCard,
  onStartTimer,
  onDropCard,
  onReorderCard,
  onPreviewCard,
  onDuplicateCard,
  onChatCard,
  onCycleRoutines,
  threadsMap,
  unreadCardsSet,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [dropTarget, setDropTarget] = useState<{ cardId: string; position: 'before' | 'after' } | null>(null);

  // Total bursts planned in this column
  const totalBursts = cards.reduce((sum, c) => sum + (c.type === 'task' ? c.bursts || 0 : 0), 0);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onQuickAddCard(column.id, newTitle.trim());
    setNewTitle('');
    setIsAdding(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    setDropTarget(null);
    const cardId = e.dataTransfer.getData('text/plain');
    if (cardId) {
      onDropCard(cardId, column.id);
    }
  };

  const handleCardDragOver = (e: React.DragEvent, targetCardId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const position = e.clientY < midY ? 'before' : 'after';
    setDropTarget({ cardId: targetCardId, position });
  };

  const handleCardDragLeave = (e: React.DragEvent, targetCardId: string) => {
    e.stopPropagation();
    // Only clear if leaving the card container itself
    const related = e.relatedTarget as HTMLElement;
    if (!related || !e.currentTarget.contains(related)) {
      setDropTarget(prev => prev?.cardId === targetCardId ? null : prev);
    }
  };

  const handleCardDrop = (e: React.DragEvent, targetCardId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const draggedId = e.dataTransfer.getData('text/plain');
    if (!draggedId) return;

    const currentPos = dropTarget?.position || 'after';
    setDropTarget(null);

    if (onReorderCard && draggedId !== targetCardId) {
      onReorderCard(draggedId, targetCardId, currentPos);
    } else {
      onDropCard(draggedId, column.id);
    }
  };

  const isSurrenderedCol = column.id === 'surrendered-milestones-objectives';
  const isReachedCol = column.id === 'reached-objectives-milestones';
  const isSprintCol = column.id === 'sprint';

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col w-72 sm:w-80 shrink-0 rounded-xl bg-[#f7f6f3] dark:bg-[#181818] border transition-all duration-150 h-full min-h-[560px] max-h-[calc(100dvh-110px)] ${
        isDragOver
          ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/10'
          : isSurrenderedCol
          ? 'border-amber-500/40 dark:border-amber-900/60'
          : isReachedCol
          ? 'border-emerald-500/40 dark:border-emerald-900/60'
          : 'border-[#e3e2e0] dark:border-[#262626]'
      }`}
    >
      {/* Column Header - Sticky to top */}
      <div className="shrink-0 sticky top-0 z-20 bg-[#f7f6f3] dark:bg-[#181818] rounded-t-xl p-3 pb-2 flex items-center justify-between gap-1.5 border-b border-[#e3e2e0]/80 dark:border-[#262626] shadow-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm shrink-0">{column.icon}</span>
          <h3 className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] truncate" title={column.name}>
            {column.name}
          </h3>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#e3e2e0] dark:bg-[#2c2c2c] text-[#787774] dark:text-[#9b9a97] shrink-0">
            {cards.length}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {column.id === 'routines' && onCycleRoutines && (
            <button
              type="button"
              onClick={onCycleRoutines}
              className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 font-medium text-[10px] flex items-center gap-1 border border-indigo-200/60 dark:border-indigo-800/50 transition-colors shadow-2xs"
              title="Cycle & Reset completed routine cards back to Routines for a new day"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Cycle</span>
            </button>
          )}

          {totalBursts > 0 && (
            <span
              className="text-[10px] font-mono text-blue-600 dark:text-blue-400 font-medium px-1.5 py-0.5 bg-blue-50 dark:bg-blue-950/40 rounded border border-blue-200/50 dark:border-blue-800/40"
              title={`Total ${totalBursts} focus bursts (${totalBursts * 45} mins deep work) in this column`}
            >
              ⚡{totalBursts}B
            </span>
          )}

          <button
            onClick={() => setIsAdding(true)}
            className="p-1 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-colors"
            title="Add card"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Surrendered Column Notice */}
      {isSurrenderedCol && (
        <div className="shrink-0 sticky top-[45px] z-10 px-3 py-1 bg-amber-500/10 dark:bg-amber-950/40 border-b border-amber-500/20 text-[10px] text-amber-800 dark:text-amber-300 flex items-center gap-1 backdrop-blur-xs">
          <span>🏴 Active Roadblock Issue Log</span>
        </div>
      )}

      {/* Quick Add Inline Input */}
      {isAdding && (
        <form onSubmit={handleAddSubmit} className="shrink-0 sticky top-[45px] z-10 p-2 border-b border-[#e3e2e0] dark:border-[#262626] bg-white dark:bg-[#202020] shadow-xs">
          <input
            type="text"
            placeholder="Enter card title..."
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            autoFocus
            className="w-full text-xs px-2 py-1.5 rounded border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] mb-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="text-[11px] px-2 py-1 text-[#787774] hover:bg-[#f1f1ef] rounded"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-[11px] px-2.5 py-1 bg-blue-600 text-white rounded font-medium hover:bg-blue-700"
            >
              Add Card
            </button>
          </div>
        </form>
      )}

      {/* Cards List - Responds dynamically to full column height */}
      <div className="p-2 space-y-2 overflow-y-auto flex-1 min-h-0">
        {cards.map(card => (
          <div
            key={card.id}
            className="relative transition-all"
            onDragOver={e => handleCardDragOver(e, card.id)}
            onDragLeave={e => handleCardDragLeave(e, card.id)}
            onDrop={e => handleCardDrop(e, card.id)}
          >
            {dropTarget?.cardId === card.id && dropTarget.position === 'before' && (
              <div className="h-1 bg-blue-500 rounded-full mb-1.5 shadow-sm animate-pulse" />
            )}

            <CardItemView
              card={card}
              onClick={() => onCardClick(card)}
              onStartTimer={e => {
                e.stopPropagation();
                onStartTimer(card);
              }}
              onPreviewClick={onPreviewCard ? (e) => {
                e.stopPropagation();
                onPreviewCard(card);
              } : undefined}
              onDuplicateClick={onDuplicateCard ? (e) => {
                e.stopPropagation();
                onDuplicateCard(card);
              } : undefined}
              onChatClick={onChatCard ? (e) => {
                e.stopPropagation();
                onChatCard(card);
              } : undefined}
              threadMessageCount={threadsMap?.[card.id]?.messages?.length || 0}
              hasUnreadNotification={unreadCardsSet?.has(card.id)}
            />

            {dropTarget?.cardId === card.id && dropTarget.position === 'after' && (
              <div className="h-1 bg-blue-500 rounded-full mt-1.5 shadow-sm animate-pulse" />
            )}
          </div>
        ))}

        {cards.length === 0 && !isAdding && (
          <div className="h-24 flex items-center justify-center text-[11px] text-[#787774]/60 dark:text-[#9b9a97]/50 italic">
            Drop cards here
          </div>
        )}
      </div>

      {/* Column Footer - Sticky to bottom with centered column title */}
      <div
        className="shrink-0 sticky bottom-0 z-20 bg-[#f7f6f3]/95 dark:bg-[#181818]/95 backdrop-blur-xs rounded-b-xl px-3 py-1.5 flex items-center justify-center gap-1.5 border-t border-[#e3e2e0]/80 dark:border-[#262626] shadow-2xs select-none"
        title={`${column.name} (${cards.length} card${cards.length !== 1 ? 's' : ''})`}
      >
        <span className="text-xs shrink-0 opacity-70">{column.icon}</span>
        <span className="text-[11px] font-semibold text-[#37352f] dark:text-[#e6e6e5] truncate max-w-[180px]">
          {column.name}
        </span>
        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-[#e3e2e0]/80 dark:bg-[#2c2c2c] text-[#787774] dark:text-[#9b9a97] shrink-0">
          {cards.length}
        </span>
        {totalBursts > 0 && (
          <span
            className="text-[9px] font-mono text-blue-600 dark:text-blue-400 font-medium px-1 py-0.2 bg-blue-50/80 dark:bg-blue-950/40 rounded border border-blue-200/40 dark:border-blue-800/30 shrink-0"
            title={`Total ${totalBursts} focus bursts (${totalBursts * 45} mins)`}
          >
            ⚡{totalBursts}B
          </span>
        )}
      </div>
    </div>
  );
};

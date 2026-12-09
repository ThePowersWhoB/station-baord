import React, { useState } from 'react';
import { CardItem, GoogleCalendarEvent } from '../types';
import { Archive, RotateCcw, Trash2, X, Search, Calendar, CheckSquare, Sparkles } from 'lucide-react';

interface ArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  archivedCards: CardItem[];
  archivedEvents: GoogleCalendarEvent[];
  onRestoreCard: (cardId: string) => void;
  onPermanentDeleteCard: (cardId: string) => void;
  onRestoreEvent: (eventId: string) => void;
  onPermanentDeleteEvent: (eventId: string) => void;
}

export const ArchiveModal: React.FC<ArchiveModalProps> = ({
  isOpen,
  onClose,
  archivedCards,
  archivedEvents,
  onRestoreCard,
  onPermanentDeleteCard,
  onRestoreEvent,
  onPermanentDeleteEvent,
}) => {
  const [activeTab, setActiveTab] = useState<'cards' | 'events'>('cards');
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const filteredCards = archivedCards.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.station.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredEvents = archivedEvents.filter(e =>
    e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.calendarStation.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1c1c1c] text-[#37352f] dark:text-[#e6e6e5] rounded-2xl max-w-2xl w-full border border-[#e3e2e0] dark:border-[#2c2c2c] shadow-2xl p-6 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#e3e2e0]/80 dark:border-[#2c2c2c]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 flex items-center justify-center shrink-0">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                Workspace Archives & Trash
              </h3>
              <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                Items archived from the Kanban board or Calendar Schedule can be restored at any time.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#787774] hover:text-[#37352f] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher & Search */}
        <div className="flex items-center justify-between gap-3 pt-3.5 pb-2 flex-wrap">
          <div className="flex items-center p-1 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fafaf9] dark:bg-[#181818] gap-1">
            <button
              onClick={() => setActiveTab('cards')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                activeTab === 'cards'
                  ? 'bg-white dark:bg-[#262626] text-[#37352f] dark:text-[#e6e6e5] shadow-xs'
                  : 'text-[#787774] hover:text-[#37352f]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Cards ({archivedCards.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('events')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                activeTab === 'events'
                  ? 'bg-white dark:bg-[#262626] text-[#37352f] dark:text-[#e6e6e5] shadow-xs'
                  : 'text-[#787774] hover:text-[#37352f]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Timeblocks ({archivedEvents.length})</span>
            </button>
          </div>

          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#787774]" />
            <input
              type="text"
              placeholder="Search archives..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] text-inherit placeholder-[#787774]/70 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto space-y-2 py-2 pr-1">
          {activeTab === 'cards' && (
            <>
              {filteredCards.map(card => (
                <div
                  key={card.id}
                  className="p-3 rounded-xl border border-[#e3e2e0]/80 dark:border-[#2c2c2c] bg-[#fafaf9] dark:bg-[#181818] flex items-center justify-between gap-3 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors shadow-2xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] font-mono text-[#787774] dark:text-[#9b9a97] mb-0.5">
                      <span className="font-bold text-[#37352f] dark:text-[#e6e6e5]">{card.id}</span>
                      <span>•</span>
                      <span className="uppercase px-1.5 py-0.2 rounded-md bg-neutral-200/80 dark:bg-neutral-800 text-[#555] dark:text-[#aaa]">{card.status}</span>
                      <span>•</span>
                      <span>{card.bursts || 1}B</span>
                    </div>
                    <div className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5] truncate">
                      {card.title}
                    </div>
                    <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] truncate mt-0.5">
                      {card.station}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreCard(card.id)}
                      className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 flex items-center gap-1 transition-colors shadow-2xs"
                      title="Restore card back to Kanban Board"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Permanently delete card "${card.title}"? This cannot be undone.`)) {
                          onPermanentDeleteCard(card.id);
                        }
                      }}
                      className="p-1.5 text-xs text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                      title="Permanently Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {filteredCards.length === 0 && (
                <div className="p-8 text-center text-[#787774] italic text-xs">
                  No archived cards found.
                </div>
              )}
            </>
          )}

          {activeTab === 'events' && (
            <>
              {filteredEvents.map(evt => (
                <div
                  key={evt.id}
                  className="p-3 rounded-xl border border-[#e3e2e0]/80 dark:border-[#2c2c2c] bg-[#fafaf9] dark:bg-[#181818] flex items-center justify-between gap-3 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors shadow-2xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] font-mono text-[#787774] dark:text-[#9b9a97] mb-0.5">
                      <span className="font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                        {evt.startTime} - {evt.endTime}
                      </span>
                      <span>•</span>
                      <span>{evt.recurrenceLabel || 'Weekly'}</span>
                    </div>
                    <div className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5] truncate">
                      {evt.title}
                    </div>
                    <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] truncate mt-0.5">
                      {evt.calendarStation}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreEvent(evt.id)}
                      className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 flex items-center gap-1 transition-colors shadow-2xs"
                      title="Restore timeblock back to Schedule"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Permanently delete timeblock "${evt.title}"? This cannot be undone.`)) {
                          onPermanentDeleteEvent(evt.id);
                        }
                      }}
                      className="p-1.5 text-xs text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                      title="Permanently Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {filteredEvents.length === 0 && (
                <div className="p-8 text-center text-[#787774] italic text-xs">
                  No archived timeblocks found.
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer info */}
        <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between text-[11px] text-[#787774]">
          <span className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-blue-500" />
            <span>Restoring returns cards to your Kanban board and timeblocks to your calendar schedule.</span>
          </span>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-[#f1f1ef]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

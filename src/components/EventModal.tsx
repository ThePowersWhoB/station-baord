import React, { useState, useMemo } from 'react';
import {
  X,
  Calendar,
  Clock,
  Link2,
  ExternalLink,
  Trash2,
  Check,
  Bell,
  User,
  Copy,
  PlusCircle,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Kanban,
  AlertCircle,
  Eye,
} from 'lucide-react';
import { MarkdownPreviewPopup } from './MarkdownPreviewPopup';
import { GoogleCalendarEvent, CardItem } from '../types';
import { CALENDAR_STATIONS_META, CalendarMeta } from '../data/initialEvents';
import { getStoredAuthState } from '../utils/googleCalendarOAuth';
import { createGoogleCalendarUrlForEvent } from '../utils/timeUtils';

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: GoogleCalendarEvent | null;
  allCards: CardItem[];
  onSaveEvent: (updatedEvent: GoogleCalendarEvent) => void;
  onDeleteEvent?: (eventId: string) => void;
  onDuplicateEvent?: (eventToDuplicate: GoogleCalendarEvent) => void;
  onCreateCardFromEvent?: (event: GoogleCalendarEvent) => string | void;
  onOpenLinkedCard?: (cardId: string) => void;
  stations?: CalendarMeta[];
}

const DAYS_NAMES = [
  { day: 0, short: 'Sun', label: 'Sunday' },
  { day: 1, short: 'Mon', label: 'Monday' },
  { day: 2, short: 'Tue', label: 'Tuesday' },
  { day: 3, short: 'Wed', label: 'Wednesday' },
  { day: 4, short: 'Thu', label: 'Thursday' },
  { day: 5, short: 'Fri', label: 'Friday' },
  { day: 6, short: 'Sat', label: 'Saturday' },
];

export const EventModal: React.FC<EventModalProps> = ({
  isOpen,
  onClose,
  event,
  allCards,
  onSaveEvent,
  onDeleteEvent,
  onDuplicateEvent,
  onCreateCardFromEvent,
  onOpenLinkedCard,
  stations,
}) => {
  if (!isOpen || !event) return null;

  const activeStations = stations && stations.length > 0 ? stations : CALENDAR_STATIONS_META;
  const [form, setForm] = useState<GoogleCalendarEvent>({ ...event });
  const [syncFeedback, setSyncFeedback] = useState<string>('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [descPreviewOpen, setDescPreviewOpen] = useState(false);
  const authState = getStoredAuthState();

  // Bootstrap linkedCardIds from legacy linkedCardId
  const initLinkedCardIds: string[] = event.linkedCardIds?.length
    ? event.linkedCardIds
    : event.linkedCardId
      ? [event.linkedCardId]
      : [];
  const [linkedCardIds, setLinkedCardIds] = useState<string[]>(initLinkedCardIds);

  // Strict Routine Column Binding: only routine cards can link to weekly recurring templates
  const routineCards = useMemo(() => {
    return allCards.filter(c => c.status === 'routines' || linkedCardIds.includes(c.id));
  }, [allCards, linkedCardIds]);

  // Auto-match detection: find a routine card whose title matches this routine event
  const matchingRoutine = useMemo(() => {
    if (linkedCardIds.length > 0) return null;
    const cleanEventTitle = (form.title || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
    if (!cleanEventTitle || cleanEventTitle.length < 3) return null;
    return routineCards.find(c => {
      const cleanCardTitle = (c.title || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
      return (
        c.status === 'routines' &&
        (cleanCardTitle === cleanEventTitle ||
          cleanCardTitle.includes(cleanEventTitle) ||
          cleanEventTitle.includes(cleanCardTitle))
      );
    });
  }, [routineCards, form.title, linkedCardIds]);

  const selectedMeta =
    activeStations.find(
      c => c.name === form.calendarStation || (c.prefix && form.calendarStation.includes(c.prefix))
    ) || activeStations[0];

  const handleDayToggle = (dayNum: number) => {
    const current = form.daysOfWeek || [];
    const exists = current.includes(dayNum);
    const updated = exists ? current.filter(d => d !== dayNum) : [...current, dayNum].sort();

    // update recurrence label
    const dayLabels = updated.map(d => DAYS_NAMES.find(dn => dn.day === d)?.short).join(', ');
    const label =
      updated.length === 5 && !updated.includes(0) && !updated.includes(6)
        ? 'Weekly on weekdays (Mon-Fri)'
        : updated.length === 7
        ? 'Every day'
        : updated.length > 0
        ? `Weekly on ${dayLabels}`
        : 'One-time / custom';

    setForm({
      ...form,
      daysOfWeek: updated,
      recurrenceLabel: label,
    });
  };

  // Shift start and end time by delta minutes (+15, -15, etc.)
  const handleShiftTime = (deltaMinutes: number) => {
    const shift = (timeStr: string) => {
      const [h, m] = timeStr.split(':').map(Number);
      let totalMins = h * 60 + m + deltaMinutes;
      if (totalMins < 0) totalMins += 24 * 60;
      totalMins = totalMins % (24 * 60);
      const newH = String(Math.floor(totalMins / 60)).padStart(2, '0');
      const newM = String(totalMins % 60).padStart(2, '0');
      return `${newH}:${newM}`;
    };

    setForm({
      ...form,
      startTime: shift(form.startTime),
      endTime: shift(form.endTime),
    });
  };

  // Toggle a card in the linked cards list
  const handleToggleLinkedCard = (cardId: string) => {
    setLinkedCardIds(prev =>
      prev.includes(cardId) ? prev.filter(id => id !== cardId) : [...prev, cardId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Dual-write: save array + first item as legacy compat
    onSaveEvent({
      ...form,
      linkedCardIds,
      linkedCardId: linkedCardIds[0] ?? undefined,
    });
    setSyncFeedback('Saved and updated in active schedule & local workspace files!');
    setTimeout(() => {
      onClose();
    }, 300);
  };

  const handleDuplicate = () => {
    if (onDuplicateEvent) {
      onDuplicateEvent(form);
      onClose();
    }
  };

  const handleCreateKanbanCard = () => {
    if (onCreateCardFromEvent) {
      const createdId = onCreateCardFromEvent(form);
      if (typeof createdId === 'string') {
        setLinkedCardIds(prev => [...prev, createdId]);
      }
      setSyncFeedback('Created new Routine task card in Routines column!');
    }
  };

  // Direct Google Calendar web event URL
  const gcalWebUrl = createGoogleCalendarUrlForEvent(form, window.location.origin);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-5 animate-fadeIn overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1c1c1c] text-[#37352f] dark:text-[#e6e6e5] rounded-2xl max-w-xl w-full border border-[#e3e2e0] dark:border-[#2c2c2c] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Bar (Minimalist Notion/Linear Style) */}
        <div className="px-5 py-3 border-b border-[#e3e2e0]/80 dark:border-[#2c2c2c] flex items-center justify-between gap-2.5 bg-[#fafafa] dark:bg-[#181818]">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Station Pill */}
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border shadow-2xs"
              style={{
                backgroundColor: `${selectedMeta.color}15`,
                color: selectedMeta.color,
                borderColor: `${selectedMeta.color}35`,
              }}
            >
              <span>{selectedMeta.icon}</span>
              <span>{selectedMeta.shortName || selectedMeta.name}</span>
            </span>

            <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[#787774] dark:text-[#9b9a97]">
              {form.id.startsWith('GCAL') ? 'Synced / Prelim' : 'Custom'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {onDuplicateEvent && (
              <button
                type="button"
                onClick={handleDuplicate}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#37352f] dark:text-[#e6e6e5] transition-colors flex items-center gap-1 text-xs font-medium"
                title="Duplicate this timeblock event"
              >
                <Copy className="w-3 h-3 text-[#787774]" />
                <span className="hidden sm:inline">Duplicate</span>
              </button>
            )}

            <a
              href={gcalWebUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-900 text-xs font-medium flex items-center gap-1 transition-colors shadow-2xs"
              title="Open or add in Google Calendar"
            >
              <span>GCal</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              onClick={onClose}
              className="p-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sync & Auth Status Ribbon */}
        <div className="bg-[#fafaf9] dark:bg-[#181818] px-5 py-1.5 border-b border-[#e3e2e0]/60 dark:border-[#2a2a2a] flex items-center justify-between text-[11px] text-[#787774] dark:text-[#9b9a97]">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                authState.isSignedIn ? 'bg-emerald-500 animate-pulse' : 'bg-blue-500'
              }`}
            />
            <span className="font-mono text-[10px]">
              {authState.isSignedIn
                ? `Account: ${authState.userEmail}`
                : 'Local Offline Schedule'}
            </span>
          </div>

          <span className="text-[10px] text-[#787774]/70 font-mono">
            {form.startTime} - {form.endTime}
          </span>
        </div>

        {/* Feedback alert */}
        {syncFeedback && (
          <div className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 px-5 py-2 text-xs flex items-center gap-2 border-b border-emerald-200 dark:border-emerald-800">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{syncFeedback}</span>
          </div>
        )}

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto text-xs flex-1">
          {/* Event Title (Notion Style) */}
          <div className="pb-1 border-b border-[#e3e2e0]/60 dark:border-[#2a2a2a]">
            <input
              type="text"
              required
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Event Title (Focus of the Moment)..."
              className="w-full text-base sm:text-lg font-bold bg-transparent border-0 text-[#37352f] dark:text-[#e6e6e5] placeholder-[#787774]/50 focus:outline-none py-1 px-0"
            />
          </div>

          {/* Properties Grid */}
          <div className="p-4 bg-[#fbfbfa] dark:bg-[#181818] rounded-xl border border-[#e3e2e0]/80 dark:border-[#2a2a2a] space-y-3.5 shadow-2xs">
            {/* Calendar Station Selector */}
            <div>
              <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                Optimization Station Calendar Category
              </label>
              <select
                value={form.calendarStation}
                onChange={e => {
                  const newStation = e.target.value;
                  const meta = activeStations.find(c => c.name === newStation);
                  setForm({
                    ...form,
                    calendarStation: newStation,
                    color: meta?.color || form.color,
                  });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
              >
                {activeStations.map(meta => (
                  <option key={meta.name} value={meta.name}>
                    {meta.icon} {meta.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Time and Quick Shift Controls */}
            <div className="pt-2 border-t border-[#e3e2e0]/60 dark:border-[#282828]">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-blue-500" />
                  <span>Timeblock Schedule</span>
                </label>

                {/* Quick Arrange / Nudge buttons */}
                <div className="flex items-center gap-1">
                  <span className="text-[9px] text-[#787774] font-mono mr-0.5">Shift:</span>
                  {[-30, -15, 15, 30].map(delta => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => handleShiftTime(delta)}
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] hover:bg-[#f1f1ef] dark:hover:bg-[#2c2c2c] text-[#787774] dark:text-[#9b9a97] transition-colors"
                    >
                      {delta > 0 ? `+${delta}m` : `${delta}m`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] text-[#787774] block mb-1">Start Time</span>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={e => setForm({ ...form, startTime: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] font-mono text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-[#787774] block mb-1">End Time</span>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={e => setForm({ ...form, endTime: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] font-mono text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Days of Week Recurrence Pills */}
            <div className="pt-2 border-t border-[#e3e2e0]/60 dark:border-[#282828]">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                  Weekly Recurrence Pattern
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setForm({
                        ...form,
                        daysOfWeek: [1, 2, 3, 4, 5],
                        recurrenceLabel: 'Weekly on weekdays (Mon-Fri)',
                      });
                    }}
                    className="px-2 py-0.5 text-[10px] rounded-md border border-[#e3e2e0] dark:border-[#333] text-[#787774] hover:bg-neutral-100 dark:hover:bg-[#282828]"
                  >
                    Weekdays
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForm({
                        ...form,
                        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
                        recurrenceLabel: 'Every day',
                      });
                    }}
                    className="px-2 py-0.5 text-[10px] rounded-md border border-[#e3e2e0] dark:border-[#333] text-[#787774] hover:bg-neutral-100 dark:hover:bg-[#282828]"
                  >
                    Daily
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {DAYS_NAMES.map(d => {
                  const isSelected = form.daysOfWeek?.includes(d.day);
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => handleDayToggle(d.day)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 shadow-2xs'
                          : 'bg-white dark:bg-[#222] border border-[#e3e2e0] dark:border-[#333] text-[#787774] dark:text-[#9b9a97] hover:bg-[#f1f1ef]'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
              <span className="text-[10px] text-[#787774] dark:text-[#9b9a97] block mt-1.5 font-mono">
                Pattern: <strong className="text-blue-600 dark:text-blue-400 font-sans">{form.recurrenceLabel}</strong>
              </span>
            </div>
          </div>

          {/* App Card Linkage — Multi-card checklist */}
          <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/40 space-y-2 shadow-2xs">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Link to Routine Task Cards</span>
                {linkedCardIds.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">{linkedCardIds.length}</span>
                )}
              </label>
              <button
                type="button"
                onClick={handleCreateKanbanCard}
                className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-semibold flex items-center gap-1 shadow-xs"
              >
                <Kanban className="w-2.5 h-2.5" />
                <span>+ New Card</span>
              </button>
            </div>

            {/* Auto-match Recommendation Pill */}
            {matchingRoutine && (
              <div className="flex items-center justify-between p-2 rounded-lg bg-blue-100/80 dark:bg-blue-900/50 border border-blue-300 dark:border-blue-700 text-xs animate-fadeIn">
                <div className="flex items-center gap-1.5 text-blue-900 dark:text-blue-200 truncate min-w-0">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 animate-pulse" />
                  <span className="truncate text-[11px]">
                    Match in Routines: <strong>[{matchingRoutine.id}]</strong> {matchingRoutine.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleLinkedCard(matchingRoutine.id)}
                  className="px-2 py-0.5 rounded bg-blue-600 text-white font-bold text-[10px] hover:bg-blue-700 shrink-0 shadow-2xs ml-2"
                >
                  Auto-Link
                </button>
              </div>
            )}

            {/* Checklist of Routine Cards */}
            <div className="max-h-44 overflow-y-auto rounded-lg border border-blue-200/60 dark:border-blue-900/40 bg-white dark:bg-[#1a1a1a] divide-y divide-blue-100 dark:divide-blue-900/30">
              {routineCards.length === 0 ? (
                <p className="px-3 py-4 text-[11px] text-[#787774] dark:text-[#9b9a97] text-center">
                  No Routines-column cards yet. Create one using "+ New Card".
                </p>
              ) : (
                routineCards.map(c => {
                  const isLinked = linkedCardIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center gap-2 px-3 py-2 text-[11px] transition-colors ${
                        isLinked ? 'bg-blue-50/60 dark:bg-blue-950/20' : 'hover:bg-neutral-50 dark:hover:bg-[#222]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isLinked}
                        onChange={() => handleToggleLinkedCard(c.id)}
                        className="w-3.5 h-3.5 accent-blue-600 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="font-mono text-[10px] text-[#787774] dark:text-[#666] mr-1">[{c.id}]</span>
                        <span className={`truncate ${isLinked ? 'text-blue-800 dark:text-blue-300 font-medium' : 'text-[#37352f] dark:text-[#e6e6e5]'}`}>
                          {c.title}
                        </span>
                      </div>
                      {isLinked && (
                        <button
                          type="button"
                          onClick={() => onOpenLinkedCard?.(c.id)}
                          className="shrink-0 flex items-center gap-0.5 text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <p className="text-[10px] text-[#787774] dark:text-[#9b9a97] leading-relaxed">
              Linked cards inherit this event's recurring schedule (days + time) as their default. They can individually override via their card popup.
            </p>
          </div>

          {/* External Workspace Link (Trello / Card URL) */}
          <div>
            <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <ExternalLink className="w-3 h-3 text-neutral-400" />
                <span>External Workspace / Trello Link</span>
              </span>
              {form.linkedWorkspaceUrl && (
                <a
                  href={form.linkedWorkspaceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline text-[10px]"
                >
                  Open link
                </a>
              )}
            </label>
            <input
              type="url"
              value={form.linkedWorkspaceUrl || ''}
              onChange={e => setForm({ ...form, linkedWorkspaceUrl: e.target.value || undefined })}
              placeholder="e.g. https://trello.com/b/2cjJIYCz/1-my-lifestyle-career-optimization-station"
              className="w-full px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] font-mono text-xs text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Description / Instructions */}
          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
              <span>Event Description &amp; Focus Instructions</span>
              <button
                type="button"
                onClick={() => setDescPreviewOpen(true)}
                className="p-0.5 rounded hover:bg-[#e3e2e0] dark:hover:bg-[#2e2e2e] text-[#787774] hover:text-blue-600 transition-colors"
                title="Preview as Markdown &amp; Mermaid"
              >
                <Eye className="w-3 h-3" />
              </button>
            </label>
            <textarea
              rows={3}
              value={form.description || ''}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="Provide context on what the focus is to be at the time in moment..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] resize-y text-xs leading-relaxed text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <MarkdownPreviewPopup
            isOpen={descPreviewOpen}
            onClose={() => setDescPreviewOpen(false)}
            title={form.title || "Event Description"}
            content={form.description || ''}
          />

          {/* Notifications & Creator */}
          <div className="grid grid-cols-2 gap-3 text-[11px] text-[#787774] dark:text-[#9b9a97] pt-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
            <div className="flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-neutral-400" />
              <span>Alerts: {form.notifications?.join(', ') || '5m, 15m before'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-neutral-400" />
              <span>Creator: {form.creator || 'Bonga Ngubo'}</span>
            </div>
          </div>

          {deleteError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-bold">Cannot Delete Timeblock Event</div>
                <div className="text-[11px] mt-0.5">{deleteError}</div>
                <button
                  type="button"
                  onClick={() => {
                    setLinkedCardIds([]);
                    setDeleteError(null);
                  }}
                  className="mt-2 px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold text-[10px] flex items-center gap-1"
                >
                  <span>Unlink All Cards & Delete</span>
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
            {onDeleteEvent && (
              <button
                type="button"
                onClick={() => {
                  if (linkedCardIds.length > 0) {
                    setDeleteError(
                      `${linkedCardIds.length} task card${linkedCardIds.length > 1 ? 's are' : ' is'} currently linked to this timeblock. Unlink all cards before deleting.`
                    );
                    return;
                  }
                  if (confirm(`Delete timeblock event "${form.title}"? It will be moved to Archives and can be restored.`)) {
                    onDeleteEvent(form.id);
                    onClose();
                  }
                }}
                className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 text-xs font-medium transition-colors ${
                  linkedCardIds.length > 0
                    ? 'border-neutral-200 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
                    : 'border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                }`}
                title={linkedCardIds.length > 0 ? `Cannot delete: ${linkedCardIds.length} card(s) linked to this block` : 'Delete timeblock event'}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Event</span>
              </button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#787774] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] font-medium text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

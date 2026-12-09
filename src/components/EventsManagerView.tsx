import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Calendar,
  Plus,
  Clock,
  Link2,
  ExternalLink,
  Edit3,
  Filter,
  Check,
  Sparkles,
  Info,
  CalendarCheck,
  Copy,
  Download,
  Upload,
  ArrowRight,
  RefreshCw,
  FolderPlus,
  Layers,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Kanban,
  Eye,
  CalendarDays,
  CalendarRange,
  Zap,
  Edit2,
  Archive,
  AlertCircle,
} from 'lucide-react';
import { GoogleCalendarEvent, CardItem } from '../types';
import { CALENDAR_STATIONS_META, CalendarMeta } from '../data/initialEvents';
import { StationModal } from './StationModal';
import { getActiveGoogleCalendarEvent, isStationMatch } from '../utils/calendarSyncUtils';
import {
  CALENDAR_TEMPLATES,
  exportEventsTemplateAsJson,
  parseEventsTemplateFromJson,
} from '../data/calendarTemplates';
import { createGoogleCalendarUrlForEvent } from '../utils/timeUtils';
import { MarkdownPreviewPopup } from './MarkdownPreviewPopup';

interface EventsManagerViewProps {
  events: GoogleCalendarEvent[];
  allCards: CardItem[];
  activeStationFilter: string;
  onSelectStationFilter: (stationName: string) => void;
  onEditEvent: (event: GoogleCalendarEvent) => void;
  onDuplicateEvent: (event: GoogleCalendarEvent) => void;
  onNewEvent: (dayId?: number) => void;
  onSaveEvent?: (event: GoogleCalendarEvent) => void;
  onApplyTemplate: (templateEvents: GoogleCalendarEvent[], templateName: string) => void;
  onShiftEventTime?: (eventId: string, deltaMinutes: number) => void;
  onCreateCardFromEvent?: (event: GoogleCalendarEvent) => string | void;
  onOpenLinkedCard: (cardId: string) => void;
  stations?: CalendarMeta[];
  onAddStation?: (station: CalendarMeta) => void;
  onUpdateStation?: (station: CalendarMeta, oldStationName?: string) => void;
  onDeleteStation?: (stationName: string) => void;
  onOpenArchive?: () => void;
  onOpenSync?: (tab?: any) => void;
}

const DAYS = [
  { id: 1, name: 'Monday', short: 'Mon' },
  { id: 2, name: 'Tuesday', short: 'Tue' },
  { id: 3, name: 'Wednesday', short: 'Wed' },
  { id: 4, name: 'Thursday', short: 'Thu' },
  { id: 5, name: 'Friday', short: 'Fri' },
  { id: 6, name: 'Saturday', short: 'Sat' },
  { id: 0, name: 'Sunday', short: 'Sun' },
];

export const EventsManagerView: React.FC<EventsManagerViewProps> = ({
  events,
  allCards,
  activeStationFilter,
  onSelectStationFilter,
  onEditEvent,
  onDuplicateEvent,
  onNewEvent,
  onSaveEvent,
  onApplyTemplate,
  onShiftEventTime,
  onCreateCardFromEvent,
  onOpenLinkedCard,
  stations,
  onAddStation,
  onUpdateStation,
  onDeleteStation,
  onOpenArchive,
  onOpenSync,
}) => {
  const activeStations = stations && stations.length > 0 ? stations : CALENDAR_STATIONS_META;

  const [selectedCalendarFilter, setSelectedCalendarFilter] = useState<string>(activeStationFilter || 'all');
  const [showTemplatesModal, setShowTemplatesModal] = useState<boolean>(false);
  const [templateNotification, setTemplateNotification] = useState<string>('');
  const [dragOverDayId, setDragOverDayId] = useState<number | null>(null);
  
  // Collapsible Weekly Timeblocks Schedule & Focus Grid state
  const [isWeeklyGridExpanded, setIsWeeklyGridExpanded] = useState<boolean>(() => {
    try {
      const s = localStorage.getItem('unimind_weekly_grid_expanded_v1');
      return s !== null ? JSON.parse(s) : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('unimind_weekly_grid_expanded_v1', JSON.stringify(isWeeklyGridExpanded));
    } catch (e) {
      console.warn('LocalStorage error:', e);
    }
  }, [isWeeklyGridExpanded]);

  // Collapsible Optimization Station Calendars state (minimized by default)
  const [isStationsGridExpanded, setIsStationsGridExpanded] = useState<boolean>(() => {
    try {
      const s = localStorage.getItem('unimind_stations_grid_expanded_v1');
      return s !== null ? JSON.parse(s) : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('unimind_stations_grid_expanded_v1', JSON.stringify(isStationsGridExpanded));
    } catch (e) {
      console.warn('LocalStorage error:', e);
    }
  }, [isStationsGridExpanded]);

  // Sync local calendar filter dropdown whenever global activeStationFilter changes
  useEffect(() => {
    setSelectedCalendarFilter(activeStationFilter || 'all');
  }, [activeStationFilter]);

  // Station create / edit modal states
  const [isStationModalOpen, setIsStationModalOpen] = useState<boolean>(false);
  const [editingStation, setEditingStation] = useState<CalendarMeta | null>(null);

  // Read-only bottom schedule view states
  const [scheduleViewMode, setScheduleViewMode] = useState<'day' | 'week' | 'month' | 'year'>('day');
  const [viewOnlyEvent, setViewOnlyEvent] = useState<GoogleCalendarEvent | null>(null);
  const [previewEventDesc, setPreviewEventDesc] = useState<{ title: string; description: string } | null>(null);
  
  // Current day and next day indices
  const todayDayNum = new Date().getDay(); // 0 is Sunday, 1 is Monday, etc.
  const nextDayNum = (todayDayNum + 1) % 7;
  const [selectedScheduleDay, setSelectedScheduleDay] = useState<number>(todayDayNum);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeEventNow = getActiveGoogleCalendarEvent(events);

  // Calculate current event and next upcoming event for today to highlight Optimization Station cards
  const todayAllEvents = useMemo(() => {
    return events
      .filter(e => e.daysOfWeek && e.daysOfWeek.includes(todayDayNum))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [events, todayDayNum]);

  const { currentStationName, nextStationName } = useMemo(() => {
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    let curEvt: GoogleCalendarEvent | null = null;
    let nxtEvt: GoogleCalendarEvent | null = null;

    for (let i = 0; i < todayAllEvents.length; i++) {
      const [sh, sm] = todayAllEvents[i].startTime.split(':').map(Number);
      const [eh, em] = todayAllEvents[i].endTime.split(':').map(Number);
      const sMins = sh * 60 + sm;
      const eMins = eh * 60 + em;
      if (nowMins >= sMins && nowMins < eMins) {
        curEvt = todayAllEvents[i];
        if (i + 1 < todayAllEvents.length) {
          nxtEvt = todayAllEvents[i + 1];
        }
        break;
      }
    }

    if (!curEvt) {
      // Find first upcoming event starting after now today
      for (let i = 0; i < todayAllEvents.length; i++) {
        const [sh, sm] = todayAllEvents[i].startTime.split(':').map(Number);
        if (sh * 60 + sm > nowMins) {
          nxtEvt = todayAllEvents[i];
          break;
        }
      }
    }

    return {
      currentStationName: curEvt?.calendarStation || null,
      nextStationName: nxtEvt?.calendarStation || null,
    };
  }, [todayAllEvents]);

  // Filter events by BOTH global station filter (from header chips) AND local calendar filter dropdown
  const displayedEvents = events.filter(e => {
    // Global station filter (from StationFilter chips in App header)
    if (activeStationFilter !== 'all' && !isStationMatch(e.calendarStation, activeStationFilter)) {
      return false;
    }
    // Local "Filter view" dropdown within this view
    if (selectedCalendarFilter !== 'all' && !isStationMatch(e.calendarStation, selectedCalendarFilter)) {
      return false;
    }
    return true;
  });

  const getEventsForDay = (dayNum: number) => {
    return displayedEvents
      .filter(e => e.daysOfWeek && e.daysOfWeek.includes(dayNum))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  };

  // Drag and Drop event between day columns
  const handleDragStart = (e: React.DragEvent, evt: GoogleCalendarEvent, sourceDay: number) => {
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({ eventId: evt.id, sourceDay })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnDay = (e: React.DragEvent, targetDayId: number) => {
    e.preventDefault();
    setDragOverDayId(null);
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const data = JSON.parse(raw);
      const { eventId, sourceDay } = data;
      if (sourceDay === targetDayId) return;

      const evtToMove = events.find(ev => ev.id === eventId);
      if (!evtToMove) return;

      const targetDayObj = DAYS.find(d => d.id === targetDayId);
      const sourceDayObj = DAYS.find(d => d.id === sourceDay);

      let updatedDays: number[];
      let updatedRecurrenceLabel = evtToMove.recurrenceLabel;

      if (!evtToMove.daysOfWeek || evtToMove.daysOfWeek.length <= 1) {
        // Single-day event moved to new day
        updatedDays = [targetDayId];
        updatedRecurrenceLabel = `Weekly on ${targetDayObj?.name || 'day'}`;
      } else {
        // Routine with multiple days: shift this occurrence to target day
        const filtered = evtToMove.daysOfWeek.filter(d => d !== sourceDay);
        if (!filtered.includes(targetDayId)) {
          filtered.push(targetDayId);
        }
        updatedDays = filtered.sort();
        // Keep routine label or refine
        if (updatedDays.length === 5 && [1, 2, 3, 4, 5].every(d => updatedDays.includes(d))) {
          updatedRecurrenceLabel = 'Weekly on weekdays';
        } else if (updatedDays.length === 7) {
          updatedRecurrenceLabel = 'Daily';
        } else {
          updatedRecurrenceLabel = `Weekly on ${updatedDays.map(d => DAYS.find(day => day.id === d)?.short).join(', ')}`;
        }
      }

      const updatedEvent: GoogleCalendarEvent = {
        ...evtToMove,
        daysOfWeek: updatedDays,
        recurrenceLabel: updatedRecurrenceLabel,
      };

      if (onSaveEvent) {
        onSaveEvent(updatedEvent);
      }

      setTemplateNotification(`Moved "${evtToMove.title}" from ${sourceDayObj?.name} to ${targetDayObj?.name}!`);
      setTimeout(() => setTemplateNotification(''), 3500);
    } catch (err) {
      console.error('Failed to move event between days:', err);
    }
  };

  // Export current schedule as JSON template
  const handleExportTemplate = () => {
    const json = exportEventsTemplateAsJson('Custom Workspace Schedule', events);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calendar-station-templates-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setTemplateNotification('Exported current calendar events as JSON template!');
    setTimeout(() => setTemplateNotification(''), 3000);
  };

  // Import JSON template
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = evt => {
      try {
        const text = evt.target?.result as string;
        const imported = parseEventsTemplateFromJson(text);
        if (imported.length > 0) {
          onApplyTemplate(imported, file.name.replace('.json', ''));
          setTemplateNotification(`Successfully imported ${imported.length} events from ${file.name}!`);
          setShowTemplatesModal(false);
          setTimeout(() => setTemplateNotification(''), 4000);
        }
      } catch (err: any) {
        alert('Failed to parse JSON template: ' + (err.message || err));
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Calculate annual cadence hours for the Year View
  const stationCadenceSummary = activeStations.map(meta => {
    const stationEvts = events.filter(e => isStationMatch(e.calendarStation, meta.name));
    let weeklyMinutes = 0;
    stationEvts.forEach(evt => {
      const [sh, sm] = evt.startTime.split(':').map(Number);
      const [eh, em] = evt.endTime.split(':').map(Number);
      let durationMins = (eh * 60 + em) - (sh * 60 + sm);
      if (durationMins < 0) durationMins += 24 * 60;
      const daysCount = evt.daysOfWeek?.length || 1;
      weeklyMinutes += durationMins * daysCount;
    });
    const weeklyHours = (weeklyMinutes / 60);
    const annualHours = weeklyHours * 52;
    return {
      meta,
      eventCount: stationEvts.length,
      weeklyHours: weeklyHours.toFixed(1),
      annualHours: Math.round(annualHours),
    };
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Notification toast */}
      {templateNotification && (
        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 animate-fadeIn shadow-xs">
          <Check className="w-4 h-4 text-blue-600 shrink-0" />
          <span>{templateNotification}</span>
        </div>
      )}

      {/* 1. Calendar Schedule View (Read-Only) - Top Section */}
      <div className="bg-white dark:bg-[#202020] rounded-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] p-4 sm:p-5 shadow-xs text-xs overflow-hidden">
        {/* Header with View Tabs & Export */}
        <div className="flex flex-wrap items-center justify-between pb-3 mb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e] gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                Calendar Schedule View (Read-Only)
              </h3>
            </div>
            <span className="text-[11px] text-[#787774]">
              View timeblock schedule across Day, Week, Month, and Year cadences. Manage stations and timeblocks in the sections below.
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode Switcher: Day, Week, Month, Year */}
            <div className="flex items-center p-0.5 rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a]">
              <button
                type="button"
                onClick={() => setScheduleViewMode('day')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  scheduleViewMode === 'day'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                }`}
              >
                Day
              </button>
              <button
                type="button"
                onClick={() => setScheduleViewMode('week')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  scheduleViewMode === 'week'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                }`}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setScheduleViewMode('month')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  scheduleViewMode === 'month'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                }`}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => setScheduleViewMode('year')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  scheduleViewMode === 'year'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                }`}
              >
                Year / Cadences
              </button>
            </div>

            {/* Export JSON Template button */}
            <button
              onClick={handleExportTemplate}
              className="text-xs px-2.5 py-1 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 text-[#787774] flex items-center gap-1 shadow-xs transition-colors"
              title="Export schedule as JSON template"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Template JSON</span>
            </button>
          </div>
        </div>

        {/* Schedule View 1: Day View */}
        {scheduleViewMode === 'day' && (() => {
          const dayEvents = getEventsForDay(selectedScheduleDay);
          const isToday = selectedScheduleDay === todayDayNum;
          let currentIdx = -1;
          let nextIdx = -1;

          if (isToday && dayEvents.length > 0) {
            const now = new Date();
            const nowMins = now.getHours() * 60 + now.getMinutes();
            for (let i = 0; i < dayEvents.length; i++) {
              const [sh, sm] = dayEvents[i].startTime.split(':').map(Number);
              const [eh, em] = dayEvents[i].endTime.split(':').map(Number);
              const startMins = sh * 60 + sm;
              const endMins = eh * 60 + em;
              if (nowMins >= startMins && nowMins < endMins) {
                currentIdx = i;
              }
            }
            if (currentIdx >= 0 && currentIdx + 1 < dayEvents.length) {
              nextIdx = currentIdx + 1;
            } else if (currentIdx < 0) {
              for (let i = 0; i < dayEvents.length; i++) {
                const [sh, sm] = dayEvents[i].startTime.split(':').map(Number);
                if (sh * 60 + sm > nowMins) {
                  nextIdx = i;
                  break;
                }
              }
            }
          }

          return (
            <div className="space-y-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {DAYS.map(d => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedScheduleDay(d.id)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors shrink-0 flex items-center gap-1.5 ${
                      selectedScheduleDay === d.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-[#787774] hover:bg-neutral-200 dark:hover:bg-neutral-700'
                    }`}
                  >
                    <span>{d.name}</span>
                    {d.id === todayDayNum && (
                      <span className={`px-1 py-0.2 text-[8px] font-bold uppercase rounded ${
                        selectedScheduleDay === d.id ? 'bg-white/20 text-white' : 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300'
                      }`}>
                        Today
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-[#e3e2e0]/60 dark:divide-[#2e2e2e]/60 border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl overflow-hidden">
                {dayEvents.map((evt, idx) => {
                  const meta =
                    activeStations.find(c => isStationMatch(c.name, evt.calendarStation)) ||
                    activeStations[0];
                  const isCurrent = idx === currentIdx;
                  const isNext = idx === nextIdx;

                  return (
                    <div
                      key={evt.id}
                      onClick={() => setViewOnlyEvent(evt)}
                      className={`p-3 flex items-center justify-between cursor-pointer transition-all ${
                        isCurrent
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-l-4 border-l-emerald-500 shadow-xs'
                          : isNext
                          ? 'bg-amber-50/90 dark:bg-amber-950/30 border-l-4 border-l-amber-500 shadow-xs'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40 border-l-4 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`font-mono text-xs font-bold w-24 shrink-0 ${
                          isCurrent
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : isNext
                            ? 'text-amber-800 dark:text-amber-300'
                            : 'text-[#37352f] dark:text-[#e6e6e5]'
                        }`}>
                          {evt.startTime} - {evt.endTime}
                        </span>

                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: evt.color || meta.color }}
                        />

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                              {evt.title}
                            </span>

                            {isCurrent && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-600 text-white uppercase tracking-wider shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                NOW
                              </span>
                            )}

                            {isNext && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500 text-white uppercase tracking-wider shadow-2xs">
                                UP NEXT
                              </span>
                            )}

                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                              style={{
                                backgroundColor: (evt.color || meta.color) + '15',
                                color: evt.color || meta.color,
                              }}
                            >
                              {meta.icon} {meta.shortName}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-[#787774] mt-0.5">
                            <span>{evt.recurrenceLabel}</span>
                            {evt.description && (
                              <>
                                <span>•</span>
                                <span className="truncate max-w-[200px] sm:max-w-md">
                                  {evt.description}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-[#787774] shrink-0">
                        {evt.linkedCardId ? (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onOpenLinkedCard(evt.linkedCardId!);
                            }}
                            className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-mono text-[10px] hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors flex items-center gap-1 shadow-2xs"
                            title={`Jump to routine card: [${evt.linkedCardId}]`}
                          >
                            <Link2 className="w-2.5 h-2.5" />
                            <span>{evt.linkedCardId}</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-[#787774]/70 px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800/60 font-medium">
                            Routine block
                          </span>
                        )}
                        <a
                          href={createGoogleCalendarUrlForEvent(evt, window.location.origin)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={e => e.stopPropagation()}
                          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[#787774] hover:text-blue-600 transition-colors"
                          title="Add / Sync this routine event to Google Calendar"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setPreviewEventDesc({ title: evt.title, description: evt.description || '' });
                          }}
                          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[#787774] hover:text-blue-600 transition-colors"
                          title="Preview description & focus instructions (Markdown & Mermaid)"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {dayEvents.length === 0 && (
                  <div className="p-8 text-center text-[#787774] italic">
                    No timeblocks scheduled for {DAYS.find(d => d.id === selectedScheduleDay)?.name}.
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Schedule View 2: Week View (Full 7-day timeline matrix) */}
        {scheduleViewMode === 'week' && (
          <div className="space-y-2 overflow-x-auto">
            <div className="grid grid-cols-7 gap-2 min-w-[700px] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl p-3 bg-[#fbfbfa]/50 dark:bg-[#1a1a1a]/50">
              {DAYS.map(day => {
                const dayEvts = getEventsForDay(day.id);
                const isToday = day.id === todayDayNum;
                const isTomorrow = day.id === nextDayNum;

                // Compute current and next event indices for today's column
                let currentIdx = -1;
                let nextIdx = -1;
                if (isToday && dayEvts.length > 0) {
                  const now = new Date();
                  const nowMins = now.getHours() * 60 + now.getMinutes();
                  for (let i = 0; i < dayEvts.length; i++) {
                    const [sh, sm] = dayEvts[i].startTime.split(':').map(Number);
                    const [eh, em] = dayEvts[i].endTime.split(':').map(Number);
                    const startMins = sh * 60 + sm;
                    const endMins = eh * 60 + em;
                    if (nowMins >= startMins && nowMins < endMins) {
                      currentIdx = i;
                    }
                  }
                  if (currentIdx >= 0 && currentIdx + 1 < dayEvts.length) {
                    nextIdx = currentIdx + 1;
                  } else if (currentIdx < 0) {
                    for (let i = 0; i < dayEvts.length; i++) {
                      const [sh, sm] = dayEvts[i].startTime.split(':').map(Number);
                      if (sh * 60 + sm > nowMins) {
                        nextIdx = i;
                        break;
                      }
                    }
                  }
                }

                return (
                  <div key={day.id} className="space-y-1.5 flex flex-col h-full">
                    <div className={`font-bold text-[11px] pb-1 border-b flex items-center justify-between gap-1 ${
                      isToday
                        ? 'text-blue-600 dark:text-blue-400 border-blue-400 dark:border-blue-600'
                        : isTomorrow
                        ? 'text-indigo-600 dark:text-indigo-400 border-indigo-300 dark:border-indigo-700'
                        : 'text-[#37352f] dark:text-[#e6e6e5] border-[#e3e2e0] dark:border-[#2a2a2a]'
                    }`}>
                      <span className="flex items-center gap-1">
                        {day.short}
                        {isToday && (
                          <span className="px-1 py-px rounded text-[7px] font-bold bg-blue-600 text-white uppercase">Today</span>
                        )}
                        {isTomorrow && (
                          <span className="px-1 py-px rounded text-[7px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300 uppercase">Tmrw</span>
                        )}
                      </span>
                      <span className="text-[9px] font-mono text-[#787774]">{dayEvts.length}</span>
                    </div>
                    <div className="space-y-1 flex-1">
                      {dayEvts.map((evt, idx) => {
                        const meta =
                          activeStations.find(c => isStationMatch(c.name, evt.calendarStation)) ||
                          activeStations[0];
                        const isCurrent = idx === currentIdx;
                        const isNext = idx === nextIdx;
                        return (
                          <div
                            key={evt.id}
                            onClick={() => setViewOnlyEvent(evt)}
                            className={`p-1.5 rounded-lg border text-[10px] cursor-pointer shadow-2xs transition-all border-l-3 ${
                              isCurrent
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 ring-2 ring-emerald-400/40 shadow-emerald-200/40 dark:shadow-emerald-900/30'
                                : isNext
                                ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-400 ring-1 ring-amber-300/40'
                                : 'bg-white dark:bg-[#232323] hover:border-blue-500'
                            }`}
                            style={{ borderLeftColor: isCurrent ? '#10b981' : isNext ? '#f59e0b' : (evt.color || meta.color) }}
                          >
                            <div className="flex items-center justify-between">
                              <div className="font-mono text-[9px] font-semibold text-[#787774]">
                                {evt.startTime}
                              </div>
                              {isCurrent && (
                                <span className="px-1 py-px rounded text-[7px] font-bold bg-emerald-600 text-white uppercase animate-pulse">
                                  NOW
                                </span>
                              )}
                              {isNext && (
                                <span className="px-1 py-px rounded text-[7px] font-bold bg-amber-500 text-white uppercase">
                                  UP NEXT
                                </span>
                              )}
                            </div>
                            <div className={`font-bold truncate ${
                              isCurrent
                                ? 'text-emerald-900 dark:text-emerald-200'
                                : isNext
                                ? 'text-amber-900 dark:text-amber-200'
                                : 'text-[#37352f] dark:text-[#e6e6e5]'
                            }`}>
                              {evt.title}
                            </div>
                          </div>
                        );
                      })}
                      {dayEvts.length === 0 && (
                        <div className="text-[9px] text-[#787774]/60 italic text-center py-4">
                          Open
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Schedule View 3: Month View (4-week recurring matrix) */}
        {scheduleViewMode === 'month' && (
          <div className="space-y-3">
            <div className="p-3 bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 rounded-xl flex items-center gap-2 text-xs text-blue-900 dark:text-blue-200">
              <CalendarRange className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Month Cadence View: Visualizing monthly repetition of your 6 Station calendar timeblocks.</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map(weekNum => (
                <div key={weekNum} className="p-3 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a]">
                  <div className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5] mb-2 flex items-center justify-between">
                    <span>Week {weekNum} Cycle</span>
                    <span className="text-[10px] text-blue-600 font-mono font-normal">Active Sprint</span>
                  </div>
                  <div className="space-y-1.5 text-[10px]">
                    <div className="flex justify-between text-[#787774]">
                      <span>Daily Waking Routines:</span>
                      <strong className="text-[#37352f] dark:text-[#e6e6e5]">7 sessions</strong>
                    </div>
                    <div className="flex justify-between text-[#787774]">
                      <span>Sprint Focus Bursts:</span>
                      <strong className="text-[#37352f] dark:text-[#e6e6e5]">20 bursts</strong>
                    </div>
                    <div className="flex justify-between text-[#787774]">
                      <span>Physical Health Sessions:</span>
                      <strong className="text-[#37352f] dark:text-[#e6e6e5]">5 sessions</strong>
                    </div>
                    <div className="flex justify-between text-[#787774]">
                      <span>Community & Civic Sync:</span>
                      <strong className="text-[#37352f] dark:text-[#e6e6e5]">1 workshop</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Schedule View 4: Year / Cadences View */}
        {scheduleViewMode === 'year' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {stationCadenceSummary.map(item => (
                <div
                  key={item.meta.name}
                  className="p-3.5 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xl">{item.meta.icon}</span>
                      <h4 className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                        {item.meta.name}
                      </h4>
                    </div>
                    <div className="space-y-1 text-[11px] text-[#787774] dark:text-[#9b9a97]">
                      <div>Weekly commitment: <strong className="text-[#37352f] dark:text-[#e6e6e5] font-mono">{item.weeklyHours} hrs/week</strong></div>
                      <div>Annual projection: <strong className="text-blue-600 dark:text-blue-400 font-mono">{item.annualHours} hrs/year</strong></div>
                      <div>Scheduled timeblocks: <strong className="text-[#37352f] dark:text-[#e6e6e5] font-mono">{item.eventCount} active blocks</strong></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Read-Only Notice Footer */}
        <div className="mt-3 pt-3 border-t border-[#f1f1ef] dark:border-[#2a2a2a] flex items-center justify-between text-[11px] text-[#787774]">
          <span className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-blue-500" />
            <span>Read-only schedule viewer. To edit, duplicate, or re-assign timeblocks to different days, use the weekly cards section below.</span>
          </span>
          <span className="font-mono text-[10px]">
            {displayedEvents.length} active timeblocks
          </span>
        </div>
      </div>

      {/* 2. Optimization Station Calendars - Middle Section (Collapsible) */}
      <div className="bg-white dark:bg-[#202020] rounded-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] p-4 sm:p-5 shadow-xs transition-all">
        <div className={`flex flex-wrap items-center justify-between gap-3 ${isStationsGridExpanded ? 'pb-3 mb-4 border-b border-[#e3e2e0] dark:border-[#2e2e2e]' : ''}`}>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsStationsGridExpanded(!isStationsGridExpanded)}
              className="flex items-center gap-2 text-left group cursor-pointer"
              title={isStationsGridExpanded ? 'Collapse Station Calendars' : 'Expand to customize stations'}
            >
              <div className="p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[#787774] group-hover:text-blue-600 transition-colors">
                {isStationsGridExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5] group-hover:text-blue-600 transition-colors">
                    Optimization Station Calendars
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/40">
                    {activeStations.length} Stations
                  </span>
                  {!isStationsGridExpanded && (
                    <span className="hidden sm:inline text-[11px] text-neutral-400 dark:text-neutral-500 font-normal">
                      • Manage and customize Life Optimization Station calendars (Click to expand)
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                  Manage and customize your Life Optimization Station calendars, review cadence hours, and link station boards.
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="hidden md:inline text-xs text-[#787774]">
              Kanban Filter:{' '}
              <strong className="text-blue-600">
                {activeStationFilter === 'all' ? 'All Stations' : activeStationFilter}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setEditingStation(null);
                setIsStationModalOpen(true);
              }}
              className="px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 text-xs font-bold flex items-center gap-1 transition-colors"
              title="Add New Station Calendar"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Station</span>
            </button>
            {onOpenArchive && (
              <button
                type="button"
                onClick={onOpenArchive}
                className="px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[#787774] text-xs font-medium flex items-center gap-1 transition-colors"
                title="View Archived Cards and Timeblocks"
              >
                <Archive className="w-3.5 h-3.5 text-[#9b9a97]" />
                <span className="hidden sm:inline">Archives / Trash</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsStationsGridExpanded(!isStationsGridExpanded)}
              className="px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-[#787774] hover:text-[#37352f] dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              {isStationsGridExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Collapse</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Expand</span>
                </>
              )}
            </button>
          </div>
        </div>

        {isStationsGridExpanded && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {activeStations.map(meta => {
            const isFilterActive = isStationMatch(meta.name, activeStationFilter);
            const count = events.filter(e => isStationMatch(e.calendarStation, meta.name)).length;
            const linkedCardsCount = allCards.filter(c => isStationMatch(c.station, meta.name)).length;
            const canDeleteStation = count === 0 && linkedCardsCount === 0;

            const isStationCurrent = currentStationName ? isStationMatch(meta.name, currentStationName) : false;
            const isStationNext = nextStationName ? isStationMatch(meta.name, nextStationName) : false;
            const isStationBoth = isStationCurrent && isStationNext;

            let cardBorderAndGlow = isFilterActive
              ? 'border-blue-500 ring-2 ring-blue-500/25 bg-white dark:bg-[#232323]'
              : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] hover:border-[#b4b3af]';

            if (isStationBoth) {
              cardBorderAndGlow = 'border-emerald-500 ring-2 ring-amber-400 shadow-lg shadow-emerald-500/10 bg-gradient-to-br from-emerald-50/20 via-white to-amber-50/20 dark:from-emerald-950/20 dark:via-[#202020] dark:to-amber-950/20';
            } else if (isStationCurrent) {
              cardBorderAndGlow = 'border-emerald-500 ring-2 ring-emerald-500/40 shadow-md shadow-emerald-500/10 bg-emerald-50/25 dark:bg-emerald-950/20';
            } else if (isStationNext) {
              cardBorderAndGlow = 'border-amber-400 ring-2 ring-amber-400/40 shadow-md shadow-amber-500/10 bg-amber-50/20 dark:bg-amber-950/20';
            }

            return (
              <div
                key={meta.name}
                className={`p-3.5 rounded-2xl border transition-all duration-200 shadow-xs flex flex-col justify-between group ${cardBorderAndGlow}`}
              >
                <div>
                  {/* Status Indicator Stripe */}
                  {isStationBoth && (
                    <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 rounded-full mb-2.5 shadow-xs animate-pulse" />
                  )}
                  {!isStationBoth && isStationCurrent && (
                    <div className="h-1.5 w-full bg-emerald-500 rounded-full mb-2.5 shadow-xs animate-pulse" />
                  )}
                  {!isStationBoth && isStationNext && (
                    <div className="h-1.5 w-full bg-amber-400 rounded-full mb-2.5 shadow-xs" />
                  )}

                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xl shrink-0">{meta.icon}</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <h4 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] leading-snug truncate">
                        {meta.name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Current / Next Status Badges */}
                      {isStationBoth ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-emerald-600 text-white uppercase tracking-wider animate-pulse flex items-center gap-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                            NOW
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-500 text-white uppercase tracking-wider">
                            UP NEXT
                          </span>
                        </div>
                      ) : isStationCurrent ? (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-emerald-600 text-white uppercase tracking-wider animate-pulse flex items-center gap-0.5 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                          NOW
                        </span>
                      ) : isStationNext ? (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-500 text-white uppercase tracking-wider shrink-0">
                          UP NEXT
                        </span>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingStation(meta);
                          setIsStationModalOpen(true);
                        }}
                        className="p-1 rounded text-[#787774] hover:text-blue-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors opacity-80 group-hover:opacity-100"
                        title={`Edit ${meta.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-[10px] text-[#787774] dark:text-[#9b9a97] mb-2 font-mono">
                    <span>{count} timeblocks</span>
                    <span>•</span>
                    <span>{linkedCardsCount} task cards</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#f1f1ef] dark:border-[#2a2a2a] text-[11px]">
                  <button
                    onClick={() => {
                      const nextStation = isFilterActive ? 'all' : meta.name;
                      onSelectStationFilter(nextStation);
                      setSelectedCalendarFilter(nextStation);
                    }}
                    className={`px-2 py-0.5 rounded font-medium transition-colors ${
                      isFilterActive
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                    }`}
                  >
                    {isFilterActive ? '✓ Filter Active' : 'Filter Cards & Views'}
                  </button>

                  <a
                    href={meta.trelloUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-[#787774] hover:text-[#37352f] flex items-center gap-1"
                  >
                    <span>Board</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>

      {/* 3. Interactive Timeblocks Weekly Grid - Bottom Section */}
      <div className="bg-white dark:bg-[#202020] rounded-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] p-4 sm:p-5 shadow-xs transition-all">
        <div className={`flex flex-wrap items-center justify-between gap-3 ${isWeeklyGridExpanded ? 'pb-3 mb-4 border-b border-[#e3e2e0] dark:border-[#2e2e2e]' : ''}`}>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsWeeklyGridExpanded(!isWeeklyGridExpanded)}
              className="flex items-center gap-2 text-left group cursor-pointer"
              title={isWeeklyGridExpanded ? 'Collapse Weekly Grid' : 'Expand to edit timeblocks'}
            >
              <div className="p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[#787774] group-hover:text-blue-600 transition-colors">
                {isWeeklyGridExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CalendarCheck className="w-4 h-4" />
                  </span>
                  <h3 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5] group-hover:text-blue-600 transition-colors">
                    Weekly Timeblocks Schedule & Focus Grid
                  </h3>
                  <span className="hidden sm:inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/40">
                    Editable Grid
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                    {displayedEvents.length} Timeblocks
                  </span>
                  {!isWeeklyGridExpanded && (
                    <span className="hidden sm:inline text-[11px] text-neutral-400 dark:text-neutral-500 font-normal">
                      • {displayedEvents.length} timeblocks across 7 days (Click to open & edit)
                    </span>
                  )}
                </div>
                {isWeeklyGridExpanded && (
                  <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                    Drag and drop event blocks across day columns, quick-add timeblocks with the + button, link tasks, and sync with Google Calendar or local JSON.
                  </p>
                )}
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeEventNow && (
              <button
                onClick={() => onSelectStationFilter(activeEventNow.calendarStation)}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs transition-colors animate-pulse"
                title="Filter Kanban board cards to current active event category"
              >
                <Filter className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Filter Active</span>
              </button>
            )}

            {onOpenSync && (
              <button
                onClick={() => onOpenSync('webhooks')}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 shadow-xs transition-colors"
                title="Configure Universal Webhook automations, event reminders & n8n/Zapier integrations"
              >
                <Zap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span className="hidden sm:inline">Webhooks</span>
              </button>
            )}

            <button
              onClick={() => setShowTemplatesModal(true)}
              className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 text-blue-700 dark:text-blue-300 flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Templates</span>
            </button>

            <button
              onClick={() => onNewEvent()}
              className="px-3 py-1 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Event</span>
            </button>

            <div className="flex items-center gap-1.5">
              <span className="hidden lg:inline text-xs text-[#787774] dark:text-[#9b9a97]">Filter:</span>
              <select
                value={selectedCalendarFilter}
                onChange={e => {
                  setSelectedCalendarFilter(e.target.value);
                  onSelectStationFilter(e.target.value);
                }}
                className="text-xs px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a]"
              >
                <option value="all">All Stations</option>
                {activeStations.map(m => (
                  <option key={m.name} value={m.name}>
                    {m.icon} {m.shortName}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setIsWeeklyGridExpanded(!isWeeklyGridExpanded)}
              className="px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-[#787774] hover:text-[#37352f] dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              {isWeeklyGridExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Collapse</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Expand</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 7 Days Columns with Today & Tomorrow Highlight + Drag & Drop + Plus Button */}
        {isWeeklyGridExpanded && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
          {DAYS.map(day => {
            const dayEvents = getEventsForDay(day.id);
            const isToday = todayDayNum === day.id;
            const isNext = nextDayNum === day.id;
            const isDragOver = dragOverDayId === day.id;

            return (
              <div
                key={day.id}
                onDragOver={e => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverDayId !== day.id) setDragOverDayId(day.id);
                }}
                onDragLeave={() => {
                  setDragOverDayId(null);
                }}
                onDrop={e => handleDropOnDay(e, day.id)}
                className={`rounded-xl border p-2.5 flex flex-col transition-all duration-200 ${
                  isDragOver
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 scale-[1.01] ring-2 ring-blue-500/30'
                    : isToday
                    ? 'border-blue-500 ring-2 ring-blue-500/25 bg-blue-50/20 dark:bg-blue-950/20'
                    : isNext
                    ? 'border-indigo-400 dark:border-indigo-600 bg-indigo-50/15 dark:bg-indigo-950/15'
                    : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa]/50 dark:bg-[#1c1c1c]/50'
                }`}
              >
                {/* Day Header */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#e3e2e0] dark:border-[#2a2a2a]">
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className={`text-xs font-bold truncate ${
                        isToday
                          ? 'text-blue-600 dark:text-blue-400'
                          : isNext
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-[#37352f] dark:text-[#e6e6e5]'
                      }`}
                    >
                      {day.name}
                    </span>

                    {/* Today / Next Badges */}
                    {isToday && (
                      <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-blue-600 text-white tracking-wider uppercase shrink-0">
                        Today
                      </span>
                    )}
                    {isNext && (
                      <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300 tracking-wider uppercase shrink-0">
                        Next
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-200/60 dark:bg-[#282828] text-[#787774]">
                      {dayEvents.length}
                    </span>

                    {/* Plus button to add event directly into this day */}
                    <button
                      type="button"
                      onClick={() => onNewEvent(day.id)}
                      className="p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 transition-colors"
                      title={`Add new timeblock to ${day.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Day Timeblocks Stack */}
                <div className="space-y-2 flex-1 min-h-[140px]">
                  {(() => {
                    let currentIdx = -1;
                    let nextIdx = -1;
                    if (isToday && dayEvents.length > 0) {
                      const now = new Date();
                      const nowMins = now.getHours() * 60 + now.getMinutes();
                      for (let i = 0; i < dayEvents.length; i++) {
                        const [sh, sm] = dayEvents[i].startTime.split(':').map(Number);
                        const [eh, em] = dayEvents[i].endTime.split(':').map(Number);
                        const startMins = sh * 60 + sm;
                        const endMins = eh * 60 + em;
                        if (nowMins >= startMins && nowMins < endMins) {
                          currentIdx = i;
                        }
                      }
                      if (currentIdx >= 0 && currentIdx + 1 < dayEvents.length) {
                        nextIdx = currentIdx + 1;
                      } else if (currentIdx < 0) {
                        for (let i = 0; i < dayEvents.length; i++) {
                          const [sh, sm] = dayEvents[i].startTime.split(':').map(Number);
                          if (sh * 60 + sm > nowMins) {
                            nextIdx = i;
                            break;
                          }
                        }
                      }
                    }

                    return dayEvents.map((evt, idx) => {
                      const meta =
                        activeStations.find(c => isStationMatch(c.name, evt.calendarStation)) ||
                        activeStations[0];
                      const card = allCards.find(c => c.id === evt.linkedCardId);
                      const hasCard = !!evt.linkedCardId;
                      const isRoutine = (evt.daysOfWeek?.length || 0) > 1;
                      const isCurrent = isToday && idx === currentIdx;
                      const isNextCard = isToday && idx === nextIdx;

                      return (
                        <div
                          key={`${day.id}-${evt.id}`}
                          draggable
                          onDragStart={e => handleDragStart(e, evt, day.id)}
                          onClick={() => onEditEvent(evt)}
                          className={`p-2 rounded-xl border transition-all cursor-grab active:cursor-grabbing border-l-4 group relative select-none ${
                            isCurrent
                              ? 'bg-emerald-50/50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-400/50 shadow-md'
                              : isNextCard
                              ? 'bg-amber-50/40 dark:bg-amber-950/30 border-amber-400 ring-1 ring-amber-300/50 shadow-xs'
                              : 'bg-white dark:bg-[#232323] hover:shadow-md'
                          }`}
                          style={{ borderLeftColor: isCurrent ? '#10b981' : isNextCard ? '#f59e0b' : (evt.color || meta.color) }}
                          title="Drag card to move day, or click to edit"
                        >
                          {/* Time & Quick Actions */}
                          <div className="flex items-center justify-between text-[10px] text-[#787774] font-mono mb-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                                {evt.startTime} - {evt.endTime}
                              </span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.2 rounded text-[7px] font-bold bg-emerald-600 text-white uppercase animate-pulse">
                                  NOW
                                </span>
                              )}
                              {isNextCard && (
                                <span className="px-1.5 py-0.2 rounded text-[7px] font-bold bg-amber-500 text-white uppercase">
                                  UP NEXT
                                </span>
                              )}
                            </div>

                          <div className="opacity-80 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                            <a
                              href={createGoogleCalendarUrlForEvent(evt, window.location.origin)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={e => e.stopPropagation()}
                              className="p-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[#787774] hover:text-blue-600 transition-colors"
                              title="Add / Sync this routine event to Google Calendar"
                            >
                              <Calendar className="w-2.5 h-2.5" />
                            </a>
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onDuplicateEvent(evt);
                              }}
                              className="p-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[#787774] hover:text-blue-600"
                              title="Duplicate timeblock"
                            >
                              <Copy className="w-2.5 h-2.5" />
                            </button>
                            {onShiftEventTime && (
                              <>
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    onShiftEventTime(evt.id, -15);
                                  }}
                                  className="p-0.5 rounded text-[8px] hover:bg-neutral-100 dark:hover:bg-neutral-800 font-mono"
                                  title="Shift 15m earlier"
                                >
                                  -15
                                </button>
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    onShiftEventTime(evt.id, 15);
                                  }}
                                  className="p-0.5 rounded text-[8px] hover:bg-neutral-100 dark:hover:bg-neutral-800 font-mono"
                                  title="Shift 15m later"
                                >
                                  +15
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Title */}
                        <h5 className="text-[11px] font-bold text-[#37352f] dark:text-[#e6e6e5] leading-tight line-clamp-2">
                          {evt.title}
                        </h5>

                        {/* Station Tag & Recurrence Indicator */}
                        <div className="flex items-center justify-between text-[9px] text-[#787774] dark:text-[#9b9a97] mt-1">
                          <span className="truncate font-semibold max-w-[90px]">
                            {meta.shortName}
                          </span>
                          {isRoutine && (
                            <span className="font-mono text-[8px] px-1 rounded bg-neutral-100 dark:bg-neutral-800 shrink-0" title="Recurring Routine">
                              Routine
                            </span>
                          )}
                        </div>

                        {/* Linked Card indicator */}
                        {hasCard && (
                          <div
                            onClick={e => {
                              e.stopPropagation();
                              onOpenLinkedCard(evt.linkedCardId!);
                            }}
                            className="mt-1.5 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[9px] font-medium flex items-center justify-between hover:bg-blue-100"
                            title={`Jump to linked task: [${evt.linkedCardId}] ${card?.title || ''}`}
                          >
                            <span className="truncate flex items-center gap-1">
                              <Link2 className="w-2.5 h-2.5" />
                              <span>{evt.linkedCardId}</span>
                            </span>
                            <ExternalLink className="w-2 h-2 shrink-0" />
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}

                  {dayEvents.length === 0 && (
                    <div className="h-24 flex flex-col items-center justify-center text-[10px] text-[#787774]/50 italic text-center border-2 border-dashed border-transparent rounded-lg hover:border-blue-300/40">
                      <span>No blocks scheduled</span>
                      <button
                        type="button"
                        onClick={() => onNewEvent(day.id)}
                        className="mt-1 text-blue-600 dark:text-blue-400 not-italic hover:underline flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Block</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>

      {/* View-Only Event Details Modal */}
      {viewOnlyEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#202020] rounded-2xl max-w-md w-full border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl p-5 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: viewOnlyEvent.color || '#3b82f6' }}
                />
                <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                  Timeblock Details (Read-Only)
                </h3>
              </div>
              <button
                onClick={() => setViewOnlyEvent(null)}
                className="p-1 rounded text-[#787774] hover:bg-[#f1f1ef]"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-2.5 text-xs">
              <div>
                <span className="text-[10px] text-[#787774] uppercase font-mono">Title:</span>
                <div className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">{viewOnlyEvent.title}</div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-[#787774] uppercase font-mono">Time Window:</span>
                  <div className="font-mono font-semibold">{viewOnlyEvent.startTime} - {viewOnlyEvent.endTime}</div>
                </div>
                <div>
                  <span className="text-[10px] text-[#787774] uppercase font-mono">Recurrence:</span>
                  <div>{viewOnlyEvent.recurrenceLabel}</div>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-[#787774] uppercase font-mono">Station Category:</span>
                <div>{viewOnlyEvent.calendarStation}</div>
              </div>

              {viewOnlyEvent.linkedCardId && (
                <div>
                  <span className="text-[10px] text-[#787774] uppercase font-mono">Linked Kanban Card:</span>
                  <div className="mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenLinkedCard(viewOnlyEvent.linkedCardId!);
                        setViewOnlyEvent(null);
                      }}
                      className="px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium text-xs flex items-center gap-1.5 hover:bg-blue-100"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Jump to {viewOnlyEvent.linkedCardId}</span>
                    </button>
                  </div>
                </div>
              )}

              {viewOnlyEvent.description && (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-[#787774] uppercase font-mono">Description:</span>
                    <button
                      type="button"
                      onClick={() => setPreviewEventDesc({ title: viewOnlyEvent.title, description: viewOnlyEvent.description || '' })}
                      className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[#787774] hover:text-blue-600 transition-colors flex items-center gap-1 text-[10px]"
                      title="Preview description as Markdown & Mermaid"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview (MD & Mermaid)</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#787774] leading-relaxed mt-0.5">{viewOnlyEvent.description}</p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between">
              <span className="text-[10px] text-[#787774] italic">
                To edit, use the interactive weekly grid below
              </span>
              <button
                type="button"
                onClick={() => {
                  const ev = viewOnlyEvent;
                  setViewOnlyEvent(null);
                  onEditEvent(ev);
                }}
                className="px-3 py-1 bg-blue-600 text-white font-bold rounded-lg text-xs hover:bg-blue-700"
              >
                Edit in Timeblocks
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Templates Modal */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#202020] rounded-2xl max-w-xl w-full border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl p-5 overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600">
                  <Layers className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base text-[#37352f] dark:text-[#e6e6e5]">
                    Calendar Station Templates
                  </h3>
                  <p className="text-xs text-[#787774]">
                    Load complete pre-configured timeblock schedules or import custom JSON templates
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowTemplatesModal(false)}
                className="p-1 rounded-md text-[#787774] hover:bg-[#f1f1ef]"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-3 overflow-y-auto flex-1">
              {CALENDAR_TEMPLATES.map(template => (
                <div
                  key={template.id}
                  className="p-3.5 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] hover:border-blue-500 transition-all flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{template.icon}</span>
                      <h4 className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                        {template.name}
                      </h4>
                    </div>
                    <p className="text-[11px] text-[#787774] leading-relaxed">
                      {template.description}
                    </p>
                    <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 mt-1 inline-block">
                      {template.eventsCount} timeblocks • {template.categoryCount} station categories
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      if (
                        confirm(
                          `Apply "${template.name}"? This will populate ${template.eventsCount} events into your active schedule.`
                        )
                      ) {
                        onApplyTemplate(template.events, template.name);
                        setTemplateNotification(`Applied "${template.name}"!`);
                        setShowTemplatesModal(false);
                      }
                    }}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shrink-0 shadow-xs"
                  >
                    Apply Template
                  </button>
                </div>
              ))}

              {/* Import Custom JSON */}
              <div className="p-3.5 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 bg-white dark:bg-[#202020] text-center space-y-2">
                <p className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                  Import Custom JSON Calendar Template
                </p>
                <p className="text-[10px] text-[#787774]">
                  Upload any export file or customized calendar schedule JSON
                </p>
                <input
                  type="file"
                  accept=".json"
                  ref={fileInputRef}
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-[#37352f] dark:text-[#e6e6e5] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose JSON File</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex justify-end">
              <button
                onClick={() => setShowTemplatesModal(false)}
                className="px-4 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-xs font-semibold text-[#787774] hover:bg-gray-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Station Modal for Add / Edit Station */}
      {isStationModalOpen && (
        <StationModal
          isOpen={isStationModalOpen}
          onClose={() => {
            setIsStationModalOpen(false);
            setEditingStation(null);
          }}
          station={editingStation}
          onSave={station => {
            if (editingStation) {
              onUpdateStation?.(station, editingStation.name);
            } else {
              onAddStation?.(station);
            }
          }}
          onDelete={onDeleteStation}
          canDelete={
            editingStation
              ? events.filter(e => isStationMatch(e.calendarStation, editingStation.name)).length === 0 &&
                allCards.filter(c => isStationMatch(c.station, editingStation.name)).length === 0
              : true
          }
          deleteBlockReason={
            editingStation
              ? `Cannot delete station "${editingStation.name}": ${allCards.filter(c => isStationMatch(c.station, editingStation.name)).length} task cards and ${events.filter(e => isStationMatch(e.calendarStation, editingStation.name)).length} timeblocks are assigned to it. Please unassign or move them first.`
              : undefined
          }
        />
      )}

      <MarkdownPreviewPopup
        isOpen={previewEventDesc !== null}
        onClose={() => setPreviewEventDesc(null)}
        title={previewEventDesc?.title || 'Event Focus Instructions'}
        content={previewEventDesc?.description || ''}
      />
    </div>
  );
};

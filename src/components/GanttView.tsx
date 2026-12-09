import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Clock, 
  Calendar, 
  ExternalLink, 
  Zap, 
  Info, 
  Layers, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Edit3, 
  Filter, 
  Eye, 
  CheckCircle2,
  CalendarDays,
  GripVertical,
  Link2,
  MoveHorizontal,
  X,
  Undo2,
  Scissors,
  Copy,
  ClipboardPaste,
  Search
} from 'lucide-react';
import { CardItem, GoogleCalendarEvent } from '../types';
import { ECOMACHIAN_STATIONS } from '../data/initialData';
import { CALENDAR_STATIONS_META, CalendarMeta } from '../data/initialEvents';
import { isTimeblockActiveNow } from '../utils/timeUtils';
import { isStationMatch } from '../utils/calendarSyncUtils';

interface GanttViewProps {
  cards: CardItem[];
  events?: GoogleCalendarEvent[];
  allCards?: CardItem[];
  onCardClick: (card: CardItem) => void;
  onUpdateCard?: (card: CardItem) => void;
  onAddCard?: (newCard: CardItem, insertAfterId?: string) => void;
  onUpdateEvent?: (event: GoogleCalendarEvent) => void;
  activeStationFilter?: string;
  stations?: CalendarMeta[];
}

export const getTodayDateStr = (): string => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export interface WeekDayItem {
  dateStr: string;
  dayId: number;
  name: string;
  short: string;
  monthShort: string;
  dayNum: number;
  isToday: boolean;
}

export const getWeekDaysForDate = (dateStr: string): WeekDayItem[] => {
  const [y, m, d] = (dateStr || getTodayDateStr()).split('-').map(Number);
  const current = new Date(y, (m || 1) - 1, d || 1);
  const day = current.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(current);
  monday.setDate(current.getDate() + diffToMonday);

  const todayStr = getTodayDateStr();
  const weekDays: WeekDayItem[] = [];

  for (let i = 0; i < 7; i++) {
    const itemDate = new Date(monday);
    itemDate.setDate(monday.getDate() + i);
    const iy = itemDate.getFullYear();
    const im = String(itemDate.getMonth() + 1).padStart(2, '0');
    const id = String(itemDate.getDate()).padStart(2, '0');
    const itemDateStr = `${iy}-${im}-${id}`;

    weekDays.push({
      dateStr: itemDateStr,
      dayId: itemDate.getDay(),
      name: itemDate.toLocaleDateString('en-US', { weekday: 'long' }),
      short: itemDate.toLocaleDateString('en-US', { weekday: 'short' }),
      monthShort: itemDate.toLocaleDateString('en-US', { month: 'short' }),
      dayNum: itemDate.getDate(),
      isToday: itemDateStr === todayStr,
    });
  }
  return weekDays;
};

const START_HOUR = 0;
const END_HOUR = 24;
const TOTAL_MINUTES = 1440; // 24 * 60
const hours = Array.from({ length: 24 }, (_, i) => i);
const ALLOWED_TIMELINE_STATUSES = ['backlog', 'sprint', 'to-do', 'in-progress', 'under-review', 'done'];

export const isTimelineCardEligible = (c: CardItem): boolean => {
  if (!ALLOWED_TIMELINE_STATUSES.includes(c.status)) return false;
  if (!c.type || c.type === 'task') return true;
  // If marked 'note' but carries estimated bursts or subtasks, treat as actionable task
  if (c.type === 'note' && ((c.bursts && c.bursts > 0) || (c.subtasks && c.subtasks.length > 0))) {
    return true;
  }
  return false;
};

const formatMinutesToTime = (totalMins: number): string => {
  const clamped = Math.max(0, Math.min(1439, Math.round(totalMins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const parseTimeToMinutes = (timeStr: string): number => {
  const [h, m] = (timeStr || '00:00').split(':').map(Number);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
};

export const GanttView: React.FC<GanttViewProps> = ({
  cards,
  events = [],
  allCards = [],
  onCardClick,
  onUpdateCard,
  onAddCard,
  onUpdateEvent,
  activeStationFilter = 'all',
  stations,
}) => {
  const todayDateStr = useMemo(() => getTodayDateStr(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayDateStr);

  // Derive dayId (0-6) from selectedDate so background recurring event routines continue to align
  const selectedDayId = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1).getDay();
  }, [selectedDate]);

  // Dynamic 7-day week schedule for the active timeline date
  const currentWeekDays = useMemo(() => {
    return getWeekDaysForDate(selectedDate);
  }, [selectedDate]);

  const isSelectedDateToday = selectedDate === todayDateStr;
  const isSelectedDatePast = selectedDate < todayDateStr;
  const isSelectedDateFuture = selectedDate > todayDateStr;

  const handlePrevWeek = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const cur = new Date(y, (m || 1) - 1, d || 1);
    cur.setDate(cur.getDate() - 7);
    const prevY = cur.getFullYear();
    const prevM = String(cur.getMonth() + 1).padStart(2, '0');
    const prevD = String(cur.getDate()).padStart(2, '0');
    setSelectedDate(`${prevY}-${prevM}-${prevD}`);
  };

  const handleNextWeek = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const cur = new Date(y, (m || 1) - 1, d || 1);
    cur.setDate(cur.getDate() + 7);
    const nextY = cur.getFullYear();
    const nextM = String(cur.getMonth() + 1).padStart(2, '0');
    const nextD = String(cur.getDate()).padStart(2, '0');
    setSelectedDate(`${nextY}-${nextM}-${nextD}`);
  };

  const handleJumpToToday = () => {
    setSelectedDate(todayDateStr);
  };
  const [selectedBgEvent, setSelectedBgEvent] = useState<GoogleCalendarEvent | null>(null);
  const [schedulingCard, setSchedulingCard] = useState<CardItem | null>(null);
  const [customStartTime, setCustomStartTime] = useState<string>('09:00');
  const [customEndTime, setCustomEndTime] = useState<string>('09:45');
  const [customBursts, setCustomBursts] = useState<number>(1.0);

  // Split / Razor Cut tool state (Video-editor style)
  const [splitModalCard, setSplitModalCard] = useState<CardItem | null>(null);
  const [splitPointMins, setSplitPointMins] = useState<number>(600); // default 10:00
  const [splitGapMins, setSplitGapMins] = useState<number>(0);

  // Timeline Clipboard (Video-editor Cut / Copy / Paste)
  const [timelineClipboard, setTimelineClipboard] = useState<{
    card: CardItem;
    isCut: boolean;
    durationMins: number;
  } | null>(null);

  // Drop target feedback & toast notifications
  const [dragOverEventId, setDragOverEventId] = useState<string | null>(null);
  const [isDragOverTray, setIsDragOverTray] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Zoom width (horizontal pixels across the 24-hour timeline)
  // Default to 2880px (2px per minute) so even 15-minute events have 30px and 45-minute blocks have 90px!
  const [zoomWidth, setZoomWidth] = useState<number>(2880);
  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  // Interactive timeline dragging state (Move & Resize + Drag Down to Tray)
  const [dragState, setDragState] = useState<{
    cardId: string;
    type: 'move' | 'resize-start' | 'resize-end';
    startX: number;
    startY: number;
    origStartMins: number;
    origEndMins: number;
    currentStartMins: number;
    currentEndMins: number;
    hasMoved: boolean;
    isOverTray?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => setNotification(null), 4000);
    return () => clearTimeout(t);
  }, [notification]);

  // Current time marker calculation
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentMinutesFromStart = currentHour * 60 + currentMinute;
  const nowPositionPct = Math.max(0, Math.min(100, (currentMinutesFromStart / TOTAL_MINUTES) * 100));

  // Auto-scroll timeline to current time (minus 2h buffer) or 08:00 AM on mount / date change
  useEffect(() => {
    if (!timelineScrollRef.current) return;
    const isToday = selectedDate === todayDateStr;
    const targetMins = isToday ? Math.max(0, currentMinutesFromStart - 120) : 480;
    const targetScrollLeft = (targetMins / TOTAL_MINUTES) * zoomWidth;
    timelineScrollRef.current.scrollTo({
      left: Math.max(0, targetScrollLeft),
      behavior: 'smooth',
    });
  }, [selectedDate, zoomWidth, todayDateStr]);

  const handleJumpToNow = () => {
    if (!timelineScrollRef.current) return;
    const targetMins = Math.max(0, currentMinutesFromStart - 120);
    const targetScrollLeft = (targetMins / TOTAL_MINUTES) * zoomWidth;
    timelineScrollRef.current.scrollTo({
      left: Math.max(0, targetScrollLeft),
      behavior: 'smooth',
    });
  };

  // Get background events for selected day (Read-only guides)
  const dayBgEvents = useMemo(() => {
    return events
      .filter(e => {
        const matchDay = e.daysOfWeek && e.daysOfWeek.includes(selectedDayId);
        if (!matchDay) return false;
        if (activeStationFilter === 'all') return true;
        return isStationMatch(e.calendarStation, activeStationFilter);
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [events, selectedDayId, activeStationFilter]);

  // Filter scheduled tasks for the active timeline date (tasks from allowed columns only)
  const scheduledCards = useMemo(() => {
    return cards.filter(c => {
      if (!c.startTime || !c.endTime) return false;
      if (!isTimelineCardEligible(c)) return false;
      if (activeStationFilter !== 'all' && !isStationMatch(c.station, activeStationFilter)) return false;

      // 1. Explicit due date matches the selected timeline date
      if (c.due) {
        return c.due === selectedDate;
      }

      // 2. startDate matches the selected timeline date
      if (c.startDate && c.startDate === selectedDate) {
        return true;
      }

      // 3. Weekly recurring tasks matching day of week
      if (c.recurrence && c.recurrence.length > 0) {
        const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const dayShort = shortDays[selectedDayId];
        return c.recurrence.toLowerCase().includes(dayShort.toLowerCase());
      }

      // 4. Legacy fallback: cards without due/recurrence appear on today
      return selectedDate === todayDateStr;
    });
  }, [cards, activeStationFilter, selectedDate, selectedDayId, todayDateStr]);

  // Unified Lanes: Calendar event blocks as the background, task cards overlayed on top
  const unifiedLanes = useMemo(() => {
    // 1. Group background events into non-overlapping lanes
    const eLanes: GoogleCalendarEvent[][] = [];
    for (const evt of dayBgEvents) {
      let placed = false;
      const evtStart = parseTimeToMinutes(evt.startTime);
      for (const lane of eLanes) {
        const lastEvt = lane[lane.length - 1];
        if (parseTimeToMinutes(lastEvt.endTime) <= evtStart) {
          lane.push(evt);
          placed = true;
          break;
        }
      }
      if (!placed) eLanes.push([evt]);
    }
    if (eLanes.length === 0) eLanes.push([]);

    // 2. Distribute task cards into lanes so tasks never overlap in the same lane
    const tLanes: CardItem[][] = [];
    const sortedCards = [...scheduledCards].sort((a, b) =>
      (a.startTime || '').localeCompare(b.startTime || '')
    );

    for (const card of sortedCards) {
      const cardStart = parseTimeToMinutes(card.startTime || '00:00');
      const cardEnd = parseTimeToMinutes(card.endTime || '00:45');
      let placed = false;

      // Prefer placing card in the lane of its linked event if available and no collision
      const linkedEvent = dayBgEvents.find(e => e.linkedCardId === card.id);
      if (linkedEvent) {
        const preferredLaneIdx = eLanes.findIndex(lane => lane.some(e => e.id === linkedEvent.id));
        if (preferredLaneIdx >= 0) {
          while (tLanes.length <= preferredLaneIdx) tLanes.push([]);
          const hasCollision = tLanes[preferredLaneIdx].some(c => {
            const cs = parseTimeToMinutes(c.startTime || '00:00');
            const ce = parseTimeToMinutes(c.endTime || '00:45');
            return Math.max(cs, cardStart) < Math.min(ce, cardEnd);
          });
          if (!hasCollision) {
            tLanes[preferredLaneIdx].push(card);
            placed = true;
          }
        }
      }

      if (!placed) {
        for (let i = 0; i < tLanes.length; i++) {
          const hasCollision = tLanes[i].some(c => {
            const cs = parseTimeToMinutes(c.startTime || '00:00');
            const ce = parseTimeToMinutes(c.endTime || '00:45');
            return Math.max(cs, cardStart) < Math.min(ce, cardEnd);
          });
          if (!hasCollision) {
            tLanes[i].push(card);
            placed = true;
            break;
          }
        }
      }

      if (!placed) {
        tLanes.push([card]);
      }
    }

    const totalCount = Math.max(eLanes.length, tLanes.length, 1);
    const result: Array<{
      laneIndex: number;
      events: GoogleCalendarEvent[];
      cards: CardItem[];
    }> = [];

    for (let i = 0; i < totalCount; i++) {
      const laneEvents = [...(eLanes[i] || [])];
      const laneCards = tLanes[i] || [];

      // Ensure every card in this lane has its background event present if possible
      for (const card of laneCards) {
        const cardStart = parseTimeToMinutes(card.startTime || '00:00');
        const cardEnd = parseTimeToMinutes(card.endTime || '00:45');
        const matchingEvt = dayBgEvents.find(e => 
          e.linkedCardId === card.id || 
          (isStationMatch(e.calendarStation, card.station) && 
           Math.max(parseTimeToMinutes(e.startTime), cardStart) < Math.min(parseTimeToMinutes(e.endTime), cardEnd))
        );
        if (matchingEvt && !laneEvents.some(e => e.id === matchingEvt.id)) {
          const evtS = parseTimeToMinutes(matchingEvt.startTime);
          const evtE = parseTimeToMinutes(matchingEvt.endTime);
          const collides = laneEvents.some(e => {
            const es = parseTimeToMinutes(e.startTime);
            const ee = parseTimeToMinutes(e.endTime);
            return Math.max(es, evtS) < Math.min(ee, evtE);
          });
          if (!collides) {
            laneEvents.push(matchingEvt);
          }
        }
      }
      laneEvents.sort((a, b) => a.startTime.localeCompare(b.startTime));

      result.push({
        laneIndex: i,
        events: laneEvents,
        cards: laneCards,
      });
    }

    return result;
  }, [dayBgEvents, scheduledCards]);

  // Tasks Library Folder: Only unassigned 'task' type cards from allowed columns (backlog, sprint, to-do, in-progress, under-review, done)
  const allUnscheduledCards = useMemo(() => {
    return (allCards.length > 0 ? allCards : cards).filter(c => {
      // 1. Unscheduled only (no start/end time)
      if (c.startTime && c.endTime) return false;
      // 2. Must be an eligible task from allowed execution columns
      return isTimelineCardEligible(c);
    });
  }, [allCards, cards]);

  const [trayStatusFilter, setTrayStatusFilter] = useState<string>('all');
  const [traySearchQuery, setTraySearchQuery] = useState<string>('');

  const filteredTrayCards = useMemo(() => {
    return allUnscheduledCards.filter(c => {
      if (trayStatusFilter !== 'all' && c.status !== trayStatusFilter) return false;
      if (activeStationFilter !== 'all' && !isStationMatch(c.station, activeStationFilter)) return false;
      if (traySearchQuery.trim()) {
        const q = traySearchQuery.toLowerCase();
        const matchTitle = c.title.toLowerCase().includes(q);
        const matchId = c.id.toLowerCase().includes(q);
        const matchTag = c.tags?.some(t => t.toLowerCase().includes(q));
        const matchStation = c.station.toLowerCase().includes(q);
        if (!matchTitle && !matchId && !matchTag && !matchStation) return false;
      }
      return true;
    });
  }, [allUnscheduledCards, trayStatusFilter, activeStationFilter, traySearchQuery]);

  const getStationColor = (stationName: string) => {
    const list = stations && stations.length > 0 ? stations : CALENDAR_STATIONS_META;
    const meta = list.find(m => isStationMatch(m.name, stationName));
    if (meta) return meta.color;
    const s = ECOMACHIAN_STATIONS.find(st => st.id === stationName || st.name.includes(stationName));
    return s ? s.color : '#3b82f6';
  };

  const getSlotPosition = (timeStr: string) => {
    const totalMinutes = parseTimeToMinutes(timeStr);
    return Math.max(0, Math.min(100, (totalMinutes / TOTAL_MINUTES) * 100));
  };

  // --- INTERACTIVE DRAGGING / RESIZING LOGIC ---
  const handlePointerDown = (
    e: React.PointerEvent,
    card: CardItem,
    type: 'move' | 'resize-start' | 'resize-end'
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    const origStartMins = parseTimeToMinutes(card.startTime || '09:00');
    const origEndMins = parseTimeToMinutes(card.endTime || '09:45');

    setDragState({
      cardId: card.id,
      type,
      startX: e.clientX,
      startY: e.clientY,
      origStartMins,
      origEndMins,
      currentStartMins: origStartMins,
      currentEndMins: origEndMins,
      hasMoved: false,
      isOverTray: false,
    });
  };

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (!timelineRef.current) return;
      const rect = timelineRef.current.getBoundingClientRect();
      const deltaX = e.clientX - dragState.startX;
      const rawDeltaMins = (deltaX / rect.width) * TOTAL_MINUTES;
      const snapStep = rect.width >= 5760 ? 5 : 15;
      const deltaMins = Math.round(rawDeltaMins / snapStep) * snapStep;

      const duration = dragState.origEndMins - dragState.origStartMins;

      let newStart = dragState.origStartMins;
      let newEnd = dragState.origEndMins;

      if (dragState.type === 'move') {
        newStart = Math.max(0, Math.min(TOTAL_MINUTES - duration, dragState.origStartMins + deltaMins));
        newEnd = newStart + duration;
      } else if (dragState.type === 'resize-start') {
        newStart = Math.max(0, Math.min(dragState.origEndMins - 15, dragState.origStartMins + deltaMins));
        newEnd = dragState.origEndMins;
      } else if (dragState.type === 'resize-end') {
        newStart = dragState.origStartMins;
        newEnd = Math.max(dragState.origStartMins + 15, Math.min(TOTAL_MINUTES, dragState.origEndMins + deltaMins));
      }

      // Check if cursor is dragged downwards towards or over the scheduler tray
      const trayEl = document.getElementById('scheduler-tray');
      let overTray = false;
      if (trayEl) {
        const trayRect = trayEl.getBoundingClientRect();
        overTray = (
          e.clientX >= trayRect.left - 40 &&
          e.clientX <= trayRect.right + 40 &&
          e.clientY >= trayRect.top - 40 &&
          e.clientY <= trayRect.bottom + 60
        );
      } else if (rect) {
        overTray = e.clientY > rect.bottom + 30;
      }
      setIsDragOverTray(overTray);

      setDragState(prev => {
        if (!prev) return null;
        return {
          ...prev,
          currentStartMins: newStart,
          currentEndMins: newEnd,
          hasMoved: prev.hasMoved || Math.abs(deltaX) > 4 || Math.abs(e.clientY - prev.startY) > 10,
          isOverTray: overTray,
        };
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      // Check if released over tray
      const trayEl = document.getElementById('scheduler-tray');
      let releasedOverTray = Boolean(dragState.isOverTray);
      if (trayEl) {
        const trayRect = trayEl.getBoundingClientRect();
        if (
          e.clientX >= trayRect.left - 40 &&
          e.clientX <= trayRect.right + 40 &&
          e.clientY >= trayRect.top - 40 &&
          e.clientY <= trayRect.bottom + 60
        ) {
          releasedOverTray = true;
        }
      }

      setIsDragOverTray(false);

      if (releasedOverTray) {
        const card = cards.find(c => c.id === dragState.cardId) || allCards.find(c => c.id === dragState.cardId);
        if (card) {
          handleUnassignCard(undefined, card);
        }
        setDragState(null);
        return;
      }

      if (dragState.hasMoved) {
        const card = cards.find(c => c.id === dragState.cardId) || allCards.find(c => c.id === dragState.cardId);
        if (card && onUpdateCard) {
          const newStartStr = formatMinutesToTime(dragState.currentStartMins);
          const newEndStr = formatMinutesToTime(dragState.currentEndMins);
          const duration = dragState.currentEndMins - dragState.currentStartMins;
          const bursts = Math.max(0.5, Math.round((duration / 45) * 2) / 2);

          const updated: CardItem = {
            ...card,
            startTime: newStartStr,
            endTime: newEndStr,
            bursts,
            due: card.due || selectedDate,
            updatedAt: new Date().toISOString().split('T')[0],
          };
          onUpdateCard(updated);
          setNotification(`Updated [${card.id}] to ${newStartStr} - ${newEndStr} (${bursts} Bursts)`);
        }
      } else {
        const card = cards.find(c => c.id === dragState.cardId) || allCards.find(c => c.id === dragState.cardId);
        if (card) {
          onCardClick(card);
        }
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragState, cards, allCards, onUpdateCard, onCardClick]);

  // --- DROP TASK ON BACKGROUND EVENT ---
  const handleDropOnEvent = (e: React.DragEvent, targetEvent: GoogleCalendarEvent) => {
    e.preventDefault();
    setDragOverEventId(null);

    try {
      const raw = e.dataTransfer.getData('application/json');
      const text = e.dataTransfer.getData('text/plain');
      let cardId = '';
      if (raw) {
        const parsed = JSON.parse(raw);
        cardId = parsed.cardId || '';
      } else if (text) {
        cardId = text;
      }

      if (!cardId) return;

      const card = allCards.find(c => c.id === cardId) || cards.find(c => c.id === cardId);
      if (!card) return;

      const startMins = parseTimeToMinutes(targetEvent.startTime);
      const endMins = parseTimeToMinutes(targetEvent.endTime);
      const duration = Math.max(15, endMins - startMins);
      const bursts = Math.max(0.5, Math.round((duration / 45) * 2) / 2);

      const existingTags = card.tags ? [...card.tags] : [];
      const meta = CALENDAR_STATIONS_META.find(m => isStationMatch(m.name, targetEvent.calendarStation));
      const stationTag = meta?.shortName || targetEvent.calendarStation;
      if (!existingTags.includes(stationTag)) {
        existingTags.push(stationTag);
      }

      const updatedCard: CardItem = {
        ...card,
        startTime: targetEvent.startTime,
        endTime: targetEvent.endTime,
        station: targetEvent.calendarStation,
        bursts,
        tags: existingTags,
        due: selectedDate,
        updatedAt: new Date().toISOString().split('T')[0],
      };

      if (onUpdateCard) {
        onUpdateCard(updatedCard);
      }

      // Only link recurring event templates if the card is a persistent routine task
      if (onUpdateEvent && card.status === 'routines') {
        onUpdateEvent({
          ...targetEvent,
          linkedCardId: card.id,
        });
      }

      setNotification(`✓ Assigned [${card.id}] to "${targetEvent.title}" (${targetEvent.startTime} - ${targetEvent.endTime})`);
    } catch (err) {
      console.error('Failed to handle drop on event:', err);
    }
  };

  // --- UNASSIGN TASK (Return to Tray) ---
  const handleUnassignCard = (e?: React.MouseEvent | React.DragEvent, card?: CardItem | null) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!card || !onUpdateCard) return;

    const updatedCard: CardItem = {
      ...card,
      startTime: undefined,
      endTime: undefined,
      updatedAt: new Date().toISOString().split('T')[0],
    };
    onUpdateCard(updatedCard);

    // Unlink calendar event if linked
    if (onUpdateEvent) {
      const linkedEvt = events.find(ev => ev.linkedCardId === card.id);
      if (linkedEvt) {
        onUpdateEvent({
          ...linkedEvt,
          linkedCardId: undefined,
        });
      }
    }

    setNotification(`✓ Unassigned [${card.id}] — returned to tray`);
  };

  // --- VIDEO-EDITOR STYLE TIMELINE SPLIT & CUT/PASTE HANDLERS ---
  const overlappingMeetingsForSplit = useMemo(() => {
    if (!splitModalCard) return [];
    const cs = parseTimeToMinutes(splitModalCard.startTime || '00:00');
    const ce = parseTimeToMinutes(splitModalCard.endTime || '00:45');
    return dayBgEvents.filter(evt => {
      const es = parseTimeToMinutes(evt.startTime);
      const ee = parseTimeToMinutes(evt.endTime);
      return es >= cs && es < ce;
    });
  }, [splitModalCard, dayBgEvents]);

  const handleOpenSplitModal = (card: CardItem) => {
    const s = parseTimeToMinutes(card.startTime || '09:00');
    const e = parseTimeToMinutes(card.endTime || '12:00');
    const defaultSplit = Math.min(e - 15, Math.max(s + 15, s + 45));
    setSplitModalCard(card);
    setSplitPointMins(defaultSplit);
    setSplitGapMins(0);
  };

  const handleExecuteSplit = (splitTime: number, gapTime: number = 0) => {
    if (!splitModalCard) return;

    const origStart = parseTimeToMinutes(splitModalCard.startTime || '00:00');
    const origEnd = parseTimeToMinutes(splitModalCard.endTime || '00:45');

    const part1End = Math.max(origStart + 15, Math.min(origEnd - 15, splitTime));
    const part1Duration = part1End - origStart;
    const part1Bursts = Math.max(0.5, Math.round((part1Duration / 45) * 2) / 2);

    const part2Start = Math.min(origEnd - 15, part1End + gapTime);
    const part2End = origEnd;
    const part2Duration = Math.max(15, part2End - part2Start);
    const part2Bursts = Math.max(0.5, Math.round((part2Duration / 45) * 2) / 2);

    const nextNum = Math.max(...allCards.map(c => parseInt(c.id.replace(/\D/g, '') || '0', 10)), 0) + 1;
    const newId = `TASK-${String(nextNum).padStart(3, '0')}`;

    const part1Card: CardItem = {
      ...splitModalCard,
      endTime: formatMinutesToTime(part1End),
      bursts: part1Bursts,
      due: splitModalCard.due || selectedDate,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    const part2Card: CardItem = {
      ...splitModalCard,
      id: newId,
      title: `${splitModalCard.title} (Continuation)`,
      startTime: formatMinutesToTime(part2Start),
      endTime: formatMinutesToTime(part2End),
      bursts: part2Bursts,
      burstsSpent: 0,
      due: splitModalCard.due || selectedDate,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0],
    };

    if (onUpdateCard) onUpdateCard(part1Card);
    if (onAddCard) {
      onAddCard(part2Card, splitModalCard.id);
    } else if (onUpdateCard) {
      onUpdateCard(part2Card);
    }

    setSplitModalCard(null);
    setNotification(`✂️ Split [${splitModalCard.id}] at ${formatMinutesToTime(part1End)}! Created [${newId}] continuing at ${formatMinutesToTime(part2Start)}.`);
  };

  const handleCutTask = (card: CardItem) => {
    const s = parseTimeToMinutes(card.startTime || '00:00');
    const e = parseTimeToMinutes(card.endTime || '00:45');
    const durationMins = Math.max(15, e - s);
    setTimelineClipboard({
      card,
      isCut: true,
      durationMins,
    });
    setNotification(`✂️ Cut [${card.id}] (${durationMins}m). Click any timeline slot or event to paste.`);
  };

  const handleCopyTask = (card: CardItem) => {
    const s = parseTimeToMinutes(card.startTime || '00:00');
    const e = parseTimeToMinutes(card.endTime || '00:45');
    const durationMins = Math.max(15, e - s);
    setTimelineClipboard({
      card,
      isCut: false,
      durationMins,
    });
    setNotification(`📋 Copied [${card.id}]. Click any timeline slot or event to paste.`);
  };

  const handlePasteAt = (targetStartMins: number) => {
    if (!timelineClipboard) return;
    const clampedStart = Math.max(0, Math.min(TOTAL_MINUTES - 15, targetStartMins));
    const newStartStr = formatMinutesToTime(clampedStart);
    const newEndMins = Math.min(TOTAL_MINUTES, clampedStart + timelineClipboard.durationMins);
    const newEndStr = formatMinutesToTime(newEndMins);
    const bursts = Math.max(0.5, Math.round((timelineClipboard.durationMins / 45) * 2) / 2);

    if (timelineClipboard.isCut) {
      if (onUpdateCard) {
        onUpdateCard({
          ...timelineClipboard.card,
          startTime: newStartStr,
          endTime: newEndStr,
          bursts,
          due: timelineClipboard.card.due || selectedDate,
          updatedAt: new Date().toISOString().split('T')[0],
        });
      }
      setNotification(`✓ Moved [${timelineClipboard.card.id}] to ${newStartStr} – ${newEndStr}`);
      setTimelineClipboard(null);
    } else {
      const nextNum = Math.max(...allCards.map(c => parseInt(c.id.replace(/\D/g, '') || '0', 10)), 0) + 1;
      const newId = `TASK-${String(nextNum).padStart(3, '0')}`;
      const newCard: CardItem = {
        ...timelineClipboard.card,
        id: newId,
        title: `${timelineClipboard.card.title} (Copy)`,
        startTime: newStartStr,
        endTime: newEndStr,
        bursts,
        burstsSpent: 0,
        due: selectedDate,
        createdAt: new Date().toISOString().split('T')[0],
        updatedAt: new Date().toISOString().split('T')[0],
      };
      if (onAddCard) {
        onAddCard(newCard, timelineClipboard.card.id);
      } else if (onUpdateCard) {
        onUpdateCard(newCard);
      }
      setNotification(`✓ Pasted [${newId}] at ${newStartStr} – ${newEndStr}`);
    }
  };

  // Inline Quick Shift task times
  const handleShiftTaskTime = (e: React.MouseEvent, card: CardItem, deltaMinutes: number) => {
    e.stopPropagation();
    if (!card.startTime || !card.endTime || !onUpdateCard) return;

    const shift = (timeStr: string) => {
      let totalMins = parseTimeToMinutes(timeStr) + deltaMinutes;
      if (totalMins < 0) totalMins = 0;
      if (totalMins > TOTAL_MINUTES) totalMins = TOTAL_MINUTES;
      return formatMinutesToTime(totalMins);
    };

    const updatedCard: CardItem = {
      ...card,
      startTime: shift(card.startTime),
      endTime: shift(card.endTime),
      due: card.due || selectedDate,
      updatedAt: new Date().toISOString().split('T')[0],
    };
    onUpdateCard(updatedCard);
  };

  // Handle saving scheduled task projection
  const handleSaveScheduledTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingCard || !onUpdateCard) return;

    const updated: CardItem = {
      ...schedulingCard,
      startTime: customStartTime,
      endTime: customEndTime,
      bursts: customBursts,
      due: schedulingCard.due || selectedDate,
      updatedAt: new Date().toISOString().split('T')[0],
    };
    onUpdateCard(updated);
    setSchedulingCard(null);
    setNotification(`Scheduled [${schedulingCard.id}] at ${customStartTime} - ${customEndTime}`);
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto select-none">
      {/* Toast Feedback Notification */}
      {notification && (
        <div className="fixed top-16 right-6 z-50 animate-fadeIn">
          <div className="px-4 py-2.5 rounded-xl bg-blue-600 text-white shadow-xl flex items-center gap-2 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
            <span>{notification}</span>
          </div>
        </div>
      )}

      {/* Top Banner & Day Controls */}
      <div className="bg-white dark:bg-[#202020] rounded-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Clock className="w-5 h-5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-[#37352f] dark:text-[#e6e6e5]">
                Gantt Timeline & Focus Burst Mapping (00:00 - 24:00)
              </h2>
            </div>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
              Drag task cards from the tray onto background calendar blocks to link them. Drag cards horizontally to shift times, or drag edges to adjust duration.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#787774] dark:text-[#9b9a97]">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-blue-500/20 border-2 border-dashed border-blue-500/60"></span>
              <span className="text-[11px]">Calendar Event Block (Drop Target)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-blue-600"></span>
              <span className="text-[11px]">Task Card (Draggable / Resizable)</span>
            </div>
          </div>
        </div>

        {/* Week & Date Navigation Toolbar + Day Selector Tabs */}
        <div className="space-y-3">
          {/* Controls Bar: Prev/Next Week, Specific Date Picker, Today Jump, Mode Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              {/* Prev Week Button */}
              <button
                type="button"
                onClick={handlePrevWeek}
                className="p-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#787774] dark:text-[#9b9a97] transition-colors border border-[#e3e2e0]/60 dark:border-[#2e2e2e]"
                title="Navigate to Previous Week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Next Week Button */}
              <button
                type="button"
                onClick={handleNextWeek}
                className="p-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-[#787774] dark:text-[#9b9a97] transition-colors border border-[#e3e2e0]/60 dark:border-[#2e2e2e]"
                title="Navigate to Next Week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Date Picker Input */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800/90 border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xs">
                <Calendar className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="text-xs font-semibold text-[#787774] dark:text-[#9b9a97]">
                  Timeline Date:
                </span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={e => e.target.value && setSelectedDate(e.target.value)}
                  className="bg-white dark:bg-[#191919] border border-[#e3e2e0] dark:border-[#333] rounded-md px-2 py-0.5 text-xs font-mono font-bold text-[#37352f] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer"
                  title="Pick any specific date to view, schedule, or retrospectively edit"
                />
              </div>

              {/* Today Button */}
              <button
                type="button"
                onClick={handleJumpToToday}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs ${
                  isSelectedDateToday
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-[#787774] hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-[#e3e2e0]/60 dark:border-[#2e2e2e]'
                }`}
                title="Jump to today's date"
              >
                <CalendarDays className="w-3.5 h-3.5 text-blue-500" />
                <span>Today</span>
              </button>
            </div>

            {/* Retrospective / Today / Future Mode Indicator */}
            <div className="flex items-center gap-2">
              {isSelectedDateToday && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Today's Execution Timeline</span>
                </span>
              )}
              {isSelectedDatePast && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-1.5">
                  <span>⏪ Retrospective Past Editing</span>
                </span>
              )}
              {isSelectedDateFuture && (
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800 flex items-center gap-1.5">
                  <span>⏩ Future Focus Mapping</span>
                </span>
              )}
            </div>
          </div>

          {/* 7 Dynamic Day / Date Tabs: The blue button corresponds directly to the active date! */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {currentWeekDays.map(day => {
              const isSelected = selectedDate === day.dateStr;
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(day.dateStr)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 flex items-center gap-2 ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-400/40'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-[#787774] hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-[#e3e2e0]/40 dark:border-[#2e2e2e]'
                  }`}
                  title={`${day.name}, ${day.dayNum} ${day.monthShort} (${day.dateStr})`}
                >
                  <span>{day.name}</span>
                  <span className={`text-[11px] font-mono ${isSelected ? 'text-blue-100 font-bold' : 'text-neutral-500 dark:text-neutral-400'}`}>
                    {day.dayNum} {day.monthShort}
                  </span>
                  {day.isToday && (
                    <span className={`text-[8px] font-bold uppercase px-1 py-0.2 rounded ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-blue-600 text-white'
                    }`}>
                      Today
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Gantt Timeline Canvas */}
      <div className="bg-white dark:bg-[#202020] rounded-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-xs p-4 overflow-hidden">
        {/* Zoom Controls & Jump to Now */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-500" />
            <span className="text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
              {dayBgEvents.length} Events • {scheduledCards.length} Tasks
              {unifiedLanes.length > 1 && ` • ${unifiedLanes.length} Lanes`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isSelectedDateToday && (
              <button
                type="button"
                onClick={handleJumpToNow}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-500 text-white hover:bg-red-600 transition-colors shadow-xs"
              >
                <Clock className="w-3 h-3" />
                Now
              </button>
            )}
            <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg p-0.5">
              {([
                { label: '1×', width: 1440 },
                { label: '2×', width: 2880 },
                { label: '4×', width: 5760 },
                { label: '8×', width: 11520 },
                { label: '16×', width: 23040 },
              ] as const).map(z => (
                <button
                  key={z.width}
                  type="button"
                  onClick={() => setZoomWidth(z.width)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                    zoomWidth === z.width
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-[#787774] hover:bg-neutral-200 dark:hover:bg-neutral-700'
                  }`}
                >
                  {z.label}
                </button>
              ))}
            </div>
            <span className="text-[9px] text-[#787774] font-mono">{Math.round(zoomWidth / 1440)}px/min</span>
          </div>
        </div>

        {/* Timeline Clipboard Banner (Video-Editor Cut / Copy / Paste) */}
        {timelineClipboard && (
          <div className="mb-3 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border-2 border-dashed border-blue-500 flex items-center justify-between gap-3 text-xs shadow-sm animate-fadeIn">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <ClipboardPaste className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 animate-pulse" />
              <span className="font-bold text-[#37352f] dark:text-[#e6e6e5] truncate">
                Clipboard ({timelineClipboard.isCut ? 'Cut' : 'Copy'}): <span className="font-mono text-blue-600 dark:text-blue-400">[{timelineClipboard.card.id}]</span> {timelineClipboard.card.title} ({timelineClipboard.durationMins}m)
              </span>
              <span className="text-[10px] text-[#787774] hidden md:inline">• Click any time slot on the timeline to paste, or:</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handlePasteAt(540)}
                className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold transition-colors shadow-2xs"
              >
                Paste @ 09:00
              </button>
              <button
                type="button"
                onClick={() => handlePasteAt(840)}
                className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold transition-colors shadow-2xs"
              >
                Paste @ 14:00
              </button>
              <button
                type="button"
                onClick={() => setTimelineClipboard(null)}
                className="px-2 py-1 bg-neutral-200 dark:bg-neutral-800 hover:bg-neutral-300 text-[#787774] rounded-lg text-[10px] font-semibold transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Timeline Container */}
        <div ref={timelineScrollRef} id="timeline-scroll-container" className="overflow-x-auto rounded-xl border border-[#e3e2e0]/60 dark:border-[#2e2e2e]/60">
          <div
            ref={timelineRef}
            onClick={e => {
              if (timelineClipboard && timelineRef.current) {
                const rect = timelineRef.current.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                const rawMins = (clickX / zoomWidth) * TOTAL_MINUTES;
                const snapStep = zoomWidth >= 5760 ? 5 : 15;
                const snappedMins = Math.round(rawMins / snapStep) * snapStep;
                handlePasteAt(snappedMins);
              }
            }}
            className={`relative ${timelineClipboard ? 'cursor-copy' : ''}`}
            style={{ width: `${zoomWidth}px` }}
          >
            {/* Hour Markers Grid Header */}
            <div className="flex border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] sticky top-0 z-40">
              {hours.map(h => {
                const hourWidth = zoomWidth / 24;
                return (
                  <div
                    key={h}
                    className="relative text-left border-l border-[#e3e2e0]/60 dark:border-[#2e2e2e]/60 pl-1.5 py-1.5 text-[10px] font-mono font-bold text-[#787774] dark:text-[#9b9a97] shrink-0 select-none overflow-hidden"
                    style={{ width: `${hourWidth}px` }}
                  >
                    <span>{String(h).padStart(2, '0')}:00</span>
                    {zoomWidth >= 5760 && (
                      <span className="absolute top-1.5 left-1/2 border-l border-dashed border-[#e3e2e0]/60 dark:border-[#2e2e2e]/60 pl-1 text-[9px] font-normal text-[#787774]/70">
                        :30
                      </span>
                    )}
                    {zoomWidth >= 11520 && (
                      <>
                        <span className="absolute top-1.5 left-1/4 border-l border-dotted border-[#e3e2e0]/50 dark:border-[#2e2e2e]/50 pl-0.5 text-[8px] font-normal text-[#787774]/50">
                          :15
                        </span>
                        <span className="absolute top-1.5 left-3/4 border-l border-dotted border-[#e3e2e0]/50 dark:border-[#2e2e2e]/50 pl-0.5 text-[8px] font-normal text-[#787774]/50">
                          :45
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Current Time Red Line Indicator */}
            {nowPositionPct >= 0 && nowPositionPct <= 100 && isSelectedDateToday && (
              <div
                className="absolute top-0 bottom-0 z-[35] pointer-events-none flex flex-col items-center"
                style={{ left: `${nowPositionPct}%` }}
              >
                <div className="w-3 h-3 rounded-full bg-red-500 shadow-md border-2 border-white dark:border-[#202020]" />
                <div className="w-0.5 h-full bg-red-500 opacity-80" />
              </div>
            )}

            {/* Unified Lanes */}
            <div className="py-2 space-y-2">
              {unifiedLanes.map((lane, laneIdx) => (
                <div
                  key={`unified-lane-${laneIdx}`}
                  className="relative bg-[#fbfbfa] dark:bg-[#1a1a1a] border-y border-[#e3e2e0]/40 dark:border-[#2e2e2e]/40 overflow-visible group"
                  style={{ height: '192px' }}
                >
                  {/* Vertical hour guidelines */}
                  <div className="absolute inset-0 flex pointer-events-none z-0">
                    {hours.map(h => {
                      const hourWidth = zoomWidth / 24;
                      return (
                        <div
                          key={h}
                          className="relative border-l border-[#e3e2e0]/20 dark:border-[#2e2e2e]/20 h-full shrink-0"
                          style={{ width: `${hourWidth}px` }}
                        >
                          {zoomWidth >= 5760 && (
                            <div className="absolute top-0 bottom-0 left-1/2 border-l border-dashed border-[#e3e2e0]/15 dark:border-[#2e2e2e]/15" />
                          )}
                          {zoomWidth >= 11520 && (
                            <>
                              <div className="absolute top-0 bottom-0 left-1/4 border-l border-dotted border-[#e3e2e0]/10 dark:border-[#2e2e2e]/10" />
                              <div className="absolute top-0 bottom-0 left-3/4 border-l border-dotted border-[#e3e2e0]/10 dark:border-[#2e2e2e]/10" />
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* BACKGROUND LAYER: Big Calendar Event Blocks (Drop Targets) */}
                  <div className="absolute inset-0 z-10 pointer-events-auto">
                    {lane.events.map(evt => {
                      const startMins = parseTimeToMinutes(evt.startTime);
                      const endMins = parseTimeToMinutes(evt.endTime);
                      const leftPx = (startMins / TOTAL_MINUTES) * zoomWidth;
                      const widthPx = Math.max(20, ((endMins - startMins) / TOTAL_MINUTES) * zoomWidth);
                      const color = evt.color || getStationColor(evt.calendarStation);
                      const isDragTarget = dragOverEventId === evt.id;
                      const isActiveNow = isTimeblockActiveNow(evt as any);
                      const stationShort = evt.calendarStation.replace(/ Optimization Station/i, '').replace(/ecomach /i, '');

                      return (
                        <div
                          key={evt.id}
                          onDragOver={e => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'copy';
                            if (dragOverEventId !== evt.id) setDragOverEventId(evt.id);
                          }}
                          onDragLeave={() => setDragOverEventId(null)}
                          onDrop={e => handleDropOnEvent(e, evt)}
                          onClick={() => setSelectedBgEvent(evt)}
                          style={{
                            left: `${leftPx}px`,
                            width: `${widthPx}px`,
                            backgroundColor: isDragTarget ? `${color}50` : `${color}20`,
                            borderColor: color,
                            borderLeftWidth: '4px',
                            borderLeftStyle: 'solid',
                          }}
                          className={`absolute top-0 bottom-0 border-t border-b border-r border-dashed px-3 py-2 flex flex-col justify-between cursor-pointer transition-all select-none overflow-hidden ${
                            isDragTarget
                              ? 'ring-2 ring-blue-500 ring-inset z-30 brightness-105'
                              : isActiveNow
                              ? 'ring-1 ring-inset brightness-105'
                              : 'hover:brightness-[0.97]'
                          }`}
                          title={`[Calendar] ${evt.title} (${evt.startTime} – ${evt.endTime}) • Drop a task here`}
                        >
                          {/* Event Title Bar */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/50"
                                style={{ backgroundColor: color }}
                              />
                              <span className="font-bold text-[11px] text-[#37352f] dark:text-[#e6e6e5] truncate">
                                {evt.title}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono font-semibold shrink-0 opacity-70" style={{ color }}>
                              {evt.startTime}–{evt.endTime}
                            </span>
                          </div>

                          {/* Event Station Label */}
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-semibold truncate opacity-60" style={{ color }}>
                              {stationShort}
                            </span>
                            {isDragTarget && (
                              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 animate-pulse">
                                ✦ Drop here
                              </span>
                            )}
                            {evt.linkedCardId && !isDragTarget && (
                              <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-white/60 dark:bg-black/30" style={{ color }}>
                                <Link2 className="w-2.5 h-2.5 inline -mt-0.5" /> linked
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {lane.events.length === 0 && lane.cards.length === 0 && (
                      <div className="absolute inset-0 flex items-center justify-center text-xs text-[#787774]/40 italic">
                        Empty lane — drag tasks from the tray below
                      </div>
                    )}
                  </div>

                  {/* FOREGROUND LAYER: Task Cards Overlayed On Top */}
                  <div className="absolute inset-0 z-20 pointer-events-none" style={{ top: '8px', bottom: '8px' }}>
                    {lane.cards.map(card => {
                      const isDraggingThis = dragState?.cardId === card.id;
                      const startMins = isDraggingThis ? dragState.currentStartMins : parseTimeToMinutes(card.startTime || '00:00');
                      const endMins = isDraggingThis ? dragState.currentEndMins : parseTimeToMinutes(card.endTime || '00:45');

                      const leftPx = (startMins / TOTAL_MINUTES) * zoomWidth;
                      const widthPx = Math.max(60, ((endMins - startMins) / TOTAL_MINUTES) * zoomWidth);

                      const isActive = isTimeblockActiveNow(card);
                      const stationColor = getStationColor(card.station);
                      const durationMins = endMins - startMins;

                      return (
                        <div
                          key={card.id}
                          draggable={!dragState}
                          onDragStart={e => {
                            e.dataTransfer.setData('application/json', JSON.stringify({ cardId: card.id, action: 'unassign' }));
                            e.dataTransfer.setData('text/plain', card.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onPointerDown={e => handlePointerDown(e, card, 'move')}
                          style={{
                            left: `${leftPx}px`,
                            width: `${widthPx}px`,
                            borderColor: isDraggingThis ? '#2563eb' : isActive ? '#3b82f6' : stationColor,
                          }}
                          id={`timeline-card-${card.id}`}
                          data-card-id={card.id}
                          className={`pointer-events-auto absolute top-1 bottom-1 rounded-lg px-3 flex items-center justify-between text-xs font-medium cursor-grab active:cursor-grabbing transition-all select-none overflow-hidden z-30 shadow-lg backdrop-blur-sm group/card ${
                            isDraggingThis
                              ? dragState?.isOverTray
                                ? 'ring-4 ring-amber-400 shadow-2xl scale-[1.04] bg-amber-500 text-white z-50 animate-pulse'
                                : 'ring-3 ring-blue-500 shadow-2xl scale-[1.03] bg-blue-600 text-white z-50'
                              : isActive
                              ? 'bg-blue-600/95 text-white ring-2 ring-blue-400'
                              : 'bg-white/95 dark:bg-[#242424]/95 border-2 text-[#37352f] dark:text-[#e6e6e5] hover:border-blue-500 hover:shadow-xl'
                          }`}
                          title={`[Task] ${card.id}: ${card.title} (${formatMinutesToTime(startMins)} – ${formatMinutesToTime(endMins)}) • Drag along timeline to shift, or drag down to tray to unassign`}
                        >
                          {/* Left Resize Handle */}
                          <div
                            onPointerDown={e => handlePointerDown(e, card, 'resize-start')}
                            className="absolute left-0 top-0 bottom-0 w-2.5 cursor-ew-resize hover:bg-blue-500/30 flex items-center justify-center group/handle transition-colors z-30 rounded-l-lg"
                            title="Drag to adjust start time"
                          >
                            <div className="w-0.5 h-4 bg-neutral-400 dark:bg-neutral-500 group-hover/handle:bg-blue-600 rounded-full" />
                          </div>

                          {/* Task Card Body */}
                          <div className="flex flex-col justify-between h-full truncate pl-1 pr-1 min-w-0 py-1">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-neutral-400 hover:text-blue-500 shrink-0 cursor-grab mt-0.5" />
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs mt-0.5"
                                style={{ backgroundColor: stationColor }}
                              />
                              <div className="truncate min-w-0">
                                <div className="flex items-center gap-1.5 text-[9px] font-mono leading-tight">
                                  <span className="font-bold opacity-90">{card.id}</span>
                                  <span className="opacity-60">•</span>
                                  <span className="font-semibold">{formatMinutesToTime(startMins)}–{formatMinutesToTime(endMins)}</span>
                                  <span className="opacity-50">({Math.round(durationMins)}m)</span>
                                </div>
                                <div className="truncate font-bold text-[12px] leading-snug mt-1">
                                  {card.title}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 mt-auto pl-6">
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md opacity-70" style={{ backgroundColor: `${stationColor}20`, color: stationColor }}>
                                {card.station.replace(/ Optimization Station/i, '').replace(/ecomach /i, '')}
                              </span>
                              {card.status && (
                                <span className="text-[8px] font-bold px-1 py-0.5 rounded opacity-50 uppercase tracking-wider">
                                  {card.status}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Badges & Actions */}
                          <div className="flex items-center gap-1 shrink-0 pr-1">
                            {isDraggingThis ? (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-white font-bold whitespace-nowrap flex items-center gap-1">
                                {dragState?.isOverTray ? (
                                  <>
                                    <Undo2 className="w-3 h-3" />
                                    <span>Release to Unassign</span>
                                  </>
                                ) : (
                                  `${formatMinutesToTime(startMins)}–${formatMinutesToTime(endMins)} (${Math.round(durationMins)}m)`
                                )}
                              </span>
                            ) : (
                              <div className="flex items-center gap-0.5">
                                <span
                                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1 ${
                                    isActive ? 'bg-white/20 text-white' : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                  }`}
                                  title={`Projected: ${card.bursts || 1} bursts (${Math.round((card.bursts || 1) * 45)}m) • Actual Logged: ${card.burstsSpent || 0} bursts (${Math.round((card.burstsSpent || 0) * 45)}m)`}
                                >
                                  <span>{card.bursts || 1}B est</span>
                                  {card.burstsSpent !== undefined && card.burstsSpent > 0 && (
                                    <>
                                      <span className="opacity-40">|</span>
                                      <span className={isActive ? 'text-amber-200 font-bold' : 'text-emerald-600 dark:text-emerald-400 font-bold'}>
                                        {card.burstsSpent}B act
                                      </span>
                                    </>
                                  )}
                                </span>

                                {/* Split / Razor Cut Tool */}
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleOpenSplitModal(card);
                                  }}
                                  className="p-1 rounded-md text-neutral-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                                  title="Razor Cut & Split Task (✂️ Video Editor Style: split around meeting or choose cut point)"
                                >
                                  <Scissors className="w-3.5 h-3.5" />
                                </button>

                                {/* Cut Task */}
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleCutTask(card);
                                  }}
                                  className="px-1 py-0.5 rounded text-[9px] font-bold text-neutral-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                                  title="Cut task to clipboard (paste to new time slot or day)"
                                >
                                  Cut
                                </button>

                                {/* Copy Task */}
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleCopyTask(card);
                                  }}
                                  className="p-1 rounded-md text-neutral-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                                  title="Copy / Duplicate task"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>

                                {/* 1-Click Unassign / Return to Tray Button */}
                                <button
                                  type="button"
                                  onClick={e => handleUnassignCard(e, card)}
                                  className="p-1 rounded-md text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                  title="Unassign task from timeline (return to tray)"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Right Resize Handle */}
                          <div
                            onPointerDown={e => handlePointerDown(e, card, 'resize-end')}
                            className="absolute right-0 top-0 bottom-0 w-2.5 cursor-ew-resize hover:bg-blue-500/30 flex items-center justify-center group/handle transition-colors z-30 rounded-r-lg"
                            title="Drag to adjust end time"
                          >
                            <div className="w-0.5 h-4 bg-neutral-400 dark:bg-neutral-500 group-hover/handle:bg-blue-600 rounded-full" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {dayBgEvents.length === 0 && scheduledCards.length === 0 && (
                <div className="p-8 text-center text-xs text-[#787774] italic border border-dashed rounded-xl">
                  No events or scheduled tasks on this day. Use the scheduler tray below to map tasks onto the timeline!
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: Task Scheduler Tray (Drag Unscheduled Tasks directly into Gantt or Event Blocks) */}
      <div
        id="scheduler-tray"
        onDragOver={e => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (!isDragOverTray) setIsDragOverTray(true);
        }}
        onDragLeave={e => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setIsDragOverTray(false);
          }
        }}
        onDrop={e => {
          e.preventDefault();
          setIsDragOverTray(false);
          try {
            const raw = e.dataTransfer.getData('application/json');
            const text = e.dataTransfer.getData('text/plain');
            let cardId = '';
            if (raw) {
              const parsed = JSON.parse(raw);
              cardId = parsed.cardId || '';
            } else if (text) {
              cardId = text;
            }
            if (!cardId) return;
            const card = cards.find(c => c.id === cardId) || allCards.find(c => c.id === cardId);
            if (card) {
              handleUnassignCard(e, card);
            }
          } catch (err) {
            console.error('Failed to unassign card on tray drop:', err);
          }
        }}
        className={`bg-white dark:bg-[#202020] rounded-2xl border transition-all p-4 sm:p-5 shadow-xs ${
          isDragOverTray
            ? 'border-blue-500 ring-2 ring-blue-500/50 bg-blue-50/20 dark:bg-blue-950/20'
            : 'border-[#e3e2e0] dark:border-[#2e2e2e]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between mb-3 pb-2.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] gap-3">
          <div>
            <h3 className="font-bold text-xs sm:text-sm text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Unassigned Tasks Library ({allUnscheduledCards.length} ready to schedule)</span>
            </h3>
            <span className="text-[11px] text-[#787774]">
              Tasks Bin: Drag cards onto calendar blocks above to schedule, or drag scheduled cards back down here to unassign start/end times.
            </span>
          </div>

          {/* Tasks Bin Search & Status Tabs */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Search Input */}
            <div className="relative min-w-[160px]">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#787774]" />
              <input
                type="text"
                value={traySearchQuery}
                onChange={e => setTraySearchQuery(e.target.value)}
                placeholder="Search tasks..."
                className="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] text-inherit placeholder-[#787774]/70 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Status Filter Chips */}
            <div className="flex items-center p-0.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] text-[10px] font-semibold">
              {[
                { id: 'all', label: `All (${allUnscheduledCards.length})` },
                { id: 'backlog', label: 'Backlog' },
                { id: 'sprint', label: 'Sprint' },
                { id: 'to-do', label: 'To-Do' },
                { id: 'in-progress', label: 'In-Prog' },
                { id: 'under-review', label: 'Under Review' },
                { id: 'done', label: 'Done' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrayStatusFilter(tab.id)}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    trayStatusFilter === tab.id
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Visual Drop Feedback Banner */}
        {isDragOverTray && (
          <div className="p-3.5 rounded-xl border-2 border-dashed border-blue-500 bg-blue-500/10 flex items-center justify-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-xs animate-pulse mb-3">
            <Undo2 className="w-4 h-4" />
            <span>Release to unassign task from timeline and return to tray</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
          {filteredTrayCards.map(c => (
            <div
              key={c.id}
              draggable
              onDragStart={e => {
                e.dataTransfer.setData('application/json', JSON.stringify({ cardId: c.id }));
                e.dataTransfer.setData('text/plain', c.id);
                e.dataTransfer.effectAllowed = 'copyMove';
              }}
              className="p-2.5 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] hover:border-blue-500 hover:shadow-sm transition-all flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing group"
              title="Drag onto any Calendar Block above to schedule"
            >
              <div className="flex items-center gap-2 truncate">
                <GripVertical className="w-3.5 h-3.5 text-[#787774]/50 group-hover:text-blue-500 shrink-0" />
                <div className="truncate">
                  <div className="flex items-center gap-1 text-[9px] font-mono text-[#787774]">
                    <span className="font-bold text-blue-600 dark:text-blue-400">{c.id}</span>
                    <span>•</span>
                    <span className="capitalize">{c.status}</span>
                    <span>• {c.bursts || 1}B est</span>
                    {c.burstsSpent !== undefined && c.burstsSpent > 0 && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">• {c.burstsSpent}B act</span>
                    )}
                  </div>
                  <div className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5] truncate">
                    {c.title}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSchedulingCard(c);
                  setCustomStartTime('09:00');
                  setCustomEndTime('09:45');
                  setCustomBursts(c.bursts || 1.0);
                }}
                className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-semibold hover:bg-blue-100 shrink-0"
              >
                Schedule
              </button>
            </div>
          ))}

          {filteredTrayCards.length === 0 && (
            <div className="col-span-full text-center py-6 text-xs text-[#787774] italic">
              {allUnscheduledCards.length === 0
                ? 'All tasks across the workspace are currently scheduled on the timeline!'
                : 'No unassigned tasks match your current filter or search query.'}
            </div>
          )}
        </div>
      </div>

      {/* Read-Only Background Event Popover Modal */}
      {selectedBgEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#202020] rounded-2xl max-w-md w-full border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl p-5 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: selectedBgEvent.color || '#3b82f6' }}
                />
                <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                  Calendar Event Guide (Read-Only)
                </h3>
              </div>
              <button
                onClick={() => setSelectedBgEvent(null)}
                className="p-1 rounded text-[#787774] hover:bg-[#f1f1ef]"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-2.5 text-xs">
              <div>
                <span className="text-[10px] text-[#787774] uppercase font-mono">Title:</span>
                <div className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">{selectedBgEvent.title}</div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-[#787774] uppercase font-mono">Time:</span>
                  <div className="font-mono font-semibold">{selectedBgEvent.startTime} - {selectedBgEvent.endTime}</div>
                </div>
                <div>
                  <span className="text-[10px] text-[#787774] uppercase font-mono">Station:</span>
                  <div className="truncate">{selectedBgEvent.calendarStation}</div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/50 text-[11px] text-blue-900 dark:text-blue-200 flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  This background block serves as a visual guide for mapping your tasks in the Gantt timeline. To edit or adjust timeblocks, use the Timeblocks Editor view.
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedBgEvent(null)}
                className="px-4 py-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-lg text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] hover:bg-neutral-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Card Modal */}
      {schedulingCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#202020] rounded-2xl max-w-md w-full border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl p-5 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
              <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                Project Task onto Gantt Timeline
              </h3>
              <button
                onClick={() => setSchedulingCard(null)}
                className="p-1 rounded text-[#787774] hover:bg-[#f1f1ef]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveScheduledTask} className="py-4 space-y-3 text-xs">
              <div>
                <span className="text-[10px] text-[#787774] uppercase font-mono">Task:</span>
                <div className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                  [{schedulingCard.id}] {schedulingCard.title}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-[#787774] uppercase font-mono mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={customStartTime}
                    onChange={e => setCustomStartTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] font-mono text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#787774] uppercase font-mono mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={customEndTime}
                    onChange={e => setCustomEndTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] font-mono text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-[#787774] uppercase font-mono mb-1">
                  Focus Bursts Allocation (1 Burst = 45m)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="10"
                  value={customBursts}
                  onChange={e => setCustomBursts(parseFloat(e.target.value) || 1)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] font-mono text-xs"
                  required
                />
              </div>

              <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSchedulingCard(null)}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-xs font-semibold text-[#787774]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Razor Cut & Split Task Modal (Video-Editor Timeline Cutting) */}
      {splitModalCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#202020] rounded-2xl max-w-lg w-full border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl p-5 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Scissors className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                  Razor Cut & Split Task
                </h3>
              </div>
              <button
                onClick={() => setSplitModalCard(null)}
                className="p-1 rounded text-[#787774] hover:bg-[#f1f1ef]"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              {/* Task Details */}
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-[#e3e2e0] dark:border-[#2e2e2e]">
                <div className="flex items-center gap-2 font-mono text-[10px] text-[#787774]">
                  <span className="font-bold text-blue-600 dark:text-blue-400">{splitModalCard.id}</span>
                  <span>•</span>
                  <span>{splitModalCard.startTime} – {splitModalCard.endTime}</span>
                  <span>•</span>
                  <span className="capitalize">{splitModalCard.status}</span>
                </div>
                <div className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5] mt-1">
                  {splitModalCard.title}
                </div>
              </div>

              {/* Overlapping Meetings Quick Action */}
              {overlappingMeetingsForSplit.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="font-bold text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Meeting Detected During This Task:</span>
                  </div>
                  <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                    Cut out the meeting time and resume the task automatically right after the meeting finishes:
                  </div>
                  {overlappingMeetingsForSplit.map(evt => (
                    <div
                      key={evt.id}
                      className="p-2.5 rounded-lg bg-white dark:bg-[#1a1a1a] border border-amber-200 dark:border-amber-900/60 flex items-center justify-between gap-2 shadow-2xs"
                    >
                      <div className="min-w-0 truncate">
                        <div className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5] truncate">
                          {evt.title}
                        </div>
                        <div className="font-mono text-[10px] text-amber-700 dark:text-amber-400">
                          {evt.startTime} – {evt.endTime}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const mStart = parseTimeToMinutes(evt.startTime);
                          const mEnd = parseTimeToMinutes(evt.endTime);
                          handleExecuteSplit(mStart, mEnd - mStart);
                        }}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shrink-0 flex items-center gap-1 shadow-xs transition-colors"
                      >
                        <Scissors className="w-3 h-3" />
                        <span>Cut around meeting</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Manual Split Control */}
              <div className="space-y-3">
                <label className="block text-[11px] font-bold text-[#37352f] dark:text-[#e6e6e5]">
                  Or Choose Custom Cut Point (Time):
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-[#787774] uppercase font-mono mb-1">
                      Cut At Time:
                    </label>
                    <select
                      value={splitPointMins}
                      onChange={e => setSplitPointMins(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] font-mono text-xs"
                    >
                      {(() => {
                        const s = parseTimeToMinutes(splitModalCard.startTime || '00:00');
                        const e = parseTimeToMinutes(splitModalCard.endTime || '00:45');
                        const options = [];
                        for (let t = s + 15; t <= e - 15; t += 15) {
                          options.push(
                            <option key={t} value={t}>
                              {formatMinutesToTime(t)}
                            </option>
                          );
                        }
                        return options.length > 0 ? options : (
                          <option value={s + 15}>{formatMinutesToTime(s + 15)}</option>
                        );
                      })()}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#787774] uppercase font-mono mb-1">
                      Break / Gap Before Resume:
                    </label>
                    <select
                      value={splitGapMins}
                      onChange={e => setSplitGapMins(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] font-mono text-xs"
                    >
                      <option value={0}>0 mins (Continue immediately)</option>
                      <option value={15}>15 mins</option>
                      <option value={30}>30 mins</option>
                      <option value={45}>45 mins (1 Focus Break)</option>
                      <option value={60}>60 mins</option>
                    </select>
                  </div>
                </div>

                {/* Live Split Preview */}
                <div className="p-3 rounded-xl border border-dashed border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] space-y-1.5">
                  <div className="text-[10px] font-mono text-[#787774] uppercase font-bold">
                    Resulting Cards on Timeline & Kanban:
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      Part 1 [{splitModalCard.id}]:
                    </span>
                    <span className="font-mono font-semibold">
                      {splitModalCard.startTime} – {formatMinutesToTime(splitPointMins)} ({Math.max(15, splitPointMins - parseTimeToMinutes(splitModalCard.startTime || '00:00'))}m)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      Part 2 (New Task Continuation):
                    </span>
                    <span className="font-mono font-semibold">
                      {formatMinutesToTime(splitPointMins + splitGapMins)} – {splitModalCard.endTime} ({Math.max(15, parseTimeToMinutes(splitModalCard.endTime || '00:45') - (splitPointMins + splitGapMins))}m)
                    </span>
                  </div>
                  <div className="text-[9px] text-[#787774] italic">
                    ✦ Part 2 will be placed directly next to {splitModalCard.id} in the "{splitModalCard.status}" column on the Kanban board.
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSplitModalCard(null)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-xs font-semibold text-[#787774]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleExecuteSplit(splitPointMins, splitGapMins)}
                className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 flex items-center gap-1.5 shadow-xs"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Confirm Razor Cut</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

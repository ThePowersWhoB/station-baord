import React, { useEffect, useState } from 'react';
import { 
  Clock, 
  Zap, 
  Filter, 
  Link2, 
  ExternalLink, 
  Edit3, 
  Calendar, 
  Play, 
  CalendarCheck,
  Sparkles
} from 'lucide-react';
import { GoogleCalendarEvent, CardItem } from '../types';
import { getActiveGoogleCalendarEvent, getNextUpcomingEvent, getCalendarMeta } from '../utils/calendarSyncUtils';

interface TimeblockBannerProps {
  events: GoogleCalendarEvent[];
  allCards: CardItem[];
  activeStationFilter: string;
  onSelectStationFilter: (stationName: string) => void;
  onEditEvent: (event: GoogleCalendarEvent) => void;
  onOpenCard: (card: CardItem) => void;
  onStartTimer: (card: CardItem) => void;
}

export const TimeblockBanner: React.FC<TimeblockBannerProps> = ({
  events,
  allCards,
  activeStationFilter,
  onSelectStationFilter,
  onEditEvent,
  onOpenCard,
  onStartTimer,
}) => {
  const [activeEvent, setActiveEvent] = useState<GoogleCalendarEvent | undefined>(undefined);
  const [upcomingEvent, setUpcomingEvent] = useState<GoogleCalendarEvent | undefined>(undefined);
  const [timeStr, setTimeStr] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setDateStr(now.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }));
      setActiveEvent(getActiveGoogleCalendarEvent(events, now));
      setUpcomingEvent(getNextUpcomingEvent(events, now));
    };

    update();
    const timer = setInterval(update, 20000);
    return () => clearInterval(timer);
  }, [events]);

  // If there's an active Google Calendar event right now
  if (activeEvent) {
    const meta = getCalendarMeta(activeEvent.calendarStation);
    const linkedCard = activeEvent.linkedCardId
      ? allCards.find(c => c.id === activeEvent.linkedCardId)
      : undefined;

    const isFilteredToActive = activeStationFilter === activeEvent.calendarStation;

    return (
      <div className="bg-gradient-to-r from-blue-600/15 via-indigo-600/10 to-emerald-600/15 border-2 border-blue-500/50 dark:border-blue-400/40 rounded-xl p-3 sm:px-4 sm:py-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Event Info & Station Category */}
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl text-white flex items-center justify-center text-lg shrink-0 shadow-xs"
              style={{ backgroundColor: activeEvent.color || meta.color }}
            >
              {meta.icon}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-600 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  <span>Google Calendar Timeblock Right Now ({activeEvent.startTime} - {activeEvent.endTime})</span>
                </span>

                <span className="text-xs font-semibold text-[#787774] dark:text-[#9b9a97]">
                  Calendar: <strong className="text-[#37352f] dark:text-white">{meta.shortName}</strong>
                </span>

                <span className="hidden sm:inline-block text-[#787774]/40">•</span>

                <span className="text-xs font-semibold text-[#787774] dark:text-[#9b9a97] flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-blue-500" />
                  <span>{dateStr}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 mt-0.5">
                <h4 className="text-sm sm:text-base font-bold text-[#37352f] dark:text-[#e6e6e5]">
                  {activeEvent.title}
                </h4>
                <button
                  type="button"
                  onClick={() => onEditEvent(activeEvent)}
                  className="text-[#787774] hover:text-blue-600 p-0.5"
                  title="Edit Google Calendar Event"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter Kanban to this Calendar Button */}
            <button
              onClick={() => onSelectStationFilter(isFilteredToActive ? 'all' : activeEvent.calendarStation)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors ${
                isFilteredToActive
                  ? 'bg-blue-700 text-white ring-2 ring-blue-300'
                  : 'bg-white dark:bg-[#282828] border border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 hover:bg-blue-50'
              }`}
              title="Toggle filter Kanban board to only show cards under this calendar station"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{isFilteredToActive ? 'Showing Calendar Cards (Clear)' : `Filter Kanban to ${meta.shortName}`}</span>
            </button>

            {/* Linked Card Quick Jump */}
            {linkedCard && (
              <button
                onClick={() => onOpenCard(linkedCard)}
                className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#333] hover:border-blue-500 rounded-lg text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5 transition-colors"
                title={`Open linked task: [${linkedCard.id}] ${linkedCard.title}`}
              >
                <Link2 className="w-3.5 h-3.5 text-blue-500" />
                <span>Open Card [{linkedCard.id}]</span>
              </button>
            )}

            {/* External Workspace Link (Trello / Huly) */}
            {activeEvent.linkedWorkspaceUrl && (
              <a
                href={activeEvent.linkedWorkspaceUrl}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#333] hover:border-blue-500 rounded-lg text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1"
                title="Open workstation link"
              >
                <ExternalLink className="w-3.5 h-3.5 text-neutral-500" />
                <span className="hidden sm:inline">Workspace</span>
              </a>
            )}

            {/* Start 45m Focus Burst */}
            {linkedCard && linkedCard.type === 'task' && (linkedCard.status === 'to-do' || linkedCard.status === 'in-progress') && (
              <button
                onClick={() => onStartTimer(linkedCard)}
                className="px-3.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Launch 45m Burst</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // No active event right now: Calm readiness state showing next scheduled event
  return (
    <div className="bg-[#f7f6f3] dark:bg-[#181818] border border-[#e3e2e0] dark:border-[#262626] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5 flex-wrap">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-[#787774] dark:text-[#9b9a97]">
          Time: <strong className="font-mono text-[#37352f] dark:text-white">{timeStr}</strong>
        </span>
        <span className="hidden sm:inline-block text-[#787774]/60">•</span>

        <span className="text-[#787774] dark:text-[#9b9a97] flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-blue-500" />
          <span>
            Date: <strong className="text-[#37352f] dark:text-white">{dateStr}</strong>
          </span>
        </span>
        <span className="hidden sm:inline-block text-[#787774]/60">•</span>

        {upcomingEvent ? (
          <span className="text-[#787774] dark:text-[#9b9a97] flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-blue-500" />
            <span>
              Next Scheduled Timeblock at <strong>{upcomingEvent.startTime}</strong>: <strong className="text-[#37352f] dark:text-white">{upcomingEvent.title}</strong> ({upcomingEvent.calendarStation.split(' ')[0]})
            </span>
          </span>
        ) : (
          <span className="text-[#787774] dark:text-[#9b9a97]">
            No Google Calendar timeblocks currently running. Ready for next scheduled focus burst.
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 text-[11px]">
        {upcomingEvent && (
          <button
            onClick={() => onEditEvent(upcomingEvent)}
            className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
          >
            View Upcoming Event
          </button>
        )}
      </div>
    </div>
  );
};

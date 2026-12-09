import { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal, ChevronDown, ChevronUp, X } from 'lucide-react';
import { CALENDAR_STATIONS_META, CalendarMeta } from '../data/initialEvents';
import { CardItem, GoogleCalendarEvent } from '../types';
import { isStationMatch, getActiveGoogleCalendarEvent } from '../utils/calendarSyncUtils';

interface StationFilterProps {
  activeStation: string;
  onSelectStation: (station: string) => void;
  cards: CardItem[];
  events?: GoogleCalendarEvent[];
  stations?: CalendarMeta[];
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
}

export const StationFilter: React.FC<StationFilterProps> = ({
  activeStation,
  onSelectStation,
  cards,
  events = [],
  stations,
  isExpanded = true,
  onToggleExpanded,
}) => {
  const activeStations = stations && stations.length > 0 ? stations : CALENDAR_STATIONS_META;
  const activeEventNow = getActiveGoogleCalendarEvent(events);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();

    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    el.addEventListener('scroll', updateScrollState, { passive: true });

    // Convert vertical wheel delta → horizontal scroll (for standard mice)
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollBy({ left: e.deltaY, behavior: 'auto' });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', updateScrollState);
      el.removeEventListener('wheel', onWheel);
    };
  }, [updateScrollState]);

  const scroll = (dir: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: dir === 'left' ? -160 : 160, behavior: 'smooth' });
  };

  const getCount = (stationName: string) => {
    if (stationName === 'all') return cards.length;
    return cards.filter(c => isStationMatch(c.station, stationName)).length;
  };

  // Collapsed Minimal Strip
  if (!isExpanded) {
    return (
      <div className="flex items-center justify-between gap-2 py-0.5 select-none w-full">
        <div className="flex items-center gap-2">
          {/* Standardized Toggle Header Button */}
          <button
            type="button"
            onClick={onToggleExpanded}
            className="flex items-center gap-1.5 text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] hover:opacity-80 transition-opacity focus:outline-none group cursor-pointer shrink-0"
            title="Click to expand Stations"
          >
            <div className="w-4 h-4 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px]">
              <SlidersHorizontal className="w-3 h-3" />
            </div>
            <span>Stations</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-blue-100/70 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
              {activeStations.length}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#787774] group-hover:translate-y-0.5 transition-transform" />
          </button>
        </div>

        {/* Collapsed Preview: Active Moment / Current Active Station Pill */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-[65%] justify-end text-xs">
          {activeEventNow && (
            <button
              type="button"
              onClick={() => onSelectStation(activeEventNow.calendarStation)}
              className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-[10px] font-bold truncate flex items-center gap-1 hover:bg-emerald-100 transition-colors"
              title={`Filter to current timeblock: ${activeEventNow.title}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Moment: {activeEventNow.title.slice(0, 16)}...</span>
            </button>
          )}

          {activeStation !== 'all' ? (
            <button
              type="button"
              onClick={() => onSelectStation('all')}
              className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 text-[10px] font-medium flex items-center gap-1 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
              title="Click to reset filter to All Stations"
            >
              <span>Filtered: {activeStation}</span>
              <X className="w-3 h-3 text-blue-500 hover:text-blue-700" />
            </button>
          ) : (
            <span className="text-[10px] text-[#787774] dark:text-[#9b9a97] italic">
              All Stations ({cards.length} cards)
            </span>
          )}
        </div>
      </div>
    );
  }

  // Expanded View with Standardized Header + Scrollable Filter Bar
  return (
    <div className="flex flex-col space-y-1.5 w-full">
      {/* Top bar: Standardized Header & Collapse Toggle */}
      <div className="flex items-center justify-between gap-2 py-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggleExpanded}
            className="flex items-center gap-1.5 text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] hover:opacity-80 transition-opacity focus:outline-none group cursor-pointer shrink-0"
            title="Click to collapse Stations"
          >
            <div className="w-4 h-4 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px]">
              <SlidersHorizontal className="w-3 h-3" />
            </div>
            <span>Stations</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-blue-100/70 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
              {activeStations.length}
            </span>
            {onToggleExpanded && (
              <ChevronUp className="w-3.5 h-3.5 text-[#787774] group-hover:-translate-y-0.5 transition-transform" />
            )}
          </button>

          {/* Active Moment — compact inline indicator */}
          {activeEventNow && (
            <button
              type="button"
              onClick={() => onSelectStation(activeEventNow.calendarStation)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate max-w-[180px] flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                isStationMatch(activeStation, activeEventNow.calendarStation)
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
              }`}
              title={`Now: ${activeEventNow.title} — click to filter`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="truncate">{activeEventNow.title.slice(0, 20)}</span>
            </button>
          )}
        </div>

        {activeStation !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectStation('all')}
            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium shrink-0"
            title="Clear station filter"
          >
            <span>Reset filter</span>
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Scrollable Station Buttons Bar */}
      <div className="relative flex items-center w-full">
        {/* Left Scroll Arrow */}
        {canScrollLeft && (
          <button
            onClick={() => scroll('left')}
            className="flex-shrink-0 z-10 flex items-center justify-center w-6 h-6 rounded-full bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-sm text-[#787774] dark:text-[#9b9a97] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:shadow-md transition-all mr-1"
            title="Scroll left"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Scrollable Filter Bar */}
        <div
          ref={scrollRef}
          className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs select-none no-scrollbar flex-1"
        >

          {/* All Stations Button */}
          <button
            onClick={() => onSelectStation('all')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeStation === 'all'
                ? 'bg-[#37352f] text-white dark:bg-[#e6e6e5] dark:text-[#191919] shadow-xs'
                : 'bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#787774] dark:text-[#9b9a97] hover:bg-[#f1f1ef] dark:hover:bg-[#282828]'
            }`}
          >
            <span>🌐 All Stations</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/15">
              {getCount('all')}
            </span>
          </button>

          {/* Dynamic Optimization Station Filters */}
          {activeStations.map(st => {
            const count = getCount(st.name);
            const isActive = isStationMatch(activeStation, st.name) || activeStation === st.name;

            return (
              <button
                key={st.name}
                onClick={() => onSelectStation(isActive ? 'all' : st.name)}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-400/40'
                    : 'bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#787774] dark:text-[#9b9a97] hover:bg-[#f1f1ef] dark:hover:bg-[#282828]'
                }`}
              >
                <span>{st.icon}</span>
                <span>{st.shortName || st.name}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-white/20' : 'bg-[#e3e2e0] dark:bg-[#2e2e2e]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Scroll Arrow */}
        {canScrollRight && (
          <button
            onClick={() => scroll('right')}
            className="flex-shrink-0 z-10 flex items-center justify-center w-6 h-6 rounded-full bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-sm text-[#787774] dark:text-[#9b9a97] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:shadow-md transition-all ml-1"
            title="Scroll right"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

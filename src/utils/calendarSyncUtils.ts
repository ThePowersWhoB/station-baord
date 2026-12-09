import { GoogleCalendarEvent } from '../types';
import { CALENDAR_STATIONS_META, CalendarMeta } from '../data/initialEvents';

/**
 * Checks if a card's station matches the selected filter or event calendar station
 */
export function isStationMatch(cardStation: string, filterStation: string): boolean {
  if (!filterStation || filterStation === 'all') return true;
  if (!cardStation) return false;

  const cNorm = cardStation.toLowerCase().trim();
  const fNorm = filterStation.toLowerCase().trim();

  // Exact match
  if (cNorm === fNorm) return true;

  // Prefix matching: e.g. "1.1", "1.2", "1.3", "2", "3", "1"
  const getPrefix = (str: string) => {
    const match = str.match(/^([0-9]+(\.[0-9]+)?)/);
    return match ? match[1] : '';
  };

  const cPref = getPrefix(cardStation);
  const fPref = getPrefix(filterStation);

  if (cPref && fPref) {
    if (cPref === fPref) return true;
    // Special case: "1" or "1.0" for 1 Lifestyle & Career
    if ((cPref === '1' || cPref === '1.0') && (fPref === '1' || fPref === '1.0')) return true;
    if ((cPref === '2' || cPref === '2.0') && (fPref === '2' || fPref === '2.0')) return true;
    if ((cPref === '3' || cPref === '3.0') && (fPref === '3' || fPref === '3.0')) return true;
  }

  // Substring contains
  if (cNorm.includes('lifestyle') && fNorm.includes('lifestyle')) return true;
  if (cNorm.includes('mental') && fNorm.includes('mental')) return true;
  if (cNorm.includes('physical') && fNorm.includes('physical')) return true;
  if (cNorm.includes('relationship') && fNorm.includes('relationship')) return true;
  if (cNorm.includes('household') && fNorm.includes('household')) return true;
  if (cNorm.includes('community') && fNorm.includes('community')) return true;

  return false;
}

/**
 * Detects which Google Calendar timeblock event is active right now based on local day and time
 */
export function getActiveGoogleCalendarEvent(
  events: GoogleCalendarEvent[],
  now: Date = new Date()
): GoogleCalendarEvent | undefined {
  const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, ... 6 = Saturday
  const currentHour = now.getHours();
  const currentMin = now.getMinutes();
  const currentTimeVal = currentHour * 60 + currentMin;

  return events.find(event => {
    // Check if event recurs on today
    if (event.daysOfWeek && event.daysOfWeek.length > 0) {
      if (!event.daysOfWeek.includes(currentDay)) return false;
    }

    if (!event.startTime || !event.endTime) return false;

    const [sh, sm] = event.startTime.split(':').map(Number);
    const [eh, em] = event.endTime.split(':').map(Number);

    const startVal = sh * 60 + sm;
    const endVal = eh * 60 + em;

    return currentTimeVal >= startVal && currentTimeVal <= endVal;
  });
}

/**
 * Gets the next upcoming event for today
 */
export function getNextUpcomingEvent(
  events: GoogleCalendarEvent[],
  now: Date = new Date()
): GoogleCalendarEvent | undefined {
  const currentDay = now.getDay();
  const currentHour = now.getHours();
  const currentMin = now.getMinutes();
  const currentTimeVal = currentHour * 60 + currentMin;

  const todayEvents = events.filter(e => {
    if (!e.daysOfWeek || e.daysOfWeek.length === 0) return true;
    return e.daysOfWeek.includes(currentDay);
  });

  const upcoming = todayEvents
    .filter(e => {
      const [sh, sm] = e.startTime.split(':').map(Number);
      return sh * 60 + sm > currentTimeVal;
    })
    .sort((a, b) => {
      const [ah, am] = a.startTime.split(':').map(Number);
      const [bh, bm] = b.startTime.split(':').map(Number);
      return ah * 60 + am - (bh * 60 + bm);
    });

  return upcoming[0];
}

/**
 * Resolves metadata (color, icon, short title) for a calendar station
 */
export function getCalendarMeta(stationName: string): CalendarMeta {
  const found = CALENDAR_STATIONS_META.find(
    c => c.name === stationName || isStationMatch(c.name, stationName)
  );
  return (
    found || {
      name: '1 Lifestyle & Career Optimization Station',
      prefix: '1',
      shortName: '1 Lifestyle & Career',
      icon: '🔴',
      color: '#3b82f6',
      bgLight: 'bg-blue-50 dark:bg-blue-950/40',
      textLight: 'text-blue-700 dark:text-blue-300',
      googleCalendarId: 'iljeg03fvvfl7e32dtqqomjoco@group.calendar.google.com',
      trelloUrl: '',
    }
  );
}

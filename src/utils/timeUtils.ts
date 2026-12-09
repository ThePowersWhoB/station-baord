import { CardItem, GoogleCalendarEvent } from '../types';

/**
 * Checks if a card is currently active right now based on start/end times
 */
export function isTimeblockActiveNow(card: CardItem): boolean {
  if (!card.startTime || !card.endTime) return false;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const [sh, sm] = card.startTime.split(':').map(Number);
  const [eh, em] = card.endTime.split(':').map(Number);

  const startVal = sh * 60 + sm;
  const endVal = eh * 60 + em;

  if (startVal <= endVal) {
    return currentMinutes >= startVal && currentMinutes <= endVal;
  } else {
    // Overnight timeblock (e.g. 23:00 to 02:00)
    return currentMinutes >= startVal || currentMinutes <= endVal;
  }
}

/**
 * Finds the currently active card from a list of cards
 */
export function getActiveFocusCard(cards: CardItem[]): CardItem | undefined {
  return cards.find(c => isTimeblockActiveNow(c));
}

/**
 * Generates a Google Calendar event creation URL from either a CardItem or direct string parameters
 */
export function createGoogleCalendarUrl(
  cardOrTitle: CardItem | string,
  appOriginOrDesc: string = '',
  startTime?: string,
  endTime?: string
): string {
  const today = new Date().toISOString().split('T')[0].replace(/-/g, '');

  if (typeof cardOrTitle === 'string') {
    const title = encodeURIComponent(cardOrTitle);
    const details = encodeURIComponent(appOriginOrDesc || 'Focus Burst Session');
    const st = (startTime || '09:00').replace(/[^0-9]/g, '').slice(0, 4) + '00';
    const et = (endTime || '09:45').replace(/[^0-9]/g, '').slice(0, 4) + '00';
    const dates = `${today}T${st}/${today}T${et}`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=${dates}`;
  }

  const card = cardOrTitle;
  const title = encodeURIComponent(`[${card.station.split(' ')[0]}] ${card.title}`);
  const st = (card.startTime || '04:00').replace(':', '') + '00';
  const et = (card.endTime || '04:45').replace(':', '') + '00';
  const dates = `${today}T${st}/${today}T${et}`;

  const deepLink = `${appOriginOrDesc}#${card.id}`;
  const details = encodeURIComponent(
    `${card.description || 'Focus Burst Session'}\n\nStation: ${card.station}\nEstimated Focus Bursts: ${card.bursts || 1} (45m each)\nDirect Card Link: ${deepLink}${card.externalLink ? `\nExternal Link: ${card.externalLink}` : ''}`
  );

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=${dates}`;
}

export function formatMinutes(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Generates a Google Calendar event creation URL for a weekly recurring timeblock event
 */
export function createGoogleCalendarUrlForEvent(
  event: GoogleCalendarEvent,
  appOrigin: string = ''
): string {
  const now = new Date();
  const todayDay = now.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const days = event.daysOfWeek || [];

  // Find next occurrence date (today if today is in daysOfWeek, or closest upcoming day)
  const targetDate = new Date(now);
  if (days.length > 0) {
    let minDiff = 7;
    for (const d of days) {
      const diff = (d - todayDay + 7) % 7;
      if (diff < minDiff) {
        minDiff = diff;
      }
    }
    targetDate.setDate(now.getDate() + minDiff);
  }

  const yyyymmdd = targetDate.toISOString().split('T')[0].replace(/-/g, '');
  const st = (event.startTime || '09:00').replace(/[^0-9]/g, '').slice(0, 4) + '00';
  const et = (event.endTime || '09:45').replace(/[^0-9]/g, '').slice(0, 4) + '00';
  const dates = `${yyyymmdd}T${st}/${yyyymmdd}T${et}`;

  const title = encodeURIComponent(event.title);

  let detailsText = `${event.description || `Optimization timeblock for ${event.calendarStation}`}\n\nStation: ${event.calendarStation}`;
  if (event.recurrenceLabel) {
    detailsText += `\nSchedule: ${event.recurrenceLabel}`;
  }
  if (event.linkedCardIds?.length) {
    detailsText += `\nLinked Task Cards: ${event.linkedCardIds.join(', ')}`;
  } else if (event.linkedCardId) {
    detailsText += `\nLinked Task Card: ${event.linkedCardId}`;
  }
  if (event.linkedWorkspaceUrl) {
    detailsText += `\nWorkspace URL: ${event.linkedWorkspaceUrl}`;
  }
  const details = encodeURIComponent(detailsText);

  let url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=${dates}`;

  if (event.location) {
    url += `&location=${encodeURIComponent(event.location)}`;
  }

  // Recurrence rule
  const RRULE_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  if (days.length === 7) {
    url += `&recur=${encodeURIComponent('RRULE:FREQ=DAILY')}`;
  } else if (days.length > 0) {
    const byDay = days.map(d => RRULE_DAYS[d]).filter(Boolean).join(',');
    url += `&recur=${encodeURIComponent(`RRULE:FREQ=WEEKLY;BYDAY=${byDay}`)}`;
  }

  return url;
}

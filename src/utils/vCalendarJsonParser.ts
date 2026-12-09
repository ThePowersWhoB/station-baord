import { GoogleCalendarEvent, CalendarStationName } from '../types';
import { getCalendarMeta } from './calendarSyncUtils';

/**
 * Parses raw VCALENDAR JSON format (as exported or pasted by the user) into GoogleCalendarEvent array.
 * Supports single VCALENDAR object, array of VCALENDAR objects, or string of JSON.
 */
export function parseVCalendarJson(input: string | object | any[]): GoogleCalendarEvent[] {
  let parsedList: any[] = [];

  if (typeof input === 'string') {
    try {
      // Clean string in case of multiple JSON objects or whitespace
      const trimmed = input.trim();
      if (trimmed.startsWith('[')) {
        parsedList = JSON.parse(trimmed);
      } else {
        // Might be single object or multiple concatenated JSON objects
        try {
          const single = JSON.parse(trimmed);
          parsedList = [single];
        } catch {
          // Try to extract individual JSON objects
          const matches = trimmed.match(/\{[\s\S]*?^}/gm);
          if (matches && matches.length > 0) {
            matches.forEach(m => {
              try {
                parsedList.push(JSON.parse(m));
              } catch {
                // ignore failed chunk
              }
            });
          }
        }
      }
    } catch (e) {
      console.error('Failed to parse VCALENDAR JSON:', e);
      return [];
    }
  } else if (Array.isArray(input)) {
    parsedList = input;
  } else if (typeof input === 'object' && input !== null) {
    parsedList = [input];
  }

  const events: GoogleCalendarEvent[] = [];

  for (const calObj of parsedList) {
    if (!calObj || typeof calObj !== 'object') continue;

    // Resolve Calendar Station Name
    const calProps = calObj.properties || {};
    const rawCalName: string = calProps['X-WR-CALNAME']?.value || calProps['X-WR-CALNAME'] || '';
    const calDesc: string = calProps['X-WR-CALDESC']?.value || calProps['X-WR-CALDESC'] || '';

    // Match calendar station
    let calendarStation: CalendarStationName = '1 Lifestyle & Career Optimization Station';
    if (rawCalName.includes('1.1') || rawCalName.toLowerCase().includes('mental')) {
      calendarStation = '1.1 Mental & Spiritual Wealth Muscle Optimization Station';
    } else if (rawCalName.includes('1.2') || rawCalName.toLowerCase().includes('physical')) {
      calendarStation = '1.2 Physical Health Muscle Optimization Station';
    } else if (rawCalName.includes('1.3') || rawCalName.toLowerCase().includes('relationship')) {
      calendarStation = '1.3 Relationships Optimization Station';
    } else if (rawCalName.startsWith('2') || rawCalName.toLowerCase().includes('household')) {
      calendarStation = '2 Household ecomach Optimization Station';
    } else if (rawCalName.startsWith('3') || rawCalName.toLowerCase().includes('community')) {
      calendarStation = '3 Community ecomach Optimization Station';
    } else if (rawCalName.startsWith('1') || rawCalName.toLowerCase().includes('lifestyle') || rawCalName.toLowerCase().includes('career')) {
      calendarStation = '1 Lifestyle & Career Optimization Station';
    }

    const stationMeta = getCalendarMeta(calendarStation);

    // Extract components
    const components: any[] = calObj.components || [];
    for (const comp of components) {
      if (comp.type !== 'VEVENT') continue;
      const props = comp.properties || {};

      const summary: string = props.SUMMARY?.value || props.SUMMARY || 'Optimization Event';
      const uid: string = props.UID?.value || props.UID || `GCAL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const rawDesc: string = props.DESCRIPTION?.value || props.DESCRIPTION || '';

      // Clean HTML tags from description while keeping URLs
      const cleanDesc = rawDesc
        .replace(/<a [^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .trim();

      // Extract external link / Trello link
      const linkMatch = rawDesc.match(/https?:\/\/[^\s"<>]+/);
      const linkedWorkspaceUrl = linkMatch ? linkMatch[0] : (calDesc || undefined);

      // Start & End times
      const dtStartVal: string = props.DTSTART?.value || props.DTSTART || '';
      const dtEndVal: string = props.DTEND?.value || props.DTEND || '';

      let startTime = '09:00';
      let endTime = '09:45';

      if (dtStartVal.includes('T')) {
        const timePart = dtStartVal.split('T')[1];
        if (timePart.length >= 4) {
          startTime = `${timePart.slice(0, 2)}:${timePart.slice(2, 4)}`;
        }
      }

      if (dtEndVal.includes('T')) {
        const timePart = dtEndVal.split('T')[1];
        if (timePart.length >= 4) {
          endTime = `${timePart.slice(0, 2)}:${timePart.slice(2, 4)}`;
        }
      }

      // Parse RRULE
      const rruleVal = props.RRULE?.value || props.RRULE || '';
      const rruleStr = Array.isArray(rruleVal) ? rruleVal.join(';') : String(rruleVal);

      const daysOfWeek: number[] = [];
      const dayMap: Record<string, number> = {
        SU: 0,
        MO: 1,
        TU: 2,
        WE: 3,
        TH: 4,
        FR: 5,
        SA: 6,
      };

      const byDayMatch = rruleStr.match(/BYDAY=([A-Z,]+)/i);
      if (byDayMatch) {
        const days = byDayMatch[1].split(',');
        days.forEach(d => {
          const upper = d.trim().toUpperCase();
          if (dayMap[upper] !== undefined) {
            daysOfWeek.push(dayMap[upper]);
          }
        });
      }

      // Generate human-readable recurrence label
      let recurrenceLabel = 'Single Event';
      if (rruleStr.includes('FREQ=WEEKLY')) {
        if (daysOfWeek.length === 5 && [1, 2, 3, 4, 5].every(d => daysOfWeek.includes(d))) {
          recurrenceLabel = 'Weekly on Weekdays (Mon-Fri)';
        } else if (daysOfWeek.length === 7) {
          recurrenceLabel = 'Daily';
        } else if (daysOfWeek.length > 0) {
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          recurrenceLabel = `Weekly on ${daysOfWeek.map(d => dayNames[d]).join(', ')}`;
        } else {
          recurrenceLabel = 'Weekly';
        }
      } else if (rruleStr.includes('FREQ=DAILY')) {
        recurrenceLabel = 'Every Day';
      }

      // Notifications from VALARM if present
      const notifications: string[] = [];
      if (comp.components && Array.isArray(comp.components)) {
        for (const subComp of comp.components) {
          if (subComp.type === 'VALARM') {
            const trig = subComp.properties?.TRIGGER?.value || '';
            const matchMin = trig.match(/(\d+)M/);
            if (matchMin) {
              notifications.push(`${matchMin[1]} minutes before`);
            }
          }
        }
      }
      if (notifications.length === 0) {
        notifications.push('5 minutes before', '15 minutes before');
      }

      events.push({
        id: uid,
        title: summary,
        calendarStation,
        startTime,
        endTime,
        daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : undefined,
        recurrenceLabel,
        description: cleanDesc || undefined,
        linkedWorkspaceUrl,
        notifications,
        color: stationMeta.color,
        creator: 'Google Calendar Sync',
      });
    }
  }

  return events;
}

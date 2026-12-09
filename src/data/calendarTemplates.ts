import { CalendarStationName, GoogleCalendarEvent } from '../types';
import { INITIAL_GOOGLE_CALENDAR_EVENTS, CALENDAR_STATIONS_META } from './initialEvents';

export interface CalendarTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  categoryCount: number;
  eventsCount: number;
  events: GoogleCalendarEvent[];
}

export const CALENDAR_TEMPLATES: CalendarTemplate[] = [
  {
    id: 'ecomachian-master-6-station',
    name: 'The Ecomachian 6-Station Master Blueprint',
    description: 'The authentic full system blueprint covering Lifestyle & Career, Mental/Spiritual, Physical Health, Relationships, Household, and Community stations with daily scrum and weekly reviews.',
    icon: '🏛️',
    categoryCount: 6,
    eventsCount: INITIAL_GOOGLE_CALENDAR_EVENTS.length,
    events: INITIAL_GOOGLE_CALENDAR_EVENTS,
  },
  {
    id: 'sprint-velocity-focus-bursts',
    name: 'High-Velocity Sprint & Focus Bursts 1-8',
    description: 'Designed purely for high-output sprint execution: Daily 45-minute focus bursts 1 through 8, Sprint Planning, Friday Sprint Review & Retrospective, and Standups.',
    icon: '⚡',
    categoryCount: 1,
    eventsCount: 15,
    events: INITIAL_GOOGLE_CALENDAR_EVENTS.filter(
      e => e.calendarStation === '1 Lifestyle & Career Optimization Station'
    ),
  },
  {
    id: 'mind-body-muscle-optimization',
    name: 'Physical & Mental Wealth Muscle Optimization',
    description: 'Comprehensive athlete & monk schedule: Kyokushin Dojo, Muay Thai, BJJ, Swimming, Calisthenics Gym, Meditation, Toastmasters, Waking and Sleeping routines.',
    icon: '🥋',
    categoryCount: 2,
    eventsCount: 18,
    events: INITIAL_GOOGLE_CALENDAR_EVENTS.filter(
      e =>
        e.calendarStation === '1.2 Physical Health Muscle Optimization Station' ||
        e.calendarStation === '1.1 Mental & Spiritual Wealth Muscle Optimization Station'
    ),
  },
  {
    id: 'household-community-stewardship',
    name: 'Household & Community Ecomach Stewardship',
    description: 'Ecomachean household day prep, inventory review, community member meetings, Sunday volunteer fieldwork, and family alignment councils.',
    icon: '🏡',
    categoryCount: 2,
    eventsCount: 10,
    events: INITIAL_GOOGLE_CALENDAR_EVENTS.filter(
      e =>
        e.calendarStation === '2 Household ecomach Optimization Station' ||
        e.calendarStation === '3 Community ecomach Optimization Station'
    ),
  },
];

/**
 * Exports a calendar events array as a shareable JSON template
 */
export function exportEventsTemplateAsJson(name: string, events: GoogleCalendarEvent[]): string {
  const payload = {
    templateName: name,
    exportedAt: new Date().toISOString(),
    stations: CALENDAR_STATIONS_META.map(s => ({
      name: s.name,
      prefix: s.prefix,
      shortName: s.shortName,
      color: s.color,
      googleCalendarId: s.googleCalendarId,
      trelloUrl: s.trelloUrl,
    })),
    events,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Imports and parses a JSON template of calendar events
 */
export function parseEventsTemplateFromJson(jsonString: string): GoogleCalendarEvent[] {
  const data = JSON.parse(jsonString);
  if (Array.isArray(data)) {
    return data;
  }
  if (data && Array.isArray(data.events)) {
    return data.events;
  }
  throw new Error('Invalid template format. Expected an array of events or an object with an "events" property.');
}

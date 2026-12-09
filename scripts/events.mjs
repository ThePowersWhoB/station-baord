#!/usr/bin/env node

/**
 * Calendar Events & Routines CLI for AI Agents and Developers
 *
 * Usage:
 *   node scripts/events.mjs now [--json]
 *   node scripts/events.mjs upcoming [--hours 24] [--json]
 *   node scripts/events.mjs today [--json]
 *   node scripts/events.mjs list [--station "Station Name"] [--json]
 *   node scripts/events.mjs search --query "swimming" [--json]
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const tasksDir = path.join(rootDir, '.tasks');
const eventsFile = path.join(tasksDir, 'events.json');
const fallbackFile = path.join(rootDir, 'workspace_data', 'events.json');

function resolveEventsPath() {
  if (fs.existsSync(eventsFile)) return eventsFile;
  if (fs.existsSync(fallbackFile)) return fallbackFile;
  return eventsFile;
}

function loadEvents() {
  const target = resolveEventsPath();
  if (fs.existsSync(target)) {
    try {
      const content = fs.readFileSync(target, 'utf8');
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error(`[events] Error reading ${target}:`, e.message);
    }
  }
  return [];
}

const args = process.argv.slice(2);
const isJson = args.includes('--json');

function parseFlags() {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return flags;
}

const command = args[0] || 'upcoming';
const flags = parseFlags();

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parseTimeToMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatMinutesToTime(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const now = new Date();
const currentDay = now.getDay();
const currentMinutes = now.getHours() * 60 + now.getMinutes();

switch (command) {
  case 'now': {
    const events = loadEvents();
    const active = events.filter(e => {
      const matchDay = Array.isArray(e.daysOfWeek) && e.daysOfWeek.includes(currentDay);
      if (!matchDay) return false;
      const start = parseTimeToMinutes(e.startTime);
      const end = parseTimeToMinutes(e.endTime);
      return currentMinutes >= start && currentMinutes <= end;
    });

    if (isJson) {
      console.log(JSON.stringify(active, null, 2));
    } else {
      console.log(`\n⏰ Current Time: ${DAY_NAMES[currentDay]} ${formatMinutesToTime(currentMinutes)}`);
      if (active.length === 0) {
        console.log('  No event or timeblock currently active.\n');
      } else {
        console.log(`  Active Event(s) (${active.length}):\n`);
        active.forEach(e => {
          console.log(`  🟢 [${e.startTime} - ${e.endTime}] ${e.title}`);
          console.log(`     Station: ${e.calendarStation || 'General'}`);
          if (e.linkedWorkspaceUrl) console.log(`     Link:    ${e.linkedWorkspaceUrl}`);
          if (e.description) console.log(`     Notes:   ${e.description.replace(/\n/g, ' ')}`);
          console.log('');
        });
      }
    }
    break;
  }

  case 'today': {
    const events = loadEvents();
    const todayEvents = events
      .filter(e => Array.isArray(e.daysOfWeek) && e.daysOfWeek.includes(currentDay))
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

    if (isJson) {
      console.log(JSON.stringify(todayEvents, null, 2));
    } else {
      console.log(`\n📅 Scheduled Events for Today (${DAY_NAMES[currentDay]}, ${todayEvents.length} total):\n`);
      if (todayEvents.length === 0) {
        console.log('  No events scheduled for today.\n');
      } else {
        todayEvents.forEach(e => {
          const start = parseTimeToMinutes(e.startTime);
          const end = parseTimeToMinutes(e.endTime);
          const status = currentMinutes > end ? '⚪ (Past)' : currentMinutes >= start ? '🟢 (ACTIVE NOW)' : '🔵 (Upcoming)';
          console.log(`  ${status} ${e.startTime} - ${e.endTime} | ${e.title}`);
          console.log(`     Station: ${e.calendarStation || 'General'}`);
          if (e.linkedWorkspaceUrl) console.log(`     Link:    ${e.linkedWorkspaceUrl}`);
          console.log('');
        });
      }
    }
    break;
  }

  case 'upcoming': {
    const hoursWindow = Number(flags.hours) || 24;
    const events = loadEvents();
    const occurrences = [];

    // Check occurrences within next N hours (scan across next 7 days max)
    const scanDays = Math.min(7, Math.ceil(hoursWindow / 24) + 1);

    for (let dayOffset = 0; dayOffset < scanDays; dayOffset++) {
      const scanDate = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
      const targetDay = scanDate.getDay();

      events.forEach(e => {
        if (!Array.isArray(e.daysOfWeek) || !e.daysOfWeek.includes(targetDay)) return;
        const startMins = parseTimeToMinutes(e.startTime);

        // Calculate minutes from now to start of event
        const diffMinutes = dayOffset * 24 * 60 + (startMins - currentMinutes);
        if (diffMinutes < -15) return; // exclude past events (allow 15m grace)
        if (diffMinutes > hoursWindow * 60) return; // outside requested window

        const eventTime = new Date(now.getTime() + diffMinutes * 60 * 1000);

        occurrences.push({
          diffMinutes,
          hoursUntil: (diffMinutes / 60).toFixed(1),
          dayName: DAY_NAMES[targetDay],
          dateStr: scanDate.toISOString().split('T')[0],
          event: e
        });
      });
    }

    occurrences.sort((a, b) => a.diffMinutes - b.diffMinutes);

    if (isJson) {
      console.log(JSON.stringify(occurrences, null, 2));
    } else {
      console.log(`\n⏳ Upcoming Events in Next ${hoursWindow} Hours (${occurrences.length} found):\n`);
      if (occurrences.length === 0) {
        console.log(`  No events scheduled in the next ${hoursWindow} hours.\n`);
      } else {
        occurrences.forEach(({ diffMinutes, hoursUntil, dayName, dateStr, event }) => {
          let timeLabel = '';
          if (diffMinutes <= 0 && diffMinutes >= -45) {
            timeLabel = '🟢 HAPPENING NOW';
          } else if (diffMinutes < 60) {
            timeLabel = `⚠️ In ${diffMinutes} min!`;
          } else {
            timeLabel = `In ${hoursUntil}h (${dayName})`;
          }

          console.log(`  ${timeLabel} — [${event.startTime} - ${event.endTime}] ${event.title}`);
          console.log(`     Station: ${event.calendarStation || 'General'}`);
          if (event.linkedWorkspaceUrl) console.log(`     Link:    ${event.linkedWorkspaceUrl}`);
          if (event.description) console.log(`     Notes:   ${event.description.replace(/\n/g, ' ')}`);
          console.log('');
        });
      }
    }
    break;
  }

  case 'list': {
    const events = loadEvents();
    let filtered = events;
    if (flags.station) {
      const st = flags.station.toLowerCase();
      filtered = filtered.filter(e => (e.calendarStation || '').toLowerCase().includes(st));
    }

    if (isJson) {
      console.log(JSON.stringify(filtered, null, 2));
    } else {
      console.log(`\n📋 Calendar Routines & Events (${filtered.length} total):\n`);
      filtered.forEach(e => {
        console.log(`  [${e.startTime} - ${e.endTime}] ${e.title} (${e.recurrenceLabel || 'Weekly'})`);
        console.log(`     Station: ${e.calendarStation || 'General'}`);
        if (e.linkedWorkspaceUrl) console.log(`     Link:    ${e.linkedWorkspaceUrl}`);
        console.log('');
      });
    }
    break;
  }

  case 'search': {
    const q = (flags.query || args[1] || '').toLowerCase();
    if (!q) {
      console.error('[events] Error: specify search query with --query <term>');
      process.exit(1);
    }
    const events = loadEvents();
    const matches = events.filter(e =>
      (e.title && e.title.toLowerCase().includes(q)) ||
      (e.calendarStation && e.calendarStation.toLowerCase().includes(q)) ||
      (e.description && e.description.toLowerCase().includes(q)) ||
      (e.linkedWorkspaceUrl && e.linkedWorkspaceUrl.toLowerCase().includes(q))
    );

    if (isJson) {
      console.log(JSON.stringify(matches, null, 2));
    } else {
      console.log(`\n🔍 Found ${matches.length} matching event(s) for "${q}":\n`);
      matches.forEach(e => {
        console.log(`  [${e.startTime} - ${e.endTime}] ${e.title}`);
        console.log(`     Station: ${e.calendarStation || 'General'}`);
        console.log(`     Recurrence: ${e.recurrenceLabel || 'Weekly'}`);
        if (e.linkedWorkspaceUrl) console.log(`     Link:    ${e.linkedWorkspaceUrl}`);
        console.log('');
      });
    }
    break;
  }

  default:
    console.log(`
Calendar Events & Routines CLI

Commands:
  node scripts/events.mjs now [--json]
  node scripts/events.mjs today [--json]
  node scripts/events.mjs upcoming [--hours 24] [--json]
  node scripts/events.mjs list [--station "Station"] [--json]
  node scripts/events.mjs search --query "term" [--json]
`);
    break;
}

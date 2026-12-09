import { BoardColumn, CardItem, GoogleCalendarEvent } from '../types';

export function downloadTextFile(filename: string, content: string, mime: string = 'text/plain') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.download = filename;
  a.href = url;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface KanbanMetadata {
  users: string[];
  tags: string[];
  categories: string[];
  lastTaskId?: number;
}

export const DEFAULT_WORKSPACE_USERS = [
  '@bonga (Human Lead)',
  '@architect (System Architecture Agent)',
  '@focus-coach (Focus Bursts Agent)',
  '@calendar-agent (Google Cal Sync Agent)',
  '@qa-specialist (Review Agent)',
  '@alice',
  '@bob'
];

export const DEFAULT_WORKSPACE_TAGS = [
  '#urgent',
  '#routine',
  '#habit',
  '#health',
  '#deepwork',
  '#burndown',
  '#milestone',
  '#career',
  '#optimization',
  '#bug',
  '#feature',
  '#docs'
];

/**
 * Parses kanban.md metadata (Users, Tags, Categories) from ## ⚙️ Configuration
 */
export function parseKanbanMetadata(content: string): KanbanMetadata {
  const usersMatch = content.match(/\*\*Users\*\*:\s*([^\r\n]+)/);
  const tagsMatch = content.match(/\*\*Tags\*\*:\s*([^\r\n]+)/);
  const categoriesMatch = content.match(/\*\*Categories\*\*:\s*([^\r\n]+)/);
  const lastTaskMatch = content.match(/<!--\s*Config:\s*Last Task ID:\s*(\d+)\s*-->/);

  const users = usersMatch
    ? usersMatch[1].split(',').map(u => u.trim()).filter(Boolean)
    : DEFAULT_WORKSPACE_USERS;

  const tags = tagsMatch
    ? tagsMatch[1].split(/\s+/).map(t => t.trim()).filter(Boolean)
    : DEFAULT_WORKSPACE_TAGS;

  const categories = categoriesMatch
    ? categoriesMatch[1].split(',').map(c => c.trim()).filter(Boolean)
    : ['Career', 'Health', 'Relationships', 'Household', 'Community', 'Tools', 'System'];

  return {
    users,
    tags,
    categories,
    lastTaskId: lastTaskMatch ? parseInt(lastTaskMatch[1], 10) : undefined
  };
}

/**
 * Generates standard kanban.md matching user's workspace format
 */
export function generateKanbanMarkdown(
  boardTitle: string,
  columns: BoardColumn[],
  tasks: CardItem[],
  categories: string[],
  users?: string[],
  tags?: string[]
): string {
  const maxTaskId = tasks.reduce((max, t) => {
    const num = parseInt(t.id.replace('TASK-', ''), 10);
    return !isNaN(num) && num > max ? num : max;
  }, tasks.length);

  const resolvedUsers = users && users.length > 0 ? users : DEFAULT_WORKSPACE_USERS;
  const resolvedTags = tags && tags.length > 0 ? tags : DEFAULT_WORKSPACE_TAGS;

  let md = `# ${boardTitle}\n\n`;
  md += `<!-- Config: Last Task ID: ${maxTaskId} -->\n`;
  md += `<!-- Format: v2 -->\n\n`;
  md += `## ⚙️ Configuration\n\n`;
  md += `**Columns**: ${columns.map(c => `${c.icon} ${c.name} (${c.id})`).join(' | ')}\n\n`;
  md += `**Categories**: ${categories.join(', ')}\n\n`;
  md += `**Users**: ${resolvedUsers.join(', ')}\n\n`;
  md += `**Priorities**: 🔴 Critical | 🟠 High | 🟡 Medium | 🟢 Low\n\n`;
  md += `**Tags**: ${resolvedTags.join(' ')}\n\n`;
  md += `---\n\n## Tasks\n\n`;


  tasks.forEach(t => {
    md += `### ${t.id} | ${t.title}\n`;
    md += `**Status**: ${t.status}\n`;
    md += `**Type**: ${t.type || 'task'}\n`;
    md += `**Station**: ${t.station || '1.0 Lifestyle & Career'}\n`;

    if (t.bursts !== undefined) {
      md += `**Bursts**: ${t.bursts} | **BurstsSpent**: ${t.burstsSpent || 0}\n`;
    }

    if (t.startTime && t.endTime) {
      md += `**Time**: ${t.startTime} - ${t.endTime}`;
      if (t.recurrence) md += ` | **Recurrence**: ${t.recurrence}`;
      md += `\n`;
    }

    if (t.recurrenceDays && t.recurrenceDays.length > 0) {
      md += `**RecurrenceDays**: ${t.recurrenceDays.join(',')}\n`;
    }
    if (t.recurrenceOverride) {
      md += `**RecurrenceOverride**: true\n`;
    }

    if (t.priority) md += `**Priority**: ${t.priority}`;
    if (t.category) md += ` | **Category**: ${t.category}`;
    if (t.priority || t.category) md += `\n`;

    if (t.due) md += `**Due**: ${t.due}\n`;
    if (t.assignee) md += `**Assigned**: ${t.assignee}\n`;
    // Legacy single link — kept for compat, but externalLinks is canonical
    if (t.externalLink && (!t.externalLinks || t.externalLinks.length === 0)) {
      md += `**ExternalLink**: ${t.externalLink}\n`;
    }
    if (t.externalLinks && t.externalLinks.length > 0) {
      md += `**ExternalLinks**: ${JSON.stringify(t.externalLinks)}\n`;
    }
    if (t.tags && t.tags.length > 0) md += `**Tags**: ${t.tags.join(' ')}\n`;

    if (t.description) {
      md += `\n${t.description}\n`;
    }

    if (t.subtasks && t.subtasks.length > 0) {
      md += `\n**Subtasks**:\n`;
      t.subtasks.forEach(s => {
        md += `- [${s.completed ? 'x' : ' '}] ${s.text}\n`;
      });
    }

    if (t.problemSolving) {
      md += `\n**Problem Solving Analysis**:\n`;
      md += `- **IS / IS NOT**: ${t.problemSolving.isWhat || 'N/A'} vs ${t.problemSolving.isNotWhat || 'N/A'}\n`;
      md += `- **Root Cause (6M: ${t.problemSolving.category6M})**: ${t.problemSolving.rootCause}\n`;
      md += `- **Countermeasure**: ${t.problemSolving.countermeasure}\n`;
      md += `- **Decision**: ${t.problemSolving.decision}\n`;
      if (t.problemSolving.lessonsLearned) {
        md += `- **Lessons Learned**: ${t.problemSolving.lessonsLearned}\n`;
      }
    }

    if (t.notes) {
      md += `\n**Notes**:\n${t.notes}\n`;
    }

    md += `\n`;
  });

  return md;
}

/**
 * Parses kanban.md markdown content back into structured CardItem array
 */
export function parseKanbanMarkdown(content: string): CardItem[] {
  const normalized = content.replace(/\r\n/g, '\n');
  const taskRegex = /^###\s+(TASK-\d+)\s*\|\s*(.+)$/gm;
  const matches = [...normalized.matchAll(taskRegex)];
  if (matches.length === 0) return [];

  return matches.map((match, idx) => {
    const id = match[1];
    const title = match[2].trim();
    const startIndex = match.index! + match[0].length;
    const nextMatch = matches[idx + 1];
    const endIndex = nextMatch ? nextMatch.index! : normalized.length;
    const body = normalized.slice(startIndex, endIndex);

    const statusM = body.match(/^\*\*Status\*\*:\s*([^\r\n]+)/m);
    const typeM = body.match(/^\*\*Type\*\*:\s*([^\r\n]+)/m);
    const stationM = body.match(/^\*\*Station\*\*:\s*([^\r\n]+)/m);
    const burstM = body.match(/\*\*Bursts\*\*:\s*([\d.]+)/);
    const burstSpentM = body.match(/\*\*BurstsSpent\*\*:\s*([\d.]+)/);
    const timeM = body.match(/\*\*Time\*\*:\s*([\d:]+)\s*-\s*([\d:]+)/) ||
                  body.match(/\*\*StartTime\*\*:\s*([\d:]+)[^|\n]*\|\s*\*\*EndTime\*\*:\s*([\d:]+)/);
    const recurM = body.match(/\*\*Recurrence\*\*:\s*([^|\r\n]+)/);
    const recurDaysM = body.match(/\*\*RecurrenceDays\*\*:\s*([\d,]+)/);
    const recurOverrideM = body.match(/\*\*RecurrenceOverride\*\*:\s*true/);
    const prioM = body.match(/\*\*Priority\*\*:\s*([^|\r\n]+)/);
    const catM = body.match(/\*\*Category\*\*:\s*([^|\r\n]+)/);
    const tagM = body.match(/\*\*Tags\*\*:\s*(.+)/);
    const dueM = body.match(/\*\*Due\*\*:\s*([\d-]+)/);
    const extM = body.match(/\*\*ExternalLink\*\*:\s*([^\r\n]+)/);
    const extLinksM = body.match(/\*\*ExternalLinks\*\*:\s*(\[.*?\])/);
    const assignM = body.match(/\*\*Assigned\*\*:\s*([^\r\n]+)/);

    // Parse ExternalLinks array; fall back to bootstrapping legacy single link
    let externalLinks: import('../types').ExternalCardLink[] | undefined;
    if (extLinksM) {
      try { externalLinks = JSON.parse(extLinksM[1]); } catch { externalLinks = undefined; }
    }
    if (!externalLinks && extM) {
      externalLinks = [{ id: 'legacy-0', label: extM[1].trim().replace(/^https?:\/\//, '').split('/')[0], url: extM[1].trim(), source: 'custom' }];
    }

    // Parse recurrenceDays; fall back to bootstrapping legacy text recurrence string
    const DAYS_MAP: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    let recurrenceDays: number[] | undefined;
    if (recurDaysM) {
      recurrenceDays = recurDaysM[1].split(',').map(Number).filter(n => !isNaN(n));
    } else if (recurM) {
      recurrenceDays = Object.entries(DAYS_MAP)
        .filter(([abbr]) => recurM[1].includes(abbr))
        .map(([, num]) => num)
        .sort();
    }

    const subtasks = [];
    const subMatches = body.matchAll(/- \[(x| )\] (.+)/g);
    let subIdx = 0;
    for (const s of subMatches) {
      subtasks.push({
        id: `sub-${id}-${subIdx++}`,
        completed: s[1].toLowerCase() === 'x',
        text: s[2].trim()
      });
    }

    const notes = body.includes('**Notes**:') ? body.split('**Notes**:')[1].trim() : '';
    let desc = body;
    if (desc.includes('**Notes**:')) desc = desc.split('**Notes**:')[0];
    if (desc.includes('**Subtasks**:')) desc = desc.split('**Subtasks**:')[0];
    if (desc.includes('**Problem Solving Analysis**:')) desc = desc.split('**Problem Solving Analysis**:')[0];

    desc = desc
      .replace(/\*\*(Status|Type|Station|Bursts|BurstsSpent|Time|StartTime|EndTime|Recurrence|Priority|Category|Due|Assigned|ExternalLink|Tags)[^\n]+\n/g, '')
      .trim();

    const rawType = typeM ? typeM[1].trim().toLowerCase() : '';
    const rawCategory = catM ? catM[1].trim().toLowerCase() : '';
    const isNoteCard = rawType === 'note' || rawCategory === 'note' || (statusM && (statusM[1].trim() === 'about-workspace' || statusM[1].trim() === 'workspace-tools'));

    // Strip new field lines from description body
    desc = desc
      .replace(/\*\*(Status|Type|Station|Bursts|BurstsSpent|Time|StartTime|EndTime|Recurrence|RecurrenceDays|RecurrenceOverride|Priority|Category|Due|Assigned|ExternalLink|ExternalLinks|Tags)[^\n]+\n/g, '')
      .trim();

    return {
      id: id || `TASK-${String(idx + 1).padStart(3, '0')}`,
      title,
      status: statusM ? statusM[1].trim() : 'backlog',
      type: isNoteCard ? 'note' : 'task',
      station: stationM ? stationM[1].trim() : '1.0 Lifestyle & Career',
      bursts: burstM ? parseFloat(burstM[1]) : 1.0,
      burstsSpent: burstSpentM ? parseFloat(burstSpentM[1]) : 0,
      startTime: timeM ? timeM[1] : undefined,
      endTime: timeM ? timeM[2] : undefined,
      recurrence: recurM ? recurM[1].trim() : undefined,
      recurrenceDays: recurrenceDays && recurrenceDays.length > 0 ? recurrenceDays : undefined,
      recurrenceOverride: recurOverrideM ? true : undefined,
      priority: prioM ? (prioM[1].trim() as any) : '',
      category: catM ? catM[1].trim() : 'General',
      tags: tagM ? (tagM[1].match(/#[\w-]+/g) || []) : [],
      due: dueM ? dueM[1] : undefined,
      assignee: assignM ? assignM[1].trim() : undefined,
      externalLink: extM ? extM[1].trim() : undefined,
      externalLinks: externalLinks && externalLinks.length > 0 ? externalLinks : undefined,
      description: desc,
      notes,
      subtasks,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0]
    };
  });
}

/**
 * Generates RFC 5545 iCalendar .ics schedule file
 */
export function generateIcsSchedule(tasks: CardItem[], appOriginUrl: string = ''): string {
  let ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Ecomachian Lifestyle & Career Station//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\n';
  const now = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const today = new Date().toISOString().split('T')[0].replace(/-/g, '');

  tasks.forEach(t => {
    if (!t.startTime || !t.endTime) return;

    const st = t.startTime.replace(':', '') + '00';
    const et = t.endTime.replace(':', '') + '00';
    const deepLink = `${appOriginUrl}#${t.id}`;

    ics += 'BEGIN:VEVENT\r\n';
    ics += `UID:${t.id}-${now}@ecomach.lifestyle\r\n`;
    ics += `DTSTAMP:${now}\r\n`;
    ics += `DTSTART:${today}T${st}\r\n`;
    ics += `DTEND:${today}T${et}\r\n`;
    ics += `SUMMARY:[${t.station || 'Ecomach'}] ${t.title}\r\n`;

    let description = `${t.description || ''}\\n\\nStation: ${t.station || ''}\\nBursts: ${t.bursts || 1} (45m each)\\nDirect Card Link: ${deepLink}`;
    if (t.externalLink) description += `\\nExternal URL: ${t.externalLink}`;
    ics += `DESCRIPTION:${description.replace(/\r?\n/g, '\\n')}\r\n`;

    if (t.recurrence && t.recurrence.length > 0) {
      const days = [];
      if (t.recurrence.includes('Mon')) days.push('MO');
      if (t.recurrence.includes('Tue')) days.push('TU');
      if (t.recurrence.includes('Wed')) days.push('WE');
      if (t.recurrence.includes('Thu')) days.push('TH');
      if (t.recurrence.includes('Fri')) days.push('FR');
      if (t.recurrence.includes('Sat')) days.push('SA');
      if (t.recurrence.includes('Sun')) days.push('SU');
      if (days.length > 0) {
        ics += `RRULE:FREQ=WEEKLY;BYDAY=${days.join(',')}\r\n`;
      }
    }

    ics += 'END:VEVENT\r\n';
  });

  ics += 'END:VCALENDAR\r\n';
  return ics;
}

/**
 * Parses an iCal (.ics) file into new card items
 */
export function parseIcsContent(icsContent: string, defaultStation: string): Partial<CardItem>[] {
  const events = icsContent.split('BEGIN:VEVENT');
  const items: Partial<CardItem>[] = [];

  for (let i = 1; i < events.length; i++) {
    const ev = events[i];
    const summaryM = ev.match(/SUMMARY:(.+)/);
    const startM = ev.match(/DTSTART:[^T]*T(\d{2})(\d{2})/);
    const endM = ev.match(/DTEND:[^T]*T(\d{2})(\d{2})/);
    const descM = ev.match(/DESCRIPTION:([\s\S]*?)(?=END:VEVENT|RRULE|UID|SUMMARY|\Z)/);

    const title = summaryM ? summaryM[1].replace(/\\n/g, ' ').trim() : 'Calendar Focus Event';
    const startTime = startM ? `${startM[1]}:${startM[2]}` : undefined;
    const endTime = endM ? `${endM[1]}:${endM[2]}` : undefined;
    const description = descM ? descM[1].replace(/\\n/g, '\n').replace(/\\,/g, ',').trim() : '';

    items.push({
      title,
      station: defaultStation,
      status: 'routines',
      type: 'task',
      bursts: 1.0,
      startTime,
      endTime,
      description,
      tags: ['#calendar-sync', '#focus-burst']
    });
  }

  return items;
}

/**
 * Converts Trello or Huly exported JSON into card items
 */
export function parseTrelloOrHulyJson(jsonContent: string, defaultStation: string): Partial<CardItem>[] {
  const parsed = JSON.parse(jsonContent);
  const cards = parsed.cards || parsed.tasks || (Array.isArray(parsed) ? parsed : []);
  const result: Partial<CardItem>[] = [];

  cards.forEach((c: any) => {
    if (c.closed) return;
    const title = c.name || c.title || 'Imported Task';
    const description = c.desc || c.description || '';
    const externalLink = c.shortUrl || c.url || undefined;
    const due = c.due ? c.due.split('T')[0] : undefined;

    result.push({
      title,
      station: defaultStation,
      status: 'backlog',
      type: 'task',
      bursts: 1.0,
      burstsSpent: 0,
      description,
      externalLink,
      due,
      tags: ['#imported']
    });
  });

  return result;
}

/**
 * Generates RFC 5545 iCalendar .ics schedule file specifically for GoogleCalendarEvent[]
 * Compliant with Google Calendar import, includes RRULE weekly recurrence and VALARM 15-min notifications
 */
export function generateEventsIcs(
  events: GoogleCalendarEvent[],
  calendarTitle: string = 'Unimind Optimization Stations'
): string {
  let ics = 'BEGIN:VCALENDAR\r\n';
  ics += 'VERSION:2.0\r\n';
  ics += 'PRODID:-//Ecomach Unimind//Optimization Station Calendar//EN\r\n';
  ics += 'CALSCALE:GREGORIAN\r\n';
  ics += 'METHOD:PUBLISH\r\n';
  ics += `X-WR-CALNAME:${calendarTitle.replace(/[\r\n]/g, '')}\r\n`;
  ics += 'X-WR-TIMEZONE:UTC\r\n';

  const today = new Date();
  const currentDayOfWeek = today.getDay(); // 0 is Sun, 1 is Mon...
  // Calculate distance to Monday
  const distToMon = (currentDayOfWeek + 6) % 7;
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - distToMon);

  const dayMap = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  events.forEach((ev, idx) => {
    if (!ev.startTime || !ev.endTime) return;

    // Pick first recurring day or default to Monday (1)
    const firstDay = ev.daysOfWeek && ev.daysOfWeek.length > 0 ? ev.daysOfWeek[0] : 1;
    // Calculate date for that day in current week
    const diff = firstDay === 0 ? 6 : firstDay - 1;
    const targetDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + diff);

    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, '0');
    const d = String(targetDate.getDate()).padStart(2, '0');
    const datePrefix = `${y}${m}${d}`;

    const st = ev.startTime.replace(':', '') + '00';
    const et = ev.endTime.replace(':', '') + '00';

    ics += 'BEGIN:VEVENT\r\n';
    ics += `UID:${ev.id || `evt-${idx}`}-${nowStamp}@unimind.ecomach\r\n`;
    ics += `DTSTAMP:${nowStamp}\r\n`;
    ics += `DTSTART:${datePrefix}T${st}\r\n`;
    ics += `DTEND:${datePrefix}T${et}\r\n`;
    ics += `SUMMARY:${ev.title.replace(/\r?\n/g, ' ')}\r\n`;

    let desc = `Station: ${ev.calendarStation || ''}\\nRecurrence: ${ev.recurrenceLabel || ''}`;
    if (ev.description) {
      desc += `\\n\\n${ev.description.replace(/\r?\n/g, '\\n')}`;
    }
    if (ev.linkedWorkspaceUrl) {
      desc += `\\n\\nWorkspace Link: ${ev.linkedWorkspaceUrl}`;
    }
    ics += `DESCRIPTION:${desc}\r\n`;

    if (ev.calendarStation) {
      ics += `LOCATION:${ev.calendarStation.replace(/[\r\n]/g, '')}\r\n`;
    }

    // Weekly recurrence rule
    if (ev.daysOfWeek && ev.daysOfWeek.length > 0) {
      const byDays = ev.daysOfWeek.map(dayNum => dayMap[dayNum]).filter(Boolean).join(',');
      if (byDays) {
        ics += `RRULE:FREQ=WEEKLY;BYDAY=${byDays}\r\n`;
      }
    }

    // 15-minute popup reminder for Google Calendar & phone notifications
    ics += 'BEGIN:VALARM\r\n';
    ics += 'ACTION:DISPLAY\r\n';
    ics += `DESCRIPTION:Reminder: ${ev.title.replace(/\r?\n/g, ' ')}\r\n`;
    ics += 'TRIGGER:-PT15M\r\n';
    ics += 'END:VALARM\r\n';

    ics += 'END:VEVENT\r\n';
  });

  ics += 'END:VCALENDAR\r\n';
  return ics;
}

/**
 * Parses RFC 5545 iCalendar (.ics) content back into structured GoogleCalendarEvent[]
 */
export function parseIcsToEvents(
  icsContent: string,
  defaultStation: string = '1.0 Lifestyle & Career'
): GoogleCalendarEvent[] {
  const dayCodeMap: Record<string, number> = {
    SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6,
  };
  const dayNameMap: Record<number, string> = {
    0: 'Sunday', 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday',
  };

  const calNameMatch = icsContent.match(/X-WR-CALNAME:([^\r\n]+)/);
  const detectedCalName = calNameMatch ? calNameMatch[1].trim() : defaultStation;

  const rawEvents = icsContent.split('BEGIN:VEVENT');
  const result: GoogleCalendarEvent[] = [];

  for (let i = 1; i < rawEvents.length; i++) {
    const chunk = rawEvents[i];
    const summaryM = chunk.match(/SUMMARY:([^\r\n]+)/);
    const startM = chunk.match(/DTSTART:[^T]*T(\d{2})(\d{2})/);
    const endM = chunk.match(/DTEND:[^T]*T(\d{2})(\d{2})/);
    const descM = chunk.match(/DESCRIPTION:([\s\S]*?)(?=END:VEVENT|RRULE|UID|SUMMARY|LOCATION|BEGIN:VALARM|\Z)/);
    const locM = chunk.match(/LOCATION:([^\r\n]+)/);
    const rruleM = chunk.match(/RRULE:[^\r\n]*BYDAY=([A-Z,]+)/);
    const uidM = chunk.match(/UID:([^\r\n]+)/);

    const title = summaryM ? summaryM[1].replace(/\\n/g, ' ').replace(/\\,/g, ',').trim() : 'Calendar Event';
    const startTime = startM ? `${startM[1]}:${startM[2]}` : '09:00';
    const endTime = endM ? `${endM[1]}:${endM[2]}` : '09:45';
    const description = descM ? descM[1].replace(/\\n/g, '\n').replace(/\\,/g, ',').trim() : '';
    const station = locM ? locM[1].trim() : detectedCalName;

    let daysOfWeek: number[] = [1, 2, 3, 4, 5]; // Default weekdays
    if (rruleM) {
      const codes = rruleM[1].split(',');
      const parsedDays = codes.map(c => dayCodeMap[c.trim()]).filter(d => d !== undefined);
      if (parsedDays.length > 0) {
        daysOfWeek = parsedDays;
      }
    }

    const recurrenceLabel =
      daysOfWeek.length === 7
        ? 'Daily'
        : daysOfWeek.length === 5 && !daysOfWeek.includes(0) && !daysOfWeek.includes(6)
        ? 'Mon - Fri'
        : `Weekly on ${daysOfWeek.map(d => dayNameMap[d]).join(', ')}`;

    result.push({
      id: uidM ? uidM[1].trim() : `EVT-IMP-${Date.now().toString().slice(-4)}-${i}`,
      title,
      calendarStation: station,
      startTime,
      endTime,
      daysOfWeek,
      recurrenceLabel,
      description,
      notifications: ['15 minutes before'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  return result;
}

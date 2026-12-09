#!/usr/bin/env node

/**
 * Station Hub MCP Server
 *
 * Model Context Protocol (MCP) server for Station Hub.
 * Enables AI agents in Claude Desktop, Cursor, Gemini Antigravity, OpenCode, etc. to:
 * - Read, search, create, update, and archive tasks in .tasks/kanban.md
 * - View upcoming routines, events, and active timeblocks in .tasks/events.json
 * - Search quicklinks by tag (#calendar, #erp, #tasks, etc.) and add new tool URLs
 * - Check sprint velocity and burndown state
 * - Trigger desktop or webhook notifications
 *
 * All modifications write directly to .tasks/ files on disk, ensuring instant live sync
 * with the React UI within seconds!
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const tasksDir = path.join(rootDir, '.tasks');
const kanbanFile = path.join(tasksDir, 'kanban.md');
const rootKanbanFile = path.join(rootDir, 'kanban.md');
const archiveFile = path.join(tasksDir, 'archive.md');
const sprintFile = path.join(tasksDir, 'sprint.json');
const quicklinksFile = path.join(tasksDir, 'quicklinks.json');
const eventsFile = path.join(tasksDir, 'events.json');
const webhookFile = path.join(tasksDir, 'webhook.json');

// --- Helper Functions ---

function ensureTasksDir() {
  if (!fs.existsSync(tasksDir)) {
    fs.mkdirSync(tasksDir, { recursive: true });
  }
}

function parseKanbanMarkdown(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const taskRegex = /^###\s+(TASK-\d+)\s*\|\s*(.+)$/gm;
  const matches = [...normalized.matchAll(taskRegex)];
  if (matches.length === 0) return [];

  return matches.map((match, idx) => {
    const id = match[1];
    const title = match[2].trim();
    const startIndex = match.index + match[0].length;
    const nextMatch = matches[idx + 1];
    const endIndex = nextMatch ? nextMatch.index : normalized.length;
    const body = normalized.slice(startIndex, endIndex);

    const statusM = body.match(/^\*\*Status\*\*:\s*([^\r\n]+)/m);
    const typeM = body.match(/^\*\*Type\*\*:\s*([^\r\n]+)/m);
    const stationM = body.match(/^\*\*Station\*\*:\s*([^\r\n]+)/m);
    const burstM = body.match(/\*\*Bursts\*\*:\s*([\d.]+)/);
    const burstSpentM = body.match(/\*\*BurstsSpent\*\*:\s*([\d.]+)/);
    const timeM = body.match(/\*\*Time\*\*:\s*([\d:]+)\s*-\s*([\d:]+)/);
    const recurM = body.match(/\*\*Recurrence\*\*:\s*([^|\r\n]+)/);
    const prioM = body.match(/\*\*Priority\*\*:\s*([^|\r\n]+)/);
    const catM = body.match(/\*\*Category\*\*:\s*([^|\r\n]+)/);
    const tagM = body.match(/\*\*Tags\*\*:\s*(.+)/);
    const dueM = body.match(/\*\*Due\*\*:\s*([\d-]+)/);
    const extM = body.match(/\*\*ExternalLink\*\*:\s*([^\r\n]+)/);
    const assignM = body.match(/\*\*Assigned\*\*:\s*([^\r\n]+)/);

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

    return {
      id,
      title,
      status: statusM ? statusM[1].trim() : 'backlog',
      type: typeM ? typeM[1].trim() : 'task',
      station: stationM ? stationM[1].trim() : '1.0 Lifestyle & Career',
      bursts: burstM ? parseFloat(burstM[1]) : 1.0,
      burstsSpent: burstSpentM ? parseFloat(burstSpentM[1]) : 0,
      startTime: timeM ? timeM[1] : undefined,
      endTime: timeM ? timeM[2] : undefined,
      recurrence: recurM ? recurM[1].trim() : undefined,
      priority: prioM ? prioM[1].trim() : 'Medium',
      category: catM ? catM[1].trim() : 'General',
      tags: tagM ? (tagM[1].match(/#[\w-]+/g) || []) : [],
      due: dueM ? dueM[1] : undefined,
      assignee: assignM ? assignM[1].trim() : undefined,
      externalLink: extM ? extM[1].trim() : undefined,
      description: desc,
      notes,
      subtasks
    };
  });
}

function generateKanbanMarkdown(boardTitle, tasks) {
  const maxTaskId = tasks.reduce((max, t) => {
    const num = parseInt(t.id.replace('TASK-', ''), 10);
    return !isNaN(num) && num > max ? num : max;
  }, tasks.length);

  let md = `# ${boardTitle || 'The Lifestyle & Career Optimization Station'}\n\n`;
  md += `<!-- Config: Last Task ID: ${maxTaskId} -->\n`;
  md += `<!-- Format: v2 -->\n\n`;
  md += `## ⚙️ Configuration\n\n`;
  md += `**Columns**: 💡 About Workspace (about-workspace) | 💼 Workspace Tools (workspace-tools) | 🎯 SMART Objective (smart-objective) | 📍 Milestones (milestones) | 📋 Backlog (backlog) | 🗓️ Sprint (sprint) | 📥 Routines (routines) | 📝 To Do (to-do) | 📁 On Hold (on-hold) | 🚀 In Progress (in-progress) | 🔍 Under Review (under-review) | ✅ Done (done) | 🗑️ Cancelled (cancelled) | 🏆 Reached O/M (reached-objectives-milestones) | 🏴 Surrendered O/M (surrendered-milestones-objectives) | 🧑🎓 O/M Reports (report)\n\n`;
  md += `**Categories**: Career, Health, Relationships, Household, Community, Tools, System\n\n`;
  md += `**Users**: @bonga (Human Lead), @architect (System Architecture Agent), @focus-coach (Focus Bursts Agent), @calendar-agent (Google Cal Sync Agent), @qa-specialist (Review Agent), @alice, @bob\n\n`;
  md += `**Priorities**: 🔴 Critical | 🟠 High | 🟡 Medium | 🟢 Low\n\n`;
  md += `**Tags**: #urgent #routine #habit #health #deepwork #burndown #milestone #career #optimization #bug #feature #docs\n\n`;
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

    if (t.priority) md += `**Priority**: ${t.priority}`;
    if (t.category) md += ` | **Category**: ${t.category}`;
    if (t.priority || t.category) md += `\n`;

    if (t.due) md += `**Due**: ${t.due}\n`;
    if (t.assignee) md += `**Assigned**: ${t.assignee}\n`;
    if (t.externalLink) md += `**ExternalLink**: ${t.externalLink}\n`;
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
      md += `- **Root Cause**: ${t.problemSolving.rootCause || 'N/A'}\n`;
      md += `- **Countermeasure**: ${t.problemSolving.countermeasure || 'N/A'}\n`;
      md += `- **Decision**: ${t.problemSolving.decision || 'N/A'}\n`;
    }

    if (t.notes) {
      md += `\n**Notes**:\n${t.notes}\n`;
    }

    md += `\n`;
  });

  return md;
}

function loadTasks() {
  ensureTasksDir();
  const file = fs.existsSync(kanbanFile) ? kanbanFile : (fs.existsSync(rootKanbanFile) ? rootKanbanFile : null);
  if (!file) return [];
  const content = fs.readFileSync(file, 'utf8');
  return parseKanbanMarkdown(content);
}

function saveTasks(tasks) {
  ensureTasksDir();
  const md = generateKanbanMarkdown('The Lifestyle & Career Optimization Station', tasks);
  fs.writeFileSync(kanbanFile, md, 'utf8');
  try { fs.writeFileSync(rootKanbanFile, md, 'utf8'); } catch {}
}

function loadEvents() {
  ensureTasksDir();
  const file = fs.existsSync(eventsFile) ? eventsFile : path.join(rootDir, 'workspace_data', 'events.json');
  if (fs.existsSync(file)) {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {}
  }
  return [];
}

function saveEvents(events) {
  ensureTasksDir();
  fs.writeFileSync(eventsFile, JSON.stringify(events, null, 2), 'utf8');
  try {
    const wsFile = path.join(rootDir, 'workspace_data', 'events.json');
    fs.writeFileSync(wsFile, JSON.stringify(events, null, 2), 'utf8');
  } catch {}
}

function loadQuicklinks() {
  ensureTasksDir();
  const file = fs.existsSync(quicklinksFile) ? quicklinksFile : path.join(rootDir, 'workspace_data', 'quicklinks.json');
  if (fs.existsSync(file)) {
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(data.links)) return data;
    } catch {}
  }
  return { links: [] };
}

function saveQuicklinks(data) {
  ensureTasksDir();
  fs.writeFileSync(quicklinksFile, JSON.stringify(data, null, 2), 'utf8');
  try {
    const wsFile = path.join(rootDir, 'workspace_data', 'quicklinks.json');
    fs.writeFileSync(wsFile, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// --- Initialize MCP Server ---

const server = new McpServer({
  name: 'station-hub-mcp',
  version: '1.0.0'
});

// Tool 1: List Tasks
server.tool(
  'station_hub_list_tasks',
  'List tasks from the Kanban board with optional filtering by status, station, priority, or tag.',
  {
    status: z.string().optional().describe('Column status (e.g. to-do, in-progress, sprint, done, backlog)'),
    station: z.string().optional().describe('Station filter (e.g. 1.0 Lifestyle & Career)'),
    priority: z.string().optional().describe('Priority filter (e.g. Critical, High, Medium, Low)'),
    tag: z.string().optional().describe('Tag filter (e.g. #deepwork, #feature, #urgent)')
  },
  async ({ status, station, priority, tag }) => {
    let tasks = loadTasks();
    if (status) tasks = tasks.filter(t => t.status.toLowerCase() === status.toLowerCase());
    if (station) tasks = tasks.filter(t => (t.station || '').toLowerCase().includes(station.toLowerCase()));
    if (priority) tasks = tasks.filter(t => (t.priority || '').toLowerCase() === priority.toLowerCase());
    if (tag) {
      const targetTag = tag.toLowerCase().replace(/^#/, '');
      tasks = tasks.filter(t => (t.tags || []).some(tg => tg.toLowerCase().replace(/^#/, '') === targetTag));
    }

    const summary = tasks.map(t => ({
      id: t.id,
      title: t.title,
      status: t.status,
      type: t.type,
      station: t.station,
      bursts: t.bursts,
      burstsSpent: t.burstsSpent,
      priority: t.priority,
      due: t.due,
      tags: t.tags,
      subtasksCount: t.subtasks ? t.subtasks.length : 0,
      subtasksDone: t.subtasks ? t.subtasks.filter(s => s.completed).length : 0,
      externalLink: t.externalLink
    }));

    return {
      content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }]
    };
  }
);

// Tool 2: Get Task Details
server.tool(
  'station_hub_get_task',
  'Get complete details for a specific task card by its TASK-XXX identifier.',
  {
    taskId: z.string().describe('The task ID, e.g. "TASK-001" or "001"')
  },
  async ({ taskId }) => {
    const formattedId = taskId.startsWith('TASK-') ? taskId : `TASK-${taskId.padStart(3, '0')}`;
    const tasks = loadTasks();
    const task = tasks.find(t => t.id.toLowerCase() === formattedId.toLowerCase());

    if (!task) {
      return {
        content: [{ type: 'text', text: `Task ${formattedId} not found on the board.` }]
      };
    }

    return {
      content: [{ type: 'text', text: JSON.stringify(task, null, 2) }]
    };
  }
);

// Tool 3: Create Task
server.tool(
  'station_hub_create_task',
  'Create a new task or note card on the Kanban board.',
  {
    title: z.string().describe('Task title'),
    status: z.string().optional().describe('Column status (default: "to-do")'),
    station: z.string().optional().describe('Station (default: "1.0 Lifestyle & Career")'),
    type: z.enum(['task', 'note']).optional().describe('Card type'),
    bursts: z.number().optional().describe('Estimated 45-minute focus bursts (default: 1.0)'),
    priority: z.string().optional().describe('Priority: Critical, High, Medium, Low'),
    category: z.string().optional().describe('Category (e.g. Career, Health, System)'),
    due: z.string().optional().describe('Due date (YYYY-MM-DD)'),
    assigned: z.string().optional().describe('Assigned users (e.g. @bonga, @architect)'),
    tags: z.array(z.string()).optional().describe('Tags (e.g. ["#deepwork", "#feature"])'),
    externalLink: z.string().optional().describe('External URL or quicklink'),
    description: z.string().optional().describe('Free text description'),
    subtasks: z.array(z.string()).optional().describe('Initial subtask items')
  },
  async (args) => {
    const tasks = loadTasks();
    const maxId = tasks.reduce((max, t) => {
      const num = parseInt(t.id.replace('TASK-', ''), 10);
      return !isNaN(num) && num > max ? num : max;
    }, 0);
    const newId = `TASK-${String(maxId + 1).padStart(3, '0')}`;

    const newTask = {
      id: newId,
      title: args.title,
      status: args.status || 'to-do',
      type: args.type || 'task',
      station: args.station || '1.0 Lifestyle & Career',
      bursts: args.bursts ?? 1.0,
      burstsSpent: 0,
      priority: args.priority || 'Medium',
      category: args.category || 'General',
      due: args.due,
      assignee: args.assigned,
      tags: (args.tags || []).map(t => (t.startsWith('#') ? t : `#${t}`)),
      externalLink: args.externalLink,
      description: args.description || '',
      subtasks: (args.subtasks || []).map((s, idx) => ({
        id: `sub-${newId}-${idx}`,
        completed: false,
        text: s
      })),
      notes: ''
    };

    tasks.push(newTask);
    saveTasks(tasks);

    return {
      content: [{ type: 'text', text: `✅ Created task ${newId}: "${args.title}" in status "${newTask.status}".` }]
    };
  }
);

// Tool 4: Update Task
server.tool(
  'station_hub_update_task',
  'Update an existing task: move status column, check subtasks, update notes, or edit card fields.',
  {
    taskId: z.string().describe('The task ID, e.g. "TASK-001"'),
    status: z.string().optional().describe('New column status (e.g. in-progress, done, backlog)'),
    burstsSpent: z.number().optional().describe('Bursts spent so far'),
    addNotes: z.string().optional().describe('Text to append to task Notes'),
    checkSubtask: z.string().optional().describe('Text of subtask to mark completed'),
    addSubtask: z.string().optional().describe('New subtask text to add'),
    priority: z.string().optional().describe('New priority'),
    due: z.string().optional().describe('New due date (YYYY-MM-DD)'),
    externalLink: z.string().optional().describe('Update external link URL')
  },
  async ({ taskId, status, burstsSpent, addNotes, checkSubtask, addSubtask, priority, due, externalLink }) => {
    const formattedId = taskId.startsWith('TASK-') ? taskId : `TASK-${taskId.padStart(3, '0')}`;
    const tasks = loadTasks();
    const idx = tasks.findIndex(t => t.id.toLowerCase() === formattedId.toLowerCase());

    if (idx === -1) {
      return {
        content: [{ type: 'text', text: `Task ${formattedId} not found.` }]
      };
    }

    const task = tasks[idx];
    if (status) task.status = status;
    if (burstsSpent !== undefined) task.burstsSpent = burstsSpent;
    if (priority) task.priority = priority;
    if (due) task.due = due;
    if (externalLink) task.externalLink = externalLink;

    if (checkSubtask && Array.isArray(task.subtasks)) {
      task.subtasks.forEach(s => {
        if (s.text.toLowerCase().includes(checkSubtask.toLowerCase())) {
          s.completed = true;
        }
      });
    }

    if (addSubtask) {
      task.subtasks = task.subtasks || [];
      task.subtasks.push({
        id: `sub-${task.id}-${task.subtasks.length}`,
        completed: false,
        text: addSubtask
      });
    }

    if (addNotes) {
      task.notes = task.notes ? `${task.notes}\n\n${addNotes}` : addNotes;
    }

    saveTasks(tasks);

    return {
      content: [{ type: 'text', text: `✅ Updated ${task.id} (Status: ${task.status}). Live sync updated.` }]
    };
  }
);

// Tool 5: Archive Task
server.tool(
  'station_hub_archive_task',
  'Move a completed task from the active Kanban board to .tasks/archive.md.',
  {
    taskId: z.string().describe('The task ID to archive, e.g. "TASK-001"')
  },
  async ({ taskId }) => {
    const formattedId = taskId.startsWith('TASK-') ? taskId : `TASK-${taskId.padStart(3, '0')}`;
    const tasks = loadTasks();
    const idx = tasks.findIndex(t => t.id.toLowerCase() === formattedId.toLowerCase());

    if (idx === -1) {
      return {
        content: [{ type: 'text', text: `Task ${formattedId} not found on active board.` }]
      };
    }

    const [archived] = tasks.splice(idx, 1);
    saveTasks(tasks);

    // Append to archive.md
    ensureTasksDir();
    let archiveContent = '';
    if (fs.existsSync(archiveFile)) {
      archiveContent = fs.readFileSync(archiveFile, 'utf8');
    } else {
      archiveContent = `# The Lifestyle & Career Optimization Station — Archive\n<!-- Format: v2 -->\n\n## ✅ Archives\n\n`;
    }

    const singleTaskMd = `### ${archived.id} | ${archived.title}\n**Status**: ${archived.status}\n**Station**: ${archived.station}\n**Bursts**: ${archived.bursts} | **BurstsSpent**: ${archived.burstsSpent}\n${archived.description ? `\n${archived.description}\n` : ''}\n---\n\n`;
    fs.writeFileSync(archiveFile, archiveContent + singleTaskMd, 'utf8');

    return {
      content: [{ type: 'text', text: `✅ Archived ${archived.id}: "${archived.title}" to .tasks/archive.md.` }]
    };
  }
);

// Tool 6: Get Upcoming Calendar Events
server.tool(
  'station_hub_get_upcoming_events',
  'Check scheduled timeblocks, routines, and upcoming calendar events within the next N hours.',
  {
    hours: z.number().optional().describe('Lookahead window in hours (default: 24)')
  },
  async ({ hours = 24 }) => {
    const events = loadEvents();
    const now = new Date();
    const currentDay = now.getDay();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const occurrences = [];

    const scanDays = Math.min(7, Math.ceil(hours / 24) + 1);

    for (let dayOffset = 0; dayOffset < scanDays; dayOffset++) {
      const scanDate = new Date(now.getTime() + dayOffset * 24 * 60 * 60 * 1000);
      const targetDay = scanDate.getDay();

      events.forEach(e => {
        if (!Array.isArray(e.daysOfWeek) || !e.daysOfWeek.includes(targetDay)) return;
        const startMins = parseTimeToMinutes(e.startTime);
        const diffMinutes = dayOffset * 24 * 60 + (startMins - currentMinutes);
        if (diffMinutes < -15) return;
        if (diffMinutes > hours * 60) return;

        occurrences.push({
          title: e.title,
          startTime: e.startTime,
          endTime: e.endTime,
          calendarStation: e.calendarStation,
          day: DAY_NAMES[targetDay],
          diffMinutes,
          hoursUntil: (diffMinutes / 60).toFixed(1),
          linkedWorkspaceUrl: e.linkedWorkspaceUrl,
          description: e.description
        });
      });
    }

    occurrences.sort((a, b) => a.diffMinutes - b.diffMinutes);

    return {
      content: [{ type: 'text', text: JSON.stringify(occurrences, null, 2) }]
    };
  }
);

// Tool 7: Get Currently Active Event
server.tool(
  'station_hub_get_active_event',
  'Check which calendar routine or timeblock is currently active right now.',
  {},
  async () => {
    const events = loadEvents();
    const now = new Date();
    const currentDay = now.getDay();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const active = events.filter(e => {
      const matchDay = Array.isArray(e.daysOfWeek) && e.daysOfWeek.includes(currentDay);
      if (!matchDay) return false;
      const start = parseTimeToMinutes(e.startTime);
      const end = parseTimeToMinutes(e.endTime);
      return currentMinutes >= start && currentMinutes <= end;
    });

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              currentTime: `${DAY_NAMES[currentDay]} ${now.toTimeString().slice(0, 5)}`,
              activeEventsCount: active.length,
              activeEvents: active
            },
            null,
            2
          )
        }
      ]
    };
  }
);

// Tool 8: List Calendar Events
server.tool(
  'station_hub_list_events',
  'List all recurring routines and calendar events, optionally filtered by life station.',
  {
    station: z.string().optional().describe('Station filter (e.g. "Physical Health", "Lifestyle & Career")')
  },
  async ({ station }) => {
    let events = loadEvents();
    if (station) {
      const st = station.toLowerCase();
      events = events.filter(e => (e.calendarStation || '').toLowerCase().includes(st));
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(events, null, 2) }]
    };
  }
);

// Tool 9: List Quicklinks
server.tool(
  'station_hub_list_quicklinks',
  'List all saved quicklinks and bookmarked tool destinations.',
  {},
  async () => {
    const data = loadQuicklinks();
    return {
      content: [{ type: 'text', text: JSON.stringify(data.links, null, 2) }]
    };
  }
);

// Tool 10: Search Quicklinks
server.tool(
  'station_hub_search_quicklinks',
  'Search quicklinks by tag (e.g. #calendar, #tasks, #erp, #booking, #finance) or text query.',
  {
    tag: z.string().optional().describe('Tag to filter by, e.g. "calendar", "tasks", "erp", "booking"'),
    query: z.string().optional().describe('Search keyword in label, url, or tags')
  },
  async ({ tag, query }) => {
    const data = loadQuicklinks();
    let matches = data.links;

    if (tag) {
      const cleanTag = tag.toLowerCase().replace(/^#/, '');
      matches = matches.filter(l => (l.tags || []).some(t => t.toLowerCase() === cleanTag || t.toLowerCase().includes(cleanTag)));
    }

    if (query) {
      const q = query.toLowerCase();
      matches = matches.filter(l =>
        (l.label && l.label.toLowerCase().includes(q)) ||
        (l.url && l.url.toLowerCase().includes(q)) ||
        (l.tags && l.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    return {
      content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }]
    };
  }
);

// Tool 11: Add Quicklink
server.tool(
  'station_hub_add_quicklink',
  'Add or update a quicklink bookmark with custom tags, label, and icon.',
  {
    label: z.string().describe('Link label (e.g. "Figma", "GitHub", "Notion")'),
    url: z.string().describe('Target URL (https://...)'),
    tags: z.array(z.string()).describe('Tags, e.g. ["design", "project"] or ["code"]'),
    icon: z.string().optional().describe('Emoji icon (default: "🔗")')
  },
  async ({ label, url, tags, icon = '🔗' }) => {
    const data = loadQuicklinks();
    const existingIdx = data.links.findIndex(l => l.label.toLowerCase() === label.toLowerCase());
    const id = existingIdx >= 0 ? data.links[existingIdx].id : `lnk-${Date.now().toString(36)}`;

    const cleanTags = tags.map(t => t.toLowerCase().replace(/^#/, ''));
    const linkObj = {
      id,
      label,
      url,
      icon,
      tags: cleanTags,
      color: 'hover:border-neutral-400'
    };

    if (existingIdx >= 0) {
      data.links[existingIdx] = linkObj;
    } else {
      data.links.push(linkObj);
    }

    saveQuicklinks(data);

    return {
      content: [{ type: 'text', text: `✅ Saved quicklink [${id}]: "${label}" (${url}) with tags: ${cleanTags.map(t => `#${t}`).join(' ')}` }]
    };
  }
);

// Tool 12: Send Notification
server.tool(
  'station_hub_send_notification',
  'Dispatch a notification / reminder to the user via webhook or active log.',
  {
    title: z.string().describe('Notification title'),
    message: z.string().describe('Notification body message'),
    type: z.enum(['reminder', 'card_complete', 'alert']).optional().describe('Notification type')
  },
  async ({ title, message, type = 'reminder' }) => {
    console.error(`[STATION-HUB-NOTIFICATION] [${type.toUpperCase()}] ${title}: ${message}`);

    let webhookUrl = process.env.WEBHOOK_URL || process.env.STATION_HUB_WEBHOOK_URL;
    if (!webhookUrl && fs.existsSync(webhookFile)) {
      try {
        const conf = JSON.parse(fs.readFileSync(webhookFile, 'utf8'));
        if (conf.url && conf.enabled !== false) webhookUrl = conf.url;
      } catch {}
    }

    let dispatched = false;
    let dispatchError = null;
    if (webhookUrl) {
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: type,
            source: 'station-hub-mcp',
            title,
            message,
            timestamp: new Date().toISOString()
          })
        });
        dispatched = res.ok;
      } catch (e) {
        dispatchError = e.message;
        console.error(`[station-hub-mcp] Webhook dispatch error: ${e.message}`);
      }
    }

    return {
      content: [{
        type: 'text',
        text: `🔔 Notification dispatched: "${title}" — ${message}${
          webhookUrl
            ? (dispatched ? ' (✅ Dispatched to external webhook)' : ` (⚠️ Webhook error: ${dispatchError})`)
            : ' (Logged locally; configure webhook in Workspace Hub to forward to n8n/Telegram)'
        }`
      }]
    };
  }
);

// Start Server over Stdio
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[station-hub-mcp] Station Hub MCP Server running on stdio');
}

main().catch(err => {
  console.error('[station-hub-mcp] Fatal error:', err);
  process.exit(1);
});

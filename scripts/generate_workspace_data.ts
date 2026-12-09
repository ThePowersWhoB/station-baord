import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_CARDS, INITIAL_BURNDOWN_TRACKER, INITIAL_QUICK_LINKS } from '../src/data/initialData';
import { INITIAL_GOOGLE_CALENDAR_EVENTS } from '../src/data/initialEvents';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const workspaceSettings = {
  name: "The Lifestyle & Career Optimization Station",
  description: "16-Column Kanban • Google Cal Timeblocks • Burndown Velocity • D-I-E-S-C",
  color: "#e05353",
  emoji: "🔴",
  badgeBg: "bg-red-500/10",
  badgeText: "text-red-600 dark:text-red-400",
  theme: "light",
  version: "1.0.0",
  updatedAt: new Date().toISOString()
};

const dummyDataMarkdown = `# Lifestyle & Career Optimization Station — Dummy Workspace Data

This document describes the pre-configured dummy data present in this workspace, spanning the **16-Column Kanban Board**, **Google Calendar Timeblock Routines**, **Sprint Burndown Tracking**, and **6 Life Optimization Stations**.

---

## 1. Workspace Configuration

- **Workspace Title:** ${workspaceSettings.name}
- **Workspace Description:** ${workspaceSettings.description}
- **Station Color Theme:** ${workspaceSettings.color} (${workspaceSettings.emoji})
- **Focus Burst Interval:** 45 minutes = 1 Focus Burst = 0.75 hours

---

## 2. The 6 Google Calendar Life Stations & Muscles

1. **Station 1.0:** Lifestyle & Career Optimization Station (🔴 Red / #3b82f6)
2. **Station 1.1:** Mental & Spiritual Wealth Muscle Optimization Station (🧘 Yellow / #eab308)
3. **Station 1.2:** Physical Health Muscle Optimization Station (⚡ Emerald / #10b981)
4. **Station 1.3:** Relationships Optimization Station (🤝 Pink / #ec4899)
5. **Station 2.0:** Household Ecomach Station (🏡 Blue / #06b6d4)
6. **Station 3.0:** Community Ecomach Station (🌐 Purple / #8b5cf6)

---

## 3. 16-Column Kanban Pipeline Summary

The workspace pipeline is organized into 4 distinct phases:

### Phase I: Reference & Vision
- **About Workspace**: Vision, mission, operating principles, station charter.
- **Workspace Tools**: Equipment, workstation setup, hardware, software, SOPs.

### Phase II: Planning & Architecture
- **SMART Objective**: Specific, Measurable, Achievable, Relevant, Time-bound anchor targets.
- **Milestones**: Checkpoints breakdown linked to SMART Objectives.
- **Backlog**: Prioritized reservoir of subtasks and project deliverables.
- **Sprint**: Active commitments for the current 14-day sprint cycle.

### Phase III: Execution Engine
- **Routines**: Daily recurring habits and timeblocks (Waking routine, evening shutdown, workout blocks).
- **To-Do**: Selected execution queue for today's focus bursts.
- **In Progress**: Currently active card with running timer.
- **Under Review**: Quality verification, acceptance criteria checklist, and peer audit.
- **Done**: Completed tasks and reached milestones.

### Phase IV: Continuous Improvement & Problem-Solving
- **Surrendered (D-I-E-S-C)**: Roadblocks and impediments categorized using Define, Identify, Examine, Select, Conclude root-cause analysis.
- **Sprint Retrospective**: End-of-sprint lessons, velocity audits, process enhancements.

---

## 4. Summary of Dummy Cards

Total Cards Loaded: **${INITIAL_CARDS.length} Cards**

### Sample Cards Overview:
${INITIAL_CARDS.map(c => `- **[${c.id}]** \`${c.status}\` — **${c.title}** (${c.bursts} Bursts / ${(c.bursts * 0.75).toFixed(2)}h) • Station: *${c.station}*`).join('\n')}

---

## 5. Google Calendar Timeblocks & Routines

Total Scheduled Events: **${INITIAL_GOOGLE_CALENDAR_EVENTS.length} Events**

### Sample Recurring Timeblocks:
${INITIAL_GOOGLE_CALENDAR_EVENTS.slice(0, 10).map(e => `- **${e.startTime} - ${e.endTime}** [${e.calendarStation}]: **${e.title}** (${e.recurrenceLabel})`).join('\n')}

---

## 6. Sprint Burndown & Velocity Data

- **Active Sprint:** ${INITIAL_BURNDOWN_TRACKER.sprints[0]?.name || 'Sprint 01'}
- **Duration:** ${INITIAL_BURNDOWN_TRACKER.sprints[0]?.start_date || '2026-09-01'} to ${INITIAL_BURNDOWN_TRACKER.sprints[0]?.end_date || '2026-09-15'}
- **Total Focus Bursts Planned:** ${INITIAL_BURNDOWN_TRACKER.sprints[0]?.total_bursts_planned || 32} Bursts (${((INITIAL_BURNDOWN_TRACKER.sprints[0]?.total_bursts_planned || 32) * 0.75).toFixed(1)} Hours)
- **Focus Burst Duration:** ${INITIAL_BURNDOWN_TRACKER.burst_duration_minutes} minutes = 1 Burst

---

## 7. JSON Data Files in This Workspace

- \`workspace_data/tasks.json\` — Complete array of all Kanban cards, notes, subtasks, and problem-solving logs.
- \`workspace_data/events.json\` — Google Calendar events with recurrence rules, station colors, and reminder notifications.
- \`workspace_data/burndown.json\` — Sprint burndown datasets, actual vs ideal trajectory, and completed burst logs.
- \`workspace_data/quicklinks.json\` — Configured life station quick links and external resource URLs.
- \`workspace_data/workspace_settings.json\` — Workspace metadata (custom name, description, color, emoji).

You can export, modify, or sync these files directly using the **Sync** or **Workspace Files** modals in the application.
`;

// Ensure output directories exist
const dirs = [
  path.resolve(__dirname, '../workspace_data'),
  path.resolve(__dirname, '../public/workspace_data'),
];

dirs.forEach(d => {
  if (!fs.existsSync(d)) {
    fs.mkdirSync(d, { recursive: true });
  }
});

// Write to both workspace_data and public/workspace_data
dirs.forEach(targetDir => {
  fs.writeFileSync(path.join(targetDir, 'tasks.json'), JSON.stringify(INITIAL_CARDS, null, 2), 'utf8');
  fs.writeFileSync(path.join(targetDir, 'events.json'), JSON.stringify(INITIAL_GOOGLE_CALENDAR_EVENTS, null, 2), 'utf8');
  fs.writeFileSync(path.join(targetDir, 'burndown.json'), JSON.stringify(INITIAL_BURNDOWN_TRACKER, null, 2), 'utf8');
  fs.writeFileSync(path.join(targetDir, 'quicklinks.json'), JSON.stringify(INITIAL_QUICK_LINKS, null, 2), 'utf8');
  fs.writeFileSync(path.join(targetDir, 'workspace_settings.json'), JSON.stringify(workspaceSettings, null, 2), 'utf8');
  fs.writeFileSync(path.join(targetDir, 'dummy_data.md'), dummyDataMarkdown, 'utf8');
});

// Also write dummy_data.md to the root workspace directory
fs.writeFileSync(path.resolve(__dirname, '../dummy_data.md'), dummyDataMarkdown, 'utf8');

console.log('Successfully generated workspace dummy data JSON and MD files!');

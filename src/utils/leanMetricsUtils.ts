import { CardItem, SprintData, CalendarStationName } from '../types';
import { isStationMatch } from './calendarSyncUtils';
import { CalendarMeta } from '../data/initialEvents';

export const SPRINT_EXECUTION_STATUSES = [
  'sprint',
  'routines',
  'to-do',
  'on-hold',
  'in-progress',
  'under-review',
  'done'
] as const;

export type SprintExecutionStatus = typeof SPRINT_EXECUTION_STATUSES[number];

export const isSprintExecutionCard = (c: CardItem): boolean => {
  return c.type === 'task' && SPRINT_EXECUTION_STATUSES.includes(c.status as any);
};

export const CALENDAR_STATION_CATEGORIES: { id: CalendarStationName; name: string; short: string; color: string }[] = [
  {
    id: '1 Lifestyle & Career Optimization Station',
    name: '1 Lifestyle & Career Optimization Station',
    short: '1.0 Lifestyle & Career',
    color: '#e05353',
  },
  {
    id: '1.1 Mental & Spiritual Wealth Muscle Optimization Station',
    name: '1.1 Mental & Spiritual Wealth Muscle Optimization Station',
    short: '1.1 Mental & Spiritual Wealth',
    color: '#8e44ad',
  },
  {
    id: '1.2 Physical Health Muscle Optimization Station',
    name: '1.2 Physical Health Muscle Optimization Station',
    short: '1.2 Physical Health Muscle',
    color: '#27ae60',
  },
  {
    id: '1.3 Relationships Optimization Station',
    name: '1.3 Relationships Optimization Station',
    short: '1.3 Relationships Optimization',
    color: '#e67e22',
  },
  {
    id: '2 Household ecomach Optimization Station',
    name: '2 Household ecomach Optimization Station',
    short: '2.0 Household Ecomach',
    color: '#2980b9',
  },
  {
    id: '3 Community ecomach Optimization Station',
    name: '3 Community ecomach Optimization Station',
    short: '3.0 Community Ecomach',
    color: '#16a085',
  },
];

export interface BurndownDayPoint {
  date: string;
  dayIndex: number;
  dayLabel: string;
  idealRemainingBursts: number;
  actualRemainingBursts: number;
  accumulatedCompletedBursts: number;
  totalScopeBursts: number;
  hoursRemaining: number;
  hoursCompleted: number;
  cardsCompletedCount: number;
}

export interface CfdDayPoint {
  date: string;
  dayLabel: string;
  done: number;
  underReview: number;
  inProgress: number;
  toDo: number;
  backlog: number;
  total: number;
}

export interface CardLeadCycleMetric {
  cardId: string;
  title: string;
  station: string;
  status: string;
  bursts: number;
  burstsSpent: number;
  createdAt: string;
  startDate?: string;
  completedAt?: string;
  leadTimeDays: number;
  cycleTimeDays: number;
  isDone: boolean;
}

export interface StationAllocationForecast {
  station: CalendarStationName;
  shortName: string;
  color: string;
  plannedBursts: number;
  plannedHours: number;
  spentBursts: number;
  completedBursts: number;
  allocationPercentage: number;
  cardCount: number;
  completedCardCount: number;
  forecastStatus: 'Achieved' | 'On Track' | 'At Risk' | 'Behind';
  projectedBursts: number;
}

export interface LeanSprintMetrics {
  hasValidSprintDates: boolean;
  startDate: string;
  endDate: string;
  totalSprintDays: number;
  daysElapsed: number;
  daysRemaining: number;
  daysWorkedPct: number;

  totalCards: number;
  completedCards: number;
  cardsCompletedPct: number;

  totalPlannedBursts: number;
  totalCompletedBursts: number;
  totalSpentBursts: number;
  currentRemainingBursts: number;
  burstsCompletedPct: number;

  hoursPlanned: number;
  hoursCompleted: number;
  hoursRemaining: number;

  avgDailyBurndownBursts: number;
  avgDailyBurndownHours: number;
  estimatedCompletionDate: string;
  isOnTrack: boolean;

  // Say / Do Ratio
  committedBursts: number;
  deliveredBursts: number;
  sayDoRatioPct: number;
  sayDoStatus: 'High Predictability' | 'Good Flow' | 'Needs Calibration';

  // Lead & Cycle Time
  avgLeadTimeDays: number;
  avgCycleTimeDays: number;
  flowEfficiencyPct: number;
  cardLeadCycleList: CardLeadCycleMetric[];

  // WIP Metrics
  activeWipCount: number;
  wipLimit: number;
  wipStatus: 'Optimal' | 'Caution' | 'High Multitasking';

  // Time Series Data
  burndownSeries: BurndownDayPoint[];
  cfdSeries: CfdDayPoint[];

  // Station Allocations
  stationAllocations: StationAllocationForecast[];
}

/**
 * Calculates complete Lean & Agile metrics from cards and sprint settings
 */
export function calculateLeanMetrics(
  sprint: SprintData,
  cards: CardItem[],
  customStations?: CalendarMeta[]
): LeanSprintMetrics {
  const hasValidSprintDates = Boolean(
    sprint.start_date &&
    sprint.end_date &&
    !isNaN(new Date(sprint.start_date).getTime()) &&
    !isNaN(new Date(sprint.end_date).getTime()) &&
    new Date(sprint.end_date) >= new Date(sprint.start_date)
  );

  const start = hasValidSprintDates ? new Date(sprint.start_date) : new Date();
  const end = hasValidSprintDates
    ? new Date(sprint.end_date)
    : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  const totalSprintDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  const today = new Date();
  const todayTime = today.getTime();
  const startTime = start.getTime();

  // Strictly only track task cards from status 'sprint' all the way to status 'done'
  // Notes and cards in reference/planning/archive columns are strictly excluded
  const burstEligibleCards = cards.filter(isSprintExecutionCard);

  // Cards calculations for the sprint execution scope
  const totalCards = burstEligibleCards.length;
  const isCardCompleted = (c: CardItem) => c.status === 'done';

  const completedCardsList = burstEligibleCards.filter(isCardCompleted);
  const completedCards = completedCardsList.length;
  const cardsCompletedPct = totalCards > 0 ? Math.round((completedCards / totalCards) * 100) : 0;

  // Planned bursts are counted directly from milestone onwards (milestones, sprint tasks, backlog tasks, routines, etc.)
  const calculatedPlannedBursts = burstEligibleCards.reduce((sum, c) => sum + (c.bursts || 0), 0);
  const sprintPlannedBursts = sprint.total_bursts_planned || 0;
  const totalPlannedBursts = Math.max(
    calculatedPlannedBursts > 0 ? calculatedPlannedBursts : (sprintPlannedBursts > 0 ? sprintPlannedBursts : 24),
    1.0
  );

  const cardCompletedBursts = completedCardsList.reduce((sum, c) => sum + (c.bursts || 0), 0);
  const cardSpentBursts = burstEligibleCards.reduce((sum, c) => sum + (c.burstsSpent || 0), 0);

  // Check if sprint has daily_log dummy/local tracking data
  const hasDailyLog = Boolean(sprint.daily_log && sprint.daily_log.length > 0);
  const latestDailyLog = hasDailyLog ? sprint.daily_log[sprint.daily_log.length - 1] : undefined;
  const dailyLogCompletedBursts = sprint.daily_log
    ? sprint.daily_log.reduce((sum, d) => sum + (d.bursts_completed || 0), 0)
    : 0;

  const totalCompletedBursts = Math.max(cardCompletedBursts, dailyLogCompletedBursts);
  const totalSpentBursts = Math.max(cardSpentBursts, dailyLogCompletedBursts);
  const currentRemainingBursts = latestDailyLog && latestDailyLog.bursts_remaining !== undefined && cardCompletedBursts === 0
    ? latestDailyLog.bursts_remaining
    : Math.max(0, totalPlannedBursts - totalCompletedBursts);

  const burstsCompletedPct = totalPlannedBursts > 0
    ? Math.round((totalCompletedBursts / totalPlannedBursts) * 100)
    : 0;

  const hoursPlanned = Number((totalPlannedBursts * 0.75).toFixed(2));
  const hoursCompleted = Number((totalCompletedBursts * 0.75).toFixed(2));
  const hoursRemaining = Number((currentRemainingBursts * 0.75).toFixed(2));

  // Determine elapsed days: include logged daily logs count so dummy data is visible!
  const loggedDaysCount = sprint.daily_log ? sprint.daily_log.length : 0;
  const calculatedDays = Math.max(0, Math.min(totalSprintDays, Math.floor((todayTime - startTime) / (1000 * 60 * 60 * 24)) + 1));
  const daysElapsed = Math.max(
    calculatedDays,
    loggedDaysCount > 0 ? Math.min(totalSprintDays, loggedDaysCount) : (completedCardsList.length > 0 ? 1 : 1)
  );
  const daysRemaining = Math.max(0, totalSprintDays - daysElapsed);
  const daysWorkedPct = Math.round((daysElapsed / totalSprintDays) * 100);

  // Velocity & Daily burndown
  const avgDailyBurndownBursts = daysElapsed > 0
    ? Number((totalCompletedBursts / daysElapsed).toFixed(2))
    : 0;
  const avgDailyBurndownHours = Number((avgDailyBurndownBursts * 0.75).toFixed(2));

  // Estimated completion date
  let estimatedCompletionDate = 'On Track by Sprint End';
  let isOnTrack = true;
  if (avgDailyBurndownBursts > 0) {
    const daysNeeded = Math.ceil(currentRemainingBursts / avgDailyBurndownBursts);
    const forecastDate = new Date();
    forecastDate.setDate(forecastDate.getDate() + daysNeeded);
    estimatedCompletionDate = forecastDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    isOnTrack = forecastDate <= end;
  } else if (currentRemainingBursts > 0 && daysElapsed > 2) {
    isOnTrack = false;
    estimatedCompletionDate = 'No Burndown Recorded Yet';
  }

  // Say / Do Ratio (Commitment Reliability)
  const committedBursts = totalPlannedBursts;
  const deliveredBursts = totalCompletedBursts;
  const sayDoRatioPct = committedBursts > 0 ? Math.round((deliveredBursts / committedBursts) * 100) : 0;
  let sayDoStatus: 'High Predictability' | 'Good Flow' | 'Needs Calibration' = 'Needs Calibration';
  if (sayDoRatioPct >= 85) sayDoStatus = 'High Predictability';
  else if (sayDoRatioPct >= 65) sayDoStatus = 'Good Flow';

  // Lead Time vs Cycle Time
  const cardLeadCycleList: CardLeadCycleMetric[] = burstEligibleCards.map(c => {
    const isDone = isCardCompleted(c);
    const createdDate = new Date(c.createdAt || sprint.start_date || '2026-09-01');
    const completedDate = c.completedAt ? new Date(c.completedAt) : new Date();
    const startDate = c.startDate ? new Date(c.startDate) : createdDate;

    const leadTimeDays = Math.max(0.5, Number(((completedDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)).toFixed(1)));
    const cycleTimeDays = Math.max(0.25, Number(((completedDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)).toFixed(1)));

    return {
      cardId: c.id,
      title: c.title,
      station: c.station,
      status: c.status,
      bursts: c.bursts || 1,
      burstsSpent: c.burstsSpent || 0,
      createdAt: c.createdAt,
      startDate: c.startDate,
      completedAt: c.completedAt,
      leadTimeDays: isDone ? leadTimeDays : 0,
      cycleTimeDays: isDone ? cycleTimeDays : 0,
      isDone,
    };
  });

  const doneLeadCycles = cardLeadCycleList.filter(c => c.isDone);
  const avgLeadTimeDays = doneLeadCycles.length > 0
    ? Number((doneLeadCycles.reduce((s, c) => s + c.leadTimeDays, 0) / doneLeadCycles.length).toFixed(1))
    : 2.5;
  const avgCycleTimeDays = doneLeadCycles.length > 0
    ? Number((doneLeadCycles.reduce((s, c) => s + c.cycleTimeDays, 0) / doneLeadCycles.length).toFixed(1))
    : 1.2;
  const flowEfficiencyPct = avgLeadTimeDays > 0 ? Math.round((avgCycleTimeDays / avgLeadTimeDays) * 100) : 48;

  // Work In Progress (WIP)
  const activeWipCards = burstEligibleCards.filter(c => ['to-do', 'in-progress', 'under-review'].includes(c.status));
  const activeWipCount = activeWipCards.length;
  const wipLimit = 5;
  const wipStatus: 'Optimal' | 'Caution' | 'High Multitasking' =
    activeWipCount <= 4 ? 'Optimal' : activeWipCount <= 6 ? 'Caution' : 'High Multitasking';

  // Burndown Time Series (Day by Day calculation)
  const burndownSeries: BurndownDayPoint[] = [];
  const cfdSeries: CfdDayPoint[] = [];

  for (let i = 0; i <= totalSprintDays; i++) {
    const curDate = new Date(start);
    curDate.setDate(curDate.getDate() + i);
    const dateStr = curDate.toISOString().split('T')[0];
    const dayLabel = `Day ${i}`;

    // Ideal remaining
    const idealRemainingBursts = Number(Math.max(0, totalPlannedBursts * (1 - i / totalSprintDays)).toFixed(2));

    // Cards completed on or before this day (from milestone onwards)
    const completedUpToDay = burstEligibleCards.filter(c => {
      if (!isCardCompleted(c)) return false;
      const compDate = c.completedAt || dateStr;
      return compDate <= dateStr;
    });

    const cardAccumBursts = completedUpToDay.reduce((sum, c) => sum + (c.bursts || 0), 0);

    // Check if daily_log has an entry for this day
    const logEntry = (sprint.daily_log || []).find(l => l.date === dateStr) || (sprint.daily_log && sprint.daily_log[i]);
    const logAccumBursts = (sprint.daily_log && i < sprint.daily_log.length)
      ? sprint.daily_log.slice(0, i + 1).reduce((sum, d) => sum + (d.bursts_completed || 0), 0)
      : 0;

    const accumCompletedBursts = Math.max(cardAccumBursts, logAccumBursts);
    const logRemaining = logEntry?.bursts_remaining;
    const actualRemainingBursts = logRemaining !== undefined && cardAccumBursts === 0
      ? logRemaining
      : Number(Math.max(0, totalPlannedBursts - accumCompletedBursts).toFixed(2));

    const hoursRem = Number((actualRemainingBursts * 0.75).toFixed(2));
    const hoursComp = Number((accumCompletedBursts * 0.75).toFixed(2));

    burndownSeries.push({
      date: dateStr,
      dayIndex: i,
      dayLabel,
      idealRemainingBursts,
      actualRemainingBursts: i <= daysElapsed ? actualRemainingBursts : 0,
      accumulatedCompletedBursts: accumCompletedBursts,
      totalScopeBursts: totalPlannedBursts,
      hoursRemaining: i <= daysElapsed ? hoursRem : 0,
      hoursCompleted: hoursComp,
      cardsCompletedCount: Math.max(completedUpToDay.length, logEntry?.tasks_completed || 0),
    });

    // Cumulative Flow Diagram (CFD) distribution
    const doneCount = completedUpToDay.length;
    const underReviewCount = cards.filter(c => c.status === 'under-review').length;
    const inProgressCount = cards.filter(c => c.status === 'in-progress').length;
    const toDoCount = cards.filter(c => ['to-do', 'routines', 'on-hold'].includes(c.status)).length;
    const backlogCount = Math.max(0, totalCards - (doneCount + underReviewCount + inProgressCount + toDoCount));

    cfdSeries.push({
      date: dateStr,
      dayLabel: `D${i}`,
      done: doneCount,
      underReview: underReviewCount,
      inProgress: inProgressCount,
      toDo: toDoCount,
      backlog: backlogCount,
      total: totalCards,
    });
  }

  // Station Focus Burst Allocations & Forecast (dynamic — uses customStations when provided)
  const activeStationList = customStations && customStations.length > 0
    ? customStations
    : CALENDAR_STATION_CATEGORIES.map(st => ({
        name: st.name,
        shortName: st.short,
        color: st.color,
        trelloUrl: '',
        icon: '',
      } as CalendarMeta));

  const stationAllocations: StationAllocationForecast[] = activeStationList.map(st => {
    const stationCards = cards.filter(c => isStationMatch(c.station, st.name) || c.station === st.name);
    const cardCount = stationCards.length;
    const plannedBursts = stationCards.reduce((s, c) => s + (c.bursts || 0), 0);
    const spentBursts = stationCards.reduce((s, c) => s + (c.burstsSpent || 0), 0);
    const completedCardsInStation = stationCards.filter(isCardCompleted);
    const completedBursts = completedCardsInStation.reduce((s, c) => s + (c.bursts || 0), 0);
    const completedCardCount = completedCardsInStation.length;
    const plannedHours = Number((plannedBursts * 0.75).toFixed(2));

    const allocationPercentage = totalPlannedBursts > 0
      ? Math.round((plannedBursts / totalPlannedBursts) * 100)
      : 0;

    // Projected bursts at sprint completion
    const currentPacePerDay = daysElapsed > 0 ? completedBursts / daysElapsed : 0;
    const projectedBursts = Number((completedBursts + currentPacePerDay * daysRemaining).toFixed(1));

    let forecastStatus: 'Achieved' | 'On Track' | 'At Risk' | 'Behind' = 'On Track';
    if (plannedBursts > 0 && completedBursts >= plannedBursts) {
      forecastStatus = 'Achieved';
    } else if (projectedBursts >= plannedBursts * 0.85) {
      forecastStatus = 'On Track';
    } else if (projectedBursts >= plannedBursts * 0.5) {
      forecastStatus = 'At Risk';
    } else {
      forecastStatus = 'Behind';
    }

    return {
      station: st.name as any,
      shortName: st.shortName || st.name,
      color: st.color || '#3b82f6',
      plannedBursts,
      plannedHours,
      spentBursts,
      completedBursts,
      allocationPercentage,
      cardCount,
      completedCardCount,
      forecastStatus,
      projectedBursts,
    };
  });


  return {
    hasValidSprintDates,
    startDate: sprint.start_date || '',
    endDate: sprint.end_date || '',
    totalSprintDays,
    daysElapsed,
    daysRemaining,
    daysWorkedPct,

    totalCards,
    completedCards,
    cardsCompletedPct,

    totalPlannedBursts,
    totalCompletedBursts,
    totalSpentBursts,
    currentRemainingBursts,
    burstsCompletedPct,

    hoursPlanned,
    hoursCompleted,
    hoursRemaining,

    avgDailyBurndownBursts,
    avgDailyBurndownHours,
    estimatedCompletionDate,
    isOnTrack,

    committedBursts,
    deliveredBursts,
    sayDoRatioPct,
    sayDoStatus,

    avgLeadTimeDays,
    avgCycleTimeDays,
    flowEfficiencyPct,
    cardLeadCycleList,

    activeWipCount,
    wipLimit,
    wipStatus,

    burndownSeries,
    cfdSeries,
    stationAllocations,
  };
}

/**
 * Exports complete sprint data as a local JSON file (e.g. sprint-01.json)
 */
export function exportSprintJson(
  sprint: SprintData,
  cards: CardItem[],
  metrics: LeanSprintMetrics
) {
  const exportPayload = {
    _schema: 'Ecomachian Lean Sprint Schema v2.0',
    generated_at: new Date().toISOString(),
    sprint_id: sprint.sprint_id,
    name: sprint.name,
    start_date: sprint.start_date,
    end_date: sprint.end_date,
    sprint_duration_days: metrics.totalSprintDays,
    summary: {
      total_cards: metrics.totalCards,
      completed_cards: metrics.completedCards,
      completion_percentage: `${metrics.cardsCompletedPct}%`,
      total_planned_bursts: metrics.totalPlannedBursts,
      total_completed_bursts: metrics.totalCompletedBursts,
      total_bursts_spent: metrics.totalSpentBursts,
      remaining_bursts: metrics.currentRemainingBursts,
      hours_planned: metrics.hoursPlanned,
      hours_completed: metrics.hoursCompleted,
      hours_remaining: metrics.hoursRemaining,
      say_do_ratio: `${metrics.sayDoRatioPct}% (${metrics.sayDoStatus})`,
      avg_daily_burndown: `${metrics.avgDailyBurndownBursts} bursts/day (${metrics.avgDailyBurndownHours}h/day)`,
      avg_lead_time_days: metrics.avgLeadTimeDays,
      avg_cycle_time_days: metrics.avgCycleTimeDays,
      flow_efficiency: `${metrics.flowEfficiencyPct}%`,
    },
    station_focus_burst_allocations: metrics.stationAllocations.map(s => ({
      station: s.station,
      planned_bursts: s.plannedBursts,
      planned_hours: s.plannedHours,
      actual_bursts_spent: s.spentBursts,
      completed_bursts: s.completedBursts,
      allocation_pct: `${s.allocationPercentage}%`,
      forecast_status: s.forecastStatus,
      projected_bursts_at_end: s.projectedBursts,
    })),
    cards: cards.map(c => ({
      id: c.id,
      title: c.title,
      status: c.status,
      station: c.station,
      bursts_estimated: c.bursts,
      bursts_spent: c.burstsSpent,
      created_at: c.createdAt,
      start_date: c.startDate,
      completed_at: c.completedAt,
      priority: c.priority,
      tags: c.tags,
    })),
    daily_burndown_log: metrics.burndownSeries,
  };

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sprint.sprint_id || 'sprint'}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Exports complete sprint report as a local Markdown file (e.g. sprint-01-lean-report.md)
 */
export function exportSprintMarkdown(
  sprint: SprintData,
  cards: CardItem[],
  metrics: LeanSprintMetrics
) {
  const md = `# ⚡ ${sprint.name} — Lean Sprint Performance Report
**Sprint ID:** \`${sprint.sprint_id}\`  
**Duration:** ${sprint.start_date || 'N/A'} to ${sprint.end_date || 'N/A'} (${metrics.totalSprintDays} Days)  
**Export Date:** ${new Date().toLocaleDateString()}  
**Unit:** 1 Focus Burst = 45 Minutes Deep Willpower  

---

## 📊 Executive Summary & Core Lean Metrics

| Metric | Planned | Actual / Delivered | % Achieved | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Focus Bursts (⚡)** | ${metrics.totalPlannedBursts} Bursts | ${metrics.totalCompletedBursts} Bursts | ${metrics.burstsCompletedPct}% | ${metrics.isOnTrack ? '🟢 On Track' : '🔴 Behind Pace'} |
| **Deep Work Hours** | ${metrics.hoursPlanned} Hours | ${metrics.hoursCompleted} Hours | ${metrics.burstsCompletedPct}% | 1 Burst = 0.75h |
| **Cards / Deliverables** | ${metrics.totalCards} Cards | ${metrics.completedCards} Cards | ${metrics.cardsCompletedPct}% | Completed |
| **Daily Velocity** | - | ${metrics.avgDailyBurndownBursts} Bursts/Day | - | ${metrics.avgDailyBurndownHours} Hours/Day |
| **Say/Do Commitment** | ${metrics.committedBursts} Bursts | ${metrics.deliveredBursts} Bursts | ${metrics.sayDoRatioPct}% | **${metrics.sayDoStatus}** |
| **Flow Efficiency** | - | Cycle: ${metrics.avgCycleTimeDays}d / Lead: ${metrics.avgLeadTimeDays}d | ${metrics.flowEfficiencyPct}% | ${metrics.flowEfficiencyPct > 40 ? '🟢 High Flow' : '🟡 Review Handoffs'} |
| **Work In Progress (WIP)** | Limit ≤ ${metrics.wipLimit} | ${metrics.activeWipCount} Active Cards | - | **${metrics.wipStatus}** |

---

## 🎯 Calendar Station Focus Burst Allocations & Forecast

> Forecast and calculated distribution of 45-minute focus burst capacity across the 6 life and career stations:

| Station Category | Planned Bursts | Planned Hours | Spent | Done | Capacity % | Forecast Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
${metrics.stationAllocations
  .map(
    s =>
      `| **${s.shortName}** | ${s.plannedBursts}B | ${s.plannedHours}h | ${s.spentBursts}B | ${s.completedBursts}B | ${s.allocationPercentage}% | **${s.forecastStatus}** |`
  )
  .join('\n')}

---

## 📋 Card Estimates & Delivery Breakdown

| ID | Title | Station | Est. Bursts | Spent | Status | Start Date | Done Date |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
${cards
  .map(
    c =>
      `| \`${c.id}\` | ${c.title} | ${c.station.split(' ')[0]} | ${c.bursts || 0}B | ${c.burstsSpent || 0}B | \`${c.status}\` | ${c.startDate || '-'} | ${c.completedAt || '-'} |`
  )
  .join('\n')}

---

## 🔄 Sprint Retrospective (Kaizen Continuous Improvement)

### 🟢 What Went Well
${sprint.retrospective?.what_went_well || '- Sustained deep work cadence with 45-minute atomic focus bursts.\n- Clean board movement from Sprint to Done.'}

### 🟡 Opportunities for Improvement
${sprint.retrospective?.what_to_improve || '- Reduce handoff lag in Under Review stage to improve Lead Time.\n- Ensure daily WIP remains capped at ≤ 4.'}

### 🎯 Corrective Action Countermeasures
${sprint.retrospective?.action_items || '- Lock in calendar timeblocks for 1.1 Mental Wealth and 1.2 Physical Health prior to sprint start.\n- Auto-log burndown estimates at planning session.'}

---
*Generated by The Lifestyle & Career Optimization Station • Ecomachian Lean Engine*
`;

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sprint.sprint_id || 'sprint'}-lean-report.md`;
  a.click();
  URL.revokeObjectURL(url);
}

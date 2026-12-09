import { BoardColumn, BurndownTrackerSchema, CardItem, QuickLinksConfig, StationType } from '../types';

export const ECOMACHIAN_STATIONS: { id: StationType; name: string; icon: string; color: string }[] = [
  { id: '1.0 Lifestyle & Career', name: '1.0 Lifestyle & Career Optimization Station', icon: '🔴', color: '#e05353' },
  { id: '1.1 Mental & Spiritual Wealth', name: '1.1 Mental & Spiritual Wealth Muscle', icon: '🧘', color: '#8e44ad' },
  { id: '1.2 Physical Health', name: '1.2 Physical Health Muscle', icon: '⚡', color: '#27ae60' },
  { id: '1.3 Relationships', name: '1.3 Relationships Optimization', icon: '🤝', color: '#e67e22' },
  { id: '2.0 Household Ecomach', name: '2.0 Household Ecomach Station', icon: '🏡', color: '#2980b9' },
  { id: '3.0 Community Ecomach', name: '3.0 Community Ecomach Station', icon: '🌐', color: '#16a085' },
  { id: 'Birthdays', name: '🎂 Birthdays & Anniversaries', icon: '🎂', color: '#d35400' },
];

export const BOARD_COLUMNS: BoardColumn[] = [
  {
    id: 'about-workspace',
    name: 'About Workspace',
    icon: '💡',
    type: 'Reference',
    description: 'Vision, Mission, Values, and Operating Principles for the station.',
  },
  {
    id: 'workspace-tools',
    name: 'Workspace Tools',
    icon: '💼',
    type: 'Reference',
    description: 'Equipment, tools, templates, SOPs, and workstation hardware/software needs.',
  },
  {
    id: 'smart-objective',
    name: 'SMART Objective',
    icon: '🎯',
    type: 'Planning',
    description: 'Specific, Measurable, Achievable, Relevant, and Time-bound objectives.',
  },
  {
    id: 'milestones',
    name: 'Milestones',
    icon: '📍',
    type: 'Planning',
    description: 'Major checkpoints on the path to reaching station SMART objectives.',
  },
  {
    id: 'backlog',
    name: 'Backlog',
    icon: '📋',
    type: 'Planning',
    description: 'All tasks and subtasks waiting to be prioritized into active sprints.',
  },
  {
    id: 'sprint',
    name: 'Sprint',
    icon: '🗓️',
    type: 'Planning',
    description: 'Work committed for the active 14-day focus sprint cycle.',
  },
  {
    id: 'routines',
    name: 'Routines',
    icon: '📥',
    type: 'Execution',
    description: 'Recurring cadences and daily habit timeblocks (e.g. Waking Routine).',
  },
  {
    id: 'to-do',
    name: 'To Do',
    icon: '📝',
    type: 'Execution',
    description: 'Tasks scheduled for execution today during dedicated focus bursts.',
  },
  {
    id: 'on-hold',
    name: 'On Hold',
    icon: '📁',
    type: 'Execution',
    description: 'Paused or blocked tasks awaiting external inputs or dependencies.',
  },
  {
    id: 'in-progress',
    name: 'In Progress',
    icon: '🚀',
    type: 'Execution',
    description: 'Tasks currently in execution during an active 45-minute focus burst.',
  },
  {
    id: 'under-review',
    name: 'Under Review',
    icon: '🔍',
    type: 'Completion',
    description: 'Completed tasks undergoing QA, verification, or peer review.',
  },
  {
    id: 'done',
    name: 'Done',
    icon: '✅',
    type: 'Completion',
    description: 'Verified and approved finished sprint tasks.',
  },
  {
    id: 'cancelled',
    name: 'Cancelled',
    icon: '🗑️',
    type: 'Completion',
    description: 'Tasks that will not be pursued or have been superseded.',
  },
  {
    id: 'reached-objectives-milestones',
    name: 'Reached O/M',
    icon: '🏆',
    type: 'Outcome',
    description: 'Fully achieved Objectives and Milestones celebrating victory & rewards.',
  },
  {
    id: 'surrendered-milestones-objectives',
    name: 'Surrendered O/M',
    icon: '🏴',
    type: 'Outcome',
    description: 'Active Roadblock & Failure Issue Log for 6-Step Structured Problem Solving.',
  },
  {
    id: 'report',
    name: 'O/M Reports',
    icon: '🧑🎓',
    type: 'Outcome',
    description: 'Post-milestone analysis, DMAIC insights, and organizational learning.',
  },
];

export const INITIAL_QUICK_LINKS: QuickLinksConfig = {
  links: [
    { id: 'lnk-gcal', label: 'Google Calendar', url: 'https://calendar.google.com', icon: '📅', tags: ['calendar', 'scheduling'], color: 'hover:border-blue-400' },
    { id: 'lnk-calcom', label: 'Cal.com', url: 'https://cal.com', icon: '📞', tags: ['calendar', 'booking'], color: 'hover:border-neutral-500' },
    { id: 'lnk-trello', label: 'Trello', url: 'https://trello.com', icon: '📋', tags: ['tasks', 'kanban'], color: 'hover:border-sky-400' },
    { id: 'lnk-huly', label: 'Huly', url: 'https://huly.app', icon: '⚡', tags: ['tasks', 'project'], color: 'hover:border-purple-400' },
    { id: 'lnk-odoo', label: 'Odoo', url: 'https://www.odoo.com', icon: '🏢', tags: ['erp', 'business'], color: 'hover:border-teal-400' },
    { id: 'lnk-erpnext', label: 'ERPNext', url: 'https://erpnext.com', icon: '📊', tags: ['erp', 'finance'], color: 'hover:border-blue-500' },
    { id: 'lnk-docs', label: 'Ecomach Docs', url: 'https://notion.so', icon: '🔗', tags: ['docs', 'knowledge'], color: 'hover:border-amber-400' },
  ],
};

export const INITIAL_BURNDOWN_TRACKER: BurndownTrackerSchema = {
  _readme: [
    "Lifestyle & Career Optimization Station — Master Tracking Schema",
    "Tracks Sprint burndowns, 45m Focus Bursts, and Surrendered O/M Roadblock Issue Logs.",
    "Unit: 'bursts' (1 burst = 45 min focus block), 'hours', or 'tasks'."
  ],
  station: 'The Lifestyle & Career Optimization Station',
  unit: 'bursts',
  burst_duration_minutes: 45,
  sprints: [
    {
      sprint_id: 'SPRINT-001',
      name: 'Sprint 01: Core Routine & Focus Muscle',
      objective_ref: 'SMART-001',
      milestone_ref: 'MILE-001',
      start_date: '2026-09-01',
      end_date: '2026-09-15',
      total_bursts_planned: 32.0,
      total_tasks_planned: 14,
      retrospective: {
        what_went_well: 'Solid adherence to 04:00 AM waking routines; morning burst output exceeded expectations.',
        what_to_improve: 'Mid-afternoon fatigue leaks; need structured 15m active recovery break between bursts.',
        action_items: 'Pre-configure workspace lighting and water bottles the night before.'
      },
      daily_log: [
        {
          date: '2026-09-01',
          bursts_completed: 3.0,
          bursts_remaining: 29.0,
          tasks_completed: 1,
          tasks_remaining: 13,
          deep_work_minutes: 135,
          break_minutes: 30,
          reward_awarded: 'Post-burst morning green tea',
          notes: 'Sprint kickoff, waking routine established.'
        },
        {
          date: '2026-09-02',
          bursts_completed: 4.0,
          bursts_remaining: 25.0,
          tasks_completed: 2,
          tasks_remaining: 11,
          deep_work_minutes: 180,
          break_minutes: 40,
          reward_awarded: '20-min reading walk',
          notes: 'High willpower day; Completed task breakdown.'
        },
        {
          date: '2026-09-03',
          bursts_completed: 3.5,
          bursts_remaining: 21.5,
          tasks_completed: 1,
          tasks_remaining: 10,
          deep_work_minutes: 157,
          break_minutes: 30,
          notes: 'Steady progress on workspace setup.'
        },
        {
          date: '2026-09-04',
          bursts_completed: 4.0,
          bursts_remaining: 17.5,
          tasks_completed: 2,
          tasks_remaining: 8,
          deep_work_minutes: 180,
          break_minutes: 45,
          reward_awarded: 'Healthy lunch feast',
          notes: 'Physical health muscle block executed at 12:00.'
        },
        {
          date: '2026-09-05',
          bursts_completed: 2.0,
          bursts_remaining: 15.5,
          tasks_completed: 1,
          tasks_remaining: 7,
          deep_work_minutes: 90,
          break_minutes: 20,
          notes: 'Weekend cadence; roadblocked evening burst analyzed in LSS.'
        },
        {
          date: '2026-09-06',
          bursts_completed: 3.0,
          bursts_remaining: 12.5,
          tasks_completed: 1,
          tasks_remaining: 6,
          deep_work_minutes: 135,
          break_minutes: 30,
          reward_awarded: 'Evening family dinner',
          notes: 'Relationships optimization station block completed.'
        },
        {
          date: '2026-09-07',
          bursts_completed: 3.5,
          bursts_remaining: 9.0,
          tasks_completed: 2,
          tasks_remaining: 4,
          deep_work_minutes: 157,
          break_minutes: 35,
          reward_awarded: 'Milestone 01 achievement reward',
          notes: 'Reached milestone: Station setup stabilized.'
        },
        {
          date: '2026-09-08',
          bursts_completed: 2.0,
          bursts_remaining: 7.0,
          tasks_completed: 1,
          tasks_remaining: 3,
          deep_work_minutes: 90,
          break_minutes: 25,
          notes: 'Mid-sprint burndown review and calibration.'
        }
      ]
    }
  ],
  focus_discipline_tracker: {
    total_bursts_all_time: 48,
    streak_days: 8,
    daily_target_bursts: 4,
    last_active_date: '2026-09-08'
  },
  objectives_milestones: {
    reached: [
      {
        id: 'MILE-001',
        title: 'Establish 4:00 AM Waking Routine & Workstation Priming',
        parent_objective: 'SMART-001',
        completed_date: '2026-09-07',
        lss_post_analysis: {
          dmaic_notes: 'Defined friction in waking sequence. Standardized hydration and immediate physical movement before screens.',
          lessons_learned: 'Waking consistency depends 90% on evening shutoff habit at 21:30.',
          decision: 'Proceed',
          reward: 'Celebratory station equipment upgrade & sauna session'
        }
      }
    ],
    surrendered: [
      {
        card_id: 'TASK-004',
        title: 'Evening 2x Focus Burst Writing Routine (20:00 - 21:30)',
        date_logged: '2026-09-05',
        status_in_log: 'Pivoted',
        problem_solving: {
          step_1_describe: {
            problem_definition: 'Evening focus bursts collapsed 4 out of 5 days with cognitive fatigue.',
            is_what: 'Evening sessions scheduled after 20:00 requiring creative writing.',
            is_not_what: 'Morning sessions before 10:00 which maintained 100% completion.',
            timeline: 'Broke down repeatedly between Sep 2 and Sep 5.'
          },
          step_2_identify_causes: {
            category_6m: 'Man / Willpower',
            potential_causes: ['Depleted glucose & cognitive endurance', 'Unplanned evening calls', 'Eye fatigue']
          },
          step_3_evaluate_facts: {
            contradiction_check: 'Assumed willpower is infinite across 16 hours; biometric data proved heart rate variability dropped by 19:00.'
          },
          step_4_root_cause: 'High-cognitive synthesis cannot be reliably performed when willpower energy is depleted at night.',
          step_5_corrective_action: {
            action_type: 'Elimination',
            countermeasure: 'Shift creative writing to 06:30 AM right after the waking routine. Dedicate evenings strictly to passive reading and wind-down.',
            error_proofing: 'Block calendar automatically at 19:30 for wind-down.'
          },
          step_6_decision: 'Pivot',
          spawned_card_id: 'TASK-006',
          lessons_learned: 'Never schedule high-intensity focus bursts in a depleted willpower window.'
        }
      }
    ]
  }
};

export const INITIAL_CARDS: CardItem[] = [
  {
    id: 'TASK-001',
    title: 'Station Vision & Optimization Operating Philosophy',
    type: 'note',
    status: 'about-workspace',
    station: '1.0 Lifestyle & Career',
    bursts: 0,
    burstsSpent: 0,
    priority: 'Critical',
    category: 'System',
    tags: ['#vision', '#philosophy', '#operating-system'],
    description: 'A dedicated work area for improving every dimension of lifestyle and career — health habits, relationship building, skill development, financial planning, and building routines that enable peak performance.',
    notes: `## The Focus Burst Principle\nA focus burst is a 45-minute period during which irreversible time-energy and unbound human willpower-energy are combined to increase the chances of a desired future event.\n\n### Guiding Principles:\n1. Respect the 45-minute atomic boundary.\n2. Protect deep work windows with ruthless environment control.\n3. Turn continuous improvement into a subconscious habit, not an emotional event.`,
    subtasks: [],
    createdAt: '2026-09-01',
    updatedAt: '2026-09-01'
  },
  {
    id: 'TASK-002',
    title: 'Workstation Ergonomics, Sound Isolation & SOP Gear',
    type: 'note',
    status: 'workspace-tools',
    station: '1.0 Lifestyle & Career',
    bursts: 0,
    burstsSpent: 0,
    priority: 'High',
    category: 'Tools',
    tags: ['#sop', '#hardware', '#equipment'],
    description: 'Hardware, software, templates, and physical workstation requirements to sustain 4+ daily focus bursts.',
    notes: `### Essential Station Toolkit:\n- Dual monitor setup with physical notebook on desk.\n- ANC noise-cancelling headphones.\n- Hydration carafe filled the evening before.\n- Mechanical timer or app-based 45-minute countdown.\n- Notion-style offline markdown & JSON tracking sync.`,
    subtasks: [],
    createdAt: '2026-09-01',
    updatedAt: '2026-09-01'
  },
  {
    id: 'TASK-003',
    title: 'Q3 SMART Objective: Lock in 4 Daily Focus Bursts & 50 Burndown Points',
    type: 'note',
    status: 'smart-objective',
    station: '1.0 Lifestyle & Career',
    bursts: 0, // Objectives track milestones as subtasks; focus bursts start from milestones onwards
    burstsSpent: 0,
    priority: 'Critical',
    category: 'Career',
    tags: ['#smart-objective', '#quarterly-objective', '#1.0'],
    due: '2026-09-30',
    assignee: '@user',
    description: 'Specific: Complete 4 high-yield focus bursts every working day.\nMeasurable: Tracked in burndown-tracker.json with daily ideal vs actual curve.\nAchievable: Grounded in 04:00 AM Waking Routine.\nRelevant: Accelerates career milestone delivery by 3x.\nTime-bound: Completed and audited by September 30, 2026.',
    notes: `## SMART Objective Execution Plan
Directly linked to Sprint 01 and Sprint 02 burndowns.
Objectives break down into **Milestones**. Each milestone tracks focus bursts and decomposes into **Backlog Tasks**.

### Key Objective Results:
- Zero missed morning prime blocks.
- Sustained burndown velocity >= 3.5 bursts/day.
- DMAIC retrospective published after each completed milestone.`,
    subtasks: [
      { id: 'sub-1', text: 'Establish Station Setup & SOP Routines', completed: true, convertedCardId: 'TASK-011', convertedType: 'milestone' },
      { id: 'sub-2', text: 'Community Ecomach: Knowledge Sharing & Mentorship', completed: false, convertedCardId: 'TASK-010', convertedType: 'milestone' },
      { id: 'sub-3', text: 'Lock in 4 Daily Focus Bursts across Stations', completed: false }
    ],
    createdAt: '2026-09-01',
    updatedAt: '2026-09-08'
  },
  {
    id: 'TASK-004',
    title: 'Evening 2x Focus Burst Writing Routine (20:00 - 21:30)',
    type: 'task',
    status: 'surrendered-milestones-objectives',
    station: '1.0 Lifestyle & Career',
    bursts: 6.0,
    burstsSpent: 2.0,
    startTime: '20:00',
    endTime: '21:30',
    recurrence: 'Mon, Tue, Wed, Thu',
    priority: 'High',
    category: 'Career',
    tags: ['#roadblock', '#issue-log', '#pivoted'],
    description: 'Roadblocked: Evening cognitive writing collapsed due to daytime willpower depletion. Investigated through 6-Step Structured Problem Solving.',
    notes: `### 🔄 PIVOT ANALYSIS (2026-09-05)\n- **Problem**: Evening execution collapsed 4 out of 5 days.\n- **Root Cause**: Cognitive exhaustion from daytime meetings.\n- **Countermeasure**: Re-scheduled to 06:30 AM morning block as TASK-006.\n- **Decision**: PIVOTED into 📍 Milestones.`,
    subtasks: [
      { id: 'sub-4a', text: 'Attempted evening session 1', completed: true },
      { id: 'sub-4b', text: 'Identify cognitive drop-off point', completed: true }
    ],
    problemSolving: {
      problemDefinition: 'Evening focus bursts collapsed 4 out of 5 days with cognitive fatigue.',
      isWhat: 'Evening sessions scheduled after 20:00 requiring creative writing.',
      isNotWhat: 'Morning sessions before 10:00 which maintained 100% completion.',
      timeline: 'Broke down repeatedly between Sep 2 and Sep 5.',
      category6M: 'Man / Willpower',
      potentialCauses: ['Depleted glucose & cognitive endurance', 'Unplanned evening calls', 'Eye fatigue'],
      factsEvaluation: 'Assumed willpower is infinite across 16 hours; biometric data proved energy dropped by 19:00.',
      rootCause: 'High-cognitive synthesis cannot be reliably performed when willpower energy is depleted at night.',
      actionType: 'Elimination',
      countermeasure: 'Shift creative writing to 06:30 AM right after the waking routine. Dedicate evenings strictly to passive reading and wind-down.',
      errorProofing: 'Block calendar automatically at 19:30 for wind-down.',
      decision: 'Pivot',
      lessonsLearned: 'Never schedule high-intensity focus bursts in a depleted willpower window.',
      dateLogged: '2026-09-05',
      spawnedCardId: 'TASK-006'
    },
    createdAt: '2026-09-01',
    updatedAt: '2026-09-05'
  },
  {
    id: 'TASK-005',
    title: 'WAKING ROUTINE (04:00 - 04:45 AM)',
    type: 'task',
    status: 'routines',
    station: '1.1 Mental & Spiritual Wealth',
    bursts: 1.0,
    burstsSpent: 1.0,
    startTime: '04:00',
    endTime: '04:45',
    recurrence: 'Mon, Tue, Wed, Thu, Fri, Sat, Sun',
    priority: 'Critical',
    category: 'Health',
    tags: ['#routine', '#focus-burst', '#waking', '#spiritual'],
    externalLink: 'https://trello.com/c/DPn1C5EO/28-1-waking-routine',
    description: 'The foundation of daily peak performance: 04:00 AM wake up, 750ml electrolyte water, 10 min mindfulness meditation, light mobility stretches, and review of today\'s prioritized sprint focus bursts before any notifications or digital noise.',
    notes: `### Waking Routine SOP:\n1. Alarm across the room at 04:00.\n2. Feet on ground immediately — 5-4-3-2-1 rule.\n3. Drink water & wash face.\n4. 10 minutes quiet breathing.\n5. Inspect board and commit to today's 4 focus bursts.`,
    subtasks: [
      { id: 'sub-5a', text: 'Hydration & electrolyte intake', completed: true },
      { id: 'sub-5b', text: 'Mindfulness breathing & spiritual center', completed: true },
      { id: 'sub-5c', text: 'Daily timeblock allocation in Google Calendar', completed: true }
    ],
    createdAt: '2026-09-01',
    updatedAt: '2026-09-08'
  },
  {
    id: 'TASK-006',
    title: '[PIVOT from TASK-004] Morning Focus Burst 1: High-Leverage Deep Work (06:30 - 07:15)',
    type: 'task',
    status: 'sprint',
    station: '1.0 Lifestyle & Career',
    bursts: 2.0,
    burstsSpent: 1.0,
    parentMilestoneId: 'TASK-010',
    parentObjectiveId: 'TASK-003',
    startDate: '2026-09-05',
    startTime: '06:30',
    endTime: '07:15',
    recurrence: 'Mon, Tue, Wed, Thu, Fri',
    priority: 'Critical',
    category: 'Career',
    tags: ['#pivot', '#deep-work', '#focus-burst', '#milestone-TASK-010'],
    due: '2026-09-15',
    assignee: '@user',
    description: 'Spawned from Surrendered O/M issue log. Executes the most cognitively demanding work of the day in a pristine, high-willpower window right after morning priming.',
    notes: 'Verified: 100% adherence over last 3 days since morning pivot.',
    subtasks: [
      { id: 'sub-6a', text: 'Complete architecture write-up', completed: true },
      { id: 'sub-6b', text: 'Draft system burndown tracker documentation', completed: false }
    ],
    createdAt: '2026-09-05',
    updatedAt: '2026-09-08'
  },
  {
    id: 'TASK-007',
    title: 'Physical Health Muscle: Mobility & Resistance Circuit (12:00 - 12:45)',
    type: 'task',
    status: 'routines',
    station: '1.2 Physical Health',
    bursts: 1.0,
    burstsSpent: 0.5,
    startTime: '12:00',
    endTime: '12:45',
    recurrence: 'Mon, Wed, Fri',
    priority: 'High',
    category: 'Health',
    tags: ['#fitness', '#physical-health', '#focus-burst'],
    externalLink: 'https://cal.com',
    description: 'Midday 45-minute physical optimization burst: mobility drills, compound strength training, and cardiovascular conditioning to reset mental energy for afternoon work.',
    notes: 'Pair with high-protein post-workout nutrition.',
    subtasks: [
      { id: 'sub-7a', text: 'Dynamic warmup & joint mobility', completed: true },
      { id: 'sub-7b', text: 'Main lift sequence (5x5)', completed: false },
      { id: 'sub-7c', text: 'Cooldown breathwork', completed: false }
    ],
    createdAt: '2026-09-02',
    updatedAt: '2026-09-08'
  },
  {
    id: 'TASK-008',
    title: 'Relationships Optimization: Weekly Dinner & Connection Ritual',
    type: 'task',
    status: 'to-do',
    station: '1.3 Relationships',
    bursts: 2.0,
    burstsSpent: 0,
    startTime: '18:00',
    endTime: '19:30',
    recurrence: 'Fri, Sun',
    priority: 'Medium',
    category: 'Relationships',
    tags: ['#relationships', '#connection', '#family'],
    description: 'Intentional quality time with family and close network without phones or work devices.',
    notes: 'Preserve presence and active listening.',
    subtasks: [
      { id: 'sub-8a', text: 'Select dining venue or prepare meal together', completed: false },
      { id: 'sub-8b', text: 'Device-free conversation window', completed: false }
    ],
    createdAt: '2026-09-03',
    updatedAt: '2026-09-08'
  },
  {
    id: 'TASK-009',
    title: 'Household Ecomach: Bi-Weekly Inventory & Meal Prep System',
    type: 'task',
    status: 'backlog',
    station: '2.0 Household Ecomach',
    bursts: 1.5,
    burstsSpent: 0,
    parentMilestoneId: 'TASK-010',
    parentObjectiveId: 'TASK-003',
    priority: 'Low',
    category: 'Household',
    tags: ['#household', '#organization', '#prep', '#milestone-TASK-010'],
    description: 'Systemize pantry inventory, weekly groceries, and batch cook healthy meals to reduce cognitive load during workdays.',
    notes: 'Use Odoo/ERPNext inventory template or local checklist.',
    subtasks: [
      { id: 'sub-9a', text: 'Audit pantry essentials', completed: false },
      { id: 'sub-9b', text: 'Bulk batch meal preparation', completed: false }
    ],
    createdAt: '2026-09-04',
    updatedAt: '2026-09-08'
  },
  {
    id: 'TASK-010',
    title: 'Community Ecomach: Monthly Knowledge Sharing & Mentorship',
    type: 'note',
    status: 'milestones',
    station: '3.0 Community Ecomach',
    bursts: 2.0,
    burstsSpent: 0.5,
    parentObjectiveId: 'TASK-003',
    priority: 'Medium',
    category: 'Community',
    tags: ['#milestone', '#community', '#mentorship', '#giving-back', '#obj-TASK-003'],
    description: 'Host a virtual 45-minute workshop or publish open-source optimization frameworks to empower others in career & lifestyle design.',
    notes: 'Prepare slide outline and interactive Q&A format.',
    subtasks: [
      { id: 'sub-10a', text: 'Outline workshop agenda', completed: true },
      { id: 'sub-10b', text: 'Send invitations to community members', completed: false, convertedCardId: 'TASK-009', convertedType: 'task' }
    ],
    createdAt: '2026-09-05',
    updatedAt: '2026-09-08'
  },
  {
    id: 'TASK-011',
    title: 'Establish Station Setup & SOP Routines',
    type: 'task',
    status: 'reached-objectives-milestones',
    station: '1.0 Lifestyle & Career',
    bursts: 4.0,
    burstsSpent: 4.0,
    parentObjectiveId: 'TASK-003',
    startDate: '2026-09-01',
    completedAt: '2026-09-07',
    priority: 'High',
    category: 'System',
    tags: ['#milestone', '#milestone-reached', '#celebration', '#obj-TASK-003'],
    description: 'Initial foundational milestone completed: 16-column board established, focus bursts integrated, and burndown tracker initialized.',
    notes: 'LSS post-analysis completed: Proceeded with Sprint 01.',
    subtasks: [
      { id: 'sub-11a', text: 'Configure board architecture', completed: true },
      { id: 'sub-11b', text: 'Verify Google Calendar timeblock templates', completed: true }
    ],
    reachedReport: {
      dmaicNotes: 'Identified clutter bottlenecks in setup phase. Standardized desktop workspace.',
      lessonsLearned: 'Keep visual cards minimal and avoid over-nesting subtasks.',
      rewardAwarded: 'Celebratory station equipment upgrade & sauna session',
      completedDate: '2026-09-07'
    },
    createdAt: '2026-09-01',
    updatedAt: '2026-09-07'
  }
];

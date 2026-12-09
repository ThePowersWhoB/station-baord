import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
  TrendingDown, 
  TrendingUp, 
  Layers, 
  Clock, 
  Activity, 
  Zap, 
  Download, 
  FileText, 
  Upload, 
  Settings, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight,
  Filter,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  Plus,
  Trash2,
  FilePlus,
  FolderX,
  Check,
  X
} from 'lucide-react';
import { BurndownTrackerSchema, CardItem, SprintData } from '../types';
import { 
  calculateLeanMetrics, 
  exportSprintJson, 
  exportSprintMarkdown, 
  CALENDAR_STATION_CATEGORIES,
  LeanSprintMetrics,
  isSprintExecutionCard,
  SPRINT_EXECUTION_STATUSES
} from '../utils/leanMetricsUtils';
import { downloadSvgAsPng, downloadSvgAsSvg } from '../utils/burndownExport';
import { isStationMatch } from '../utils/calendarSyncUtils';
import { 
  listWorkspaceBurndownFiles, 
  readBurndownJson, 
  apiWriteBurndownJson, 
  apiDeleteBurndownJson, 
  BurndownFileInfo 
} from '../utils/localWorkspaceStorage';
import { INITIAL_BURNDOWN_TRACKER } from '../data/initialData';

type LeanReportType = 
  | 'burndown' 
  | 'burnup' 
  | 'cfd' 
  | 'lead_cycle' 
  | 'wip' 
  | 'velocity' 
  | 'station_allocation';

interface BurndownViewProps {
  burndown: BurndownTrackerSchema;
  cards: CardItem[];
  onUpdateCards: (cards: CardItem[]) => void;
  onUpdateBurndown: (updated: BurndownTrackerSchema) => void;
  activeStationFilter: string;
  onSelectStationFilter?: (st: string) => void;
  onOpenCard?: (card: CardItem) => void;
  workspaceSettings?: { name: string; [key: string]: any };
  stations?: import('../data/initialEvents').CalendarMeta[];
}

export const BurndownView: React.FC<BurndownViewProps> = ({
  burndown,
  cards,
  onUpdateCards,
  onUpdateBurndown,
  activeStationFilter,
  onSelectStationFilter,
  onOpenCard,
  workspaceSettings,
  stations,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedSprintIndex, setSelectedSprintIndex] = useState<number>(0);
  const currentSprint = burndown.sprints[selectedSprintIndex] || burndown.sprints[0] || {
    sprint_id: 'sprint-01',
    name: 'Sprint 01: Q3 Peak Lifestyle & Career',
    start_date: '2026-09-01',
    end_date: '2026-09-14',
    total_bursts_planned: 20,
    total_tasks_planned: 8,
    daily_log: [],
  };

  // Track local burndown JSON files available in .tasks/
  const [localBurndownFiles, setLocalBurndownFiles] = useState<BurndownFileInfo[]>([]);
  const [activeBurndownFilename, setActiveBurndownFilename] = useState<string>('sprint.json');

  // Auto-load available local sprint JSON files on mount
  useEffect(() => {
    listWorkspaceBurndownFiles().then(files => {
      if (files && files.length > 0) {
        setLocalBurndownFiles(files);
        const defaultFile = files.find(f => f.isDefault) || files[0];
        if (defaultFile) {
          setActiveBurndownFilename(defaultFile.name);
        }
      }
    });
  }, []);

  const handleSelectLocalBurndownFile = async (fname: string) => {
    setActiveBurndownFilename(fname);
    const result = await readBurndownJson(null, fname);
    if (result) {
      onUpdateBurndown(result);
      setSelectedSprintIndex(0);
    }
  };

  // Track New Sprint Modal state
  const [isNewSprintModalOpen, setIsNewSprintModalOpen] = useState(false);
  const [newSprintId, setNewSprintId] = useState(`sprint-${String(burndown.sprints.length + 1).padStart(2, '0')}`);
  const [newSprintTitle, setNewSprintTitle] = useState(`Sprint ${String(burndown.sprints.length + 1).padStart(2, '0')}: New Performance Cycle`);
  const [newStartDate, setNewStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newEndDate, setNewEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });

  // Filter cards strictly to task cards in sprint to done status, and by station if activeStationFilter is active.
  // Strictly sort cards by SPRINT_EXECUTION_STATUSES order:
  // sprint -> routines -> to-do -> on-hold -> in-progress -> under-review -> done
  const relevantCards = useMemo(() => {
    const sprintScoped = cards.filter(isSprintExecutionCard);
    const filtered = activeStationFilter === 'all'
      ? sprintScoped
      : sprintScoped.filter(c => isStationMatch(c.station, activeStationFilter));

    return [...filtered].sort((a, b) => {
      const idxA = SPRINT_EXECUTION_STATUSES.indexOf(a.status as any);
      const idxB = SPRINT_EXECUTION_STATUSES.indexOf(b.status as any);
      const rankA = idxA >= 0 ? idxA : 999;
      const rankB = idxB >= 0 ? idxB : 999;
      if (rankA !== rankB) return rankA - rankB;
      return filtered.indexOf(a) - filtered.indexOf(b);
    });
  }, [cards, activeStationFilter]);

  // Calculate complete Lean metrics derived directly from the cards!
  const metrics: LeanSprintMetrics = useMemo(() => {
    return calculateLeanMetrics(currentSprint, relevantCards, stations);
  }, [currentSprint, relevantCards, stations]);

  // Selected report view
  const [selectedReport, setSelectedReport] = useState<LeanReportType>('burndown');
  const [displayUnit, setDisplayUnit] = useState<'hours' | 'bursts'>('hours');

  // Sprint Duration Settings & Management modal state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'sprints' | 'file'>('sprints');
  const [modalSprintIndex, setModalSprintIndex] = useState<number>(0);
  const [sprintName, setSprintName] = useState(currentSprint.name);
  const [sprintId, setSprintId] = useState(currentSprint.sprint_id);
  const [sprintStartDate, setSprintStartDate] = useState(currentSprint.start_date || '2026-09-01');
  const [sprintEndDate, setSprintEndDate] = useState(currentSprint.end_date || '2026-09-14');
  const [sprintPlannedBursts, setSprintPlannedBursts] = useState<number>(currentSprint.total_bursts_planned || 24);
  const [sprintPlannedTasks, setSprintPlannedTasks] = useState<number>(currentSprint.total_tasks_planned || 10);
  const [newFileNameInput, setNewFileNameInput] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Sync modal fields when modal opens or active sprint changes
  useEffect(() => {
    if (isSettingsOpen) {
      const idx = Math.min(selectedSprintIndex, Math.max(0, burndown.sprints.length - 1));
      setModalSprintIndex(idx);
      const sp = burndown.sprints[idx] || currentSprint;
      setSprintName(sp.name || '');
      setSprintId(sp.sprint_id || `sprint-${String(idx + 1).padStart(2, '0')}`);
      setSprintStartDate(sp.start_date || new Date().toISOString().split('T')[0]);
      setSprintEndDate(sp.end_date || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
      setSprintPlannedBursts(sp.total_bursts_planned || 24);
      setSprintPlannedTasks(sp.total_tasks_planned || 10);
      setSaveFeedback(null);
    }
  }, [isSettingsOpen, selectedSprintIndex, burndown.sprints]);

  const handleSelectModalSprint = (idx: number) => {
    setModalSprintIndex(idx);
    const sp = burndown.sprints[idx];
    if (sp) {
      setSprintName(sp.name || '');
      setSprintId(sp.sprint_id || `sprint-${String(idx + 1).padStart(2, '0')}`);
      setSprintStartDate(sp.start_date || new Date().toISOString().split('T')[0]);
      setSprintEndDate(sp.end_date || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
      setSprintPlannedBursts(sp.total_bursts_planned || 24);
      setSprintPlannedTasks(sp.total_tasks_planned || 10);
      setSaveFeedback(null);
    }
  };

  // Editable Card Estimates State (Hours Est. / Bursts Est., Spent)
  const [editableEstimates, setEditableEstimates] = useState<{
    [cardId: string]: { bursts: number; spent: number };
  }>(() => {
    const map: { [id: string]: { bursts: number; spent: number } } = {};
    cards.forEach(c => {
      map[c.id] = { bursts: c.bursts || 1, spent: c.burstsSpent || 0 };
    });
    return map;
  });

  const [hasUnsavedEstimates, setHasUnsavedEstimates] = useState(false);

  // Synchronize estimates whenever cards update (e.g. from focus bursts logged by timer), unless user has active unsaved edits
  useEffect(() => {
    if (!hasUnsavedEstimates) {
      const map: { [id: string]: { bursts: number; spent: number } } = {};
      cards.forEach(c => {
        map[c.id] = { bursts: c.bursts || 1, spent: c.burstsSpent || 0 };
      });
      setEditableEstimates(map);
    }
  }, [cards, hasUnsavedEstimates]);

  // Update estimate input
  const handleEstimateChange = (cardId: string, field: 'bursts' | 'spent', value: number) => {
    setEditableEstimates(prev => ({
      ...prev,
      [cardId]: {
        ...prev[cardId],
        [field]: Math.max(0, value),
      },
    }));
    setHasUnsavedEstimates(true);
  };

  // Save estimates back to cards
  const handleSaveEstimates = () => {
    const updated = cards.map(c => {
      const est = editableEstimates[c.id];
      if (!est) return c;
      return {
        ...c,
        bursts: est.bursts,
        burstsSpent: est.spent,
      };
    });
    onUpdateCards(updated);
    setHasUnsavedEstimates(false);
  };

  // Save Sprint Duration Settings (updates array and writes to disk)
  const handleSaveSprintSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedSprints = burndown.sprints.map((s, idx) => {
      if (idx === modalSprintIndex) {
        return {
          ...s,
          sprint_id: sprintId.trim() || s.sprint_id,
          name: sprintName.trim() || s.name,
          start_date: sprintStartDate,
          end_date: sprintEndDate,
          total_bursts_planned: Number(sprintPlannedBursts) || s.total_bursts_planned,
          total_tasks_planned: Number(sprintPlannedTasks) || s.total_tasks_planned,
        };
      }
      return s;
    });

    const updatedBurndown: BurndownTrackerSchema = {
      ...burndown,
      sprints: updatedSprints,
    };

    onUpdateBurndown(updatedBurndown);
    setSelectedSprintIndex(modalSprintIndex);
    await apiWriteBurndownJson(updatedBurndown, activeBurndownFilename);
    setSaveFeedback(`✓ Sprint saved to ${activeBurndownFilename}`);
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  // Delete a Sprint from active sprints list
  const handleDeleteSprint = async (idxToDelete: number) => {
    if (burndown.sprints.length <= 1) {
      alert('A burndown file must have at least one sprint. To clear everything, you can reset or delete this file in the File tab.');
      return;
    }
    const sprintToDelete = burndown.sprints[idxToDelete];
    if (!confirm(`Are you sure you want to delete "${sprintToDelete?.name || 'this sprint'}" from ${activeBurndownFilename}?`)) {
      return;
    }

    const updatedSprints = burndown.sprints.filter((_, idx) => idx !== idxToDelete);
    const updatedBurndown: BurndownTrackerSchema = {
      ...burndown,
      sprints: updatedSprints,
    };

    onUpdateBurndown(updatedBurndown);
    const newIdx = Math.max(0, Math.min(idxToDelete, updatedSprints.length - 1));
    setSelectedSprintIndex(newIdx);
    setModalSprintIndex(newIdx);
    const fallbackSp = updatedSprints[newIdx];
    if (fallbackSp) {
      setSprintName(fallbackSp.name || '');
      setSprintId(fallbackSp.sprint_id || '');
      setSprintStartDate(fallbackSp.start_date || '');
      setSprintEndDate(fallbackSp.end_date || '');
      setSprintPlannedBursts(fallbackSp.total_bursts_planned || 24);
      setSprintPlannedTasks(fallbackSp.total_tasks_planned || 10);
    }
    await apiWriteBurndownJson(updatedBurndown, activeBurndownFilename);
    setSaveFeedback(`✓ Sprint deleted from ${activeBurndownFilename}`);
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  // Add New Sprint to current file
  const handleAddNewSprintToFile = async () => {
    const nextSprintNum = burndown.sprints.length + 1;
    const today = new Date();
    const startDateStr = today.toISOString().split('T')[0];
    const twoWeeksLater = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
    const endDateStr = twoWeeksLater.toISOString().split('T')[0];

    const newSprint: SprintData = {
      sprint_id: `sprint-${String(nextSprintNum).padStart(2, '0')}`,
      name: `Sprint ${String(nextSprintNum).padStart(2, '0')}: New Optimization Cycle`,
      start_date: startDateStr,
      end_date: endDateStr,
      total_bursts_planned: metrics.totalPlannedBursts > 0 ? metrics.totalPlannedBursts : 24,
      total_tasks_planned: metrics.totalCards > 0 ? metrics.totalCards : 10,
      daily_log: [],
    };

    const updatedBurndown: BurndownTrackerSchema = {
      ...burndown,
      sprints: [newSprint, ...burndown.sprints],
    };

    onUpdateBurndown(updatedBurndown);
    setSelectedSprintIndex(0);
    setModalSprintIndex(0);
    setSprintName(newSprint.name);
    setSprintId(newSprint.sprint_id);
    setSprintStartDate(newSprint.start_date);
    setSprintEndDate(newSprint.end_date);
    setSprintPlannedBursts(newSprint.total_bursts_planned);
    setSprintPlannedTasks(newSprint.total_tasks_planned);
    await apiWriteBurndownJson(updatedBurndown, activeBurndownFilename);
    setSaveFeedback(`✓ Added new sprint to ${activeBurndownFilename}`);
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  // Delete current JSON file from .tasks/
  const handleDeleteCurrentFile = async () => {
    if (!confirm(`Are you sure you want to permanently delete "${activeBurndownFilename}" from .tasks/? This cannot be undone.`)) {
      return;
    }

    await apiDeleteBurndownJson(activeBurndownFilename);
    const remainingFiles = await listWorkspaceBurndownFiles();
    setLocalBurndownFiles(remainingFiles);

    const nextFile = remainingFiles.find(f => f.name !== activeBurndownFilename);
    if (nextFile) {
      await handleSelectLocalBurndownFile(nextFile.name);
    } else {
      const freshTracker = { ...INITIAL_BURNDOWN_TRACKER };
      await apiWriteBurndownJson(freshTracker, 'sprint.json');
      const refreshed = await listWorkspaceBurndownFiles();
      setLocalBurndownFiles(refreshed);
      setActiveBurndownFilename('sprint.json');
      onUpdateBurndown(freshTracker);
      setSelectedSprintIndex(0);
    }
    setIsSettingsOpen(false);
  };

  // Create a brand new Sprint JSON file
  const handleCreateNewSprintFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawName = newFileNameInput.trim();
    if (!rawName) return;
    const cleanName = rawName.endsWith('.json') ? rawName : `${rawName}.json`;

    const today = new Date();
    const startDateStr = today.toISOString().split('T')[0];
    const twoWeeksLater = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
    const endDateStr = twoWeeksLater.toISOString().split('T')[0];

    const initialSprint: SprintData = {
      sprint_id: 'sprint-01',
      name: `Sprint 01: Initial Cycle`,
      start_date: startDateStr,
      end_date: endDateStr,
      total_bursts_planned: 24,
      total_tasks_planned: 10,
      daily_log: [],
    };

    const newBurndown: BurndownTrackerSchema = {
      ...INITIAL_BURNDOWN_TRACKER,
      station: workspaceSettings?.name || burndown.station || 'Station Hub',
      sprints: [initialSprint],
    };

    await apiWriteBurndownJson(newBurndown, cleanName);
    const updatedFiles = await listWorkspaceBurndownFiles();
    setLocalBurndownFiles(updatedFiles);
    setActiveBurndownFilename(cleanName);
    onUpdateBurndown(newBurndown);
    setSelectedSprintIndex(0);
    setNewFileNameInput('');
    setSaveFeedback(`✓ Created & switched to ${cleanName}`);
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  // Track New Sprint JSON from cards in columns sprint -> done
  const handleTrackNewSprintJson = (e: React.FormEvent) => {
    e.preventDefault();

    // Scoped cards strictly from sprint to done (tasks only)
    const sprintScopedCards = cards.filter(isSprintExecutionCard);

    const totalBursts = sprintScopedCards.reduce((acc, c) => acc + (c.bursts || 1), 0);

    const newSprint: SprintData = {
      sprint_id: newSprintId,
      name: newSprintTitle,
      start_date: newStartDate,
      end_date: newEndDate,
      total_bursts_planned: totalBursts,
      total_tasks_planned: sprintScopedCards.length,
      daily_log: [],
    };

    // Calculate metrics for export
    const newSprintMetrics = calculateLeanMetrics(newSprint, sprintScopedCards);

    // Export the new JSON file automatically
    exportSprintJson(newSprint, sprintScopedCards, newSprintMetrics);

    // Update state and select the new sprint
    onUpdateBurndown({
      ...burndown,
      sprints: [newSprint, ...burndown.sprints],
    });
    setSelectedSprintIndex(0);
    setIsNewSprintModalOpen(false);
  };

  // Create New Sprint
  const handleCreateNewSprint = () => {
    const nextSprintNum = burndown.sprints.length + 1;
    const today = new Date();
    const startDateStr = today.toISOString().split('T')[0];
    const twoWeeksLater = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
    const endDateStr = twoWeeksLater.toISOString().split('T')[0];

    const newSprint: SprintData = {
      sprint_id: `sprint-${String(nextSprintNum).padStart(2, '0')}`,
      name: `Sprint ${String(nextSprintNum).padStart(2, '0')}: New Optimization Cycle`,
      start_date: startDateStr,
      end_date: endDateStr,
      total_bursts_planned: metrics.totalPlannedBursts,
      total_tasks_planned: metrics.totalCards,
      daily_log: [],
    };

    onUpdateBurndown({
      ...burndown,
      sprints: [newSprint, ...burndown.sprints],
    });
    setSelectedSprintIndex(0);
    setIsSettingsOpen(false);
  };

  // Import local Sprint JSON
  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.sprint_id && parsed.start_date) {
          const importedSprint: SprintData = {
            sprint_id: parsed.sprint_id,
            name: parsed.name || 'Imported Sprint',
            start_date: parsed.start_date,
            end_date: parsed.end_date,
            total_bursts_planned: parsed.summary?.total_planned_bursts || 20,
            total_tasks_planned: parsed.summary?.total_cards || 10,
            daily_log: parsed.daily_burndown_log || [],
          };
          onUpdateBurndown({
            ...burndown,
            sprints: [importedSprint, ...burndown.sprints],
          });
          setSelectedSprintIndex(0);
        }
      } catch (err) {
        alert('Invalid Sprint JSON format: ' + err);
      }
    };
    reader.readAsText(file);
  };

  // Chart dimensions
  const width = 840;
  const height = 300;
  const padding = { top: 30, right: 30, bottom: 40, left: 50 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. WARNING BANNER if Sprint Duration is not set (Matching User Image!) */}
      {!metrics.hasValidSprintDates && (
        <div className="bg-yellow-100 dark:bg-yellow-950/50 border border-yellow-300 dark:border-yellow-800/80 rounded-xl p-3.5 text-xs text-yellow-900 dark:text-yellow-200 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-400 shrink-0" />
            <span>
              <strong>WARNING:</strong> Your Sprint does not have a <strong>start-date and end-date</strong> yet, so the chart may look a bit weird. To set this sprint duration, click <strong>Sprint Duration</strong>.
            </span>
          </div>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="px-3 py-1.5 bg-yellow-600 hover:bg-yellow-700 text-white font-medium rounded-lg text-xs shrink-0 transition-colors shadow-xs"
          >
            Set Sprint Duration
          </button>
        </div>
      )}

      {/* 2. Top Header Bar (Matching User Image!) */}
      <div className="bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xl">🔥</span>
            <h1 className="text-base sm:text-lg font-bold text-[#37352f] dark:text-[#e6e6e5]">
              Charts - {activeStationFilter === 'all' ? (workspaceSettings?.name || burndown.station || 'Station Hub') : activeStationFilter}
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#787774] dark:text-[#9b9a97] flex-wrap">
            {/* Local .tasks JSON Selector */}
            {localBurndownFiles.length > 0 && (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-[#37352f] dark:text-[#e6e6e5]">Local File:</span>
                  <select
                    value={activeBurndownFilename}
                    onChange={e => handleSelectLocalBurndownFile(e.target.value)}
                    className="text-xs font-bold px-2 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] text-purple-600 dark:text-purple-400 cursor-pointer"
                    title="Select local sprint JSON file from .tasks/"
                  >
                    {localBurndownFiles.map(f => (
                      <option key={f.name} value={f.name}>
                        📄 {f.name} {f.isDefault ? '(Default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <span>•</span>
              </>
            )}

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[#37352f] dark:text-[#e6e6e5]">Active Sprint:</span>
              <select
                value={selectedSprintIndex}
                onChange={e => setSelectedSprintIndex(Number(e.target.value))}
                className="text-xs font-bold px-2 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#1a1a1a] text-blue-600 dark:text-blue-400"
              >
                {burndown.sprints.map((s, idx) => (
                  <option key={s.sprint_id || idx} value={idx}>
                    {s.name} ({s.start_date || 'No Start Date'} to {s.end_date || 'No End Date'})
                  </option>
                ))}
              </select>
            </div>
            <span>•</span>
            <span className="text-blue-600 dark:text-blue-400 font-mono font-medium">
              1 Burst = 45m (0.75h)
            </span>
          </div>
        </div>

        {/* Viewing Selector & Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Track New Sprint JSON Button */}
          <button
            onClick={() => setIsNewSprintModalOpen(true)}
            className="px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-xs transition-colors"
            title="Create and download new sprint JSON tracking cards from sprint to done"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Track New Sprint JSON</span>
          </button>
          {/* Report Selector Dropdown */}
          <div className="relative">
            <select
              value={selectedReport}
              onChange={e => setSelectedReport(e.target.value as LeanReportType)}
              className="text-xs font-semibold px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 focus:outline-none cursor-pointer"
            >
              <option value="burndown">📉 Burndown Chart (Remaining vs Time)</option>
              <option value="burnup">📈 Burnup Chart (Completed vs Scope Creep)</option>
              <option value="cfd">📊 Cumulative Flow Diagram (CFD)</option>
              <option value="lead_cycle">⏱️ Lead Time vs Cycle Time</option>
              <option value="wip">🚧 Work in Progress (WIP & Bottlenecks)</option>
              <option value="velocity">⚡ Velocity & Say/Do Commitment</option>
              <option value="station_allocation">🎯 Calendar Station Focus Allocations</option>
            </select>
          </div>

          {/* Unit Toggle: Hours vs Bursts */}
          <div className="flex border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg overflow-hidden bg-[#fbfbfa] dark:bg-[#1a1a1a]">
            <button
              onClick={() => setDisplayUnit('hours')}
              className={`px-2.5 py-1.5 text-xs font-medium transition-colors ${
                displayUnit === 'hours'
                  ? 'bg-blue-600 text-white'
                  : 'text-[#787774] dark:text-[#9b9a97] hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              Hours
            </button>
            <button
              onClick={() => setDisplayUnit('bursts')}
              className={`px-2.5 py-1.5 text-xs font-medium transition-colors ${
                displayUnit === 'bursts'
                  ? 'bg-blue-600 text-white'
                  : 'text-[#787774] dark:text-[#9b9a97] hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              ⚡ Bursts
            </button>
          </div>

          {/* Settings / Sprint Duration Button */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] hover:bg-[#f1f1ef] text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5 transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>

          {/* Export JSON button */}
          <button
            onClick={() => exportSprintJson(currentSprint, relevantCards, metrics)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] hover:bg-[#f1f1ef] text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5 transition-colors"
            title="Download local sprint JSON file"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span>Export JSON</span>
          </button>

          {/* Export Markdown button */}
          <button
            onClick={() => exportSprintMarkdown(currentSprint, relevantCards, metrics)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] hover:bg-[#f1f1ef] text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5 transition-colors"
            title="Download comprehensive markdown report"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600" />
            <span>Report (.md)</span>
          </button>

          {/* Import JSON hidden input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportJsonFile}
            accept=".json"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] hover:bg-[#f1f1ef] text-[#787774] dark:text-[#9b9a97] transition-colors"
            title="Import Sprint JSON"
          >
            <Upload className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3. Main Chart Panel (Matching User Image!) */}
      <div className="bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
        {/* Title above Chart */}
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-[#37352f] dark:text-[#e6e6e5]">
            Currently {displayUnit === 'hours' ? `${metrics.hoursRemaining} hours` : `${metrics.currentRemainingBursts} bursts`} remaining
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              onClick={() => svgRef.current && downloadSvgAsPng(svgRef.current, `${currentSprint.sprint_id}-${selectedReport}.png`)}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Save Image
            </button>
            <button
              onClick={() => svgRef.current && downloadSvgAsSvg(svgRef.current, `${currentSprint.sprint_id}-${selectedReport}.svg`)}
              className="text-xs text-[#787774] dark:text-[#9b9a97] hover:underline"
            >
              SVG
            </button>
          </div>
        </div>

        {/* Dynamic SVG Visualizer Based on Selected Report */}
        <div className="overflow-x-auto bg-[#fafaf9] dark:bg-[#181818] rounded-xl border border-[#e3e2e0]/60 dark:border-[#2a2a2a] p-2">
          <div className="min-w-[700px]">
            {/* BURNDOWN CHART */}
            {selectedReport === 'burndown' && (() => {
              const plannedBaseline = displayUnit === 'hours' ? metrics.hoursPlanned : metrics.totalPlannedBursts;
              const maxObserved = Math.max(
                plannedBaseline,
                ...metrics.burndownSeries.map(p => 
                  displayUnit === 'hours'
                    ? Math.max(p.hoursRemaining || 0, p.hoursCompleted || 0)
                    : Math.max(p.actualRemainingBursts || 0, p.accumulatedCompletedBursts || 0)
                )
              );
              // Provide 15% headroom above highest observed value so curves never hit or overlap the top frame
              const chartMaxY = Math.max(1, Math.ceil(maxObserved * 1.15));

              const getY = (val: number) => {
                const clamped = Math.max(0, Math.min(chartMaxY, val));
                return padding.top + innerHeight * (1 - clamped / chartMaxY);
              };

              const remainingPts = metrics.burndownSeries
                .filter(p => p.dayIndex <= metrics.daysElapsed)
                .map(p => {
                  const val = displayUnit === 'hours' ? p.hoursRemaining : p.actualRemainingBursts;
                  const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * p.dayIndex;
                  const y = getY(val);
                  return { x, y, val };
                });

              const completedPts = metrics.burndownSeries
                .filter(p => p.dayIndex <= metrics.daysElapsed)
                .map(p => {
                  const val = displayUnit === 'hours' ? p.hoursCompleted : p.accumulatedCompletedBursts;
                  const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * p.dayIndex;
                  const y = getY(val);
                  return { x, y, val };
                });

              return (
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${width} ${height}`}
                  className="w-full h-auto select-none overflow-hidden"
                >
                  <defs>
                    <clipPath id="burndown-chart-clip">
                      <rect x={padding.left} y={padding.top} width={innerWidth} height={innerHeight} />
                    </clipPath>
                  </defs>

                  {/* Horizontal Grid & Y-Axis Scale */}
                  {Array.from({ length: 5 }, (_, i) => {
                    const val = (chartMaxY / 4) * i;
                    const y = getY(val);
                    return (
                      <g key={i}>
                        <line
                          x1={padding.left}
                          y1={y}
                          x2={width - padding.right}
                          y2={y}
                          stroke="#e3e2e0"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                        <text
                          x={padding.left - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="#787774"
                          fontFamily="monospace"
                        >
                          {val.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}

                  {/* X Axis Ticks */}
                  {metrics.burndownSeries.map((pt, i) => {
                    const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * i;
                    return (
                      <g key={i}>
                        <line
                          x1={x}
                          y1={padding.top}
                          x2={x}
                          y2={height - padding.bottom}
                          stroke="#f0efed"
                          strokeWidth="1"
                        />
                        <text
                          x={x}
                          y={height - padding.bottom + 14}
                          textAnchor="middle"
                          fontSize="9"
                          fill="#787774"
                        >
                          {pt.date.slice(5)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Ideal Burndown Line (Dashed Slate, starting cleanly from planned baseline) */}
                  <line
                    x1={padding.left}
                    y1={getY(plannedBaseline)}
                    x2={width - padding.right}
                    y2={height - padding.bottom}
                    stroke="#94a3b8"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                  />

                  {/* Chart Content Clamped to Clip Path */}
                  <g clipPath="url(#burndown-chart-clip)">
                    {/* Actual Remaining Area & Line (Blue) */}
                    {remainingPts.length > 0 && (() => {
                      const lineD = `M ${remainingPts.map(p => `${p.x} ${p.y}`).join(' L ')}`;
                      const areaD = `${lineD} L ${remainingPts[remainingPts.length - 1].x} ${height - padding.bottom} L ${remainingPts[0].x} ${height - padding.bottom} Z`;
                      return (
                        <g>
                          <path d={areaD} fill="#3b82f6" fillOpacity="0.18" />
                          <path d={lineD} fill="none" stroke="#2563eb" strokeWidth="2.5" />
                          {remainingPts.map((p, idx) => (
                            <circle key={idx} cx={p.x} cy={p.y} r="3.5" fill="#2563eb" stroke="#ffffff" strokeWidth="1.5" />
                          ))}
                        </g>
                      );
                    })()}

                    {/* Actual Completed Area (Coral / Red) */}
                    {completedPts.length > 0 && (() => {
                      const lineD = `M ${completedPts.map(p => `${p.x} ${p.y}`).join(' L ')}`;
                      const areaD = `${lineD} L ${completedPts[completedPts.length - 1].x} ${height - padding.bottom} L ${completedPts[0].x} ${height - padding.bottom} Z`;
                      return (
                        <g>
                          <path d={areaD} fill="#f87171" fillOpacity="0.2" />
                          <path d={lineD} fill="none" stroke="#ef4444" strokeWidth="2" />
                          {completedPts.map((p, idx) => (
                            <circle key={idx} cx={p.x} cy={p.y} r="3" fill="#ef4444" />
                          ))}
                        </g>
                      );
                    })()}
                  </g>
                </svg>
              );
            })()}

            {/* BURNUP CHART */}
            {selectedReport === 'burnup' && (() => {
              const maxBurnupVal = Math.max(
                metrics.totalPlannedBursts,
                ...metrics.burndownSeries.map(p => p.accumulatedCompletedBursts || 0)
              );
              const chartMaxBurnupY = Math.max(1, Math.ceil(maxBurnupVal * 1.15));
              const getBurnupY = (val: number) => {
                const clamped = Math.max(0, Math.min(chartMaxBurnupY, val));
                return padding.top + innerHeight * (1 - clamped / chartMaxBurnupY);
              };

              const pts = metrics.burndownSeries
                .filter(p => p.dayIndex <= metrics.daysElapsed)
                .map(p => {
                  const val = p.accumulatedCompletedBursts;
                  const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * p.dayIndex;
                  const y = getBurnupY(val);
                  return { x, y, val };
                });

              const scopeY = getBurnupY(metrics.totalPlannedBursts);

              return (
                <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none overflow-hidden">
                  <defs>
                    <clipPath id="burnup-chart-clip">
                      <rect x={padding.left} y={padding.top} width={innerWidth} height={innerHeight} />
                    </clipPath>
                  </defs>

                  {/* Horizontal Grid */}
                  {Array.from({ length: 5 }, (_, i) => {
                    const val = (chartMaxBurnupY / 4) * i;
                    const y = getBurnupY(val);
                    return (
                      <g key={i}>
                        <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#e3e2e0" strokeDasharray="4 4" strokeWidth="1" />
                        <text x={padding.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#787774" fontFamily="monospace">
                          {val.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}

                  {/* X Axis Ticks */}
                  {metrics.burndownSeries.map((pt, i) => {
                    const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * i;
                    return (
                      <g key={i}>
                        <line x1={x} y1={padding.top} x2={x} y2={height - padding.bottom} stroke="#f0efed" strokeWidth="1" />
                        <text x={x} y={height - padding.bottom + 14} textAnchor="middle" fontSize="9" fill="#787774">
                          {pt.date.slice(5)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Total Scope Line (Purple) */}
                  <line
                    x1={padding.left}
                    y1={scopeY}
                    x2={width - padding.right}
                    y2={scopeY}
                    stroke="#8b5cf6"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                  />
                  <text x={width - padding.right - 10} y={scopeY - 6} fontSize="11" fill="#8b5cf6" textAnchor="end" fontWeight="bold">
                    Total Scope ({metrics.totalPlannedBursts} Bursts)
                  </text>

                  {/* Accumulated Completed Line & Area (Green) */}
                  <g clipPath="url(#burnup-chart-clip)">
                    {pts.length > 0 && (() => {
                      const lineD = `M ${pts.map(p => `${p.x} ${p.y}`).join(' L ')}`;
                      const areaD = `${lineD} L ${pts[pts.length - 1].x} ${height - padding.bottom} L ${pts[0].x} ${height - padding.bottom} Z`;
                      return (
                        <g>
                          <path d={areaD} fill="#10b981" fillOpacity="0.2" />
                          <path d={lineD} fill="none" stroke="#059669" strokeWidth="2.5" />
                          {pts.map((p, idx) => (
                            <circle key={idx} cx={p.x} cy={p.y} r="3.5" fill="#059669" stroke="#ffffff" strokeWidth="1.5" />
                          ))}
                        </g>
                      );
                    })()}
                  </g>
                </svg>
              );
            })()}

            {/* CUMULATIVE FLOW DIAGRAM (CFD) */}
            {selectedReport === 'cfd' && (
              <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
                {metrics.cfdSeries.map((pt, i) => {
                  const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * i;
                  const barWidth = Math.max(4, innerWidth / metrics.totalSprintDays - 2);
                  const total = Math.max(1, pt.total);

                  const hDone = (pt.done / total) * innerHeight;
                  const hReview = (pt.underReview / total) * innerHeight;
                  const hProg = (pt.inProgress / total) * innerHeight;
                  const hToDo = (pt.toDo / total) * innerHeight;
                  const hBacklog = (pt.backlog / total) * innerHeight;

                  let curY = height - padding.bottom;

                  curY -= hDone;
                  const yDone = curY;
                  curY -= hReview;
                  const yReview = curY;
                  curY -= hProg;
                  const yProg = curY;
                  curY -= hToDo;
                  const yToDo = curY;
                  curY -= hBacklog;
                  const yBacklog = curY;

                  return (
                    <g key={i}>
                      <rect x={x - barWidth / 2} y={yDone} width={barWidth} height={hDone} fill="#10b981" />
                      <rect x={x - barWidth / 2} y={yReview} width={barWidth} height={hReview} fill="#8b5cf6" />
                      <rect x={x - barWidth / 2} y={yProg} width={barWidth} height={hProg} fill="#3b82f6" />
                      <rect x={x - barWidth / 2} y={yToDo} width={barWidth} height={hToDo} fill="#f59e0b" />
                      <rect x={x - barWidth / 2} y={yBacklog} width={barWidth} height={hBacklog} fill="#94a3b8" />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* LEAD TIME VS CYCLE TIME CHART */}
            {selectedReport === 'lead_cycle' && (
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e]">
                    <div className="text-xl font-bold text-blue-600">{metrics.avgLeadTimeDays} Days</div>
                    <div className="text-[11px] text-[#787774]">Average Lead Time (Created ➔ Done)</div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e]">
                    <div className="text-xl font-bold text-emerald-600">{metrics.avgCycleTimeDays} Days</div>
                    <div className="text-[11px] text-[#787774]">Average Cycle Time (Started ➔ Done)</div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e]">
                    <div className="text-xl font-bold text-purple-600">{metrics.flowEfficiencyPct}%</div>
                    <div className="text-[11px] text-[#787774]">Flow Efficiency (Cycle / Lead)</div>
                  </div>
                </div>

                <div className="space-y-2 mt-2">
                  <h4 className="text-xs font-semibold uppercase text-[#787774]">Card Flow Distribution</h4>
                  {metrics.cardLeadCycleList.slice(0, 6).map(c => (
                    <div key={c.cardId} className="flex items-center justify-between text-xs py-1 border-b border-[#e3e2e0]/40">
                      <div className="truncate max-w-[280px]">
                        <span className="font-mono text-blue-600 mr-1.5">{c.cardId}</span>
                        <span>{c.title}</span>
                      </div>
                      <div className="flex items-center gap-4 text-[11px]">
                        <span>Lead: <strong>{c.leadTimeDays}d</strong></span>
                        <span>Cycle: <strong>{c.cycleTimeDays}d</strong></span>
                        <span className={c.isDone ? 'text-emerald-600 font-medium' : 'text-amber-600'}>
                          {c.isDone ? 'Delivered' : c.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* WORK IN PROGRESS (WIP) */}
            {selectedReport === 'wip' && (
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">Active WIP Load</h3>
                    <p className="text-xs text-[#787774]">Cards currently in To Do, In Progress, and Under Review</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    metrics.wipStatus === 'Optimal' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {metrics.wipStatus}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border">
                    <div className="text-2xl font-bold text-amber-600">{relevantCards.filter(c => c.status === 'to-do').length}</div>
                    <div className="text-xs text-[#787774]">To Do</div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border">
                    <div className="text-2xl font-bold text-blue-600">{relevantCards.filter(c => c.status === 'in-progress').length}</div>
                    <div className="text-xs text-[#787774]">In Progress (Active Focus)</div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border">
                    <div className="text-2xl font-bold text-purple-600">{relevantCards.filter(c => c.status === 'under-review').length}</div>
                    <div className="text-xs text-[#787774]">Under Review</div>
                  </div>
                </div>
              </div>
            )}

            {/* VELOCITY & SAY/DO RATIO */}
            {selectedReport === 'velocity' && (
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border">
                    <div className="text-2xl font-bold text-blue-600">{metrics.totalCompletedBursts}B</div>
                    <div className="text-xs text-[#787774]">Delivered Bursts</div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border">
                    <div className="text-2xl font-bold text-emerald-600">{metrics.avgDailyBurndownBursts}B</div>
                    <div className="text-xs text-[#787774]">Daily Velocity</div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border">
                    <div className="text-2xl font-bold text-purple-600">{metrics.sayDoRatioPct}%</div>
                    <div className="text-xs text-[#787774]">Say/Do Commitment</div>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#202020] rounded-lg border">
                    <div className="text-2xl font-bold text-amber-600">{metrics.hoursCompleted}h</div>
                    <div className="text-xs text-[#787774]">Deep Work Logged</div>
                  </div>
                </div>

                <div className="p-3 bg-blue-50/50 dark:bg-blue-950/20 rounded-lg border border-blue-200/60 dark:border-blue-800/40 text-xs">
                  <strong>Commitment Reliability:</strong> {metrics.sayDoStatus}. You planned {metrics.committedBursts} focus bursts and delivered {metrics.deliveredBursts} bursts.
                </div>
              </div>
            )}

            {/* CALENDAR STATION FOCUS ALLOCATION & FORECAST */}
            {selectedReport === 'station_allocation' && (
              <div className="p-3 space-y-3">
                <div className="text-xs text-[#787774]">
                  Forecast and calculate focus burst capacity across active calendar event stations for the sprint JSON file:
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {metrics.stationAllocations.map(st => (
                    <div key={st.station} className="p-3 bg-white dark:bg-[#202020] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: st.color }}></span>
                          <span className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] truncate">{st.shortName}</span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          st.forecastStatus === 'Achieved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : st.forecastStatus === 'On Track'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {st.forecastStatus}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between text-[#787774]">
                          <span>Sprint Capacity</span>
                          <strong>{st.allocationPercentage}% ({st.plannedBursts}B / {st.plannedHours}h)</strong>
                        </div>
                        <div className="w-full h-2 bg-[#f0efed] dark:bg-[#2a2a2a] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, st.plannedBursts > 0 ? (st.completedBursts / st.plannedBursts) * 100 : 0)}%`,
                              backgroundColor: st.color,
                            }}
                          ></div>
                        </div>
                        <div className="flex justify-between text-[11px] text-[#787774]">
                          <span>Done: {st.completedBursts}B ({st.completedCardCount} cards)</span>
                          <span>Spent: {st.spentBursts}B</span>
                        </div>
                      </div>

                      <button
                        onClick={() => onSelectStationFilter && onSelectStationFilter(st.station)}
                        className="w-full text-center text-[11px] text-blue-600 dark:text-blue-400 hover:underline pt-1 border-t border-[#e3e2e0]/60 dark:border-[#2e2e2e]"
                      >
                        Filter Cards by {st.shortName.slice(0, 12)}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Legend for Burndown Chart */}
        {selectedReport === 'burndown' && (
          <div className="flex items-center justify-center gap-6 text-xs text-[#787774]">
            <div className="flex items-center gap-2">
              <span className="w-4 h-2 bg-blue-600 rounded-xs"></span>
              <span>{displayUnit === 'hours' ? 'Hours Remaining' : 'Bursts Remaining'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-2 bg-red-400 rounded-xs"></span>
              <span>{displayUnit === 'hours' ? 'Hours Completed' : 'Bursts Completed'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-0.5 border-t border-dashed border-gray-400"></span>
              <span>Ideal Burndown Slope</span>
            </div>
          </div>
        )}

        {/* 4. Three Progress Bars (Matching User Image!) */}
        <div className="space-y-2 pt-2">
          {/* Cards Completed Bar */}
          <div className="flex items-center gap-3 text-xs">
            <span className="w-32 font-medium text-[#787774] dark:text-[#9b9a97] shrink-0">Cards Completed</span>
            <div className="flex-1 h-6 bg-[#e2e8f0] dark:bg-[#2d3748] rounded-md overflow-hidden relative">
              <div
                className="h-full bg-[#3b82f6] rounded-md transition-all duration-300"
                style={{ width: `${metrics.cardsCompletedPct}%` }}
              ></div>
              <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#1e293b] dark:text-[#f1f5f9]">
                {metrics.completedCards}/{metrics.totalCards} ({metrics.cardsCompletedPct}%)
              </span>
            </div>
          </div>

          {/* Hours/Bursts Completed Bar */}
          <div className="flex items-center gap-3 text-xs">
            <span className="w-32 font-medium text-[#787774] dark:text-[#9b9a97] shrink-0">
              {displayUnit === 'hours' ? 'Hours Completed' : 'Bursts Completed'}
            </span>
            <div className="flex-1 h-6 bg-[#e2e8f0] dark:bg-[#2d3748] rounded-md overflow-hidden relative">
              <div
                className="h-full bg-[#3b82f6] rounded-md transition-all duration-300"
                style={{ width: `${metrics.burstsCompletedPct}%` }}
              ></div>
              <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#1e293b] dark:text-[#f1f5f9]">
                {displayUnit === 'hours'
                  ? `${metrics.hoursCompleted}/${metrics.hoursPlanned} (${metrics.burstsCompletedPct}%)`
                  : `${metrics.totalCompletedBursts}/${metrics.totalPlannedBursts} (${metrics.burstsCompletedPct}%)`}
              </span>
            </div>
          </div>

          {/* Days Worked Bar */}
          <div className="flex items-center gap-3 text-xs">
            <span className="w-32 font-medium text-[#787774] dark:text-[#9b9a97] shrink-0">Days Worked</span>
            <div className="flex-1 h-6 bg-[#e2e8f0] dark:bg-[#2d3748] rounded-md overflow-hidden relative">
              <div
                className="h-full bg-[#3b82f6] rounded-md transition-all duration-300"
                style={{ width: `${metrics.daysWorkedPct}%` }}
              ></div>
              <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#1e293b] dark:text-[#f1f5f9]">
                {metrics.daysElapsed}/{metrics.totalSprintDays} ({metrics.daysWorkedPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* 5. Two Big Green Summary Cards (Matching User Image!) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="bg-[#48bb78] dark:bg-[#2f855a] text-white rounded-xl p-4 text-center shadow-xs">
            <div className="text-xs font-bold uppercase tracking-wider opacity-90">Average Daily Burndown</div>
            <div className="text-xl sm:text-2xl font-black mt-1">
              {displayUnit === 'hours'
                ? `${metrics.avgDailyBurndownHours} Hours`
                : `${metrics.avgDailyBurndownBursts} Bursts`}
            </div>
          </div>

          <div className="bg-[#48bb78] dark:bg-[#2f855a] text-white rounded-xl p-4 text-center shadow-xs">
            <div className="text-xs font-bold uppercase tracking-wider opacity-90">Estimated Completion Date</div>
            <div className="text-xl sm:text-2xl font-black mt-1">
              {metrics.estimatedCompletionDate}
            </div>
          </div>
        </div>
      </div>

      {/* 6. Card Estimates Table Below the Chart (Matching User Image!) */}
      <div className="bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                Sprint Card Estimates & Actual Spent
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                Tasks from Sprint → Done only ({relevantCards.length})
              </span>
            </div>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
              Strictly tracking task cards from status Sprint to Done. Reference note cards and backlog/planning columns are excluded from burndown calculation.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg">
          <table className="w-full min-w-[650px] text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#f7f6f3] dark:bg-[#1c1c1c] border-b border-[#e3e2e0] dark:border-[#2e2e2e] text-[#787774] font-semibold">
                <th className="p-2.5 w-28 whitespace-nowrap">{displayUnit === 'hours' ? 'Hours Est.' : 'Bursts Est.'}</th>
                <th className="p-2.5 w-28 whitespace-nowrap">Spent</th>
                <th className="p-2.5 min-w-[180px] whitespace-nowrap">Card Title & Station</th>
                <th className="p-2.5 w-28 whitespace-nowrap">Status</th>
                <th className="p-2.5 w-28 whitespace-nowrap">Start Date</th>
                <th className="p-2.5 w-28 whitespace-nowrap">Done Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e2e0] dark:divide-[#2e2e2e]">
              {relevantCards.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#787774] dark:text-[#9b9a97]">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                        No task cards in current sprint
                      </span>
                      <span className="text-[11px] opacity-75">
                        Cards from status Sprint through Done will automatically appear here.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                relevantCards.map(c => {
                  const est = editableEstimates[c.id] || { bursts: c.bursts || 1, spent: c.burstsSpent || 0 };
                  const displayEst = displayUnit === 'hours' ? (est.bursts * 0.75).toFixed(2) : est.bursts;
                  const displaySpent = displayUnit === 'hours' ? (est.spent * 0.75).toFixed(2) : est.spent;
                  const isCompleted = c.status === 'done' || c.status === 'reached-objectives-milestones';

                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-blue-50/20 dark:hover:bg-blue-950/10 transition-colors ${
                        isCompleted ? 'bg-emerald-50/20 dark:bg-emerald-950/10' : ''
                      }`}
                    >
                      {/* Hours/Bursts Est Input */}
                      <td className="p-2 whitespace-nowrap">
                        <input
                          type="number"
                          step={displayUnit === 'hours' ? '0.25' : '0.5'}
                          min="0"
                          value={displayEst}
                          onChange={e => {
                            const val = parseFloat(e.target.value) || 0;
                            const burstsVal = displayUnit === 'hours' ? Number((val / 0.75).toFixed(2)) : val;
                            handleEstimateChange(c.id, 'bursts', burstsVal);
                          }}
                          className="w-20 sm:w-24 px-2 py-1 border border-[#e3e2e0] dark:border-[#333] rounded bg-white dark:bg-[#1a1a1a] text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                        />
                      </td>

                      {/* Spent Input */}
                      <td className="p-2 whitespace-nowrap">
                        <input
                          type="number"
                          step={displayUnit === 'hours' ? '0.25' : '0.5'}
                          min="0"
                          value={displaySpent}
                          onChange={e => {
                            const val = parseFloat(e.target.value) || 0;
                            const burstsVal = displayUnit === 'hours' ? Number((val / 0.75).toFixed(2)) : val;
                            handleEstimateChange(c.id, 'spent', burstsVal);
                          }}
                          className="w-20 sm:w-24 px-2 py-1 border border-[#e3e2e0] dark:border-[#333] rounded bg-white dark:bg-[#1a1a1a] text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                        />
                      </td>

                      {/* Card Title & Station */}
                      <td className="p-2">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onOpenCard && onOpenCard(c)}
                            className="font-medium text-[#37352f] dark:text-[#e6e6e5] hover:text-blue-600 dark:hover:text-blue-400 text-left truncate max-w-[180px] sm:max-w-sm"
                          >
                            {c.title}
                          </button>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[#787774] shrink-0 font-mono">
                            {c.id}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] truncate">
                          {c.station}
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td className="p-2 whitespace-nowrap">
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          isCompleted
                            ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                            : c.status === 'in-progress'
                            ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                            : 'bg-gray-100 dark:bg-gray-800 text-[#787774]'
                        }`}>
                          {c.status === 'in-progress' ? 'in-progress (Doing Now)' : c.status}
                        </span>
                      </td>

                      {/* Start Date */}
                      <td className="p-2 text-[#787774] font-mono text-[11px] whitespace-nowrap">
                        {c.startDate || '-'}
                      </td>

                      {/* Completed Date */}
                      <td className="p-2 text-[#787774] font-mono text-[11px] whitespace-nowrap">
                        {c.completedAt || '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Save Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
          <div className="text-xs text-[#787774]">
            {hasUnsavedEstimates ? (
              <span className="text-amber-600 font-medium">⚠️ Unsaved changes in estimates table.</span>
            ) : (
              <span>All estimates synchronized with sprint cards.</span>
            )}
          </div>
          <button
            onClick={handleSaveEstimates}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors self-end sm:self-auto"
          >
            Save Estimates
          </button>
        </div>
      </div>

      {/* MODAL: TRACK NEW SPRINT LOCAL JSON */}
      {isNewSprintModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#202020] rounded-2xl max-w-lg w-full border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl p-5 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-blue-600" />
                <div>
                  <h3 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                    Track New Sprint with Local JSON
                  </h3>
                  <p className="text-[11px] text-[#787774]">
                    Captures all cards from Sprint through Done columns with focus burst estimates and timestamps.
                  </p>
                </div>
              </div>
              <button onClick={() => setIsNewSprintModalOpen(false)} className="text-[#787774] hover:text-black">✕</button>
            </div>

            <form onSubmit={handleTrackNewSprintJson} className="py-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#787774] uppercase font-mono mb-1">
                  Sprint Identifier (e.g. sprint-02)
                </label>
                <input
                  type="text"
                  value={newSprintId}
                  onChange={e => setNewSprintId(e.target.value)}
                  className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit font-mono text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#787774] uppercase font-mono mb-1">
                  Sprint Name / Theme
                </label>
                <input
                  type="text"
                  value={newSprintTitle}
                  onChange={e => setNewSprintTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#787774] uppercase font-mono mb-1">
                    Sprint Start Date
                  </label>
                  <input
                    type="date"
                    value={newStartDate}
                    onChange={e => setNewStartDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-xs font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#787774] uppercase font-mono mb-1">
                    Sprint End Date
                  </label>
                  <input
                    type="date"
                    value={newEndDate}
                    onChange={e => setNewEndDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-xs font-mono"
                    required
                  />
                </div>
              </div>

              <div className="p-3 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 rounded-xl space-y-1 text-[11px] text-blue-900 dark:text-blue-200">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Automatic Local JSON Generation</span>
                </div>
                <p className="leading-relaxed">
                  Submitting will automatically bundle task card move histories, calculate initial burndown series, save the new sprint into your workspace, and download the <strong>{newSprintId}.json</strong> tracking file to your device.
                </p>
              </div>

              <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewSprintModalOpen(false)}
                  className="px-3 py-1.5 border rounded-lg text-xs font-semibold text-[#787774] hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 shadow-xs"
                >
                  Generate & Download Sprint JSON
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. SPRINT SETTINGS, EDIT, DELETE & FILE MANAGEMENT MODAL */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-[#202020] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl max-w-lg w-full p-5 space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#e3e2e0] dark:border-[#2e2e2e] pb-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">Sprint Settings & Management</h3>
                </div>
                <div className="text-[11px] text-[#787774] flex items-center gap-1.5 font-mono">
                  <span>File:</span>
                  <span className="font-bold text-purple-600 dark:text-purple-400">📄 {activeBurndownFilename}</span>
                </div>
              </div>
              <button 
                onClick={() => setIsSettingsOpen(false)} 
                className="text-[#787774] hover:text-[#37352f] dark:hover:text-white p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Navigation Tabs: Sprints vs File */}
            <div className="flex border-b border-[#e3e2e0] dark:border-[#2e2e2e] gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalTab('sprints')}
                className={`pb-2 border-b-2 transition-colors flex items-center gap-1.5 ${
                  modalTab === 'sprints'
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-white'
                }`}
              >
                <span>🏃 Active Sprints</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  {burndown.sprints.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab('file')}
                className={`pb-2 border-b-2 transition-colors flex items-center gap-1.5 ${
                  modalTab === 'file'
                    ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                    : 'border-transparent text-[#787774] hover:text-[#37352f] dark:hover:text-white'
                }`}
              >
                <span>📁 File Operations (.tasks)</span>
              </button>
            </div>

            {/* Save Feedback Banner */}
            {saveFeedback && (
              <div className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold flex items-center gap-1.5 animate-fadeIn">
                <Check className="w-3.5 h-3.5" />
                <span>{saveFeedback}</span>
              </div>
            )}

            {/* TAB 1: SPRINTS MANAGEMENT */}
            {modalTab === 'sprints' && (
              <form onSubmit={handleSaveSprintSettings} className="space-y-3.5 text-xs">
                {/* Sprint Selector & Action Bar */}
                <div className="p-3 bg-[#fafaf9] dark:bg-[#1a1a1a] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                      Select Sprint to Edit:
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleAddNewSprintToFile}
                        className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-bold hover:bg-blue-100 flex items-center gap-1"
                        title="Add a new sprint cycle to this file"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Sprint</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSprint(modalSprintIndex)}
                        disabled={burndown.sprints.length <= 1}
                        className={`px-2 py-1 rounded-md border font-bold flex items-center gap-1 transition-colors ${
                          burndown.sprints.length > 1
                            ? 'border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100'
                            : 'border-gray-200 dark:border-gray-800 text-gray-400 cursor-not-allowed'
                        }`}
                        title={burndown.sprints.length > 1 ? "Delete currently selected sprint from file" : "At least one sprint is required"}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete Sprint</span>
                      </button>
                    </div>
                  </div>

                  <select
                    value={modalSprintIndex}
                    onChange={e => handleSelectModalSprint(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-blue-600 dark:text-blue-400 font-bold cursor-pointer"
                  >
                    {burndown.sprints.map((s, idx) => (
                      <option key={s.sprint_id || idx} value={idx}>
                        {s.name} ({s.start_date || 'No Start Date'} to {s.end_date || 'No End Date'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sprint Fields */}
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[#787774] mb-1 font-medium">Sprint Name</label>
                      <input
                        type="text"
                        value={sprintName}
                        onChange={e => setSprintName(e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-inherit font-medium"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[#787774] mb-1 font-medium font-mono">Sprint ID</label>
                      <input
                        type="text"
                        value={sprintId}
                        onChange={e => setSprintId(e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-inherit font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#787774] mb-1 font-medium">Sprint Start Date</label>
                      <input
                        type="date"
                        value={sprintStartDate}
                        onChange={e => setSprintStartDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-inherit font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[#787774] mb-1 font-medium">Sprint End Date</label>
                      <input
                        type="date"
                        value={sprintEndDate}
                        onChange={e => setSprintEndDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-inherit font-mono"
                        required
                      />
                    </div>
                  </div>

                  {/* Quick Presets */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[#787774]">Presets:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date();
                        setSprintStartDate(today.toISOString().split('T')[0]);
                        const oneWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
                        setSprintEndDate(oneWeek.toISOString().split('T')[0]);
                      }}
                      className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-[#787774] hover:bg-gray-200"
                    >
                      1 Week
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date();
                        setSprintStartDate(today.toISOString().split('T')[0]);
                        const twoWeeks = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
                        setSprintEndDate(twoWeeks.toISOString().split('T')[0]);
                      }}
                      className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-[#787774] hover:bg-gray-200"
                    >
                      2 Weeks
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date();
                        setSprintStartDate(today.toISOString().split('T')[0]);
                        const oneMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
                        setSprintEndDate(oneMonth.toISOString().split('T')[0]);
                      }}
                      className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-[#787774] hover:bg-gray-200"
                    >
                      1 Month
                    </button>
                  </div>

                  {/* Bursts & Tasks Planned Targets */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[#787774] mb-1 font-medium">Planned Bursts (45m each)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        value={sprintPlannedBursts}
                        onChange={e => setSprintPlannedBursts(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-inherit font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#787774] mb-1 font-medium">Planned Tasks Count</label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={sprintPlannedTasks}
                        onChange={e => setSprintPlannedTasks(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 border rounded-lg bg-inherit text-inherit font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between">
                  <span className="text-[11px] text-[#787774]">
                    Changes persist to <code className="font-mono">{activeBurndownFilename}</code>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsSettingsOpen(false)}
                      className="px-3 py-1.5 border rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 text-[#787774]"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 shadow-xs flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Sprint Changes</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* TAB 2: FILE OPERATIONS (.tasks/) */}
            {modalTab === 'file' && (
              <div className="space-y-4 text-xs">
                {/* Current Active File Card */}
                <div className="p-3.5 bg-[#fafaf9] dark:bg-[#1a1a1a] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-[#787774] uppercase font-bold">Active Local File:</span>
                      <h4 className="text-sm font-bold text-purple-600 dark:text-purple-400 font-mono">
                        📄 {activeBurndownFilename}
                      </h4>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold">
                      {burndown.sprints.length} sprints
                    </span>
                  </div>

                  {/* Switch to Another File */}
                  {localBurndownFiles.length > 1 && (
                    <div className="space-y-1">
                      <label className="text-[#787774] font-medium">Switch to another local file:</label>
                      <select
                        value={activeBurndownFilename}
                        onChange={e => handleSelectLocalBurndownFile(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-purple-600 dark:text-purple-400 font-mono text-xs cursor-pointer"
                      >
                        {localBurndownFiles.map(f => (
                          <option key={f.name} value={f.name}>
                            📄 {f.name} {f.isDefault ? '(Default)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Delete Current File Button */}
                  <div className="pt-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between">
                    <span className="text-[11px] text-red-500 font-medium">Permanently remove this file from disk:</span>
                    <button
                      type="button"
                      onClick={handleDeleteCurrentFile}
                      className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 font-bold flex items-center gap-1.5 shadow-2xs transition-colors"
                      title="Permanently delete this file from .tasks/"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete File</span>
                    </button>
                  </div>
                </div>

                {/* Create Brand New Sprint JSON File */}
                <form onSubmit={handleCreateNewSprintFile} className="p-3.5 bg-blue-50/40 dark:bg-blue-950/20 rounded-xl border border-blue-200/60 dark:border-blue-900/40 space-y-3">
                  <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300 font-bold">
                    <FilePlus className="w-4 h-4" />
                    <span>Create Brand New Sprint JSON File</span>
                  </div>
                  <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                    Creates a fresh tracking file in <code className="font-mono text-purple-600">.tasks/</code> initialized with a clean sprint cycle.
                  </p>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newFileNameInput}
                      onChange={e => setNewFileNameInput(e.target.value)}
                      placeholder="e.g. sprint-2026-q4.json"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-xs font-mono placeholder:text-gray-400"
                      required
                    />
                    <button
                      type="submit"
                      disabled={!newFileNameInput.trim()}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs whitespace-nowrap flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Create & Switch</span>
                    </button>
                  </div>
                </form>

                {/* Close Button */}
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(false)}
                    className="px-3 py-1.5 border rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 text-[#787774]"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

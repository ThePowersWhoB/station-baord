import React, { useRef, useState, useMemo } from 'react';
import {
  Download,
  Calendar,
  Settings,
  FileText,
  FileCode,
  Layers,
  Clock,
  Activity,
  Zap,
  Upload,
  AlertTriangle,
  X,
} from 'lucide-react';
import { BurndownTrackerSchema, CardItem, SprintData } from '../types';
import { downloadSvgAsPng, downloadSvgAsSvg } from '../utils/burndownExport';
import {
  calculateLeanMetrics,
  exportSprintJson,
  exportSprintMarkdown,
  LeanSprintMetrics,
} from '../utils/leanMetricsUtils';

interface BurndownModalProps {
  isOpen: boolean;
  onClose: () => void;
  burndown: BurndownTrackerSchema;
  onUpdateBurndown: (updated: BurndownTrackerSchema) => void;
  activeStationTitle: string;
  cards?: CardItem[];
  onUpdateCards?: (cards: CardItem[]) => void;
}

export const BurndownModal: React.FC<BurndownModalProps> = ({
  isOpen,
  onClose,
  burndown,
  onUpdateBurndown,
  activeStationTitle,
  cards = [],
  onUpdateCards,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedSprintId, setSelectedSprintId] = useState<string>(
    burndown.sprints[0]?.sprint_id || 'SPRINT-001'
  );
  const [selectedReport, setSelectedReport] = useState<
    'burndown' | 'burnup' | 'cfd' | 'lead_cycle' | 'wip' | 'velocity' | 'station_allocation'
  >('burndown');
  const [displayUnit, setDisplayUnit] = useState<'hours' | 'bursts'>('hours');
  const [isEditingSprintDates, setIsEditingSprintDates] = useState(false);

  const currentSprint =
    burndown.sprints.find(s => s.sprint_id === selectedSprintId) || burndown.sprints[0];

  const [sprintName, setSprintName] = useState(currentSprint?.name || '');
  const [startDate, setStartDate] = useState(currentSprint?.start_date || '2026-09-01');
  const [endDate, setEndDate] = useState(currentSprint?.end_date || '2026-09-14');

  // Calculate Lean metrics dynamically from cards
  const metrics: LeanSprintMetrics = useMemo(() => {
    if (!currentSprint) {
      return calculateLeanMetrics(
        {
          sprint_id: 'sprint-01',
          name: 'Sprint 01',
          start_date: startDate,
          end_date: endDate,
          total_bursts_planned: 20,
          total_tasks_planned: 10,
          daily_log: [],
        },
        cards
      );
    }
    return calculateLeanMetrics(currentSprint, cards);
  }, [currentSprint, cards, startDate, endDate]);

  if (!isOpen || !currentSprint) return null;

  const handleSaveSprintDates = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedSprints = burndown.sprints.map(s => {
      if (s.sprint_id === currentSprint.sprint_id) {
        return {
          ...s,
          name: sprintName,
          start_date: startDate,
          end_date: endDate,
        };
      }
      return s;
    });

    onUpdateBurndown({
      ...burndown,
      sprints: updatedSprints,
    });
    setIsEditingSprintDates(false);
  };

  const handleCreateNewSprint = () => {
    const nextNum = burndown.sprints.length + 1;
    const now = new Date();
    const startStr = now.toISOString().split('T')[0];
    const twoWeeks = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const endStr = twoWeeks.toISOString().split('T')[0];

    const newSprint: SprintData = {
      sprint_id: `sprint-${String(nextNum).padStart(2, '0')}`,
      name: `Sprint ${String(nextNum).padStart(2, '0')}: New Cycle`,
      start_date: startStr,
      end_date: endStr,
      total_bursts_planned: metrics.totalPlannedBursts,
      total_tasks_planned: cards.length,
      daily_log: [],
    };

    onUpdateBurndown({
      ...burndown,
      sprints: [newSprint, ...burndown.sprints],
    });
    setSelectedSprintId(newSprint.sprint_id);
    setIsEditingSprintDates(false);
  };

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
          setSelectedSprintId(importedSprint.sprint_id);
        }
      } catch (err) {
        alert('Invalid Sprint JSON format: ' + err);
      }
    };
    reader.readAsText(file);
  };

  // SVG dimensions
  const chartWidth = 740;
  const chartHeight = 270;
  const padding = { top: 25, right: 30, bottom: 40, left: 55 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1f1f1f] text-[#37352f] dark:text-[#e6e6e5] rounded-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between gap-3 bg-[#fbfbfa] dark:bg-[#181818]">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">🔥</span>
              <h2 className="text-base sm:text-lg font-bold">
                Charts & Lean Reports - {activeStationTitle}
              </h2>
            </div>
            <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
              Focus bursts and velocity are counted directly from cards based on start date, completion date, and estimates.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditingSprintDates(!isEditingSprintDates)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] hover:bg-gray-100 dark:hover:bg-[#252525] flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Sprint Dates</span>
            </button>

            <button
              onClick={() => exportSprintJson(currentSprint, cards, metrics)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] hover:bg-gray-100 dark:hover:bg-[#252525] flex items-center gap-1.5"
              title="Download local sprint JSON file"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Export JSON</span>
            </button>

            <button
              onClick={() => exportSprintMarkdown(currentSprint, cards, metrics)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] hover:bg-gray-100 dark:hover:bg-[#252525] flex items-center gap-1.5"
              title="Download lean report markdown"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              <span>Report (.md)</span>
            </button>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportJsonFile}
              accept=".json"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 text-xs font-medium rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] hover:bg-gray-100 dark:hover:bg-[#252525]"
              title="Import local sprint JSON file"
            >
              <Upload className="w-4 h-4 text-[#787774]" />
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-black dark:hover:text-white rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Warning Banner if sprint duration is missing */}
          {!metrics.hasValidSprintDates && (
            <div className="bg-yellow-100 dark:bg-yellow-950/50 border border-yellow-300 dark:border-yellow-800/80 rounded-xl p-3 text-xs text-yellow-900 dark:text-yellow-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-yellow-600 shrink-0" />
                <span>
                  <strong>WARNING:</strong> Your Sprint does not have a start-date and end-date set yet.
                </span>
              </div>
              <button
                onClick={() => setIsEditingSprintDates(true)}
                className="px-3 py-1 bg-yellow-600 text-white font-medium rounded-md"
              >
                Set Sprint Duration
              </button>
            </div>
          )}

          {/* Sprint Dates Settings Drawer */}
          {isEditingSprintDates && (
            <form
              onSubmit={handleSaveSprintDates}
              className="p-4 bg-[#fbfbfa] dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#333] rounded-xl space-y-3 text-xs"
            >
              <div className="font-bold">Set Sprint Duration & Create Sprints</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#787774] mb-1">Sprint Name</label>
                  <input
                    type="text"
                    value={sprintName}
                    onChange={e => setSprintName(e.target.value)}
                    className="w-full px-2 py-1.5 border rounded bg-white dark:bg-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-[#787774] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    className="w-full px-2 py-1.5 border rounded bg-white dark:bg-[#1a1a1a]"
                  />
                </div>
                <div>
                  <label className="block text-[#787774] mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full px-2 py-1.5 border rounded bg-white dark:bg-[#1a1a1a]"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleCreateNewSprint}
                  className="text-blue-600 hover:underline"
                >
                  + Create New Sprint File
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingSprintDates(false)}
                    className="px-3 py-1 border rounded"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 bg-blue-600 text-white rounded font-medium"
                  >
                    Save Dates
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Report Selection & Unit Toggle */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#787774]">Report:</span>
              <select
                value={selectedReport}
                onChange={e => setSelectedReport(e.target.value as any)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
              >
                <option value="burndown">📉 Burndown Chart</option>
                <option value="burnup">📈 Burnup Chart</option>
                <option value="cfd">📊 Cumulative Flow Diagram (CFD)</option>
                <option value="lead_cycle">⏱️ Lead Time vs Cycle Time</option>
                <option value="wip">🚧 Work in Progress (WIP)</option>
                <option value="velocity">⚡ Velocity & Say/Do Commitment</option>
                <option value="station_allocation">🎯 6 Station Focus Allocations</option>
              </select>
            </div>

            <div className="flex border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg overflow-hidden text-xs">
              <button
                onClick={() => setDisplayUnit('hours')}
                className={`px-3 py-1 font-medium ${
                  displayUnit === 'hours' ? 'bg-blue-600 text-white' : 'text-[#787774]'
                }`}
              >
                Hours
              </button>
              <button
                onClick={() => setDisplayUnit('bursts')}
                className={`px-3 py-1 font-medium ${
                  displayUnit === 'bursts' ? 'bg-blue-600 text-white' : 'text-[#787774]'
                }`}
              >
                ⚡ Bursts
              </button>
            </div>
          </div>

          {/* SVG Chart Display */}
          <div className="bg-[#fafaf9] dark:bg-[#181818] rounded-xl border border-[#e3e2e0]/60 dark:border-[#2a2a2a] p-3 overflow-x-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                Currently {displayUnit === 'hours' ? `${metrics.hoursRemaining} hours` : `${metrics.currentRemainingBursts} bursts`} remaining
              </span>
              <button
                onClick={() => svgRef.current && downloadSvgAsPng(svgRef.current, `sprint-${selectedReport}.png`)}
                className="text-xs text-blue-600 hover:underline flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> Save PNG
              </button>
            </div>

            <svg ref={svgRef} viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto select-none min-w-[650px]">
              {/* Grid Lines */}
              {Array.from({ length: 5 }, (_, i) => {
                const maxVal = displayUnit === 'hours' ? metrics.hoursPlanned : metrics.totalPlannedBursts;
                const val = (maxVal / 4) * i;
                const y = padding.top + innerHeight * (1 - (maxVal > 0 ? val / maxVal : 0));
                return (
                  <g key={i}>
                    <line x1={padding.left} y1={y} x2={chartWidth - padding.right} y2={y} stroke="#e3e2e0" strokeDasharray="3 3" />
                    <text x={padding.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#787774" fontFamily="monospace">
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Ideal Slope */}
              <line
                x1={padding.left}
                y1={padding.top}
                x2={chartWidth - padding.right}
                y2={chartHeight - padding.bottom}
                stroke="#94a3b8"
                strokeWidth="2"
                strokeDasharray="5 5"
              />

              {/* Remaining Effort Line & Fill (Blue) */}
              {(() => {
                const maxVal = displayUnit === 'hours' ? metrics.hoursPlanned : metrics.totalPlannedBursts;
                const pts = metrics.burndownSeries
                  .filter(p => p.dayIndex <= metrics.daysElapsed)
                  .map(p => {
                    const val = displayUnit === 'hours' ? p.hoursRemaining : p.actualRemainingBursts;
                    const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * p.dayIndex;
                    const y = padding.top + innerHeight * (1 - (maxVal > 0 ? val / maxVal : 0));
                    return { x, y };
                  });
                if (pts.length === 0) return null;
                const lineD = `M ${pts.map(p => `${p.x} ${p.y}`).join(' L ')}`;
                const areaD = `${lineD} L ${pts[pts.length - 1].x} ${chartHeight - padding.bottom} L ${pts[0].x} ${chartHeight - padding.bottom} Z`;
                return (
                  <g>
                    <path d={areaD} fill="#3b82f6" fillOpacity="0.2" />
                    <path d={lineD} fill="none" stroke="#2563eb" strokeWidth="2.5" />
                  </g>
                );
              })()}

              {/* Completed Effort Line & Fill (Coral) */}
              {(() => {
                const maxVal = displayUnit === 'hours' ? metrics.hoursPlanned : metrics.totalPlannedBursts;
                const pts = metrics.burndownSeries
                  .filter(p => p.dayIndex <= metrics.daysElapsed)
                  .map(p => {
                    const val = displayUnit === 'hours' ? p.hoursCompleted : p.accumulatedCompletedBursts;
                    const x = padding.left + (innerWidth / Math.max(1, metrics.totalSprintDays)) * p.dayIndex;
                    const y = padding.top + innerHeight * (1 - (maxVal > 0 ? val / maxVal : 0));
                    return { x, y };
                  });
                if (pts.length === 0) return null;
                const lineD = `M ${pts.map(p => `${p.x} ${p.y}`).join(' L ')}`;
                const areaD = `${lineD} L ${pts[pts.length - 1].x} ${chartHeight - padding.bottom} L ${pts[0].x} ${chartHeight - padding.bottom} Z`;
                return (
                  <g>
                    <path d={areaD} fill="#f87171" fillOpacity="0.25" />
                    <path d={lineD} fill="none" stroke="#ef4444" strokeWidth="2" />
                  </g>
                );
              })()}
            </svg>
          </div>

          {/* Progress Bars (Cards, Hours, Days) */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="w-32 text-[#787774]">Cards Completed</span>
              <div className="flex-1 h-5 bg-gray-200 dark:bg-gray-800 rounded relative overflow-hidden">
                <div className="h-full bg-blue-600 rounded" style={{ width: `${metrics.cardsCompletedPct}%` }}></div>
                <span className="absolute inset-0 flex items-center justify-center font-bold text-[10px]">
                  {metrics.completedCards}/{metrics.totalCards} ({metrics.cardsCompletedPct}%)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="w-32 text-[#787774]">Hours Completed</span>
              <div className="flex-1 h-5 bg-gray-200 dark:bg-gray-800 rounded relative overflow-hidden">
                <div className="h-full bg-blue-600 rounded" style={{ width: `${metrics.burstsCompletedPct}%` }}></div>
                <span className="absolute inset-0 flex items-center justify-center font-bold text-[10px]">
                  {displayUnit === 'hours'
                    ? `${metrics.hoursCompleted}/${metrics.hoursPlanned} (${metrics.burstsCompletedPct}%)`
                    : `${metrics.totalCompletedBursts}/${metrics.totalPlannedBursts} (${metrics.burstsCompletedPct}%)`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="w-32 text-[#787774]">Days Worked</span>
              <div className="flex-1 h-5 bg-gray-200 dark:bg-gray-800 rounded relative overflow-hidden">
                <div className="h-full bg-blue-600 rounded" style={{ width: `${metrics.daysWorkedPct}%` }}></div>
                <span className="absolute inset-0 flex items-center justify-center font-bold text-[10px]">
                  {metrics.daysElapsed}/{metrics.totalSprintDays} ({metrics.daysWorkedPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Two Green Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#48bb78] dark:bg-[#2f855a] text-white rounded-xl p-3 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-90">Average Daily Burndown</div>
              <div className="text-xl font-black mt-0.5">
                {displayUnit === 'hours' ? `${metrics.avgDailyBurndownHours} Hours` : `${metrics.avgDailyBurndownBursts} Bursts`}
              </div>
            </div>

            <div className="bg-[#48bb78] dark:bg-[#2f855a] text-white rounded-xl p-3 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-90">Estimated Completion Date</div>
              <div className="text-xl font-black mt-0.5">{metrics.estimatedCompletionDate}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

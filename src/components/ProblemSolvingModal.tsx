import React, { useState } from 'react';
import { AlertOctagon, ArrowRight, CheckCircle2, RotateCw, ShieldAlert, Sparkles, X, ChevronRight, HelpCircle } from 'lucide-react';
import { CardItem, ProblemSolvingLog } from '../types';

interface ProblemSolvingModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CardItem;
  onSaveProblemSolving: (
    updatedCard: CardItem,
    decision: 'Pivot' | 'Proceed' | 'Surrender',
    spawnedTitle?: string
  ) => void;
}

export const ProblemSolvingModal: React.FC<ProblemSolvingModalProps> = ({
  isOpen,
  onClose,
  card,
  onSaveProblemSolving,
}) => {
  const existing = card.problemSolving || {
    problemDefinition: card.description || '',
    isWhat: '',
    isNotWhat: '',
    timeline: 'Recent sprint cycle',
    category6M: 'Man / Willpower',
    potentialCauses: ['Cognitive fatigue', 'Lack of explicit SOP'],
    factsEvaluation: '',
    rootCause: '',
    actionType: 'Elimination',
    countermeasure: '',
    errorProofing: '',
    decision: 'Pivot',
    lessonsLearned: '',
    dateLogged: new Date().toISOString().split('T')[0],
  };

  const [problemDefinition, setProblemDefinition] = useState(existing.problemDefinition);
  const [isWhat, setIsWhat] = useState(existing.isWhat);
  const [isNotWhat, setIsNotWhat] = useState(existing.isNotWhat);
  const [timeline, setTimeline] = useState(existing.timeline);
  const [category6M, setCategory6M] = useState(existing.category6M);
  const [potentialCauses, setPotentialCauses] = useState(existing.potentialCauses.join('\n'));
  const [factsEvaluation, setFactsEvaluation] = useState(existing.factsEvaluation);
  const [rootCause, setRootCause] = useState(existing.rootCause);
  const [actionType, setActionType] = useState(existing.actionType);
  const [countermeasure, setCountermeasure] = useState(existing.countermeasure);
  const [errorProofing, setErrorProofing] = useState(existing.errorProofing);
  const [decision, setDecision] = useState<'Pivot' | 'Proceed' | 'Surrender'>(existing.decision || 'Pivot');
  const [lessonsLearned, setLessonsLearned] = useState(existing.lessonsLearned);
  const [pivotSpawnTitle, setPivotSpawnTitle] = useState(`[PIVOT from ${card.id}] Re-engineered Approach for ${card.title}`);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const log: ProblemSolvingLog = {
      problemDefinition,
      isWhat,
      isNotWhat,
      timeline,
      category6M,
      potentialCauses: potentialCauses.split('\n').map(s => s.trim()).filter(Boolean),
      factsEvaluation,
      rootCause,
      actionType,
      countermeasure,
      errorProofing,
      decision,
      lessonsLearned,
      dateLogged: new Date().toISOString().split('T')[0],
      spawnedCardId: decision === 'Pivot' ? `TASK-${Date.now().toString().slice(-3)}` : undefined,
    };

    const updatedCard: CardItem = {
      ...card,
      problemSolving: log,
      notes: `${card.notes || ''}\n\n### 🏴 Problem Solving (${decision}) - ${log.dateLogged}\n- **Root Cause**: ${rootCause}\n- **Countermeasure**: ${countermeasure}\n- **Decision**: ${decision}`,
    };

    onSaveProblemSolving(updatedCard, decision, decision === 'Pivot' ? pivotSpawnTitle : undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#202020] text-[#37352f] dark:text-[#e6e6e5] rounded-xl max-w-3xl w-full border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between bg-amber-500/10 dark:bg-amber-500/15">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold">
              🏴
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-amber-900 dark:text-amber-300">
                Structured Problem Solving (D-I-E-S-C) Issue Log
              </h2>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
                {card.id} • {card.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-white rounded-md hover:bg-black/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Step 1: Describe */}
          <div className="p-3.5 bg-[#fbfbfa] dark:bg-[#1a1a1a] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              <span>Step 1: Describe Problem (IS / IS NOT Analysis)</span>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                Specific Problem Statement
              </label>
              <textarea
                value={problemDefinition}
                onChange={e => setProblemDefinition(e.target.value)}
                placeholder="What exactly failed or got stuck? State facts, not blame."
                rows={2}
                className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mb-1">
                  IS (Where/When does problem occur?)
                </label>
                <input
                  type="text"
                  value={isWhat}
                  onChange={e => setIsWhat(e.target.value)}
                  placeholder="e.g. Occurs after 19:00 on high cognitive tasks"
                  className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-blue-700 dark:text-blue-400 mb-1">
                  IS NOT (Where/When does it NOT occur?)
                </label>
                <input
                  type="text"
                  value={isNotWhat}
                  onChange={e => setIsNotWhat(e.target.value)}
                  placeholder="e.g. Does NOT occur in 04:00 AM morning routines"
                  className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
                />
              </div>
            </div>
          </div>

          {/* Step 2 & 3: Identify Causes & Facts */}
          <div className="p-3.5 bg-[#fbfbfa] dark:bg-[#1a1a1a] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              <span>Steps 2 & 3: 6M Fishbone Categorization & Facts Check</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                  6M Primary Category
                </label>
                <select
                  value={category6M}
                  onChange={e => setCategory6M(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
                >
                  <option value="Man / Willpower">Man / Willpower (Fatigue, focus leakage)</option>
                  <option value="Methods / SOP">Methods / SOP (Unclear process, bad timing)</option>
                  <option value="Machine / Tools">Machine / Tools (Software, hardware fault)</option>
                  <option value="Mother Nature / Environment">Mother Nature / Environment (Distractions, noise)</option>
                  <option value="Measurement">Measurement (Unrealistic burst estimate)</option>
                  <option value="Material">Material (Missing files, prerequisites)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                  Timeline / Breakdown Window
                </label>
                <input
                  type="text"
                  value={timeline}
                  onChange={e => setTimeline(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                Potential Contributing Factors (one per line)
              </label>
              <textarea
                value={potentialCauses}
                onChange={e => setPotentialCauses(e.target.value)}
                placeholder="List candidate causes..."
                rows={2}
                className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
              />
            </div>
          </div>

          {/* Step 4 & 5: Root Cause & Countermeasure */}
          <div className="p-3.5 bg-[#fbfbfa] dark:bg-[#1a1a1a] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              <span>Steps 4 & 5: Root Cause & Corrective Countermeasure</span>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                Verified Core Root Cause
              </label>
              <input
                type="text"
                value={rootCause}
                onChange={e => setRootCause(e.target.value)}
                placeholder="The fundamental bottleneck or constraint that caused failure"
                required
                className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                  Countermeasure Type
                </label>
                <select
                  value={actionType}
                  onChange={e => setActionType(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
                >
                  <option value="Elimination">Elimination (Remove source of friction)</option>
                  <option value="Mitigation">Mitigation (Reduce frequency or impact)</option>
                  <option value="Error-Proofing / Facilitation">Error-Proofing (Poka-yoke SOP)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                  Actionable Countermeasure & SOP Change
                </label>
                <input
                  type="text"
                  value={countermeasure}
                  onChange={e => setCountermeasure(e.target.value)}
                  placeholder="e.g. Move creative writing to 06:30 AM right after morning priming"
                  required
                  className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
                />
              </div>
            </div>
          </div>

          {/* Step 6: Proceed vs. Pivot Decision */}
          <div className="p-3.5 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
                Step 6: Control & Triage Decision
              </span>
              <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                Integrated with 🏴 Surrendered O/M
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDecision('Pivot')}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  decision === 'Pivot'
                    ? 'border-blue-500 bg-white dark:bg-[#242424] shadow-sm ring-2 ring-blue-500/20'
                    : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-white/60 dark:bg-[#1a1a1a]/60 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-blue-600 dark:text-blue-400">
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>🔄 PIVOT</span>
                </div>
                <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] mt-1">
                  Archive old failure in issue log; spawn new re-engineered milestone.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDecision('Proceed')}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  decision === 'Proceed'
                    ? 'border-emerald-500 bg-white dark:bg-[#242424] shadow-sm ring-2 ring-emerald-500/20'
                    : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-white/60 dark:bg-[#1a1a1a]/60 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>🚀 PROCEED</span>
                </div>
                <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] mt-1">
                  Countermeasure verified; restore task to active sprint/milestones.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDecision('Surrender')}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  decision === 'Surrender'
                    ? 'border-amber-500 bg-white dark:bg-[#242424] shadow-sm ring-2 ring-amber-500/20'
                    : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-white/60 dark:bg-[#1a1a1a]/60 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>🏴 SURRENDER</span>
                </div>
                <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] mt-1">
                  Permanently retire task with DMAIC lessons learned in reports.
                </div>
              </button>
            </div>

            {decision === 'Pivot' && (
              <div className="pt-2 border-t border-blue-200 dark:border-blue-900/50">
                <label className="block text-[11px] font-semibold text-blue-800 dark:text-blue-300 mb-1">
                  Title for New Spawned Card (Placed in 📍 Milestones):
                </label>
                <input
                  type="text"
                  value={pivotSpawnTitle}
                  onChange={e => setPivotSpawnTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md border border-blue-300 dark:border-blue-800 bg-white dark:bg-[#202020] text-blue-900 dark:text-blue-200 font-medium"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-[#787774] dark:text-[#9b9a97] mb-1">
                Organizational Lessons Learned & DMAIC Summary
              </label>
              <textarea
                value={lessonsLearned}
                onChange={e => setLessonsLearned(e.target.value)}
                placeholder="Key wisdom gained so future sprints do not repeat this friction..."
                rows={2}
                className="w-full px-2.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#222222]"
              />
            </div>
          </div>

          {/* Footer Submit */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#787774] hover:bg-[#f1f1ef] dark:hover:bg-[#262626]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-xs transition-colors flex items-center gap-1.5"
            >
              <span>Execute {decision}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

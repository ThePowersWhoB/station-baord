import React, { useState, useEffect } from 'react';
import { CalendarMeta } from '../data/initialEvents';
import { X, Check, Trash2, AlertCircle } from 'lucide-react';

interface StationModalProps {
  isOpen: boolean;
  onClose: () => void;
  station: CalendarMeta | null;
  onSave: (station: CalendarMeta) => void;
  onDelete?: (stationName: string) => void;
  canDelete?: boolean;
  deleteBlockReason?: string;
}

const PRESET_COLORS = [
  '#2563eb', // Blue
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#ec4899', // Pink
  '#8b5cf6', // Purple
  '#06b6d4', // Cyan
  '#f97316', // Orange
  '#6366f1', // Indigo
  '#14b8a6', // Teal
  '#e11d48', // Rose
];

const PRESET_EMOJIS = ['🔴', '🧘', '⚡', '💛', '🏠', '🌐', '💡', '🚀', '🎯', '📚', '🛠️', '💎', '📈', '🤝'];

export const StationModal: React.FC<StationModalProps> = ({
  isOpen,
  onClose,
  station,
  onSave,
  onDelete,
  canDelete = true,
  deleteBlockReason,
}) => {
  const isEditing = !!station;

  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [icon, setIcon] = useState('🎯');
  const [color, setColor] = useState('#2563eb');
  const [trelloUrl, setTrelloUrl] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (station) {
      setName(station.name);
      setShortName(station.shortName || station.name.slice(0, 10));
      setIcon(station.icon || '🎯');
      setColor(station.color || '#2563eb');
      setTrelloUrl(station.trelloUrl || '');
    } else {
      setName('');
      setShortName('');
      setIcon('🎯');
      setColor('#2563eb');
      setTrelloUrl('');
    }
    setDeleteError(null);
  }, [station, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newStation: CalendarMeta = {
      ...(station || {}),
      name: name.trim(),
      shortName: shortName.trim() || name.trim().slice(0, 12),
      icon: icon || '🎯',
      color: color || '#2563eb',
      trelloUrl: trelloUrl.trim() || 'https://trello.com',
    };

    onSave(newStation);
    onClose();
  };

  const handleDelete = () => {
    if (!station || !onDelete) return;
    if (!canDelete) {
      setDeleteError(deleteBlockReason || 'Cannot delete station while cards or timeblocks are assigned to it.');
      return;
    }
    if (confirm(`Delete Station "${station.name}"?`)) {
      onDelete(station.name);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1c1c1c] text-[#37352f] dark:text-[#e6e6e5] rounded-2xl max-w-md w-full border border-[#e3e2e0] dark:border-[#2c2c2c] shadow-2xl p-6 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#e3e2e0]/80 dark:border-[#2c2c2c]">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">{icon}</span>
            <div>
              <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                {isEditing ? 'Edit Optimization Station' : 'Add Optimization Station'}
              </h3>
              <p className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
                Station calendars group routines, timeblocks, and focus cards.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#787774] hover:text-[#37352f] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {deleteError && (
          <div className="mt-3 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Cannot Delete Station</div>
              <div className="text-[11px] mt-0.5">{deleteError}</div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="pt-4 space-y-3.5 text-xs">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
              Station Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. 4 Innovation & Systems Optimization Station"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
                Short Label
              </label>
              <input
                type="text"
                value={shortName}
                onChange={e => setShortName(e.target.value)}
                placeholder="e.g. 4 Innovation"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
                Emoji Icon
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={4}
                  value={icon}
                  onChange={e => setIcon(e.target.value)}
                  className="w-12 px-2 py-1.5 text-center text-base rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <div className="flex items-center gap-1 overflow-x-auto py-1">
                  {PRESET_EMOJIS.slice(0, 5).map(e => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => setIcon(e)}
                      className="p-1 text-sm rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1.5">
              Station Color Theme
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    color === c ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white scale-110' : 'hover:scale-105'
                  }`}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={e => setColor(e.target.value)}
                className="w-6 h-6 rounded-full cursor-pointer border-0 bg-transparent p-0"
                title="Custom color"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#787774] dark:text-[#9b9a97] mb-1">
              External Board URL (Optional)
            </label>
            <input
              type="url"
              value={trelloUrl}
              onChange={e => setTrelloUrl(e.target.value)}
              placeholder="https://trello.com/b/..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fafaf9] dark:bg-[#181818] text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono text-[11px]"
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
            {isEditing && onDelete ? (
              <button
                type="button"
                onClick={handleDelete}
                className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 text-xs font-medium transition-colors ${
                  canDelete
                    ? 'border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                    : 'border-neutral-200 dark:border-neutral-800 text-neutral-400 cursor-not-allowed'
                }`}
                title={!canDelete ? deleteBlockReason : 'Delete station'}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Station</span>
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#787774] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] font-medium text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Save Changes' : 'Create Station'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

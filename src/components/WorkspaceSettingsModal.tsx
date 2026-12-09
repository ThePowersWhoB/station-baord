import React, { useState } from 'react';
import { X, Palette, Sparkles, RotateCcw, Check, Calendar, Bell } from 'lucide-react';
import { WorkspaceSettings } from '../types';

interface WorkspaceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: WorkspaceSettings;
  onSave: (newSettings: WorkspaceSettings) => void;
  onOpenSync?: (tab?: any) => void;
}

const COLOR_PRESETS = [
  { name: 'Red / Crimson', hex: '#e05353', bgClass: 'bg-red-500/10', textClass: 'text-red-600 dark:text-red-400' },
  { name: 'Rose / Pink', hex: '#ec4899', bgClass: 'bg-pink-500/10', textClass: 'text-pink-600 dark:text-pink-400' },
  { name: 'Emerald', hex: '#10b981', bgClass: 'bg-emerald-500/10', textClass: 'text-emerald-600 dark:text-emerald-400' },
  { name: 'Royal Blue', hex: '#3b82f6', bgClass: 'bg-blue-500/10', textClass: 'text-blue-600 dark:text-blue-400' },
  { name: 'Purple', hex: '#8b5cf6', bgClass: 'bg-purple-500/10', textClass: 'text-purple-600 dark:text-purple-400' },
  { name: 'Amber / Gold', hex: '#f59e0b', bgClass: 'bg-amber-500/10', textClass: 'text-amber-600 dark:text-amber-400' },
  { name: 'Orange', hex: '#f97316', bgClass: 'bg-orange-500/10', textClass: 'text-orange-600 dark:text-orange-400' },
  { name: 'Teal / Cyan', hex: '#06b6d4', bgClass: 'bg-cyan-500/10', textClass: 'text-cyan-600 dark:text-cyan-400' },
  { name: 'Slate / Neutral', hex: '#64748b', bgClass: 'bg-slate-500/10', textClass: 'text-slate-700 dark:text-slate-300' },
];

const EMOJI_PRESETS = [
  '🔴', '🚀', '🎯', '⚡', '🧘', '💼', '🤝', '🏡', '🌐', '🏆', '🌟', '🌿', '🧠', '⚙️', '📈', '💎', '💡', '🔥'
];

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  name: 'Station Hub',
  description: '16-Column Kanban • Timeblock Routines • Burndown Velocity • D-I-E-S-C',
  emoji: '⚡',
  color: '#e05353',
  badgeBgClass: 'bg-red-500/10',
  badgeTextClass: 'text-red-600 dark:text-red-400'
};

export const WorkspaceSettingsModal: React.FC<WorkspaceSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
  onOpenSync,
}) => {
  const [name, setName] = useState(settings.name);
  const [description, setDescription] = useState(settings.description);
  const [emoji, setEmoji] = useState(settings.emoji || '🔴');
  const [color, setColor] = useState(settings.color || '#e05353');
  const [badgeBgClass, setBadgeBgClass] = useState(settings.badgeBgClass || 'bg-red-500/10');
  const [badgeTextClass, setBadgeTextClass] = useState(settings.badgeTextClass || 'text-red-600 dark:text-red-400');
  const [backgroundColor, setBackgroundColor] = useState(settings.backgroundColor || '');
  const [backgroundImage, setBackgroundImage] = useState(settings.backgroundImage || '');
  const [backgroundOverlayOpacity, setBackgroundOverlayOpacity] = useState(settings.backgroundOverlayOpacity ?? 0.3);
  const [autoSyncGoogleCalendar, setAutoSyncGoogleCalendar] = useState<boolean>(
    Boolean(settings.autoSyncGoogleCalendar)
  );
  const [autoSyncIntervalMinutes, setAutoSyncIntervalMinutes] = useState<number>(
    settings.autoSyncIntervalMinutes || 15
  );
  const [browserNotificationsEnabled, setBrowserNotificationsEnabled] = useState<boolean>(
    Boolean(settings.browserNotificationsEnabled)
  );
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState<boolean>(
    settings.notificationSoundEnabled ?? true
  );

  if (!isOpen) return null;

  const handleSelectPresetColor = (preset: typeof COLOR_PRESETS[0]) => {
    setColor(preset.hex);
    setBadgeBgClass(preset.bgClass);
    setBadgeTextClass(preset.textClass);
  };

  const handleCustomColorChange = (customHex: string) => {
    setColor(customHex);
    setBadgeBgClass('bg-gray-500/10');
    setBadgeTextClass('text-inherit');
  };

  const handleBgImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBackgroundImage(reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetDefaults = () => {
    setName(DEFAULT_WORKSPACE_SETTINGS.name);
    setDescription(DEFAULT_WORKSPACE_SETTINGS.description);
    setEmoji(DEFAULT_WORKSPACE_SETTINGS.emoji);
    setColor(DEFAULT_WORKSPACE_SETTINGS.color);
    setBadgeBgClass(DEFAULT_WORKSPACE_SETTINGS.badgeBgClass);
    setBadgeTextClass(DEFAULT_WORKSPACE_SETTINGS.badgeTextClass);
    setBackgroundColor('');
    setBackgroundImage('');
    setBackgroundOverlayOpacity(0.3);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...settings,
      name: name.trim() || DEFAULT_WORKSPACE_SETTINGS.name,
      description: description.trim() || DEFAULT_WORKSPACE_SETTINGS.description,
      emoji: emoji.trim() || '🔴',
      color,
      badgeBgClass,
      badgeTextClass,
      backgroundColor,
      backgroundImage,
      backgroundOverlayOpacity,
      autoSyncGoogleCalendar,
      autoSyncIntervalMinutes,
      browserNotificationsEnabled,
      notificationSoundEnabled,
    });
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="bg-white dark:bg-[#202020] rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xl p-5 sm:p-6 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#e3e2e0] dark:border-[#2e2e2e] shrink-0">
          <div className="flex items-center gap-2">
            <div 
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${badgeBgClass}`}
              style={{ color }}
            >
              {emoji}
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                Edit Workspace Identity
              </h2>
              <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                Customize your workspace station name, color theme, and description.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] hover:bg-[#f1f1ef] dark:hover:bg-[#282828] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Preview Card */}
        <div className="my-3 p-3.5 bg-[#fbfbfa] dark:bg-[#181818] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl space-y-1.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#787774] uppercase tracking-wider font-mono flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" /> Header Preview
            </span>
            <span className="text-[10px] text-[#787774] font-mono">Live</span>
          </div>
          
          <div className="flex items-center gap-2.5 p-2 bg-white dark:bg-[#202020] rounded-lg border border-[#e3e2e0]/60 dark:border-[#2e2e2e]/60">
            <div 
              className={`w-9 h-9 rounded-lg flex items-center justify-center text-xl shrink-0 shadow-2xs ${badgeBgClass}`}
              style={{ backgroundColor: color ? `${color}18` : undefined }}
            >
              {emoji}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-sm font-bold tracking-tight text-[#37352f] dark:text-[#e6e6e5] leading-tight truncate">
                {name || 'Workspace Name'}
              </h1>
              <p className="text-[10px] text-[#787774] dark:text-[#9b9a97] truncate">
                {description || 'Workspace description and methodology overview'}
              </p>
            </div>
          </div>
        </div>

        {/* Form Body with scrollable inner container & pinned footer */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden text-xs">
          <div className="flex-1 overflow-y-auto pr-1 space-y-4">
          {/* Workspace Name Input */}
          <div>
            <label className="block text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase font-mono mb-1">
              Workspace Name
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. The Lifestyle & Career Optimization Station"
              className="w-full px-3 py-2 border rounded-lg bg-inherit text-[#37352f] dark:text-[#e6e6e5] border-[#e3e2e0] dark:border-[#2e2e2e] focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-xs"
              required
            />
          </div>

          {/* Workspace Description Input */}
          <div>
            <label className="block text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase font-mono mb-1">
              Workspace Description / Subtitle
            </label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="e.g. 16-Column Kanban • Google Cal Timeblocks • Burndown Velocity • D-I-E-S-C"
              className="w-full px-3 py-2 border rounded-lg bg-inherit text-[#37352f] dark:text-[#e6e6e5] border-[#e3e2e0] dark:border-[#2e2e2e] focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
              required
            />
          </div>

          {/* Emoji / Icon Selector */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase font-mono">
                Workspace Icon / Emoji
              </label>
              <span className="text-[10px] text-[#787774]">Click preset or type custom</span>
            </div>
            
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={emoji}
                onChange={e => setEmoji(e.target.value)}
                maxLength={4}
                className="w-12 h-9 text-center text-lg border rounded-lg bg-inherit text-[#37352f] dark:text-[#e6e6e5] border-[#e3e2e0] dark:border-[#2e2e2e] focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <div className="flex items-center gap-1.5 flex-wrap flex-1 p-1 bg-[#fbfbfa] dark:bg-[#181818] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg">
                {EMOJI_PRESETS.map(icon => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setEmoji(icon)}
                    className={`w-7 h-7 rounded text-base flex items-center justify-center transition-all ${
                      emoji === icon 
                        ? 'bg-blue-600 text-white shadow-2xs scale-110' 
                        : 'hover:bg-gray-200 dark:hover:bg-gray-700'
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Color Palette & Custom Hex */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase font-mono flex items-center gap-1">
                <Palette className="w-3.5 h-3.5" /> Workspace Accent Color
              </label>
              <div className="flex items-center gap-1.5">
                <label className="text-[10px] font-mono text-[#787774] cursor-pointer flex items-center gap-1">
                  Custom:
                  <input
                    type="color"
                    value={color}
                    onChange={e => handleCustomColorChange(e.target.value)}
                    className="w-4 h-4 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
                <span className="font-mono text-[10px] text-[#787774]">{color}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {COLOR_PRESETS.map(preset => {
                const isSelected = color.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => handleSelectPresetColor(preset)}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left transition-all ${
                      isSelected
                        ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/20 dark:bg-blue-950/30'
                        : 'border-[#e3e2e0] dark:border-[#2e2e2e] hover:bg-[#f1f1ef] dark:hover:bg-[#282828]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="text-[10px] font-medium truncate flex-1">
                      {preset.name.split(' ')[0]}
                    </span>
                    {isSelected && <Check className="w-3 h-3 text-blue-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Board Background & Custom Image Customization */}
          <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase font-mono flex items-center gap-1">
                <span>🖼️ Board Background & Image</span>
              </label>
            </div>

            {/* Plain color presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#787774]">Solid Color Preset:</span>
                <label className="text-[10px] font-mono text-[#787774] cursor-pointer flex items-center gap-1">
                  Custom:
                  <input
                    type="color"
                    value={backgroundColor || '#ffffff'}
                    onChange={e => setBackgroundColor(e.target.value)}
                    className="w-4 h-4 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { name: 'Default', hex: '' },
                  { name: 'Soft Slate', hex: '#f1f5f9' },
                  { name: 'Midnight', hex: '#0f172a' },
                  { name: 'Charcoal', hex: '#18181b' },
                  { name: 'Warm Cream', hex: '#faf8f5' },
                  { name: 'Forest Mist', hex: '#062c20' },
                ].map(preset => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setBackgroundColor(preset.hex)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-all ${
                      backgroundColor === preset.hex
                        ? 'border-blue-600 bg-blue-50/20 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500'
                        : 'border-[#e3e2e0] dark:border-[#333] hover:bg-black/5 dark:hover:bg-white/5 text-[#787774]'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Background Image Upload */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#787774]">Custom Background Image:</span>
                {backgroundImage && (
                  <button
                    type="button"
                    onClick={() => setBackgroundImage('')}
                    className="text-[10px] text-red-500 hover:underline"
                  >
                    Remove Image
                  </button>
                )}
              </div>

              {backgroundImage ? (
                <div className="flex items-center gap-3 p-2 rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-[#fbfbfa] dark:bg-[#181818]">
                  <div className="w-16 h-10 rounded-lg overflow-hidden border border-neutral-300 dark:border-neutral-700 shrink-0">
                    <img src={backgroundImage} alt="Background Preview" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[#787774]">Overlay Contrast:</span>
                      <span className="font-mono">{Math.round(backgroundOverlayOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.85"
                      step="0.05"
                      value={backgroundOverlayOpacity}
                      onChange={e => setBackgroundOverlayOpacity(parseFloat(e.target.value))}
                      className="w-full accent-blue-600 h-1.5 cursor-pointer"
                    />
                  </div>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-[#e3e2e0] dark:border-[#333] rounded-xl hover:border-blue-500/50 cursor-pointer text-xs text-[#787774] transition-colors">
                  <span>Upload Image (.png, .jpg, .webp)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleBgImageUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Notifications & Automation Settings */}
          <div className="pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                <Bell className="w-3.5 h-3.5 text-purple-600" />
                <span>Notifications & System Chimes</span>
              </div>
              {onOpenSync && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSync('webhooks');
                  }}
                  className="text-[11px] font-semibold text-purple-600 hover:text-purple-700 hover:underline"
                >
                  Configure n8n Webhook →
                </button>
              )}
            </div>

            <div className="p-3 bg-[#fafaf9] dark:bg-[#191919] rounded-xl border border-[#e3e2e0]/80 dark:border-[#2e2e2e] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={browserNotificationsEnabled}
                    onChange={e => setBrowserNotificationsEnabled(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="text-[#37352f] dark:text-[#e6e6e5]">
                    Desktop Notifications
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notificationSoundEnabled}
                    onChange={e => setNotificationSoundEnabled(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="text-[#37352f] dark:text-[#e6e6e5]">
                    Audio Chimes
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* AI Agent MCP Server Integration */}
          {onOpenSync && (
            <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                  🤖
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                    AI Agent & MCP Integration
                  </h4>
                  <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                    Connect Claude Desktop, Cursor, or Antigravity to collaborate on this workspace.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSync('mcp');
                }}
                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shrink-0 transition-colors shadow-2xs"
              >
                MCP Settings
              </button>
            </div>
          )}
          </div>

          {/* Pinned Action Buttons Footer */}
          <div className="pt-3 mt-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-2.5 py-1.5 text-xs text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] flex items-center gap-1 rounded-lg hover:bg-gray-100 dark:hover:bg-[#282828] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Defaults</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg text-xs font-semibold text-[#787774] hover:bg-gray-100 dark:hover:bg-[#282828] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                Save Workspace
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

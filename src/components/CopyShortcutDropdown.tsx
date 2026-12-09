import React, { useState, useRef, useEffect } from 'react';
import { ExternalLink, ChevronDown, Check, Loader2 } from 'lucide-react';
import { apiCopyWorkspaceShortcut, ShortcutPlatform } from '../utils/localWorkspaceStorage';

export interface CopyShortcutDropdownProps {
  workspacePath?: string;
  variant?: 'full' | 'compact' | 'modal';
  className?: string;
  onSuccess?: () => void;
}

const OS_OPTIONS: { id: ShortcutPlatform; label: string; file: string; icon: string; desc: string }[] = [
  { 
    id: 'win', 
    label: 'Windows', 
    file: 'open-station-win.lnk', 
    icon: '🪟', 
    desc: '.lnk shortcut & .bat launcher' 
  },
  { 
    id: 'linux', 
    label: 'Linux', 
    file: 'open-station-linux.sh', 
    icon: '🐧', 
    desc: '.sh shell script & .desktop entry' 
  },
  { 
    id: 'mac', 
    label: 'macOS', 
    file: 'open-station-mac.command', 
    icon: '🍎', 
    desc: '.command executable terminal launcher' 
  },
];

const getDefaultPlatform = (): ShortcutPlatform => {
  try {
    const saved = localStorage.getItem('station_hub_preferred_os') as ShortcutPlatform | null;
    if (saved && ['win', 'linux', 'mac'].includes(saved)) return saved;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
    if (ua.includes('mac')) return 'mac';
    if (ua.includes('linux') && !ua.includes('android')) return 'linux';
  } catch {}
  return 'win';
};

export const CopyShortcutDropdown: React.FC<CopyShortcutDropdownProps> = ({
  workspacePath,
  variant = 'full',
  className = '',
  onSuccess
}) => {
  const [platform, setPlatform] = useState<ShortcutPlatform>(getDefaultPlatform);
  const [isOpen, setIsOpen] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopy = async (targetPlatform: ShortcutPlatform, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setPlatform(targetPlatform);
    try {
      localStorage.setItem('station_hub_preferred_os', targetPlatform);
    } catch {}
    setIsOpen(false);

    setIsCopying(true);
    setStatusMsg('Copying...');
    try {
      const res = await apiCopyWorkspaceShortcut(workspacePath, targetPlatform);
      if (res.success) {
        setStatusMsg('✅ Copied!');
        onSuccess?.();
        setTimeout(() => setStatusMsg(null), 3000);
      } else {
        setStatusMsg('❌ ' + (res.message || 'Error'));
        setTimeout(() => setStatusMsg(null), 3500);
      }
    } catch (err: any) {
      setStatusMsg('❌ ' + (err?.message || 'Error'));
      setTimeout(() => setStatusMsg(null), 3500);
    } finally {
      setIsCopying(false);
    }
  };

  const currentOption = OS_OPTIONS.find((o) => o.id === platform) || OS_OPTIONS[0];

  // Render variant 1: "full" (used in WorkspaceSwitcher.tsx)
  if (variant === 'full') {
    return (
      <div ref={containerRef} className={`relative w-full ${className}`}>
        <div className="flex items-center w-full rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 border border-emerald-200/90 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 text-xs font-medium transition-colors overflow-hidden">
          {/* Main Action Button */}
          <button
            type="button"
            onClick={(e) => handleCopy(platform, e)}
            disabled={isCopying}
            className="flex-1 flex items-center justify-between px-3 py-2 text-left cursor-pointer transition-colors hover:opacity-90"
            title={`Copy ${currentOption.file} launcher to workspace root`}
          >
            <div className="flex items-center gap-2 truncate">
              <span className="text-sm shrink-0 leading-none">{currentOption.icon}</span>
              <span className="truncate">Copy {currentOption.file}</span>
            </div>
            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded text-emerald-700 dark:text-emerald-300 font-mono shrink-0 ml-2">
              {statusMsg || currentOption.label}
            </span>
          </button>

          {/* Dropdown Toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            className="px-2 py-2 border-l border-emerald-200/70 dark:border-emerald-800/40 hover:bg-emerald-200/40 dark:hover:bg-emerald-800/40 text-emerald-700 dark:text-emerald-300 cursor-pointer transition-colors"
            title="Select Operating System (Windows, Linux, macOS)"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Dropdown Menu */}
        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-[999] bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#333] rounded-xl shadow-2xl overflow-hidden py-1 divide-y divide-gray-100 dark:divide-neutral-800 animate-fadeIn">
            <div className="px-3 py-1 text-[10px] uppercase tracking-wider font-bold text-[#787774] dark:text-[#9b9a97]">
              Choose OS Launcher
            </div>
            {OS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={(e) => handleCopy(opt.id, e)}
                className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 cursor-pointer transition-colors ${
                  platform === opt.id ? 'bg-emerald-50/40 dark:bg-emerald-950/20 font-semibold' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base leading-none">{opt.icon}</span>
                  <div>
                    <div className="text-xs text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1.5">
                      <span>{opt.label}</span>
                      <code className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-100/60 dark:bg-emerald-900/30 px-1 py-0.2 rounded">
                        {opt.file}
                      </code>
                    </div>
                    <div className="text-[10px] text-[#787774] dark:text-[#9b9a97]">{opt.desc}</div>
                  </div>
                </div>
                {platform === opt.id && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Render variant 2: "compact" (used in WorkspaceSetupBanner.tsx)
  if (variant === 'compact') {
    return (
      <div ref={containerRef} className={`relative flex-1 ${className}`}>
        <div className="flex items-center w-full rounded-lg bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#383838] hover:bg-[#f1f1ef] dark:hover:bg-[#303030] text-[#37352f] dark:text-[#e6e6e5] text-xs font-medium transition-colors overflow-hidden">
          <button
            type="button"
            onClick={(e) => handleCopy(platform, e)}
            disabled={isCopying}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 cursor-pointer truncate"
            title={`Copy ${currentOption.file} shortcut to workspace`}
          >
            <span className="text-xs leading-none shrink-0">{currentOption.icon}</span>
            <span className="truncate">{statusMsg || `Copy ${currentOption.file}`}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            className="px-2 py-2 border-l border-[#e3e2e0] dark:border-[#383838] hover:bg-gray-200/50 dark:hover:bg-neutral-700/50 cursor-pointer"
            title="Pick OS launcher"
          >
            <ChevronDown className={`w-3 h-3 text-[#787774] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-1 z-[999] bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#333] rounded-xl shadow-2xl overflow-hidden py-1 divide-y divide-gray-100 dark:divide-neutral-800 animate-fadeIn">
            {OS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={(e) => handleCopy(opt.id, e)}
                className={`w-full flex items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer ${
                  platform === opt.id ? 'bg-blue-50/50 dark:bg-blue-950/20 font-semibold text-blue-700 dark:text-blue-300' : 'text-[#37352f] dark:text-[#e6e6e5]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span>{opt.icon}</span>
                  <span>{opt.label} ({opt.file})</span>
                </div>
                {platform === opt.id && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Render variant 3: "modal" (used in WorkspaceFilesModal.tsx toolbar)
  return (
    <div ref={containerRef} className={`relative inline-flex z-50 ${className}`}>
      <div className="flex items-center bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-xs transition-colors overflow-hidden text-xs">
        <button
          type="button"
          onClick={(e) => handleCopy(platform, e)}
          disabled={isCopying}
          className="flex items-center gap-1.5 px-2.5 py-1 cursor-pointer"
          title={`Copy ${currentOption.file} shortcut to workspace`}
        >
          <span>{currentOption.icon}</span>
          <span>{statusMsg || `Copy ${currentOption.file}`}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(!isOpen);
          }}
          className="px-1.5 py-1 border-l border-emerald-500 hover:bg-emerald-800/40 cursor-pointer"
          title="Choose OS (Windows, Linux, macOS)"
        >
          <ChevronDown className={`w-3 h-3 text-white transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-[999] w-56 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#333] rounded-xl shadow-2xl overflow-hidden py-1 divide-y divide-gray-100 dark:divide-neutral-800 text-xs animate-fadeIn">
          <div className="px-3 py-1 text-[10px] uppercase tracking-wider font-bold text-[#787774] dark:text-[#9b9a97]">
            Select OS Launcher
          </div>
          {OS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={(e) => handleCopy(opt.id, e)}
              className={`w-full flex items-center justify-between px-3 py-1.5 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 cursor-pointer ${
                platform === opt.id ? 'bg-emerald-50/40 dark:bg-emerald-950/20 font-semibold text-emerald-800 dark:text-emerald-300' : 'text-[#37352f] dark:text-[#e6e6e5]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span>{opt.icon}</span>
                <span>{opt.label}</span>
              </div>
              <code className="text-[10px] font-mono text-[#787774] dark:text-[#9b9a97]">{opt.file}</code>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { ExternalLink, Plus, X, Link2, Globe } from 'lucide-react';
import { ExternalCardLink } from '../types';
import { QuickLinksConfig } from '../types';

interface ExternalLinksFieldProps {
  links: ExternalCardLink[];
  quickLinks?: QuickLinksConfig;
  onChange: (links: ExternalCardLink[]) => void;
}

function nanoid6() {
  return Math.random().toString(36).slice(2, 8);
}

export const ExternalLinksField: React.FC<ExternalLinksFieldProps> = ({
  links,
  quickLinks,
  onChange,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'hub' | 'custom'>('hub');
  const [customUrl, setCustomUrl] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customError, setCustomError] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [pickerOpen]);

  const addLink = (link: ExternalCardLink) => {
    if (links.some(l => l.url === link.url)) return;
    onChange([...links, link]);
  };

  const removeLink = (id: string) => {
    onChange(links.filter(l => l.id !== id));
  };

  const handleAddCustom = () => {
    const url = customUrl.trim();
    if (!url.startsWith('http')) {
      setCustomError('URL must start with http:// or https://');
      return;
    }
    setCustomError('');
    addLink({
      id: nanoid6(),
      label: customLabel.trim() || url.replace(/^https?:\/\//, '').split('/')[0],
      url,
      source: 'custom',
    });
    setCustomUrl('');
    setCustomLabel('');
    setPickerOpen(false);
  };

  const hubLinks = quickLinks?.links ?? [];
  const linkedUrls = new Set(links.map(l => l.url));

  return (
    <div>
      <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
        External Links
      </label>
      <div className="flex flex-wrap gap-1.5 mb-1.5">
        {links.map(link => (
          <span
            key={link.id}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] text-blue-800 dark:text-blue-300 max-w-[180px]"
          >
            <Link2 className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{link.label}</span>
            <a
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="hover:text-blue-600 shrink-0"
              title={link.url}
              onClick={e => e.stopPropagation()}
            >
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
            <button
              type="button"
              onClick={() => removeLink(link.id)}
              className="hover:text-red-500 shrink-0"
              title="Remove link"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </span>
        ))}
        <div className="relative" ref={pickerRef}>
          <button
            type="button"
            onClick={() => setPickerOpen(v => !v)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-dashed border-[#c7c5c2] dark:border-[#444] text-[11px] text-[#787774] dark:text-[#9b9a97] hover:border-blue-400 hover:text-blue-600 transition-colors"
          >
            <Plus className="w-2.5 h-2.5" />
            Add link
          </button>
          {pickerOpen && (
            <div className="absolute top-full left-0 mt-1 z-50 w-72 bg-white dark:bg-[#1e1e1e] border border-[#e3e2e0] dark:border-[#333] rounded-xl shadow-xl overflow-hidden">
              <div className="flex border-b border-[#e3e2e0] dark:border-[#333]">
                {(['hub', 'custom'] as const).map(tab => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPickerTab(tab)}
                    className={`flex-1 py-1.5 text-[11px] font-semibold transition-colors ${
                      pickerTab === tab
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-b-2 border-blue-500'
                        : 'text-[#787774] dark:text-[#9b9a97] hover:bg-neutral-50 dark:hover:bg-[#2a2a2a]'
                    }`}
                  >
                    {tab === 'hub' ? '🔗 Hub Links' : '🌐 Custom URL'}
                  </button>
                ))}
              </div>
              {pickerTab === 'hub' && (
                <div className="max-h-52 overflow-y-auto py-1">
                  {hubLinks.length === 0 && (
                    <p className="px-3 py-4 text-[11px] text-[#787774] text-center">
                      No Hub links found. Add links via the Hub bar.
                    </p>
                  )}
                  {hubLinks.map(hl => {
                    const alreadyAdded = linkedUrls.has(hl.url);
                    return (
                      <button
                        key={hl.id}
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => {
                          addLink({ id: nanoid6(), label: hl.label, url: hl.url, source: 'quicklink' });
                          setPickerOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[11px] transition-colors ${
                          alreadyAdded
                            ? 'opacity-40 cursor-not-allowed'
                            : 'hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer'
                        }`}
                      >
                        <Globe className="w-3 h-3 text-blue-500 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-[#37352f] dark:text-[#e6e6e5] truncate">{hl.label}</div>
                          <div className="text-[10px] text-[#787774] dark:text-[#666] truncate">{hl.url.replace(/^https?:\/\//, '')}</div>
                        </div>
                        {alreadyAdded && <span className="text-[10px] text-green-600 shrink-0">Added</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              {pickerTab === 'custom' && (
                <div className="p-3 space-y-2">
                  <input
                    type="text"
                    placeholder="Label (optional)"
                    value={customLabel}
                    onChange={e => setCustomLabel(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <input
                    type="url"
                    placeholder="https://..."
                    value={customUrl}
                    onChange={e => { setCustomUrl(e.target.value); setCustomError(''); }}
                    onKeyDown={e => e.key === 'Enter' && handleAddCustom()}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  {customError && <p className="text-[10px] text-red-500">{customError}</p>}
                  <button
                    type="button"
                    onClick={handleAddCustom}
                    className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-semibold transition-colors"
                  >
                    Add Link
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

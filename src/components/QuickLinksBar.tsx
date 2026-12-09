import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { ExternalLink, Link2, Search, Plus, X, Pencil, Trash2, Check, Tag, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { QuickLinksConfig, StationHubLink } from '../types';

interface QuickLinksBarProps {
  links: QuickLinksConfig;
  onUpdateLinks: (newLinks: QuickLinksConfig) => void;
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
}

const EMPTY_LINK: Omit<StationHubLink, 'id'> = {
  label: '', url: '', icon: '🔗', tags: [], color: 'hover:border-neutral-400',
};

/** Reusable horizontal scroll hook for a scrollable strip */
function useHorizontalScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollBy({ left: e.deltaY, behavior: 'auto' });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', update);
      el.removeEventListener('wheel', onWheel);
    };
  }, [update]);

  const scroll = (dir: 'left' | 'right') =>
    ref.current?.scrollBy({ left: dir === 'left' ? -200 : 200, behavior: 'smooth' });

  return { ref, canLeft, canRight, scroll };
}

export const QuickLinksBar: React.FC<QuickLinksBarProps> = ({ 
  links, 
  onUpdateLinks,
  isExpanded = true,
  onToggleExpanded
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingLink, setEditingLink] = useState<StationHubLink | null>(null);
  const [formValues, setFormValues] = useState<Omit<StationHubLink, 'id'>>({ ...EMPTY_LINK });
  const [tagInput, setTagInput] = useState('');

  const linksScroll = useHorizontalScroll();

  // Derive all unique tags across all links
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    links.links.forEach(l => l.tags.forEach(t => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }, [links]);

  // Filter links by search query and active tag
  const filteredLinks = useMemo(() => {
    let result = links.links;
    if (activeTag) {
      result = result.filter(l => l.tags.includes(activeTag));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(l =>
        l.label.toLowerCase().includes(q) ||
        l.url.toLowerCase().includes(q) ||
        l.tags.some(t => t.toLowerCase().includes(q))
      );
    }
    return result;
  }, [links, searchQuery, activeTag]);

  const handleOpenEditor = (link?: StationHubLink) => {
    if (link) {
      setEditingLink(link);
      setFormValues({ label: link.label, url: link.url, icon: link.icon, tags: [...link.tags], color: link.color });
    } else {
      setEditingLink(null);
      setFormValues({ ...EMPTY_LINK, tags: [] });
    }
    setTagInput('');
    setIsEditing(true);
  };

  const handleAddTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !formValues.tags.includes(t)) {
      setFormValues(prev => ({ ...prev, tags: [...prev.tags, t] }));
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    setFormValues(prev => ({ ...prev, tags: prev.tags.filter(t => t !== tag) }));
  };

  const handleSave = () => {
    if (!formValues.label.trim() || !formValues.url.trim()) return;
    const updated = { ...links };
    if (editingLink) {
      updated.links = updated.links.map(l =>
        l.id === editingLink.id ? { ...l, ...formValues } : l
      );
    } else {
      const newLink: StationHubLink = {
        id: `lnk-${Date.now().toString(36)}`,
        ...formValues,
      };
      updated.links = [...updated.links, newLink];
    }
    onUpdateLinks(updated);
    setIsEditing(false);
    setEditingLink(null);
  };

  const handleDelete = (linkId: string) => {
    onUpdateLinks({ ...links, links: links.links.filter(l => l.id !== linkId) });
  };

  // Minimized state: single compact line with expand button, compact search input, and matching clickable links
  if (!isExpanded) {
    const displayList = filteredLinks;

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 py-0.5 text-xs">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleExpanded}
            className="flex items-center gap-1.5 text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] hover:opacity-80 transition-opacity focus:outline-none group cursor-pointer shrink-0"
            title="Click to expand Links"
          >
            <div className="w-4 h-4 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-[10px]">
              <Link2 className="w-3 h-3" />
            </div>
            <span>Links</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-indigo-100/70 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
              {links.links.length}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#787774] group-hover:translate-y-0.5 transition-transform" />
          </button>

          {/* Minimized Compact Search Bar for Quick Tag / Tool Discovery */}
          <div className="relative w-36 sm:w-48">
            <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-[#787774]" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search tools & tags..."
              className="w-full pl-6 pr-5 py-0.5 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] text-[10px] text-[#37352f] dark:text-[#e6e6e5] placeholder:text-[#9b9a97] focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#787774] hover:text-[#37352f] dark:hover:text-white"
                title="Clear search"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
        </div>

        {/* Clickable Quick Links — 1 visible on mobile, up to 6 on desktop */}
        <div className="flex items-center gap-1 flex-1 justify-end overflow-hidden min-w-0">
          {displayList.slice(0, 6).map((item, idx) => (
            <a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#37352f] dark:text-[#e6e6e5] text-[10px] hover:border-indigo-400 shrink-0 shadow-2xs transition-colors ${item.color || ''} ${idx >= 1 ? 'hidden sm:inline-flex' : ''}`}
              title={`${item.label}\n${item.tags?.length ? '#' + item.tags.join(' #') : ''}\nClick to open in new tab`}
            >
              <span>{item.icon}</span>
              <span className="font-medium truncate max-w-[100px]">{item.label}</span>
              <ExternalLink className="w-2 h-2 text-[#787774]" />
            </a>
          ))}

          {/* +N more: on mobile counts from 1, on desktop counts from 6 */}
          {displayList.length > 1 && (
            <button
              type="button"
              onClick={onToggleExpanded}
              className="inline-flex sm:hidden text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline px-1 shrink-0 font-medium whitespace-nowrap"
            >
              +{displayList.length - 1} more
            </button>
          )}
          {displayList.length > 6 && (
            <button
              type="button"
              onClick={onToggleExpanded}
              className="hidden sm:inline-flex text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline px-1 shrink-0 font-medium whitespace-nowrap"
            >
              +{displayList.length - 6} more
            </button>
          )}

          {displayList.length === 0 && searchQuery && (
            <span className="text-[10px] text-[#787774] italic">
              No matching tools for "{searchQuery}"
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {/* Top bar: label, search, tag chips, add button */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onToggleExpanded}
          className="flex items-center gap-1.5 text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] hover:opacity-80 transition-opacity focus:outline-none group cursor-pointer shrink-0"
          title="Click to collapse Links"
        >
          <div className="w-4 h-4 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-[10px]">
            <Link2 className="w-3 h-3" />
          </div>
          <span>Links</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-indigo-100/70 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
            {links.links.length}
          </span>
          {onToggleExpanded && (
            <ChevronUp className="w-3.5 h-3.5 text-[#787774] group-hover:-translate-y-0.5 transition-transform" />
          )}
        </button>

        {/* Search */}
        <div className="relative flex-1 min-w-[120px] max-w-[220px]">
          <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-[#787774]" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search links…"
            className="w-full pl-6 pr-2 py-1 rounded-md border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] text-[11px] text-[#37352f] dark:text-[#e6e6e5] placeholder:text-[#b4b4b4]"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#787774] hover:text-[#37352f]">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Tag filter chips */}
        {allTags.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <Tag className="w-3 h-3 text-[#787774] shrink-0" />
            <button
              onClick={() => setActiveTag(null)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors whitespace-nowrap ${
                !activeTag
                  ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                  : 'bg-[#f1f1ef] dark:bg-[#252525] text-[#787774] hover:text-[#37352f] dark:hover:text-white'
              }`}
            >
              All
            </button>
            {allTags.map(tag => (
              <button
                key={tag}
                onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors whitespace-nowrap ${
                  activeTag === tag
                    ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                    : 'bg-[#f1f1ef] dark:bg-[#252525] text-[#787774] hover:text-[#37352f] dark:hover:text-white'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* Add link button */}
        <button
          onClick={() => handleOpenEditor()}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors shrink-0"
          title="Add a new tool link"
        >
          <Plus className="w-3 h-3" />
          <span>Add Link</span>
        </button>
      </div>

      {/* Scrollable Links strip with arrow buttons */}
      <div className="relative flex items-center">
        {linksScroll.canLeft && (
          <button
            onClick={() => linksScroll.scroll('left')}
            className="flex-shrink-0 z-10 flex items-center justify-center w-5 h-5 rounded-full bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-sm text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-all mr-1"
          >
            <ChevronLeft className="w-3 h-3" />
          </button>
        )}

        <div ref={linksScroll.ref} className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1">
          {filteredLinks.map(item => (
            <div
              key={item.id}
              className="group relative inline-flex items-center shrink-0"
            >
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] text-[#37352f] dark:text-[#e6e6e5] text-xs transition-colors ${item.color || 'hover:border-neutral-400'}`}
                title={`${item.label}\nTags: ${item.tags.join(', ') || 'none'}`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
                <ExternalLink className="w-2.5 h-2.5 text-[#787774] dark:text-[#9b9a97]" />
              </a>
              {/* Edit / Delete on hover */}
              <div className="absolute -top-1 -right-1 hidden group-hover:flex items-center gap-0.5 bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-md shadow-sm p-0.5">
                <button
                  onClick={() => handleOpenEditor(item)}
                  className="p-0.5 text-[#787774] hover:text-blue-600 transition-colors"
                  title="Edit link"
                >
                  <Pencil className="w-2.5 h-2.5" />
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Remove "${item.label}" from Quick Links?`)) handleDelete(item.id);
                  }}
                  className="p-0.5 text-[#787774] hover:text-red-600 transition-colors"
                  title="Remove link"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              </div>
            </div>
          ))}
          {filteredLinks.length === 0 && (
            <span className="text-[11px] text-[#787774] italic">
              {searchQuery || activeTag ? 'No links match filter' : 'No links yet — click + Add Link'}
            </span>
          )}
        </div>

        {linksScroll.canRight && (
          <button
            onClick={() => linksScroll.scroll('right')}
            className="flex-shrink-0 z-10 flex items-center justify-center w-5 h-5 rounded-full bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-sm text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-all ml-1"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Add / Edit Link Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-[#202020] text-[#37352f] dark:text-[#e6e6e5] rounded-xl max-w-md w-full p-5 border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-xl text-xs">
            <h3 className="text-sm font-semibold mb-3">
              {editingLink ? 'Edit Quick Link' : 'Add New Quick Link'}
            </h3>

            <div className="space-y-2.5">
              {/* Icon + Label row */}
              <div className="grid grid-cols-[48px_1fr] gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-[#787774] mb-1">Icon</label>
                  <input
                    type="text"
                    value={formValues.icon}
                    onChange={e => setFormValues({ ...formValues, icon: e.target.value })}
                    maxLength={4}
                    className="w-full px-2 py-1.5 rounded border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a] text-center text-base"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#787774] mb-1">Label *</label>
                  <input
                    type="text"
                    value={formValues.label}
                    onChange={e => setFormValues({ ...formValues, label: e.target.value })}
                    placeholder="Google Calendar, Slack, etc."
                    className="w-full px-2.5 py-1.5 rounded border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a]"
                  />
                </div>
              </div>

              {/* URL */}
              <div>
                <label className="block text-[11px] font-medium text-[#787774] mb-1">URL *</label>
                <input
                  type="url"
                  value={formValues.url}
                  onChange={e => setFormValues({ ...formValues, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-2.5 py-1.5 rounded border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a]"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-[11px] font-medium text-[#787774] mb-1">Tags</label>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {formValues.tags.map(t => (
                    <span key={t} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-[10px] font-medium">
                      {t}
                      <button onClick={() => handleRemoveTag(t)} className="hover:text-red-500 transition-colors">
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag(); } }}
                    placeholder="Type a tag and press Enter"
                    className="flex-1 px-2.5 py-1.5 rounded border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#1a1a1a]"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="px-2 py-1.5 rounded border border-[#e3e2e0] dark:border-[#2e2e2e] hover:bg-[#f1f1ef] text-[#787774] hover:text-[#37352f]"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
                <button
                  type="button"
                  onClick={() => { setIsEditing(false); setEditingLink(null); }}
                  className="px-3 py-1.5 border border-[#e3e2e0] dark:border-[#2e2e2e] rounded hover:bg-[#f1f1ef] dark:hover:bg-[#252525]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!formValues.label.trim() || !formValues.url.trim()}
                  className="px-3.5 py-1.5 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  {editingLink ? 'Save Changes' : 'Add Link'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

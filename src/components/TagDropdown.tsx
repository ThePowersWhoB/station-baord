import React, { useState, useMemo } from 'react';
import { Tag, Edit2, Trash2, Plus, X, Search, Check } from 'lucide-react';

interface TagDropdownProps {
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  availableTags: string[];
  isOpen: boolean;
  onClose: () => void;
  onAddTag?: (tag: string) => void;
  onEditTag?: (oldTag: string, newTag: string) => void;
  onDeleteTag?: (tag: string) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const TagDropdown: React.FC<TagDropdownProps> = ({
  selectedTags,
  onToggleTag,
  availableTags,
  isOpen,
  onClose,
  onAddTag,
  onEditTag,
  onDeleteTag,
  className = '',
  style
}) => {
  const [search, setSearch] = useState('');
  const [editingTag, setEditingTag] = useState<{ oldTag: string; newTag: string } | null>(null);
  const [deletingTag, setDeletingTag] = useState<string | null>(null);

  const normalizedSearch = search.trim().toLowerCase();
  const searchFormatted = normalizedSearch.startsWith('#') ? normalizedSearch : (normalizedSearch ? `#${normalizedSearch}` : '');

  // Combine and deduplicate tags
  const allUniqueTags = useMemo(() => {
    const set = new Set<string>();
    availableTags.forEach(t => set.add(t.startsWith('#') ? t : `#${t}`));
    selectedTags.forEach(t => set.add(t.startsWith('#') ? t : `#${t}`));
    return Array.from(set);
  }, [availableTags, selectedTags]);

  const filteredTags = useMemo(() => {
    if (!normalizedSearch) return allUniqueTags;
    return allUniqueTags.filter(t => t.toLowerCase().includes(normalizedSearch));
  }, [allUniqueTags, normalizedSearch]);

  const canCreate = searchFormatted && !allUniqueTags.some(t => t.toLowerCase() === searchFormatted);

  if (!isOpen) return null;

  return (
    <div
      className={`z-50 w-72 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-2xl border border-[#e3e2e0] dark:border-[#333] overflow-hidden text-xs animate-fadeIn ${className}`}
      style={style}
      onClick={e => e.stopPropagation()}
    >
      {/* Header */}
      <div className="p-2.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[11px] text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-blue-500" />
            <span>Select & Manage Tags</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-[#787774]" />
          <input
            type="text"
            placeholder="Filter or create #tag..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && canCreate) {
                e.preventDefault();
                if (onAddTag) onAddTag(searchFormatted);
                onToggleTag(searchFormatted);
                setSearch('');
              }
            }}
            className="w-full pl-7 pr-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            autoFocus
          />
        </div>
      </div>

      {/* Tags List */}
      <div className="max-h-56 overflow-y-auto p-1.5 space-y-1">
        {filteredTags.map(tag => {
          const isSelected = selectedTags.some(t => t.toLowerCase() === tag.toLowerCase());
          return (
            <div
              key={tag}
              className={`group flex items-center justify-between px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${isSelected ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium' : 'hover:bg-[#f1f1ef] dark:hover:bg-[#282828] text-[#37352f] dark:text-[#e6e6e5]'}`}
              onClick={() => onToggleTag(tag)}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${isSelected ? 'bg-blue-600 text-white' : 'border border-[#d0d0ce] dark:border-[#444]'}`}>
                  {isSelected && <Check className="w-3 h-3" />}
                </div>
                <span className="truncate font-mono text-[11px]">{tag}</span>
              </div>

              {/* Edit & Delete Actions */}
              {(onEditTag || onDeleteTag) && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {onEditTag && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setEditingTag({ oldTag: tag, newTag: tag });
                      }}
                      className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded text-[#787774] hover:text-blue-600"
                      title="Edit tag"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                  )}
                  {onDeleteTag && (
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setDeletingTag(tag);
                      }}
                      className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded text-[#787774] hover:text-red-600"
                      title="Delete tag from workspace"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filteredTags.length === 0 && !canCreate && (
          <div className="p-3 text-center text-[#787774] text-xs">
            No tags found.
          </div>
        )}
      </div>

      {/* Create Tag Option */}
      {canCreate && (
        <div className="p-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818]">
          <button
            type="button"
            onClick={() => {
              if (onAddTag) onAddTag(searchFormatted);
              onToggleTag(searchFormatted);
              setSearch('');
            }}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create new tag: <strong className="font-mono">{searchFormatted}</strong></span>
          </button>
        </div>
      )}

      {/* Confirmation Modal for Edit Tag */}
      {editingTag && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" onClick={e => e.stopPropagation()}>
          <div className="w-80 bg-white dark:bg-[#202020] rounded-xl p-4 shadow-xl border border-[#e3e2e0] dark:border-[#333] space-y-3">
            <h4 className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5]">
              Edit Tag Name
            </h4>
            <input
              type="text"
              value={editingTag.newTag}
              onChange={e => setEditingTag({ ...editingTag, newTag: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#1c1c1c] text-xs font-mono"
              autoFocus
            />
            <p className="text-[11px] text-[#787774]">
              This will update the tag across existing cards and in kanban.md.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingTag(null)}
                className="px-2.5 py-1 text-xs text-[#787774] hover:bg-[#f1f1ef] rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (editingTag.newTag.trim() && onEditTag) {
                    const formatted = editingTag.newTag.trim().startsWith('#') ? editingTag.newTag.trim() : `#${editingTag.newTag.trim()}`;
                    onEditTag(editingTag.oldTag, formatted);
                  }
                  setEditingTag(null);
                }}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-medium"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Delete Tag */}
      {deletingTag && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" onClick={e => e.stopPropagation()}>
          <div className="w-80 bg-white dark:bg-[#202020] rounded-xl p-4 shadow-xl border border-red-200 dark:border-red-900/50 space-y-3">
            <div className="flex items-center gap-2 text-red-600">
              <Trash2 className="w-4 h-4" />
              <h4 className="font-semibold text-xs">Confirm Delete Tag</h4>
            </div>
            <p className="text-xs text-[#37352f] dark:text-[#e6e6e5]">
              Are you sure you want to delete <strong className="font-mono">{deletingTag}</strong> from available tags?
            </p>
            <p className="text-[11px] text-[#787774]">
              This tag will be removed from kanban.md configuration and detached from existing cards.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingTag(null)}
                className="px-2.5 py-1 text-xs text-[#787774] hover:bg-[#f1f1ef] rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteTag) {
                    onDeleteTag(deletingTag);
                  }
                  setDeletingTag(null);
                }}
                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-medium"
              >
                Delete Tag
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

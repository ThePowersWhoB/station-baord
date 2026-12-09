import React, { useState, useMemo } from 'react';
import { User, CheckSquare, FileText, Calendar, Edit2, Trash2, Plus, X, Search } from 'lucide-react';
import { CardItem, GoogleCalendarEvent } from '../types';

export interface MentionItem {
  type: 'user' | 'card' | 'event';
  id: string;
  label: string;
  sublabel?: string;
  insertText: string;
  icon?: React.ReactNode;
}

interface MentionDropdownProps {
  query?: string;
  isOpen: boolean;
  onClose: () => void;
  onSelect: (insertText: string, item: MentionItem) => void;
  teammates?: string[];
  cards?: CardItem[];
  events?: GoogleCalendarEvent[];
  onAddUser?: (userHandle: string) => void;
  onEditUser?: (oldHandle: string, newHandle: string) => void;
  onDeleteUser?: (handle: string) => void;
  className?: string;
  style?: React.CSSProperties;
}

export const MentionDropdown: React.FC<MentionDropdownProps> = ({
  query = '',
  isOpen,
  onClose,
  onSelect,
  teammates = [],
  cards = [],
  events = [],
  onAddUser,
  onEditUser,
  onDeleteUser,
  className = '',
  style
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'users' | 'tasks' | 'notes' | 'events'>('all');
  const [search, setSearch] = useState('');
  const [editingUser, setEditingUser] = useState<{ oldHandle: string; newHandle: string } | null>(null);
  const [deletingUser, setDeletingUser] = useState<string | null>(null);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUserText, setNewUserText] = useState('');

  const effectiveFilter = (search || query).toLowerCase().replace(/^@/, '');

  // Filtered teammates
  const filteredUsers = useMemo(() => {
    return teammates
      .filter(t => t.toLowerCase().includes(effectiveFilter))
      .map(t => ({
        type: 'user' as const,
        id: t,
        label: t,
        sublabel: 'Workspace Teammate',
        insertText: t.split(' ')[0], // e.g. @bonga
      }));
  }, [teammates, effectiveFilter]);

  // Filtered cards (tasks & notes)
  const filteredCards = useMemo(() => {
    return cards
      .filter(c => 
        c.id.toLowerCase().includes(effectiveFilter) || 
        c.title.toLowerCase().includes(effectiveFilter)
      )
      .slice(0, 20)
      .map(c => ({
        type: 'card' as const,
        id: c.id,
        label: `${c.id} • ${c.title}`,
        sublabel: `${c.type === 'note' ? '📝 Note' : '⚡ Task'} (${c.status})`,
        insertText: `@${c.id}`,
        isNote: c.type === 'note'
      }));
  }, [cards, effectiveFilter]);

  const filteredTasks = useMemo(() => filteredCards.filter(c => !c.isNote), [filteredCards]);
  const filteredNotes = useMemo(() => filteredCards.filter(c => c.isNote), [filteredCards]);

  // Filtered calendar events/routines
  const filteredEvents = useMemo(() => {
    return events
      .filter(e => 
        (e.title || '').toLowerCase().includes(effectiveFilter) ||
        (e.calendarStation || '').toLowerCase().includes(effectiveFilter)
      )
      .slice(0, 15)
      .map(e => ({
        type: 'event' as const,
        id: e.id,
        label: e.title || 'Scheduled Routine',
        sublabel: `${e.startTime ? `${e.startTime} - ${e.endTime || ''}` : ''} • ${e.calendarStation || 'Event'}`,
        insertText: `@event[${e.title}]`,
      }));
  }, [events, effectiveFilter]);

  if (!isOpen) return null;

  return (
    <div
      className={`z-50 w-84 bg-white dark:bg-[#1e1e1e] rounded-xl shadow-2xl border border-[#e3e2e0] dark:border-[#333] overflow-hidden text-xs animate-fadeIn ${className}`}
      style={style}
      onClick={e => e.stopPropagation()}
    >
      {/* Header & Search */}
      <div className="p-2.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[11px] text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider flex items-center gap-1.5">
            <span>@ Context Mentions</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-0.5 bg-[#f1f1ef] dark:bg-[#252525] p-0.5 rounded-lg text-[10px]">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-2 py-1 text-center rounded font-medium transition-colors ${activeTab === 'all' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-2 py-1 text-center rounded font-medium transition-colors ${activeTab === 'users' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
          >
            Users ({filteredUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`px-2 py-1 text-center rounded font-medium transition-colors ${activeTab === 'tasks' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
          >
            Tasks ({filteredTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`px-2 py-1 text-center rounded font-medium transition-colors ${activeTab === 'notes' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
          >
            Notes ({filteredNotes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={`px-2 py-1 text-center rounded font-medium transition-colors ${activeTab === 'events' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
          >
            Events ({filteredEvents.length})
          </button>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-[#787774]" />
          <input
            type="text"
            placeholder="Search users, cards, routines..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-7 pr-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            autoFocus
          />
        </div>
      </div>

      {/* Results List */}
      <div className="max-h-64 overflow-y-auto divide-y divide-[#f1f1ef] dark:divide-[#282828]">
        {/* USERS SECTION */}
        {(activeTab === 'all' || activeTab === 'users') && filteredUsers.length > 0 && (
          <div className="p-1">
            <div className="px-2 py-1 text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase">
              Teammates & Agents
            </div>
            {filteredUsers.map(u => (
              <div
                key={u.id}
                className="group flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer transition-colors"
                onClick={() => onSelect(u.insertText, u)}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div className="truncate">
                    <div className="font-medium text-[#37352f] dark:text-[#e6e6e5] group-hover:text-blue-600 dark:group-hover:text-blue-400">
                      {u.label}
                    </div>
                  </div>
                </div>

                {/* Edit & Delete Actions */}
                {(onEditUser || onDeleteUser) && (
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {onEditUser && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setEditingUser({ oldHandle: u.id, newHandle: u.id });
                        }}
                        className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded text-[#787774] hover:text-blue-600"
                        title="Edit teammate name"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                    )}
                    {onDeleteUser && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setDeletingUser(u.id);
                        }}
                        className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded text-[#787774] hover:text-red-600"
                        title="Delete teammate from workspace"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TASKS SECTION */}
        {(activeTab === 'all' || activeTab === 'tasks') && filteredTasks.length > 0 && (
          <div className="p-1">
            <div className="px-2 py-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 uppercase flex items-center gap-1">
              <CheckSquare className="w-3 h-3" />
              <span>Task Cards ({filteredTasks.length})</span>
            </div>
            {filteredTasks.map(c => (
              <div
                key={c.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer transition-colors"
                onClick={() => onSelect(c.insertText, c)}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-6 h-6 rounded flex items-center justify-center shrink-0 bg-blue-100 dark:bg-blue-900/40 text-blue-600">
                    <CheckSquare className="w-3.5 h-3.5" />
                  </div>
                  <div className="truncate">
                    <div className="font-medium text-[#37352f] dark:text-[#e6e6e5] truncate">
                      {c.label}
                    </div>
                    <div className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
                      {c.sublabel}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* NOTES SECTION */}
        {(activeTab === 'all' || activeTab === 'notes') && filteredNotes.length > 0 && (
          <div className="p-1">
            <div className="px-2 py-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase flex items-center gap-1">
              <FileText className="w-3 h-3" />
              <span>Note Cards ({filteredNotes.length})</span>
            </div>
            {filteredNotes.map(c => (
              <div
                key={c.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer transition-colors"
                onClick={() => onSelect(c.insertText, c)}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-6 h-6 rounded flex items-center justify-center shrink-0 bg-amber-100 dark:bg-amber-900/40 text-amber-600">
                    <FileText className="w-3.5 h-3.5" />
                  </div>
                  <div className="truncate">
                    <div className="font-medium text-[#37352f] dark:text-[#e6e6e5] truncate">
                      {c.label}
                    </div>
                    <div className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
                      {c.sublabel}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* EVENTS SECTION */}
        {(activeTab === 'all' || activeTab === 'events') && filteredEvents.length > 0 && (
          <div className="p-1">
            <div className="px-2 py-1 text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase">
              Routines & Calendar Events
            </div>
            {filteredEvents.map(e => (
              <div
                key={e.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-950/30 cursor-pointer transition-colors"
                onClick={() => onSelect(e.insertText, e)}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-600 flex items-center justify-center shrink-0">
                    <Calendar className="w-3.5 h-3.5" />
                  </div>
                  <div className="truncate">
                    <div className="font-medium text-[#37352f] dark:text-[#e6e6e5] truncate">
                      {e.label}
                    </div>
                    <div className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
                      {e.sublabel}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {filteredUsers.length === 0 && filteredCards.length === 0 && filteredEvents.length === 0 && (
          <div className="p-4 text-center text-[#787774] text-xs">
            No matching users, cards, or events found.
          </div>
        )}
      </div>

      {/* Footer Add User Option */}
      {onAddUser && (
        <div className="p-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818]">
          {isAddingUser ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="@new-teammate (Role)"
                value={newUserText}
                onChange={e => setNewUserText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && newUserText.trim()) {
                    const formatted = newUserText.trim().startsWith('@') ? newUserText.trim() : `@${newUserText.trim()}`;
                    onAddUser(formatted);
                    setNewUserText('');
                    setIsAddingUser(false);
                  }
                }}
                className="flex-1 px-2 py-1 text-xs rounded border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222]"
                autoFocus
              />
              <button
                type="button"
                onClick={() => {
                  if (newUserText.trim()) {
                    const formatted = newUserText.trim().startsWith('@') ? newUserText.trim() : `@${newUserText.trim()}`;
                    onAddUser(formatted);
                    setNewUserText('');
                    setIsAddingUser(false);
                  }
                }}
                className="px-2 py-1 bg-blue-600 text-white rounded text-[11px] font-medium"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setIsAddingUser(false)}
                className="px-2 py-1 text-[#787774] hover:bg-black/5 rounded text-[11px]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingUser(true)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 font-medium transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Teammate</span>
            </button>
          )}
        </div>
      )}

      {/* Confirmation Modal for Edit User */}
      {editingUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" onClick={e => e.stopPropagation()}>
          <div className="w-80 bg-white dark:bg-[#202020] rounded-xl p-4 shadow-xl border border-[#e3e2e0] dark:border-[#333] space-y-3">
            <h4 className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5]">
              Edit Teammate Name
            </h4>
            <input
              type="text"
              value={editingUser.newHandle}
              onChange={e => setEditingUser({ ...editingUser, newHandle: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#1c1c1c] text-xs"
              autoFocus
            />
            <p className="text-[11px] text-[#787774]">
              This will update the teammate handle across cards and in kanban.md.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-2.5 py-1 text-xs text-[#787774] hover:bg-[#f1f1ef] rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (editingUser.newHandle.trim() && onEditUser) {
                    onEditUser(editingUser.oldHandle, editingUser.newHandle.trim());
                  }
                  setEditingUser(null);
                }}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-medium"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Delete User */}
      {deletingUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" onClick={e => e.stopPropagation()}>
          <div className="w-80 bg-white dark:bg-[#202020] rounded-xl p-4 shadow-xl border border-red-200 dark:border-red-900/50 space-y-3">
            <div className="flex items-center gap-2 text-red-600">
              <Trash2 className="w-4 h-4" />
              <h4 className="font-semibold text-xs">Confirm Delete Teammate</h4>
            </div>
            <p className="text-xs text-[#37352f] dark:text-[#e6e6e5]">
              Are you sure you want to delete <strong className="font-mono">{deletingUser}</strong> from the workspace?
            </p>
            <p className="text-[11px] text-[#787774]">
              This teammate will be removed from the kanban.md team list and unassigned from matching cards.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-2.5 py-1 text-xs text-[#787774] hover:bg-[#f1f1ef] rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteUser) {
                    onDeleteUser(deletingUser);
                  }
                  setDeletingUser(null);
                }}
                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-medium"
              >
                Delete Teammate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

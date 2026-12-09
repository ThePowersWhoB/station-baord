import React, { useState, useEffect, useRef } from 'react';
import { MarkdownContent } from './MarkdownContent';
import { 
  Calendar, 
  ExternalLink, 
  Trash2, 
  Zap, 
  X, 
  Eye, 
  Edit3, 
  Target, 
  Flag, 
  Bold, 
  Italic, 
  Heading2, 
  Heading3, 
  List, 
  CheckCircle2, 
  Code, 
  Quote, 
  Table as TableIcon,
  Copy,
  ArrowRight,
  Plus,
  Layers,
  ChevronDown,
  User,
  Paperclip,
  Upload,
  Maximize2,
  FileText,
  Tag as TagIcon,
  RefreshCw,
  MessageSquare,
} from 'lucide-react';
import { BoardColumn, CardItem, CardType, PriorityLevel, StationType, Subtask, CardAttachment, GoogleCalendarEvent, ExternalCardLink, QuickLinksConfig } from '../types';
import { ECOMACHIAN_STATIONS } from '../data/initialData';
import { CalendarMeta } from '../data/initialEvents';
import { MentionDropdown, MentionItem } from './MentionDropdown';
import { TagDropdown } from './TagDropdown';
import { CardPreviewModal } from './CardPreviewModal';
import { ExternalLinksField } from './ExternalLinksField';

interface CardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChat?: (card: CardItem) => void;
  threadMessageCount?: number;
  card: CardItem | null;
  columns: BoardColumn[];
  allCards?: CardItem[];
  allEvents?: GoogleCalendarEvent[];
  workspaceUsers?: string[];
  workspaceTags?: string[];
  quickLinks?: QuickLinksConfig;
  onUpdateUsers?: (users: string[]) => void;
  onUpdateTags?: (tags: string[]) => void;
  onSaveCard: (card: CardItem) => void;
  onDeleteCard: (cardId: string) => void;
  onOpenProblemSolving: (card: CardItem) => void;
  onStartTimer: (card: CardItem) => void;
  onOpenCard?: (card: CardItem) => void;
  onOpenEvent?: (event: GoogleCalendarEvent) => void;
  onConvertSubtaskToMilestone?: (parentObjective: CardItem, subtask: Subtask) => void;
  onConvertSubtaskToTask?: (parentMilestone: CardItem, subtask: Subtask) => void;
  onConvertSubtaskToCard?: (parentCard: CardItem, subtask: Subtask, targetColumnId: string) => void;
  onConvertAllSubtasks?: (parentCard: CardItem, targetColumnId: string, extraSubtaskText?: string) => void;
  stations?: CalendarMeta[];
}

export const CardModal: React.FC<CardModalProps> = ({
  isOpen,
  onClose,
  onOpenChat,
  threadMessageCount,
  card,
  columns,
  allCards = [],
  allEvents = [],
  workspaceUsers = [],
  workspaceTags = [],
  quickLinks,
  onUpdateUsers,
  onUpdateTags,
  onSaveCard,
  onDeleteCard,
  onOpenProblemSolving,
  onStartTimer,
  onOpenCard,
  onOpenEvent,
  onConvertSubtaskToMilestone,
  onConvertSubtaskToTask,
  onConvertSubtaskToCard,
  onConvertAllSubtasks,
  stations,
}) => {
  if (!isOpen || !card) return null;

  const [title, setTitle] = useState(card.title);
  const [type, setType] = useState<CardType>(card.type);
  const [status, setStatus] = useState(card.status);
  const [station, setStation] = useState<StationType>(card.station);
  const [bursts, setBursts] = useState(card.bursts);
  const [burstsSpent, setBurstsSpent] = useState(card.burstsSpent);
  const [parentObjectiveId, setParentObjectiveId] = useState<string | undefined>(card.parentObjectiveId);
  const [parentMilestoneId, setParentMilestoneId] = useState<string | undefined>(card.parentMilestoneId);
  const [startTime, setStartTime] = useState(card.startTime || '');
  const [endTime, setEndTime] = useState(card.endTime || '');
  const [recurrence, setRecurrence] = useState(card.recurrence || '');
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>(card.recurrenceDays || []);
  const [recurrenceOverride, setRecurrenceOverride] = useState(card.recurrenceOverride || false);
  const [priority, setPriority] = useState<PriorityLevel>(card.priority);
  const [category, setCategory] = useState(card.category || '');
  const [tagsInput, setTagsInput] = useState((card.tags || []).join(', '));
  const [due, setDue] = useState(card.due || '');
  const [assignee, setAssignee] = useState(card.assignee || '');
  const [externalLink, setExternalLink] = useState(card.externalLink || '');
  // Bootstrap legacy externalLink to externalLinks array if externalLinks is empty
  const [externalLinks, setExternalLinks] = useState<ExternalCardLink[]>(() => {
    if (card.externalLinks && card.externalLinks.length > 0) return card.externalLinks;
    if (card.externalLink) {
      return [{ id: 'legacy-0', label: card.externalLink.replace(/^https?:\/\//, '').split('/')[0], url: card.externalLink, source: 'custom' }];
    }
    return [];
  });
  const [description, setDescription] = useState(card.description || '');
  const [notes, setNotes] = useState(card.notes || '');
  const [notesTab, setNotesTab] = useState<'write' | 'preview'>('write');
  const [subtasks, setSubtasks] = useState<Subtask[]>(card.subtasks || []);
  const [newSubtaskText, setNewSubtaskText] = useState('');
  const [attachments, setAttachments] = useState<CardAttachment[]>(card.attachments || []);

  // Popups & Dropdowns state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isAssigneeDropdownOpen, setIsAssigneeDropdownOpen] = useState(false);
  const [isTagDropdownOpen, setIsTagDropdownOpen] = useState(false);
  const [mentionTarget, setMentionTarget] = useState<'assignee' | 'subtask' | 'edit-subtask' | 'notes' | 'description' | null>(null);
  const [mentionQuery, setMentionQuery] = useState('');
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [editingSubtaskText, setEditingSubtaskText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Synchronize when the card prop or subtasks update
  useEffect(() => {
    if (card) {
      setTitle(card.title);
      setType(card.type);
      setStatus(card.status);
      setStation(card.station);
      setBursts(card.bursts);
      setBurstsSpent(card.burstsSpent);
      setParentObjectiveId(card.parentObjectiveId);
      setParentMilestoneId(card.parentMilestoneId);
      setStartTime(card.startTime || '');
      setEndTime(card.endTime || '');
      setRecurrence(card.recurrence || '');
      setRecurrenceDays(card.recurrenceDays || []);
      setRecurrenceOverride(card.recurrenceOverride || false);
      setPriority(card.priority);
      setCategory(card.category || '');
      setTagsInput((card.tags || []).join(', '));
      setDue(card.due || '');
      setAssignee(card.assignee || '');
      setExternalLink(card.externalLink || '');
      // Bootstrap legacy externalLink on card change
      if (card.externalLinks && card.externalLinks.length > 0) {
        setExternalLinks(card.externalLinks);
      } else if (card.externalLink) {
        setExternalLinks([{ id: 'legacy-0', label: card.externalLink.replace(/^https?:\/\//, '').split('/')[0], url: card.externalLink, source: 'custom' }]);
      } else {
        setExternalLinks([]);
      }
      setDescription(card.description || '');
      setNotes(card.notes || '');
      setSubtasks(card.subtasks || []);
      setAttachments(card.attachments || []);
    }
  }, [card?.id, card?.updatedAt, JSON.stringify(card?.subtasks), JSON.stringify(card?.attachments)]);

  // Next section calculation
  const getNextColumnInfo = () => {
    if (status === 'smart-objective') {
      return { id: 'milestones', name: 'Milestones', icon: '📍', label: 'Milestones' };
    }
    if (status === 'milestones') {
      return { id: 'backlog', name: 'Backlog', icon: '📋', label: 'Backlog Tasks' };
    }
    const idx = columns.findIndex(c => c.id === status);
    if (idx >= 0 && idx < columns.length - 1) {
      const nextCol = columns[idx + 1];
      return { id: nextCol.id, name: nextCol.name, icon: nextCol.icon || '➡️', label: `${nextCol.name} Cards` };
    }
    return { id: 'backlog', name: 'Backlog', icon: '📋', label: 'Backlog Tasks' };
  };

  const nextColInfo = getNextColumnInfo();
  const [selectedTargetColId, setSelectedTargetColId] = useState<string>(nextColInfo.id);

  useEffect(() => {
    setSelectedTargetColId(nextColInfo.id);
  }, [status]);

  // Hierarchical helper lookups
  const isObjective = status === 'smart-objective';
  const isMilestone = status === 'milestones';
  const isRegularTask = !isObjective && !isMilestone;

  const availableObjectives = allCards.filter(c => c.status === 'smart-objective' && c.id !== card.id);
  const availableMilestones = allCards.filter(c => c.status === 'milestones' && c.id !== card.id);

  const parentObjectiveCard = parentObjectiveId ? allCards.find(c => c.id === parentObjectiveId) : undefined;
  const parentMilestoneCard = parentMilestoneId ? allCards.find(c => c.id === parentMilestoneId) : undefined;

  // Linked event detection: find an event that links to this card (for recurrence inheritance)
  const linkedEvent = allEvents.find(e =>
    (e.linkedCardIds && e.linkedCardIds.includes(card.id)) ||
    e.linkedCardId === card.id
  );
  const isRoutineCard = status === 'routines';
  // Helper to toggle a day in recurrenceDays
  const DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const handleDayToggle = (dayNum: number) => {
    if (!recurrenceOverride && linkedEvent) return; // read-only when inherited
    const exists = recurrenceDays.includes(dayNum);
    const updated = exists
      ? recurrenceDays.filter(d => d !== dayNum)
      : [...recurrenceDays, dayNum].sort((a, b) => a - b);
    setRecurrenceDays(updated);
  };
  const handleInheritFromEvent = () => {
    if (!linkedEvent) return;
    setRecurrenceDays(linkedEvent.daysOfWeek || []);
    if (linkedEvent.startTime) setStartTime(linkedEvent.startTime);
    if (linkedEvent.endTime) setEndTime(linkedEvent.endTime);
    setRecurrenceOverride(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach(file => {
      const isImg = file.type.startsWith('image/');
      const reader = new FileReader();
      reader.onload = () => {
        const url = reader.result as string;
        const newAtt: CardAttachment = {
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          type: isImg ? 'image' : 'file',
          url,
          size: file.size,
          createdAt: new Date().toISOString()
        };
        setAttachments(prev => [...prev, newAtt]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSelectMention = (insertText: string) => {
    if (mentionTarget === 'assignee') {
      setAssignee(insertText);
      setIsAssigneeDropdownOpen(false);
    } else if (mentionTarget === 'subtask') {
      const lastAtIdx = newSubtaskText.lastIndexOf('@');
      if (lastAtIdx !== -1) {
        setNewSubtaskText(newSubtaskText.slice(0, lastAtIdx) + insertText + ' ');
      } else {
        setNewSubtaskText(prev => prev ? `${prev} ${insertText} ` : `${insertText} `);
      }
    } else if (mentionTarget === 'edit-subtask') {
      const lastAtIdx = editingSubtaskText.lastIndexOf('@');
      if (lastAtIdx !== -1) {
        setEditingSubtaskText(editingSubtaskText.slice(0, lastAtIdx) + insertText + ' ');
      } else {
        setEditingSubtaskText(prev => prev ? `${prev} ${insertText} ` : `${insertText} `);
      }
    } else if (mentionTarget === 'description') {
      const lastAtIdx = description.lastIndexOf('@');
      if (lastAtIdx !== -1) {
        setDescription(description.slice(0, lastAtIdx) + insertText + ' ');
      } else {
        setDescription(prev => prev ? `${prev} ${insertText} ` : `${insertText} `);
      }
    } else if (mentionTarget === 'notes') {
      const lastAtIdx = notes.lastIndexOf('@');
      if (lastAtIdx !== -1) {
        setNotes(notes.slice(0, lastAtIdx) + insertText + ' ');
      } else {
        setNotes(prev => prev ? `${prev} ${insertText} ` : `${insertText} `);
      }
    }
    setMentionTarget(null);
  };

  const handleAddUser = (userHandle: string) => {
    const formatted = userHandle.trim();
    if (!formatted) return;
    const nextUsers = Array.from(new Set([...workspaceUsers, formatted]));
    if (onUpdateUsers) onUpdateUsers(nextUsers);
  };

  const handleEditUser = (oldHandle: string, newHandle: string) => {
    const nextUsers = workspaceUsers.map(u => (u === oldHandle ? newHandle : u));
    if (onUpdateUsers) onUpdateUsers(nextUsers);
    if (assignee === oldHandle || assignee === oldHandle.split(' ')[0]) {
      setAssignee(newHandle.split(' ')[0]);
    }
  };

  const handleDeleteUser = (handle: string) => {
    const nextUsers = workspaceUsers.filter(u => u !== handle);
    if (onUpdateUsers) onUpdateUsers(nextUsers);
    if (assignee === handle || assignee === handle.split(' ')[0]) {
      setAssignee('');
    }
  };

  const handleAddTag = (tag: string) => {
    const formatted = tag.trim().startsWith('#') ? tag.trim() : `#${tag.trim()}`;
    const nextTags = Array.from(new Set([...workspaceTags, formatted]));
    if (onUpdateTags) onUpdateTags(nextTags);
  };

  const handleEditTag = (oldTag: string, newTag: string) => {
    const nextTags = workspaceTags.map(t => (t === oldTag ? newTag : t));
    if (onUpdateTags) onUpdateTags(nextTags);
    const curTags = tagsInput.split(',').map(t => t.trim()).filter(Boolean);
    const updated = curTags.map(t => (t === oldTag ? newTag : t));
    setTagsInput(updated.join(', '));
  };

  const handleDeleteTag = (tag: string) => {
    const nextTags = workspaceTags.filter(t => t !== tag);
    if (onUpdateTags) onUpdateTags(nextTags);
    const curTags = tagsInput.split(',').map(t => t.trim()).filter(Boolean);
    const updated = curTags.filter(t => t !== tag);
    setTagsInput(updated.join(', '));
  };

  const handleToggleTag = (tag: string) => {
    const curTags = tagsInput.split(',').map(t => t.trim()).filter(Boolean);
    const exists = curTags.some(t => t.toLowerCase() === tag.toLowerCase());
    if (exists) {
      setTagsInput(curTags.filter(t => t.toLowerCase() !== tag.toLowerCase()).join(', '));
    } else {
      setTagsInput([...curTags, tag].join(', '));
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const parsedTags = tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)
      .map(t => (t.startsWith('#') ? t : `#${t}`));

    // Focus bursts start from milestone onwards! If it's an objective, bursts are 0
    const finalBursts = isObjective ? 0 : (type === 'note' ? 0 : bursts);
    const finalBurstsSpent = isObjective ? 0 : (type === 'note' ? 0 : burstsSpent);

    // Derive recurrence label from day pills if recurrenceDays is set
    const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const derivedRecurrenceLabel = recurrenceDays.length > 0
      ? `Weekly on ${recurrenceDays.map(d => DAY_NAMES[d]).join(', ')}`
      : (recurrence || undefined);

    const updated: CardItem = {
      ...card,
      title,
      type,
      status,
      station,
      bursts: finalBursts,
      burstsSpent: finalBurstsSpent,
      parentObjectiveId: parentObjectiveId || undefined,
      parentMilestoneId: parentMilestoneId || undefined,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      recurrence: derivedRecurrenceLabel,
      recurrenceDays: recurrenceDays.length > 0 ? recurrenceDays : undefined,
      recurrenceOverride: recurrenceOverride || undefined,
      priority,
      category,
      tags: parsedTags,
      due: due || undefined,
      assignee: assignee || undefined,
      externalLink: externalLinks.length > 0 ? externalLinks[0].url : (externalLink || undefined),
      externalLinks: externalLinks.length > 0 ? externalLinks : undefined,
      description,
      notes,
      subtasks,
      attachments,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    onSaveCard(updated);
    onClose();
  };

  const handleAddSubtask = () => {
    if (!newSubtaskText.trim()) return;
    setSubtasks([
      ...subtasks,
      {
        id: `sub-${Date.now()}`,
        text: newSubtaskText.trim(),
        completed: false,
      },
    ]);
    setNewSubtaskText('');
  };

  const handleToggleSubtask = (subId: string) => {
    setSubtasks(subtasks.map(s => (s.id === subId ? { ...s, completed: !s.completed } : s)));
  };

  const handleDeleteSubtask = (subId: string) => {
    setSubtasks(subtasks.filter(s => s.id !== subId));
  };
  const insertMarkdownSnippet = (prefix: string, suffix: string = '') => {
    setNotes(prev => `${prev}\n${prefix}${suffix}`);
  };

  const parseTimeToMinutes = (t: string): number => {
    if (!t || !t.includes(':')) return -1;
    const [h, m] = t.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return -1;
    return h * 60 + m;
  };

  const formatMinutesToTime = (mins: number): string => {
    const clamped = Math.max(0, Math.min(1439, mins));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  const hasValidTimeSlot = startMins >= 0 && endMins > startMins;
  const durationMinutes = hasValidTimeSlot ? (endMins - startMins) : Math.round((bursts || 1) * 45);
  const totalBursts = Math.max(1, Math.ceil(durationMinutes / 45));
  const currentBurstIndex = Math.min(totalBursts, Math.floor(burstsSpent || 0) + 1);
  const durationDisplay = durationMinutes >= 60
    ? `${Math.floor(durationMinutes / 60)}h${durationMinutes % 60 ? ` ${durationMinutes % 60}m` : ''}`
    : `${durationMinutes}m`;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-[#1c1c1c] text-[#37352f] dark:text-[#e6e6e5] rounded-2xl max-w-3xl w-full border border-[#e3e2e0] dark:border-[#2c2c2c] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Modal Top Bar */}
        <div className="px-5 py-3 border-b border-[#e3e2e0]/80 dark:border-[#2c2c2c] flex flex-wrap items-center justify-between gap-2.5 bg-[#fafafa] dark:bg-[#181818]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[#555] dark:text-[#aaa]">
              {card.id}
            </span>

            {/* Hierarchy Level Indicator Badge */}
            {isObjective ? (
              <span className="text-xs px-2.5 py-1 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-200/80 dark:border-purple-900 font-semibold flex items-center gap-1.5 shadow-2xs">
                <Target className="w-3.5 h-3.5 text-purple-500" />
                <span>SMART Objective</span>
              </span>
            ) : isMilestone ? (
              <span className="text-xs px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:indigo-400 border border-indigo-200/80 dark:border-indigo-900 font-semibold flex items-center gap-1.5 shadow-2xs">
                <Flag className="w-3.5 h-3.5 text-indigo-500" />
                <span>Milestone</span>
              </span>
            ) : (
              <span className="text-xs px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-900 font-semibold flex items-center gap-1.5 shadow-2xs">
                <Zap className="w-3.5 h-3.5 text-blue-500" />
                <span>Backlog Task</span>
              </span>
            )}

            {/* Segmented Control for Type: Task vs Note */}
            <div className="flex items-center bg-[#f1f1ef] dark:bg-[#2c2c2c] p-0.5 rounded-lg border border-[#e3e2e0] dark:border-[#383838]">
              <button
                type="button"
                onClick={() => setType('task')}
                className={`text-xs px-2.5 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                  type === 'task' ? 'bg-white dark:bg-[#1e1e1e] text-[#37352f] dark:text-[#e6e6e5] font-semibold shadow-2xs' : 'text-[#787774] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>Task</span>
              </button>
              <button
                type="button"
                onClick={() => setType('note')}
                className={`text-xs px-2.5 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                  type === 'note' ? 'bg-white dark:bg-[#1e1e1e] text-[#37352f] dark:text-[#e6e6e5] font-semibold shadow-2xs' : 'text-[#787774] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <span>📝 Note</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {type === 'task' && !isObjective && (status === 'to-do' || status === 'in-progress') && (
              <button
                type="button"
                onClick={() => {
                  onStartTimer({
                    ...card,
                    title,
                    type,
                    status,
                    station,
                    bursts,
                    burstsSpent,
                    startTime,
                    endTime,
                    priority,
                    tags: tagsInput.split(',').map(t => t.trim()).filter(Boolean),
                  });
                  onClose();
                }}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-900 flex items-center gap-1.5 font-medium transition-colors shadow-2xs"
                title={`Launch focus burst for ${durationDisplay} (${totalBursts} burst${totalBursts > 1 ? 's' : ''})`}
              >
                <Zap className="w-3 h-3" />
                <span>
                  {totalBursts > 1
                    ? `Burst ${currentBurstIndex}/${totalBursts} (${durationDisplay})`
                    : `${durationMinutes}m Burst`}
                </span>
              </button>
            )}

            {onOpenChat && (
              <button
                type="button"
                onClick={() => onOpenChat(card)}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-900 flex items-center gap-1.5 font-medium transition-colors shadow-2xs cursor-pointer"
                title="Open Card Discussion Thread"
              >
                <MessageSquare className="w-3 h-3" />
                <span>Discussion</span>
                {threadMessageCount && threadMessageCount > 0 ? (
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-200/80 dark:bg-indigo-800 text-indigo-800 dark:text-indigo-200 font-bold">
                    {threadMessageCount}
                  </span>
                ) : null}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Hierarchy Relationship Banners */}
          {/* Case 1: Milestone shows its parent SMART Objective */}
          {isMilestone && (
            <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <Target className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <div>
                  <span className="text-[11px] font-bold text-purple-900 dark:text-purple-200">
                    Belongs to SMART Objective:
                  </span>
                  {parentObjectiveCard ? (
                    <span className="ml-1.5 font-semibold text-purple-700 dark:text-purple-300">
                      [{parentObjectiveCard.id}] {parentObjectiveCard.title}
                    </span>
                  ) : (
                    <span className="ml-1.5 text-purple-600/70 italic">None linked</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {parentObjectiveCard && onOpenCard && (
                  <button
                    type="button"
                    onClick={() => onOpenCard(parentObjectiveCard)}
                    className="px-2.5 py-1 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-medium text-[11px] transition-colors shadow-xs"
                  >
                    View Objective
                  </button>
                )}
                <select
                  value={parentObjectiveId || ''}
                  onChange={e => setParentObjectiveId(e.target.value || undefined)}
                  className="px-2.5 py-1 text-xs rounded-lg border border-purple-300 dark:border-purple-700 bg-white dark:bg-[#1a1a1a] text-inherit focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="">Link to Objective...</option>
                  {availableObjectives.map(obj => (
                    <option key={obj.id} value={obj.id}>
                      [{obj.id}] {obj.title.slice(0, 32)}...
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Case 2: Regular Task / Backlog / Sprint Task shows parent Milestone and Objective */}
          {isRegularTask && (
            <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="text-[11px] font-bold text-blue-900 dark:text-blue-200">
                    Milestone:
                  </span>
                  {parentMilestoneCard ? (
                    <span className="font-semibold text-blue-700 dark:text-blue-300">
                      [{parentMilestoneCard.id}] {parentMilestoneCard.title.slice(0, 25)}...
                    </span>
                  ) : (
                    <span className="text-[#787774] italic">Not linked</span>
                  )}
                </div>

                {parentObjectiveCard && (
                  <div className="flex items-center gap-1 text-[10px] font-medium text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/60 px-2 py-0.5 rounded-md">
                    <Target className="w-3 h-3" />
                    <span>Obj: {parentObjectiveCard.id}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {parentMilestoneCard && onOpenCard && (
                  <button
                    type="button"
                    onClick={() => onOpenCard(parentMilestoneCard)}
                    className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium text-[11px] transition-colors shadow-xs"
                  >
                    View Milestone
                  </button>
                )}
                <select
                  value={parentMilestoneId || ''}
                  onChange={e => {
                    const chosenId = e.target.value || undefined;
                    setParentMilestoneId(chosenId);
                    if (chosenId) {
                      const m = allCards.find(c => c.id === chosenId);
                      if (m?.parentObjectiveId) setParentObjectiveId(m.parentObjectiveId);
                    }
                  }}
                  className="px-2.5 py-1 text-xs rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-[#1a1a1a] text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Link to Milestone...</option>
                  {availableMilestones.map(m => (
                    <option key={m.id} value={m.id}>
                      [{m.id}] {m.title.slice(0, 30)}...
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Card Title (Notion Style) */}
          <div className="pb-1 border-b border-[#e3e2e0]/60 dark:border-[#2a2a2a]">
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
              placeholder="Task or Card Title..."
              className="w-full text-lg sm:text-xl font-bold bg-transparent border-0 text-[#37352f] dark:text-[#e6e6e5] placeholder-[#787774]/50 focus:outline-none py-1 px-0 transition-colors"
            />
          </div>

          {/* Unified Properties Grid */}
          <div className="p-4 bg-[#fbfbfa] dark:bg-[#181818] rounded-xl border border-[#e3e2e0]/80 dark:border-[#2a2a2a] space-y-3 shadow-2xs">
            {/* Primary Attributes Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Status Column */}
              <div>
                <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                >
                  {columns.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Station */}
              <div>
                <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                  Station
                </label>
                <select
                  value={station}
                  onChange={e => setStation(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                >
                  {stations && stations.length > 0
                    ? stations.map(s => (
                        <option key={s.name} value={s.name}>
                          {s.icon} {s.name}
                        </option>
                      ))
                    : ECOMACHIAN_STATIONS.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.icon} {s.name}
                        </option>
                      ))}
                </select>
              </div>

              {/* Priority */}
              <div>
                <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={e => setPriority(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                >
                  <option value="">None</option>
                  <option value="Critical">🔴 Critical</option>
                  <option value="High">🟠 High</option>
                  <option value="Medium">🟡 Medium</option>
                  <option value="Low">🟢 Low</option>
                </select>
              </div>
            </div>

            {/* Secondary Attributes Row (Assignee, Tags, Due Date, External Link) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-[#e3e2e0]/60 dark:border-[#282828]">
              {/* Assignee Field with @ Autocomplete & Dropdown */}
              <div className="relative">
                <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                  Assignee (@)
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-2.5 text-[#787774]">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="text"
                    placeholder="@teammate"
                    value={assignee}
                    onChange={e => {
                      setAssignee(e.target.value);
                      if (e.target.value.includes('@')) {
                        const at = e.target.value.lastIndexOf('@');
                        setMentionQuery(e.target.value.slice(at + 1));
                        setMentionTarget('assignee');
                      } else {
                        setMentionTarget(null);
                      }
                    }}
                    onFocus={() => {
                      if (!assignee) {
                        setIsAssigneeDropdownOpen(true);
                      }
                    }}
                    className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                  />
                  <button
                    type="button"
                    onClick={() => setIsAssigneeDropdownOpen(!isAssigneeDropdownOpen)}
                    className="absolute right-1.5 p-1 text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] rounded"
                    title="Select teammate"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Assignee Dropdown Picker */}
                {(isAssigneeDropdownOpen || mentionTarget === 'assignee') && (
                  <div className="absolute top-full left-0 mt-1 z-50">
                    <MentionDropdown
                      query={mentionQuery}
                      isOpen={isAssigneeDropdownOpen || mentionTarget === 'assignee'}
                      onClose={() => {
                        setIsAssigneeDropdownOpen(false);
                        setMentionTarget(null);
                      }}
                      onSelect={(insertText) => {
                        setAssignee(insertText);
                        setIsAssigneeDropdownOpen(false);
                        setMentionTarget(null);
                      }}
                      teammates={workspaceUsers}
                      cards={allCards}
                      events={allEvents}
                      onAddUser={handleAddUser}
                      onEditUser={handleEditUser}
                      onDeleteUser={handleDeleteUser}
                    />
                  </div>
                )}
              </div>

              {/* Tags Field with Dropdown */}
              <div className="relative">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                    Tags
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsTagDropdownOpen(!isTagDropdownOpen)}
                    className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-0.5"
                  >
                    <TagIcon className="w-3 h-3" />
                    <span>Manage</span>
                  </button>
                </div>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    placeholder="#routine, #deepwork"
                    value={tagsInput}
                    onChange={e => setTagsInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                  />
                  <button
                    type="button"
                    onClick={() => setIsTagDropdownOpen(!isTagDropdownOpen)}
                    className="absolute right-1.5 p-1 text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] rounded"
                    title="Select tags"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Tag Dropdown Picker */}
                {isTagDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 z-50">
                    <TagDropdown
                      selectedTags={tagsInput.split(',').map(t => t.trim()).filter(Boolean)}
                      availableTags={workspaceTags}
                      onToggleTag={handleToggleTag}
                      isOpen={isTagDropdownOpen}
                      onClose={() => setIsTagDropdownOpen(false)}
                      onAddTag={handleAddTag}
                      onEditTag={handleEditTag}
                      onDeleteTag={handleDeleteTag}
                    />
                  </div>
                )}
              </div>

              {/* Due Date */}
              <div>
                <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={due}
                  onChange={e => setDue(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs text-inherit focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                />
              </div>

              {/* External Links */}
              <ExternalLinksField
                links={externalLinks}
                quickLinks={quickLinks}
                onChange={setExternalLinks}
              />
            </div>

            {/* Focus Bursts & Time Scheduling Row */}
            {isObjective ? (
              <div className="p-2.5 bg-purple-50/70 dark:bg-purple-950/25 border border-purple-200/80 dark:border-purple-800 rounded-lg flex items-center gap-2.5 text-xs text-purple-900 dark:text-purple-300">
                <Target className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="text-[11px]">
                  <strong>Focus Burst Rule:</strong> Objectives break down into <strong>Milestones</strong> as subtasks. Focus bursts are tracked from Milestones onwards.
                </span>
              </div>
            ) : (
              type === 'task' && (
                <div className="pt-2 border-t border-[#e3e2e0]/60 dark:border-[#282828] grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                      Est. Bursts (45m)
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={bursts}
                      onChange={e => setBursts(parseFloat(e.target.value) || 0)}
                      className="w-full px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider mb-1">
                      Bursts Spent
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      value={burstsSpent}
                      onChange={e => setBurstsSpent(parseFloat(e.target.value) || 0)}
                      className="w-full px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                        Time Slot & Duration
                      </label>
                      <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 font-semibold">
                        {durationDisplay} • {bursts}B
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        placeholder="09:00"
                        value={startTime}
                        onChange={e => {
                          const val = e.target.value;
                          setStartTime(val);
                          const s = parseTimeToMinutes(val);
                          const ed = parseTimeToMinutes(endTime);
                          if (s >= 0 && ed > s) {
                            const d = ed - s;
                            setBursts(Math.max(0.5, Math.round((d / 45) * 2) / 2));
                          }
                        }}
                        className="w-1/2 px-2 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                        title="Start time (HH:MM)"
                      />
                      <span className="text-[#787774]">-</span>
                      <input
                        type="text"
                        placeholder="10:30"
                        value={endTime}
                        onChange={e => {
                          const val = e.target.value;
                          setEndTime(val);
                          const s = parseTimeToMinutes(startTime);
                          const ed = parseTimeToMinutes(val);
                          if (s >= 0 && ed > s) {
                            const d = ed - s;
                            setBursts(Math.max(0.5, Math.round((d / 45) * 2) / 2));
                          }
                        }}
                        className="w-1/2 px-2 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#222] text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                        title="End time (HH:MM)"
                      />
                    </div>

                    {/* Quick Duration Presets & Nudge */}
                    <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                      {[45, 90, 120, 180].map(mins => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            const baseStart = parseTimeToMinutes(startTime) >= 0 ? parseTimeToMinutes(startTime) : 540;
                            const newStartStr = formatMinutesToTime(baseStart);
                            const newEndStr = formatMinutesToTime(baseStart + mins);
                            setStartTime(newStartStr);
                            setEndTime(newEndStr);
                            setBursts(Math.max(0.5, Math.round((mins / 45) * 2) / 2));
                          }}
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#f1f1ef] dark:bg-[#2a2a2a] hover:bg-blue-100 dark:hover:bg-blue-900/40 text-[#787774] hover:text-blue-600 transition-colors"
                        >
                          {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const s = parseTimeToMinutes(startTime);
                          const ed = parseTimeToMinutes(endTime);
                          if (s >= 0 && ed > s) {
                            const newEd = Math.min(1440, ed + 15);
                            setEndTime(formatMinutesToTime(newEd));
                            setBursts(Math.max(0.5, Math.round(((newEd - s) / 45) * 2) / 2));
                          }
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#f1f1ef] dark:bg-[#2a2a2a] hover:bg-emerald-100 text-[#787774] hover:text-emerald-600 transition-colors"
                        title="Add 15 minutes"
                      >
                        +15m
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const s = parseTimeToMinutes(startTime);
                          const ed = parseTimeToMinutes(endTime);
                          if (s >= 0 && ed - s > 15) {
                            const newEd = ed - 15;
                            setEndTime(formatMinutesToTime(newEd));
                            setBursts(Math.max(0.5, Math.round(((newEd - s) / 45) * 2) / 2));
                          }
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#f1f1ef] dark:bg-[#2a2a2a] hover:bg-amber-100 text-[#787774] hover:text-amber-600 transition-colors"
                        title="Subtract 15 minutes"
                      >
                        -15m
                      </button>
                    </div>
                  </div>

                  {/* Recurrence — Day-of-Week Pills */}
                  <div className="col-span-2 sm:col-span-4">
                    {/* Inherited-from-event banner */}
                    {isRoutineCard && linkedEvent && (
                      <div className={`flex items-center justify-between mb-1.5 px-2 py-1 rounded-lg text-[10px] ${
                        recurrenceOverride
                          ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                          : 'bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                      }`}>
                        <span className="font-medium truncate">
                          {recurrenceOverride
                            ? '⚠️ Override active — resets on next cycle'
                            : `Inherited from: ${linkedEvent.title}`}
                        </span>
                        <div className="flex gap-1 shrink-0 ml-2">
                          {recurrenceOverride ? (
                            <button
                              type="button"
                              onClick={handleInheritFromEvent}
                              className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
                              title="Reset to event schedule"
                            >
                              <RefreshCw className="w-2.5 h-2.5" />
                              Reset
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRecurrenceOverride(true)}
                              className="px-1.5 py-0.5 rounded bg-amber-500 text-white font-semibold hover:bg-amber-600 transition-colors"
                            >
                              Override
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-semibold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                        Recurrence
                      </label>
                      {/* Preset buttons */}
                      <div className="flex gap-1">
                        {[
                          { label: 'Weekdays', days: [1, 2, 3, 4, 5] },
                          { label: 'Daily', days: [0, 1, 2, 3, 4, 5, 6] },
                        ].map(preset => (
                          <button
                            key={preset.label}
                            type="button"
                            disabled={isRoutineCard && !!linkedEvent && !recurrenceOverride}
                            onClick={() => {
                              setRecurrenceDays(preset.days);
                            }}
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#f1f1ef] dark:bg-[#2a2a2a] hover:bg-blue-100 dark:hover:bg-blue-900/40 text-[#787774] hover:text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Day pills — Sun Mon Tue Wed Thu Fri Sat */}
                    <div className="flex gap-1 flex-wrap">
                      {DAY_ABBR.map((abbr, idx) => {
                        const isSelected = recurrenceDays.includes(idx);
                        const isLocked = isRoutineCard && !!linkedEvent && !recurrenceOverride;
                        return (
                          <button
                            key={abbr}
                            type="button"
                            onClick={() => handleDayToggle(idx)}
                            disabled={isLocked}
                            className={`px-2 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                              isLocked
                                ? isSelected
                                  ? 'bg-blue-200 dark:bg-blue-800 text-blue-800 dark:text-blue-200 cursor-default'
                                  : 'bg-[#f1f1ef] dark:bg-[#2a2a2a] text-[#ccc] cursor-default'
                                : isSelected
                                  ? 'bg-[#37352f] dark:bg-[#e6e6e5] text-white dark:text-[#37352f]'
                                  : 'bg-[#f1f1ef] dark:bg-[#2a2a2a] text-[#787774] hover:bg-neutral-200 dark:hover:bg-[#333]'
                            }`}
                          >
                            {abbr}
                          </button>
                        );
                      })}
                    </div>

                    {/* Pattern label */}
                    {recurrenceDays.length > 0 && (
                      <span className="text-[10px] text-[#787774] dark:text-[#9b9a97] block mt-1 font-mono">
                        Pattern: <strong className="text-blue-600 dark:text-blue-400 font-sans">
                          Weekly on {recurrenceDays.map(d => DAY_ABBR[d]).join(', ')}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              )
            )}
          </div>

          {/* Surrendered O/M Roadblock Banner if in surrendered column */}
          {(status === 'surrendered-milestones-objectives' || card.problemSolving) && (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2.5">
                <span className="text-lg">🏴</span>
                <div>
                  <div className="font-bold text-amber-900 dark:text-amber-300">
                    Roadblock & Failure Issue Log (D-I-E-S-C)
                  </div>
                  <div className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                    {card.problemSolving
                      ? `Status: ${card.problemSolving.decision} • Root cause: ${card.problemSolving.rootCause}`
                      : 'Requires structured root cause analysis to Proceed or Pivot.'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onOpenProblemSolving(card);
                  onClose();
                }}
                className="px-3.5 py-1.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 font-semibold text-xs shadow-xs transition-colors"
              >
                Open LSS Analysis
              </button>
            </div>
          )}

          {/* Description */}
          <div className="relative">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                Description & SOP Context
              </label>
              <button
                type="button"
                onClick={() => setIsPreviewOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Popout Preview (Markdown & Flowcharts)</span>
              </button>
            </div>
            <textarea
              rows={2}
              value={description}
              onChange={e => {
                setDescription(e.target.value);
                const at = e.target.value.lastIndexOf('@');
                if (at !== -1 && at >= e.target.value.length - 12) {
                  setMentionQuery(e.target.value.slice(at + 1));
                  setMentionTarget('description');
                } else if (mentionTarget === 'description') {
                  setMentionTarget(null);
                }
              }}
              placeholder="Provide exact procedures, focus burst objectives, or background context (supports @mentions)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] text-xs text-inherit focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />

            {mentionTarget === 'description' && (
              <div className="absolute top-full left-0 mt-1 z-50">
                <MentionDropdown
                  query={mentionQuery}
                  isOpen={mentionTarget === 'description'}
                  onClose={() => setMentionTarget(null)}
                  onSelect={(insertText) => handleSelectMention(insertText)}
                  teammates={workspaceUsers}
                  cards={allCards}
                  events={allEvents}
                  onAddUser={handleAddUser}
                  onEditUser={handleEditUser}
                  onDeleteUser={handleDeleteUser}
                />
              </div>
            )}
          </div>

          {/* Subtasks Section with Conversion Workflows */}
          <div className="p-4 bg-[#fbfbfa] dark:bg-[#181818] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] space-y-3 shadow-2xs">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#37352f] dark:text-[#e6e6e5]">
                  {isObjective ? (
                    <span className="flex items-center gap-1.5 text-purple-700 dark:text-purple-300">
                      <Target className="w-3.5 h-3.5" />
                      Milestones ({subtasks.filter(s => s.completed).length}/{subtasks.length})
                    </span>
                  ) : isMilestone ? (
                    <span className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
                      <Flag className="w-3.5 h-3.5" />
                      Backlog Tasks ({subtasks.filter(s => s.completed).length}/{subtasks.length})
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
                      <Layers className="w-3.5 h-3.5" />
                      Subtasks ({subtasks.filter(s => s.completed).length}/{subtasks.length})
                    </span>
                  )}
                </label>
                <div className="text-[10px] text-[#787774] dark:text-[#9b9a97] mt-0.5">
                  {isObjective
                    ? 'Objective subtasks are Milestones. Convert subtasks below into Milestone cards.'
                    : isMilestone
                    ? 'Milestone subtasks are Backlog tasks. Convert subtasks below into Backlog task cards.'
                    : `Modular steps. Convert subtasks below into linked individual cards in ${nextColInfo.name}.`}
                </div>
              </div>

              {/* Conversion Actions in Header */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Optional Target Column Override */}
                <div className="flex items-center gap-1.5 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg px-2.5 py-1 text-xs shadow-2xs">
                  <span className="text-[#787774] dark:text-[#9b9a97] text-[10px]">Target:</span>
                  <select
                    value={selectedTargetColId}
                    onChange={e => setSelectedTargetColId(e.target.value)}
                    className="bg-transparent font-medium text-[#37352f] dark:text-[#e6e6e5] text-xs focus:outline-hidden cursor-pointer"
                  >
                    {columns
                      .filter(c => c.id !== status)
                      .map(col => (
                        <option key={col.id} value={col.id} className="bg-white dark:bg-[#202020]">
                          {col.icon || '📄'} {col.name}
                        </option>
                      ))}
                  </select>
                </div>

                {/* Bulk "Convert All" Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (onConvertAllSubtasks) {
                      onConvertAllSubtasks(card, selectedTargetColId, newSubtaskText.trim() || undefined);
                      setNewSubtaskText('');
                    }
                  }}
                  disabled={subtasks.filter(s => !s.convertedCardId).length === 0 && !newSubtaskText.trim()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-xs ${
                    isObjective
                      ? 'bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-40'
                      : isMilestone
                      ? 'bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40'
                  }`}
                  title={`Copy and convert all subtasks into linked individual cards in ${
                    columns.find(c => c.id === selectedTargetColId)?.name || 'target column'
                  }`}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    Convert Subtasks to {columns.find(c => c.id === selectedTargetColId)?.name || nextColInfo.name}
                  </span>
                  {subtasks.filter(s => !s.convertedCardId).length > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 rounded-full bg-black/20 text-[10px] font-mono">
                      {subtasks.filter(s => !s.convertedCardId).length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              {subtasks.map(s => {
                const convertedCard = s.convertedCardId ? allCards.find(c => c.id === s.convertedCardId) : undefined;
                const targetColName = columns.find(c => c.id === selectedTargetColId)?.name || nextColInfo.name;

                return (
                  <div
                    key={s.id}
                    className="group flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-white dark:bg-[#202020] border border-[#e3e2e0]/80 dark:border-[#2e2e2e] shadow-2xs hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                  >
                    {editingSubtaskId === s.id ? (
                      <div className="relative flex-1 min-w-0 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingSubtaskText}
                          onChange={e => {
                            setEditingSubtaskText(e.target.value);
                            const at = e.target.value.lastIndexOf('@');
                            if (at !== -1 && at >= e.target.value.length - 15) {
                              setMentionQuery(e.target.value.slice(at + 1));
                              setMentionTarget('edit-subtask');
                            } else if (mentionTarget === 'edit-subtask') {
                              setMentionTarget(null);
                            }
                          }}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (editingSubtaskText.trim()) {
                                setSubtasks(prev => prev.map(item => item.id === s.id ? { ...item, text: editingSubtaskText.trim() } : item));
                              }
                              setEditingSubtaskId(null);
                              setMentionTarget(null);
                            } else if (e.key === 'Escape') {
                              setEditingSubtaskId(null);
                              setMentionTarget(null);
                            }
                          }}
                          placeholder="Edit subtask text (type @ to mention)..."
                          className="flex-1 px-2.5 py-1 text-xs rounded-lg border border-blue-400 bg-white dark:bg-[#1a1a1a] focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (editingSubtaskText.trim()) {
                              setSubtasks(prev => prev.map(item => item.id === s.id ? { ...item, text: editingSubtaskText.trim() } : item));
                            }
                            setEditingSubtaskId(null);
                            setMentionTarget(null);
                          }}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded"
                          title="Save changes"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubtaskId(null);
                            setMentionTarget(null);
                          }}
                          className="p-1 text-[#787774] hover:bg-black/5 dark:hover:bg-white/10 rounded"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        {mentionTarget === 'edit-subtask' && (
                          <div className="absolute top-full left-0 mt-1 z-50">
                            <MentionDropdown
                              query={mentionQuery}
                              isOpen={mentionTarget === 'edit-subtask'}
                              onClose={() => setMentionTarget(null)}
                              onSelect={(insertText) => handleSelectMention(insertText)}
                              teammates={workspaceUsers}
                              cards={allCards}
                              events={allEvents}
                              onAddUser={handleAddUser}
                              onEditUser={handleEditUser}
                              onDeleteUser={handleDeleteUser}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={s.completed}
                          onChange={() => handleToggleSubtask(s.id)}
                          className="rounded text-blue-600 focus:ring-blue-500 shrink-0 w-4 h-4 cursor-pointer"
                        />
                        <span 
                          onDoubleClick={() => {
                            setEditingSubtaskId(s.id);
                            setEditingSubtaskText(s.text);
                          }}
                          className={`text-xs truncate font-medium flex-1 cursor-text ${s.completed ? 'line-through text-[#787774] dark:text-[#9b9a97]' : 'text-[#37352f] dark:text-[#e6e6e5]'}`}
                          title="Double-click to edit"
                        >
                          {s.text.split(/(@TASK-\d+|@NOTE-\d+|@event\[[^\]]+\]|@[a-zA-Z0-9_\-\.]+)/g).map((part, i) => {
                            if (part.startsWith('@TASK-') || part.startsWith('@NOTE-')) {
                              const cardId = part.replace('@', '');
                              const targetCard = allCards.find(c => c.id === cardId);
                              const isNote = targetCard?.type === 'note';
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (targetCard && onOpenCard) onOpenCard(targetCard);
                                  }}
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 mx-0.5 rounded font-mono text-[10px] font-bold hover:underline cursor-pointer border ${
                                    isNote
                                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                      : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                  }`}
                                  title={`Open ${isNote ? 'Note' : 'Task'} ${cardId}${targetCard ? `: ${targetCard.title}` : ''}`}
                                >
                                  <span>{isNote ? '📝' : '⚡'}</span>
                                  <span>{part}</span>
                                </button>
                              );
                            }
                            if (part.startsWith('@event[')) {
                              const eventName = part.slice(7, -1);
                              const targetEvent = allEvents.find(ev => ev.title?.toLowerCase() === eventName.toLowerCase());
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (targetEvent && onOpenEvent) onOpenEvent(targetEvent);
                                  }}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.2 mx-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-medium text-[10px] border border-purple-200 dark:border-purple-800 hover:underline cursor-pointer"
                                  title={`Open routine ${eventName}`}
                                >
                                  <span>📅</span>
                                  <span>{eventName}</span>
                                </button>
                              );
                            }
                            if (part.startsWith('@')) {
                              return (
                                <span key={i} className="inline-flex items-center px-1.5 py-0.2 mx-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium text-[10px] border border-emerald-200 dark:border-emerald-800">
                                  {part}
                                </span>
                              );
                            }
                            return part;
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubtaskId(s.id);
                            setEditingSubtaskText(s.text);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-[#787774] hover:text-blue-600 rounded transition-opacity"
                          title="Edit subtask"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2 shrink-0">
                      {/* If converted, show badge and button to open */}
                      {s.convertedCardId ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                            <span>{s.convertedType === 'milestone' ? '📍' : '📋'}</span>
                            <span>{s.convertedCardId}</span>
                            {convertedCard && (
                              <span className="text-neutral-500 text-[9px] font-sans">({convertedCard.status})</span>
                            )}
                          </span>
                          {convertedCard && onOpenCard && (
                            <button
                              type="button"
                              onClick={() => onOpenCard(convertedCard)}
                              className="px-2 py-0.5 rounded-md bg-[#f1f1ef] dark:bg-[#2e2e2e] hover:bg-[#e3e2e0] text-[#37352f] dark:text-[#e6e6e5] text-[10px] font-semibold transition-colors"
                              title="Open converted card"
                            >
                              Open
                            </button>
                          )}
                        </div>
                      ) : (
                        /* Single subtask conversion button */
                        <button
                          type="button"
                          onClick={() => {
                            if (onConvertSubtaskToCard) {
                              onConvertSubtaskToCard(card, s, selectedTargetColId);
                            } else if (isObjective && onConvertSubtaskToMilestone) {
                              onConvertSubtaskToMilestone(card, s);
                            } else if (isMilestone && onConvertSubtaskToTask) {
                              onConvertSubtaskToTask(card, s);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-md font-semibold text-[10px] flex items-center gap-1 transition-colors border shadow-2xs ${
                            isObjective
                              ? 'bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                              : isMilestone
                              ? 'bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                              : 'bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          }`}
                          title={`Convert this subtask into an individual linked card in ${targetColName}`}
                        >
                          <ArrowRight className="w-3 h-3" />
                          <span>Convert to {targetColName}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteSubtask(s.id)}
                        className="text-[#787774] hover:text-red-500 p-1 rounded hover:bg-neutral-100 dark:hover:bg-[#282828] transition-colors"
                        title="Delete subtask"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Subtask Input + Quick Add & Convert Actions + Mention Autocomplete */}
            <div className="relative pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  placeholder={
                    isObjective
                      ? 'Add milestone subtask (type @ to mention users, cards, routines)...'
                      : isMilestone
                      ? 'Add backlog task subtask (type @ to mention users, cards, routines)...'
                      : 'Add subtask (type @ to mention users, cards, routines)...'
                  }
                  value={newSubtaskText}
                  onChange={e => {
                    setNewSubtaskText(e.target.value);
                    const at = e.target.value.lastIndexOf('@');
                    if (at !== -1 && at >= e.target.value.length - 15) {
                      setMentionQuery(e.target.value.slice(at + 1));
                      setMentionTarget('subtask');
                    } else if (mentionTarget === 'subtask') {
                      setMentionTarget(null);
                    }
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  disabled={!newSubtaskText.trim()}
                  className="px-3.5 py-1.5 bg-[#f1f1ef] dark:bg-[#2e2e2e] hover:bg-[#e3e2e0] disabled:opacity-50 text-[#37352f] dark:text-[#e6e6e5] rounded-lg font-medium text-xs transition-colors shadow-2xs"
                >
                  Add
                </button>
                <button
                  type="button"
                  disabled={!newSubtaskText.trim()}
                  onClick={() => {
                    if (!newSubtaskText.trim()) return;
                    if (onConvertAllSubtasks) {
                      onConvertAllSubtasks(card, selectedTargetColId, newSubtaskText.trim());
                      setNewSubtaskText('');
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-lg disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1 transition-colors shadow-xs ${
                    isObjective
                      ? 'bg-purple-600 hover:bg-purple-700'
                      : isMilestone
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                  title={`Add subtask and immediately instantiate as a linked card in ${
                    columns.find(c => c.id === selectedTargetColId)?.name || 'target column'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add & Convert to {columns.find(c => c.id === selectedTargetColId)?.name || nextColInfo.name}</span>
                </button>
              </div>

              {/* Mention Popover for Subtask */}
              {mentionTarget === 'subtask' && (
                <div className="absolute top-full left-0 mt-1 z-50">
                  <MentionDropdown
                    query={mentionQuery}
                    isOpen={mentionTarget === 'subtask'}
                    onClose={() => setMentionTarget(null)}
                    onSelect={(insertText) => handleSelectMention(insertText)}
                    teammates={workspaceUsers}
                    cards={allCards}
                    events={allEvents}
                    onAddUser={handleAddUser}
                    onEditUser={handleEditUser}
                    onDeleteUser={handleDeleteUser}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Markdown Documentation / Notes with Rendered Format View */}
          <div className="space-y-2 p-4 bg-[#fbfbfa] dark:bg-[#181818] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#e3e2e0] dark:border-[#2e2e2e] pb-2.5 flex-wrap gap-2">
              <label className="block text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                Markdown Notes & Documentation
              </label>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Popout Preview (Mermaid & SOP)</span>
                </button>

                {/* View Switcher: Write vs Markdown View */}
                <div className="flex items-center gap-1 bg-[#f1f1ef] dark:bg-[#282828] p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setNotesTab('write')}
                    className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      notesTab === 'write'
                        ? 'bg-white dark:bg-[#1c1c1c] text-[#37352f] dark:text-[#e6e6e5] shadow-xs'
                        : 'text-[#787774] dark:text-[#9b9a97] hover:text-[#37352f]'
                    }`}
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Write / Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotesTab('preview')}
                    className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      notesTab === 'preview'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-[#787774] dark:text-[#9b9a97] hover:text-[#37352f]'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Markdown View</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Markdown Formatting Toolbar in Write Mode */}
            {notesTab === 'write' ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#202020] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg flex-wrap text-xs text-[#787774] shadow-2xs">
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('**Bold Text**')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md transition-colors"
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('*Italic Text*')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md transition-colors"
                    title="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('## Section Header')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md font-bold transition-colors"
                    title="Heading 2"
                  >
                    <Heading2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('### Subsection')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md font-bold transition-colors"
                    title="Heading 3"
                  >
                    <Heading3 className="w-3.5 h-3.5" />
                  </button>
                  <div className="h-3.5 w-px bg-gray-300 dark:bg-gray-700 mx-1" />
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('- Bullet point item')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md transition-colors"
                    title="Bullet List"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('- [ ] Checklist task')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md transition-colors"
                    title="Task List"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('> Actionable insight or SOP note')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md transition-colors"
                    title="Quote"
                  >
                    <Quote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('```\n// Code or procedure snippet\n```')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md transition-colors"
                    title="Code block"
                  >
                    <Code className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdownSnippet('| Step | Action | Outcome |\n|---|---|---|\n| 1 | Prime station | Focused |')}
                    className="p-1.5 hover:bg-[#e3e2e0] dark:hover:bg-[#2c2c2c] rounded-md transition-colors"
                    title="Table"
                  >
                    <TableIcon className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMentionTarget('notes');
                      setMentionQuery('');
                    }}
                    className="p-1.5 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-bold rounded-md transition-colors"
                    title="Insert @ Context Mention (User, Card, Routine)"
                  >
                    @
                  </button>
                </div>

                <div className="relative">
                  <textarea
                    rows={6}
                    value={notes}
                    onChange={e => {
                      setNotes(e.target.value);
                      const at = e.target.value.lastIndexOf('@');
                      if (at !== -1 && at >= e.target.value.length - 15) {
                        setMentionQuery(e.target.value.slice(at + 1));
                        setMentionTarget('notes');
                      } else if (mentionTarget === 'notes') {
                        setMentionTarget(null);
                      }
                    }}
                    placeholder="Type notes in Markdown format (supports @mentions, # headings, lists, tables, checklists, bold, and code blocks)..."
                    className="w-full font-mono text-xs px-3.5 py-3 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] text-inherit focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                  />

                  {mentionTarget === 'notes' && (
                    <div className="absolute bottom-full left-0 mb-1 z-50">
                      <MentionDropdown
                        query={mentionQuery}
                        isOpen={mentionTarget === 'notes'}
                        onClose={() => setMentionTarget(null)}
                        onSelect={(insertText) => handleSelectMention(insertText)}
                        teammates={workspaceUsers}
                        cards={allCards}
                        events={allEvents}
                        onAddUser={handleAddUser}
                        onEditUser={handleEditUser}
                        onDeleteUser={handleDeleteUser}
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Rendered Markdown View */
              <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] min-h-[160px] max-h-[360px] overflow-y-auto shadow-2xs">
                {notes.trim() ? (
                  <MarkdownContent
                    content={notes}
                    onOpenCard={onOpenCard}
                    allCards={allCards}
                  />
                ) : (
                  <div className="text-center py-8 text-[#787774] dark:text-[#9b9a97] italic text-xs">
                    No notes recorded yet. Switch to the <strong>Write / Edit</strong> tab above to add formatted notes.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card Attachments & Media Section */}
          <div className="p-4 bg-[#fbfbfa] dark:bg-[#181818] rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-[#787774]" />
                <span className="text-[11px] font-bold text-[#787774] dark:text-[#9b9a97] uppercase tracking-wider">
                  Attachments & Media ({attachments.length})
                </span>
              </div>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-[#242424] hover:bg-[#f1f1ef] dark:hover:bg-[#2e2e2e] border border-[#e3e2e0] dark:border-[#333] text-xs font-medium text-[#37352f] dark:text-[#e6e6e5] rounded-lg shadow-2xs transition-colors">
                <Plus className="w-3.5 h-3.5 text-blue-600" />
                <span>Upload File / Image</span>
                <input
                  type="file"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {attachments.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {attachments.map(att => (
                  <div
                    key={att.id}
                    className="relative group rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#202020] p-2 flex flex-col justify-between shadow-2xs hover:shadow-sm transition-all"
                  >
                    {att.type === 'image' ? (
                      <div className="w-full h-24 rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-800 mb-1.5">
                        <img
                          src={att.url}
                          alt={att.name}
                          className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                          onClick={() => setIsPreviewOpen(true)}
                        />
                      </div>
                    ) : (
                      <div className="w-full h-24 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex flex-col items-center justify-center text-[#787774] mb-1.5">
                        <FileText className="w-8 h-8 text-blue-500 mb-1" />
                        <span className="text-[10px] font-mono uppercase">{att.name.split('.').pop() || 'FILE'}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="text-[11px] font-medium text-[#37352f] dark:text-[#e6e6e5] truncate" title={att.name}>
                        {att.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete attachment "${att.name}"?`)) {
                            setAttachments(prev => prev.filter(a => a.id !== att.id));
                          }
                        }}
                        className="p-1 text-[#787774] hover:text-red-600 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                        title="Delete attachment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 text-[#787774] dark:text-[#9b9a97] text-xs italic">
                No media or documents attached. Upload images or files to preview them alongside SOPs.
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-[#e3e2e0] dark:border-[#2e2e2e] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Archive card ${card.id} ("${card.title}")? It will be moved to Archives and can be restored at any time.`)) {
                  onDeleteCard(card.id);
                  onClose();
                }
              }}
              className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg font-medium flex items-center gap-1.5 transition-colors border border-transparent hover:border-red-200 dark:hover:border-red-900/40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Archive Card</span>
            </button>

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
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Popout Rich Markdown, Mermaid Diagram & Attachment Viewer Modal */}
      {card && (
        <CardPreviewModal
          card={{
            ...card,
            title,
            description,
            notes,
            type,
            status,
            station,
            priority,
            category,
            tags: tagsInput.split(',').map(t => t.trim()).filter(Boolean),
            assignee,
            subtasks,
            attachments,
          }}
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          allCards={allCards}
          allEvents={allEvents}
          onOpenCard={onOpenCard}
          onOpenEvent={onOpenEvent}
          onDeleteAttachment={(_cId, attId) => {
            setAttachments(prev => prev.filter(a => a.id !== attId));
          }}
        />
      )}
    </div>
  );
};

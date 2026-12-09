import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Send, 
  Trash2, 
  User, 
  Bot, 
  Sparkles, 
  MessageSquare, 
  Clock, 
  AlertCircle, 
  Check, 
  CornerDownLeft,
  AtSign
} from 'lucide-react';
import { CardItem, CardThread, ThreadMessage, GoogleCalendarEvent } from '../types';
import { MarkdownContent } from './MarkdownContent';
import { MentionDropdown, MentionItem } from './MentionDropdown';

interface CardChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CardItem | null;
  thread: CardThread | null;
  currentIdentity: string;
  teammates?: string[];
  allCards?: CardItem[];
  allEvents?: GoogleCalendarEvent[];
  onSendMessage: (cardId: string, content: string, sender: string, mentions: string[]) => void;
  onFlushThread: (cardId: string) => void;
  onSelectIdentity?: (identity: string) => void;
}

export const CardChatModal: React.FC<CardChatModalProps> = ({
  isOpen,
  onClose,
  card,
  thread,
  currentIdentity,
  teammates = [],
  allCards = [],
  allEvents = [],
  onSendMessage,
  onFlushThread,
  onSelectIdentity,
}) => {
  const [inputText, setInputText] = useState('');
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [isConfirmingFlush, setIsConfirmingFlush] = useState(false);
  const [postingAs, setPostingAs] = useState(currentIdentity);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync postingAs when currentIdentity changes
  useEffect(() => {
    setPostingAs(currentIdentity);
  }, [currentIdentity]);

  // Scroll to bottom of message timeline
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [isOpen, thread?.messages?.length]);

  if (!isOpen || !card) return null;

  const messages = thread?.messages || [];

  // Extract mentions formatted as @handle
  const extractMentions = (text: string): string[] => {
    const matches = text.match(/@[a-zA-Z0-9_-]+/g);
    return matches ? Array.from(new Set(matches)) : [];
  };

  const handleSend = () => {
    if (!inputText.trim()) return;

    const detectedMentions = extractMentions(inputText);
    onSendMessage(card.id, inputText.trim(), postingAs, detectedMentions);
    setInputText('');
    setShowMentionDropdown(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const pos = e.target.selectionStart || 0;
    setInputText(val);
    setCursorPos(pos);

    // Detect if user typed @ for mention autocomplete
    const textBeforeCursor = val.slice(0, pos);
    const lastAtMatch = textBeforeCursor.match(/@([a-zA-Z0-9_-]*)$/);
    if (lastAtMatch) {
      setMentionQuery(lastAtMatch[1]);
      setShowMentionDropdown(true);
    } else {
      setShowMentionDropdown(false);
    }
  };

  const handleSelectMention = (insertText: string) => {
    const textBeforeCursor = inputText.slice(0, cursorPos);
    const textAfterCursor = inputText.slice(cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex !== -1) {
      const updated = textBeforeCursor.slice(0, lastAtIndex) + insertText + ' ' + textAfterCursor;
      setInputText(updated);
    }
    setShowMentionDropdown(false);
    textareaRef.current?.focus();
  };

  const formatTimestamp = (ts: string) => {
    try {
      const date = new Date(ts);
      const now = new Date();
      const isToday = date.toDateString() === now.toDateString();
      if (isToday) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return ts;
    }
  };

  const getSenderBadge = (sender: string) => {
    const lower = sender.toLowerCase();
    const isAgent = lower.includes('agent') || lower.includes('coach') || lower.includes('specialist') || lower.includes('architect') || lower.includes('claude') || lower.includes('gemini');
    if (isAgent) {
      return (
        <span className="px-1.5 py-0.2 rounded font-mono text-[9px] font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 flex items-center gap-0.5">
          <Bot className="w-2.5 h-2.5" /> Agent
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.2 rounded font-mono text-[9px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-0.5">
        <User className="w-2.5 h-2.5" /> Teammate
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-[#1a1a1a] rounded-2xl shadow-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] flex flex-col h-[85vh] max-h-[760px] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 p-4 border-b border-[#f0efed] dark:border-[#2a2a2a] bg-[#fafaf9] dark:bg-[#1e1e1e] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-neutral-500 dark:text-neutral-400">
                  {card.id}
                </span>
                <span className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5] truncate max-w-[280px]">
                  {card.title}
                </span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-medium bg-neutral-200 dark:bg-neutral-800 text-[#787774] dark:text-[#9b9a97]">
                  {card.status}
                </span>
              </div>
              <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] mt-0.5 truncate">
                Discussion thread & agent collaboration history • Backed by <code className="font-mono text-[10px]">.tasks/threads.json</code>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Flush Thread button */}
            {isConfirmingFlush ? (
              <div className="flex items-center gap-1 bg-red-50 dark:bg-red-950/60 p-1 rounded-xl border border-red-200 dark:border-red-900/60">
                <span className="text-[10px] text-red-600 dark:text-red-400 font-semibold px-1">Flush?</span>
                <button
                  type="button"
                  onClick={() => {
                    onFlushThread(card.id);
                    setIsConfirmingFlush(false);
                  }}
                  className="px-2 py-0.5 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-bold cursor-pointer"
                >
                  Yes, Flush
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirmingFlush(false)}
                  className="px-1.5 py-0.5 text-neutral-500 hover:text-neutral-800 dark:hover:text-white text-[10px] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsConfirmingFlush(true)}
                disabled={messages.length === 0}
                className="p-1.5 rounded-lg text-[#787774] hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 transition-colors cursor-pointer"
                title="Flush this card's conversation thread"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#787774] hover:text-[#37352f] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              title="Close thread"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Message Timeline */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white dark:bg-[#181818]">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#787774] dark:text-[#9b9a97]">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-500 mb-3">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                No messages yet in this discussion
              </h4>
              <p className="text-xs max-w-sm mt-1">
                Post comments, share updates, or tag an agent using <code className="font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded text-indigo-600 dark:text-indigo-400 font-semibold">@agent</code> to assign tasks and trigger notifications.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {['@architect', '@focus-coach', '@qa-specialist'].map(tag => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setInputText(prev => `${tag} ${prev}`);
                      textareaRef.current?.focus();
                    }}
                    className="text-[11px] font-mono px-2 py-1 rounded-lg bg-neutral-100 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-neutral-800 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-400 border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer"
                  >
                    + Tag {tag}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isMe = msg.sender.toLowerCase().includes(currentIdentity.toLowerCase().split(' ')[0]);
              return (
                <div 
                  key={msg.id || idx}
                  className={`flex items-start gap-3 ${isMe ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs shrink-0 font-bold ${
                    isMe
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700'
                  }`}>
                    {msg.sender.replace('@', '').charAt(0).toUpperCase()}
                  </div>

                  <div className={`flex flex-col max-w-[80%] ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                        {msg.sender}
                      </span>
                      {getSenderBadge(msg.sender)}
                      <span className="text-[10px] text-[#787774] dark:text-[#9b9a97] flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" /> {formatTimestamp(msg.timestamp)}
                      </span>
                    </div>

                    <div className={`p-3 rounded-2xl text-xs leading-relaxed ${
                      isMe 
                        ? 'bg-indigo-600 text-white rounded-tr-xs shadow-xs' 
                        : 'bg-[#f7f6f3] dark:bg-[#202020] text-[#37352f] dark:text-[#e6e6e5] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-tl-xs shadow-xs'
                    }`}>
                      <div className={isMe ? 'prose-invert' : ''}>
                        <MarkdownContent content={msg.content} />
                      </div>
                    </div>

                    {msg.mentions && msg.mentions.length > 0 && (
                      <div className="mt-1 flex items-center gap-1 flex-wrap">
                        {msg.mentions.map((m, mIdx) => (
                          <span 
                            key={mIdx}
                            className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/40"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Composer */}
        <div className="shrink-0 p-3 border-t border-[#f0efed] dark:border-[#2a2a2a] bg-[#fafaf9] dark:bg-[#1e1e1e]">
          {/* Identity Switcher Row */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-xs text-[#787774] dark:text-[#9b9a97]">
              <span className="text-[11px]">Posting as:</span>
              <select
                value={postingAs}
                onChange={e => {
                  setPostingAs(e.target.value);
                  if (onSelectIdentity) onSelectIdentity(e.target.value);
                }}
                className="text-xs font-semibold font-mono bg-white dark:bg-[#252525] border border-[#e3e2e0] dark:border-[#333] rounded-lg px-2 py-1 text-[#37352f] dark:text-[#e6e6e5] focus:outline-hidden"
              >
                {teammates.map(t => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Mentions Pills */}
            <div className="hidden sm:flex items-center gap-1">
              <span className="text-[10px] text-[#787774] dark:text-[#9b9a97]">Tag:</span>
              {teammates.slice(0, 3).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    const handle = t.split(' ')[0];
                    setInputText(prev => `${prev ? prev + ' ' : ''}${handle} `);
                    textareaRef.current?.focus();
                  }}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-[#252525] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-neutral-600 dark:text-neutral-300 hover:text-indigo-600 dark:hover:text-indigo-400 border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer"
                >
                  {t.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Input Box & Mention Autocomplete */}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Write a message or reply... Type @ to tag an agent or teammate (Enter to send)"
              rows={3}
              className="w-full p-2.5 text-xs rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#141414] text-[#37352f] dark:text-[#e6e6e5] placeholder-[#787774]/70 dark:placeholder-[#9b9a97]/60 focus:outline-hidden focus:border-indigo-500 resize-none transition-colors"
            />

            {showMentionDropdown && (
              <div className="absolute bottom-full left-0 mb-1 z-50">
                <MentionDropdown
                  query={mentionQuery}
                  isOpen={showMentionDropdown}
                  onClose={() => setShowMentionDropdown(false)}
                  onSelect={handleSelectMention}
                  teammates={teammates}
                  cards={allCards}
                  events={allEvents}
                />
              </div>
            )}

            <div className="flex items-center justify-between mt-2">
              <span className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
                Shift + Enter for new line • Enter to send
              </span>
              <button
                type="button"
                onClick={handleSend}
                disabled={!inputText.trim()}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

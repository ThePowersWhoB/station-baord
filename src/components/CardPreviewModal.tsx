import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import mermaid from 'mermaid';
import { 
  X, 
  Eye, 
  FileText, 
  CheckSquare, 
  Calendar, 
  ExternalLink, 
  User, 
  Tag as TagIcon, 
  Download, 
  Trash2, 
  Image as ImageIcon,
  Clock,
  Flame,
  Paperclip
} from 'lucide-react';
import { CardItem, GoogleCalendarEvent, CardAttachment } from '../types';
import { MarkdownContent } from './MarkdownContent';

mermaid.initialize({
  startOnLoad: false,
  theme: 'default',
  securityLevel: 'loose',
  fontFamily: 'inherit'
});

export const MermaidDiagram: React.FC<{ code: string }> = ({ code }) => {
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const uniqueId = `mermaid-${Math.random().toString(36).substring(2, 9)}`;

    mermaid.render(uniqueId, code)
      .then(({ svg }) => {
        if (isMounted) {
          setSvg(svg);
          setError(null);
        }
      })
      .catch(err => {
        if (isMounted) {
          setError(err.message || 'Failed to render flowchart');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [code]);

  if (error) {
    return (
      <div className="p-3 my-2 bg-red-500/10 border border-red-500/20 rounded-lg text-xs font-mono text-red-600">
        <div className="font-semibold mb-1">Mermaid Syntax Error:</div>
        <div>{error}</div>
        <pre className="mt-1 text-[10px] text-[#787774] overflow-x-auto">{code}</pre>
      </div>
    );
  }

  if (!svg) {
    return <div className="p-4 text-xs text-[#787774] animate-pulse">Rendering flowchart...</div>;
  }

  return (
    <div
      className="p-4 my-3 rounded-xl bg-white dark:bg-[#1a1a1a] border border-[#e3e2e0] dark:border-[#2e2e2e] shadow-xs overflow-x-auto flex justify-center"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};

interface CardPreviewModalProps {
  card: CardItem | null;
  isOpen: boolean;
  onClose: () => void;
  allCards?: CardItem[];
  allEvents?: GoogleCalendarEvent[];
  onOpenCard?: (card: CardItem) => void;
  onOpenEvent?: (event: GoogleCalendarEvent) => void;
  onDeleteAttachment?: (cardId: string, attachmentId: string) => void;
}

export const CardPreviewModal: React.FC<CardPreviewModalProps> = ({
  card,
  isOpen,
  onClose,
  allCards = [],
  allEvents = [],
  onOpenCard,
  onOpenEvent,
  onDeleteAttachment
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'sop' | 'notes' | 'attachments'>('all');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [deletingAttachment, setDeletingAttachment] = useState<CardAttachment | null>(null);

  if (!isOpen || !card) return null;

  const renderMarkdown = (content: string) => {
    return (
      <MarkdownContent
        content={content}
        onOpenCard={onOpenCard}
        allCards={allCards}
      />
    );
  };

  const attachments = card.attachments || [];

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#1c1c1c] rounded-2xl shadow-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] flex flex-col overflow-hidden animate-scaleUp"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
              {card.id}
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${card.type === 'note' ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700' : 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700'}`}>
              {card.type}
            </span>
            <span className="text-xs text-[#787774] dark:text-[#9b9a97] truncate">
              {card.station}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* View Tabs */}
            <div className="flex items-center gap-1 bg-[#f1f1ef] dark:bg-[#252525] p-0.5 rounded-lg text-[10px]">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-2.5 py-1 rounded font-medium ${activeTab === 'all' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
              >
                Full View
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sop')}
                className={`px-2.5 py-1 rounded font-medium ${activeTab === 'sop' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
              >
                SOP Context
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={`px-2.5 py-1 rounded font-medium ${activeTab === 'notes' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
              >
                Notes
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('attachments')}
                className={`px-2.5 py-1 rounded font-medium ${activeTab === 'attachments' ? 'bg-white dark:bg-[#333] text-[#37352f] dark:text-white shadow-2xs' : 'text-[#787774]'}`}
              >
                Media ({attachments.length})
              </button>
            </div>

            {onOpenCard && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCard(card);
                }}
                className="px-2 py-1 text-xs font-semibold rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors flex items-center gap-1 cursor-pointer"
                title="Open full card editor"
              >
                <span>Edit Card</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#787774] hover:text-[#37352f] dark:hover:text-[#e6e6e5] rounded-lg hover:bg-black/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Card Title & Meta Row */}
        <div className="px-5 py-3 border-b border-[#e3e2e0]/60 dark:border-[#282828] bg-white dark:bg-[#1c1c1c]">
          <h2 className="text-base font-bold text-[#37352f] dark:text-[#e6e6e5]">
            {card.title}
          </h2>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-[#787774] dark:text-[#9b9a97]">
            {card.assignee && (
              <span className="flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400">
                <User className="w-3.5 h-3.5" />
                <span>{card.assignee}</span>
              </span>
            )}
            {card.bursts !== undefined && (
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                <span>{card.bursts} bursts</span>
              </span>
            )}
            {card.startTime && card.endTime && (
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{card.startTime} - {card.endTime}</span>
              </span>
            )}
            {card.tags && card.tags.length > 0 && (
              <span className="flex items-center gap-1 flex-wrap">
                <TagIcon className="w-3.5 h-3.5" />
                {card.tags.map(t => (
                  <span key={t} className="px-1.5 py-0.2 rounded bg-[#f1f1ef] dark:bg-[#282828] font-mono text-[10px]">
                    {t}
                  </span>
                ))}
              </span>
            )}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* DESCRIPTION & SOP CONTEXT */}
          {(activeTab === 'all' || activeTab === 'sop') && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 pb-1.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
                <FileText className="w-4 h-4 text-blue-500" />
                <h3 className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5] uppercase tracking-wider">
                  Description & Standard Operating Procedure (SOP) Context
                </h3>
              </div>
              <div className="p-4 rounded-xl bg-[#fbfbfa] dark:bg-[#161616] border border-[#e3e2e0]/80 dark:border-[#282828]">
                {card.description ? (
                  renderMarkdown(card.description)
                ) : (
                  <p className="italic text-[#787774] text-xs">No description or SOP context provided.</p>
                )}
              </div>
            </div>
          )}

          {/* MARKDOWN NOTES & DOCUMENTATION */}
          {(activeTab === 'all' || activeTab === 'notes') && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 pb-1.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
                <FileText className="w-4 h-4 text-amber-500" />
                <h3 className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5] uppercase tracking-wider">
                  Markdown Notes & Documentation
                </h3>
              </div>
              <div className="p-4 rounded-xl bg-[#fbfbfa] dark:bg-[#161616] border border-[#e3e2e0]/80 dark:border-[#282828]">
                {card.notes ? (
                  renderMarkdown(card.notes)
                ) : (
                  <p className="italic text-[#787774] text-xs">No markdown notes recorded for this card.</p>
                )}
              </div>
            </div>
          )}

          {/* SUBTASKS */}
          {activeTab === 'all' && card.subtasks && card.subtasks.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 pb-1.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
                <CheckSquare className="w-4 h-4 text-emerald-500" />
                <h3 className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5] uppercase tracking-wider">
                  Subtasks ({card.subtasks.filter(s => s.completed).length}/{card.subtasks.length})
                </h3>
              </div>
              <div className="space-y-1.5">
                {card.subtasks.map(s => (
                  <div 
                    key={s.id}
                    className="flex items-center gap-2.5 p-2 rounded-lg bg-[#fbfbfa] dark:bg-[#181818] border border-[#e3e2e0]/60 dark:border-[#262626] text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={s.completed}
                      readOnly
                      className="rounded text-blue-600 pointer-events-none"
                    />
                    <span className={s.completed ? 'line-through text-[#787774]' : 'text-[#37352f] dark:text-[#e6e6e5]'}>
                      {s.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ATTACHMENTS & MEDIA GALLERY */}
          {(activeTab === 'all' || activeTab === 'attachments') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e]">
                <div className="flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-purple-500" />
                  <h3 className="font-semibold text-xs text-[#37352f] dark:text-[#e6e6e5] uppercase tracking-wider">
                    Attached Files & Images ({attachments.length})
                  </h3>
                </div>
              </div>

              {attachments.length === 0 ? (
                <div className="p-4 text-center text-[#787774] text-xs italic bg-[#fbfbfa] dark:bg-[#161616] rounded-xl border border-[#e3e2e0]/60 dark:border-[#282828]">
                  No images or files attached to this card.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {attachments.map(att => (
                    <div
                      key={att.id}
                      className="group relative rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] overflow-hidden p-2.5 space-y-2 shadow-2xs hover:shadow-xs transition-shadow"
                    >
                      {att.type === 'image' ? (
                        <div 
                          className="h-28 rounded-lg overflow-hidden bg-black/5 flex items-center justify-center cursor-pointer"
                          onClick={() => setSelectedImage(att.url)}
                        >
                          <img 
                            src={att.url} 
                            alt={att.name} 
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform" 
                          />
                        </div>
                      ) : (
                        <div className="h-28 rounded-lg bg-[#f1f1ef] dark:bg-[#222] flex flex-col items-center justify-center gap-1.5 p-2 text-[#787774]">
                          <FileText className="w-8 h-8 text-blue-500" />
                          <span className="text-[10px] uppercase font-mono">{att.name.split('.').pop()}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-medium text-[#37352f] dark:text-[#e6e6e5] truncate max-w-[120px]" title={att.name}>
                          {att.name}
                        </span>

                        <div className="flex items-center gap-1">
                          <a
                            href={att.url}
                            download={att.name}
                            className="p-1 text-[#787774] hover:text-blue-600 rounded"
                            title="Download file"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>

                          {onDeleteAttachment && (
                            <button
                              type="button"
                              onClick={() => setDeletingAttachment(att)}
                              className="p-1 text-[#787774] hover:text-red-600 rounded"
                              title="Delete attachment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Image Preview Lightbox */}
      {selectedImage && (
        <div 
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/90 p-4 animate-fadeIn"
          onClick={() => setSelectedImage(null)}
        >
          <button
            type="button"
            onClick={() => setSelectedImage(null)}
            className="absolute top-4 right-4 p-2 text-white/80 hover:text-white rounded-full bg-white/10"
          >
            <X className="w-6 h-6" />
          </button>
          <img 
            src={selectedImage} 
            alt="Preview" 
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-lg shadow-2xl" 
          />
        </div>
      )}

      {/* Confirm Delete Attachment Modal */}
      {deletingAttachment && (
        <div 
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/60 p-4 animate-fadeIn"
          onClick={e => e.stopPropagation()}
        >
          <div className="w-80 bg-white dark:bg-[#202020] rounded-xl p-4 shadow-2xl border border-red-200 dark:border-red-900/40 space-y-3">
            <div className="flex items-center gap-2 text-red-600">
              <Trash2 className="w-4 h-4" />
              <h4 className="font-semibold text-xs">Delete Attachment</h4>
            </div>
            <p className="text-xs text-[#37352f] dark:text-[#e6e6e5]">
              Are you sure you want to delete <strong className="font-mono">{deletingAttachment.name}</strong> from this card?
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingAttachment(null)}
                className="px-2.5 py-1 text-xs text-[#787774] hover:bg-[#f1f1ef] rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteAttachment) {
                    onDeleteAttachment(card.id, deletingAttachment.id);
                  }
                  setDeletingAttachment(null);
                }}
                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-medium"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

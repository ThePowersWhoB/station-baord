import React from 'react';
import { X, Eye } from 'lucide-react';
import { MarkdownContent } from './MarkdownContent';

interface MarkdownPreviewPopupProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  content: string;
}

export const MarkdownPreviewPopup: React.FC<MarkdownPreviewPopupProps> = ({
  isOpen,
  onClose,
  title,
  content,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative z-10 w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl bg-white dark:bg-[#1e1e1e] shadow-2xl border border-[#e3e2e0] dark:border-[#2e2e2e] overflow-hidden animate-scaleUp"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#f7f6f3] dark:bg-[#181818] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="w-4 h-4 text-blue-500 shrink-0" />
            <span className="text-sm font-semibold text-[#37352f] dark:text-[#e6e6e5] truncate">{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#e3e2e0] dark:hover:bg-[#2e2e2e] text-[#787774] transition-colors shrink-0"
            title="Close preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 text-[#37352f] dark:text-[#e6e6e5]">
          {content.trim() ? (
            <MarkdownContent content={content} />
          ) : (
            <div className="flex flex-col items-center justify-center h-32 text-[#787774] text-sm italic">
              <Eye className="w-8 h-8 mb-2 opacity-30" />
              No content to preview.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect } from 'react';
import { RotateCcw, X, AlertCircle } from 'lucide-react';

export interface UndoAction {
  id: string;
  type: 'card' | 'event' | 'station';
  message: string;
  onUndo: () => void;
  timestamp: number;
}

interface UndoToastProps {
  action: UndoAction | null;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ action, onDismiss }) => {
  useEffect(() => {
    if (!action) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 7000);
    return () => clearTimeout(timer);
  }, [action, onDismiss]);

  if (!action) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[110] animate-slideUp">
      <div className="bg-[#1f1f1f] text-white px-4 py-3 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-3.5 max-w-md">
        <div className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
        <div className="text-xs flex-1 truncate">
          <span className="font-medium text-neutral-200">{action.message}</span>
        </div>
        <button
          onClick={() => {
            action.onUndo();
            onDismiss();
          }}
          className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Undo</span>
        </button>
        <button
          onClick={onDismiss}
          className="text-neutral-400 hover:text-white p-0.5 rounded transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

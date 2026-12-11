import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { BoardColumn, CuePad } from '../types/show';
import { formatFileSize, formatPadDuration } from '../utils/timeFormat';

interface CueEditModalProps {
  cue: CuePad;
  columns: BoardColumn[];
  onSave: (cueId: string, updates: { title: string; columnId: string; played: boolean }) => void;
  onClose: () => void;
}

export const CueEditModal: React.FC<CueEditModalProps> = ({
  cue,
  columns,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState(cue.title);
  const [columnId, setColumnId] = useState(cue.columnId);
  const [played, setPlayed] = useState(cue.played);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave(cue.id, { title: trimmed, columnId, played });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cue-edit-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#11131A] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 id="cue-edit-modal-title" className="text-base font-bold text-white">
            Edit Cue Pad
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg text-zinc-400 active:bg-white/10 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div>
            <label
              htmlFor="cue-title-input"
              className="block text-xs font-semibold text-zinc-300 mb-2"
            >
              Track Title
            </label>
            <input
              id="cue-title-input"
              type="text"
              autoFocus
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[48px] px-3.5 rounded-lg bg-[#0d1016] border border-white/15 text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label
              htmlFor="cue-column-select"
              className="block text-xs font-semibold text-zinc-300 mb-2"
            >
              Assigned Column
            </label>
            <select
              id="cue-column-select"
              value={columnId}
              onChange={(e) => setColumnId(e.target.value)}
              className="w-full min-h-[48px] px-3.5 rounded-lg bg-[#0d1016] border border-white/15 text-sm font-medium text-white focus:outline-none focus:border-amber-400"
            >
              {columns.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 py-2 border-y border-white/10 text-xs text-zinc-400">
            <div className="min-w-0">
              <div className="font-medium text-zinc-200 truncate">{cue.fileName}</div>
              <div className="mt-0.5 font-mono-tabular">
                {formatPadDuration(cue.duration)} · {formatFileSize(cue.size)}
              </div>
            </div>

            {played && (
              <button
                type="button"
                onClick={() => setPlayed(false)}
                className="min-h-[44px] px-3 rounded-lg bg-[#252a38] text-zinc-100 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 active:bg-[#31384a]"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Mark Ready</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-lg bg-[#252a38] text-sm font-semibold text-zinc-200 active:bg-[#31384a]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="min-h-[48px] px-5 rounded-lg bg-amber-500 text-zinc-950 text-sm font-bold disabled:opacity-40 active:bg-amber-400"
            >
              Save Cue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

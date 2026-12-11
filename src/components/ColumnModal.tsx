import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  BoardColumn,
  COLUMN_COLOR_LIST,
  ColumnColorId,
} from '../types/show';

interface ColumnModalProps {
  mode: 'create' | 'edit';
  initialColumn?: BoardColumn;
  onSave: (title: string, color: ColumnColorId) => void;
  onClose: () => void;
}

export const ColumnModal: React.FC<ColumnModalProps> = ({
  mode,
  initialColumn,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState(initialColumn?.title ?? '');
  const [color, setColor] = useState<ColumnColorId>(initialColumn?.color ?? 'cobalt');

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
    onSave(trimmed, color);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="column-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#11131A] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 id="column-modal-title" className="text-base font-semibold tracking-tight text-white">
            {mode === 'create' ? 'Add New Column' : 'Edit Column'}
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
              htmlFor="column-title-input"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2"
            >
              Column Header Name
            </label>
            <input
              id="column-title-input"
              type="text"
              autoFocus
              maxLength={32}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Stings, Applause, Intro"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#090A0F] border border-white/10 text-sm font-medium text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Column Accent Color
            </span>
            <div className="grid grid-cols-4 gap-2.5">
              {COLUMN_COLOR_LIST.map((theme) => {
                const selected = color === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setColor(theme.id)}
                    aria-label={theme.label}
                    aria-pressed={selected}
                    className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 border-2 transition-transform active:scale-[0.96] ${
                      selected ? 'border-white shadow-md' : 'border-white/10'
                    }`}
                    style={{
                      backgroundColor: '#181B24',
                      boxShadow: selected ? `0 0 16px -2px ${theme.glow}` : undefined,
                    }}
                  >
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: theme.swatch }}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-zinc-950 stroke-[3]" />}
                    </span>
                    <span className="text-[10px] font-semibold text-zinc-300 px-1 truncate max-w-full">
                      {theme.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-full bg-[#181B24] border border-white/10 text-sm font-semibold text-zinc-200 active:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="min-h-[48px] px-5 rounded-full bg-amber-400 text-zinc-950 text-sm font-bold disabled:opacity-40 active:bg-amber-300"
            >
              {mode === 'create' ? 'Add Column' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

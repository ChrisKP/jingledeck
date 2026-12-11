import React, { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Palette,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BoardColumn,
  COLUMN_THEMES,
  CuePad,
  PadStyle,
  VoiceSnapshot,
} from '../types/show';
import { CuePadButton } from './CuePadButton';

interface CueColumnProps {
  column: BoardColumn;
  cues: CuePad[];
  voices: Record<string, VoiceSnapshot>;
  padStyle: PadStyle;
  autoNextEnabled: boolean;
  queuedNextCueIds: Set<string>;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  canDeleteColumn: boolean;
  onTriggerCue: (cueId: string) => void;
  onToggleColumnAutoNext: (columnId: string) => void;
  onImportFiles: (columnId: string, files: FileList | File[]) => void;
  onEditColumn: (column: BoardColumn) => void;
  onMoveColumnLeft: (columnId: string) => void;
  onMoveColumnRight: (columnId: string) => void;
  onDeleteColumn: (column: BoardColumn) => void;
  onOpenCueSettings: (cue: CuePad) => void;
  onEditCue: (cue: CuePad) => void;
  onMoveCueUp: (cueId: string) => void;
  onMoveCueDown: (cueId: string) => void;
  onDeleteCue: (cue: CuePad) => void;
}

export const CueColumn: React.FC<CueColumnProps> = ({
  column,
  cues,
  voices,
  padStyle,
  autoNextEnabled,
  queuedNextCueIds,
  editMode,
  isFirst,
  isLast,
  canDeleteColumn,
  onTriggerCue,
  onToggleColumnAutoNext,
  onImportFiles,
  onEditColumn,
  onMoveColumnLeft,
  onMoveColumnRight,
  onDeleteColumn,
  onOpenCueSettings,
  onEditCue,
  onMoveCueUp,
  onMoveCueDown,
  onDeleteCue,
}) => {
  const theme = COLUMN_THEMES[column.color] ?? COLUMN_THEMES.crimson;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportFiles(column.id, e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onImportFiles(column.id, e.target.files);
      e.target.value = '';
    }
  };

  // Show quiet recessed wells when column is empty so the studio grid stays balanced
  const emptyWellCount = cues.length === 0 ? 3 : 0;

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label={`${column.title} cue column`}
      className="relative flex flex-col flex-1 min-h-0 min-w-[216px] sm:min-w-[228px] h-full rounded-2xl bg-[#11131A] border border-white/10 overflow-hidden"
    >
      {/* Hidden Multi-File Picker for this Column */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Studio Column Header */}
      <div className="shrink-0 bg-[#11131A] border-b border-white/10">
        <div className="flex items-center justify-between gap-2 px-3 py-2 min-h-[46px]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor: theme.accent,
                boxShadow: `0 0 8px ${theme.accent}`,
              }}
            />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 truncate">
              {column.title}{' '}
              <span className="font-mono-tabular text-zinc-500">
                ({cues.length})
              </span>
            </h2>
          </div>

          {editMode ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={`Add audio to ${column.title}`}
              className="min-h-[36px] px-2.5 rounded-full bg-white/[0.08] border border-white/10 active:bg-white/15 text-[11px] font-semibold text-zinc-100 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Cue</span>
            </button>
          ) : (
            /* Integrated Sleek Pill Switch for Per-Column Auto-Next */
            <button
              type="button"
              role="switch"
              aria-checked={autoNextEnabled}
              aria-label={`Auto-Next for ${column.title}`}
              onClick={() => onToggleColumnAutoNext(column.id)}
              className="min-h-[38px] pl-2 pr-1.5 -mr-1 rounded-full flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                  autoNextEnabled ? 'text-emerald-300' : 'text-zinc-500'
                }`}
              >
                Auto
              </span>
              <span
                aria-hidden="true"
                className={`relative inline-flex items-center w-8 h-[18px] rounded-full border transition-colors ${
                  autoNextEnabled
                    ? 'bg-emerald-500/85 border-emerald-300/60'
                    : 'bg-[#090A0F] border-white/15'
                }`}
              >
                <span
                  className={`inline-block w-3 h-3 rounded-full bg-white shadow transition-transform duration-150 ${
                    autoNextEnabled ? 'translate-x-[15px]' : 'translate-x-[2px]'
                  }`}
                />
              </span>
            </button>
          )}
        </div>

        {/* Column Edit Controls (visible in Edit Mode, 44px touch targets) */}
        {editMode && (
          <div className="grid grid-cols-4 gap-1.5 px-2.5 pb-2.5">
            <button
              type="button"
              onClick={() => onMoveColumnLeft(column.id)}
              disabled={isFirst}
              aria-label={`Move ${column.title} left`}
              className="min-h-[42px] rounded-lg bg-[#181B24] border border-white/10 active:bg-white/15 disabled:opacity-30 flex items-center justify-center text-zinc-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onEditColumn(column)}
              aria-label={`Rename or change color for ${column.title}`}
              className="min-h-[42px] rounded-lg bg-[#181B24] border border-white/10 active:bg-white/15 flex items-center justify-center text-zinc-100"
            >
              <Palette className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onMoveColumnRight(column.id)}
              disabled={isLast}
              aria-label={`Move ${column.title} right`}
              className="min-h-[42px] rounded-lg bg-[#181B24] border border-white/10 active:bg-white/15 disabled:opacity-30 flex items-center justify-center text-zinc-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteColumn(column)}
              disabled={!canDeleteColumn}
              aria-label={`Delete ${column.title} column`}
              className="min-h-[42px] rounded-lg bg-red-950/40 border border-red-500/25 active:bg-red-900/70 disabled:opacity-30 flex items-center justify-center text-red-300"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Stacked Tactile Cue Pads */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto overscroll-y-contain cartwall-scroll ${
          padStyle === 'dark'
            ? 'p-2 space-y-2 pb-[calc(1.75rem+env(safe-area-inset-bottom))]'
            : 'pb-[calc(1.75rem+env(safe-area-inset-bottom))]'
        }`}
      >
        {cues.map((cue, idx) => (
          <CuePadButton
            key={cue.id}
            cue={cue}
            theme={theme}
            padStyle={padStyle}
            voice={voices[cue.id]}
            isQueuedNext={queuedNextCueIds.has(cue.id)}
            editMode={editMode}
            isFirst={idx === 0}
            isLast={idx === cues.length - 1}
            onTrigger={onTriggerCue}
            onOpenSettings={onOpenCueSettings}
            onEdit={onEditCue}
            onMoveUp={onMoveCueUp}
            onMoveDown={onMoveCueDown}
            onDelete={onDeleteCue}
          />
        ))}

        {/* Empty / Add Cue Recessed Dark Wells */}
        {editMode ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[76px] px-3 rounded-xl border border-dashed border-amber-400/35 bg-amber-500/[0.04] active:bg-amber-500/[0.1] text-amber-200/90 text-xs font-semibold flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Cue</span>
          </button>
        ) : (
          emptyWellCount > 0 && (
            <div className="space-y-2">
              {Array.from({ length: emptyWellCount }).map((_, idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  className="w-full min-h-[84px] rounded-xl bg-white/[0.02] border border-dashed border-white/10"
                />
              ))}
            </div>
          )
        )}
      </div>

      {/* Drag-and-Drop Overlay */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#090A0F]/88 border-2 border-dashed border-amber-400/80 rounded-2xl p-4 text-center backdrop-blur-xs">
          <Upload className="w-7 h-7 text-amber-400" />
          <p className="text-sm font-semibold text-white">
            Drop audio into {column.title}
          </p>
          <p className="text-xs text-zinc-400">MP3, WAV, OGG, M4A supported</p>
        </div>
      )}
    </section>
  );
};

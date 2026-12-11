import React, { useRef, useState } from 'react';
import {
  ArrowDownToLine,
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
  VoiceSnapshot,
} from '../types/show';
import { CuePadButton } from './CuePadButton';

interface CueColumnProps {
  column: BoardColumn;
  cues: CuePad[];
  voices: Record<string, VoiceSnapshot>;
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

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label={`${column.title} cue column`}
      className="relative flex flex-col flex-1 min-h-0 min-w-[210px] sm:min-w-[224px] h-full bg-[#0f1219] border-r-2 border-[#0a0c10] last:border-r-0"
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

      {/* Column Header Strip */}
      <div className="shrink-0 bg-[#141822] border-b-2 border-[#0a0c10]">
        <div
          className="h-1 w-full"
          style={{ backgroundColor: theme.swatch }}
          aria-hidden="true"
        />
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 min-h-[48px]">
          <h2 className="font-bold text-sm text-zinc-100 truncate">
            {column.title}{' '}
            <span className="font-mono-tabular font-semibold text-zinc-400">
              ({cues.length})
            </span>
          </h2>

          {editMode ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={`Add audio to ${column.title}`}
              className="min-h-[40px] px-2.5 rounded bg-white/10 active:bg-white/20 text-xs font-semibold text-zinc-100 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Audio</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleColumnAutoNext(column.id)}
              aria-pressed={autoNextEnabled}
              aria-label={`Toggle Auto-Next for ${column.title}`}
              className={`min-h-[38px] px-2 rounded border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                autoNextEnabled
                  ? 'bg-emerald-600/90 border-emerald-300/60 text-white'
                  : 'bg-[#1c212e] border-white/10 text-zinc-400'
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" />
              <span>Auto</span>
            </button>
          )}
        </div>

        {/* Column Edit Controls (always visible in Edit Mode, 44px+ touch targets) */}
        {editMode && (
          <div className="grid grid-cols-4 gap-1 px-2 pb-2">
            <button
              type="button"
              onClick={() => onMoveColumnLeft(column.id)}
              disabled={isFirst}
              aria-label={`Move ${column.title} left`}
              className="min-h-[44px] rounded bg-[#1f2433] border border-white/10 active:bg-white/15 disabled:opacity-30 flex items-center justify-center text-zinc-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onEditColumn(column)}
              aria-label={`Rename or change color for ${column.title}`}
              className="min-h-[44px] rounded bg-[#1f2433] border border-white/10 active:bg-white/15 flex items-center justify-center text-zinc-100"
            >
              <Palette className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onMoveColumnRight(column.id)}
              disabled={isLast}
              aria-label={`Move ${column.title} right`}
              className="min-h-[44px] rounded bg-[#1f2433] border border-white/10 active:bg-white/15 disabled:opacity-30 flex items-center justify-center text-zinc-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteColumn(column)}
              disabled={!canDeleteColumn}
              aria-label={`Delete ${column.title} column`}
              className="min-h-[44px] rounded bg-red-950/60 border border-red-500/30 active:bg-red-900/80 disabled:opacity-30 flex items-center justify-center text-red-200"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Stacked Cue Pads */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain cartwall-scroll pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {cues.map((cue, idx) => (
          <CuePadButton
            key={cue.id}
            cue={cue}
            theme={theme}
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

        {/* Add Audio Footer Button (visible in Edit Mode or when column is empty) */}
        {(editMode || cues.length === 0) && (
          <div className="p-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[56px] px-3 rounded-md border border-dashed border-zinc-700 bg-[#141822]/80 active:bg-[#1d2332] text-zinc-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Add Audio Files</span>
            </button>
          </div>
        )}
      </div>

      {/* Drag-and-Drop Overlay */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#0a0c10]/85 border-2 border-dashed border-amber-400 p-4 text-center">
          <Upload className="w-7 h-7 text-amber-400" />
          <p className="text-sm font-bold text-white">
            Drop audio into {column.title}
          </p>
          <p className="text-xs text-zinc-400">MP3, WAV, OGG, M4A supported</p>
        </div>
      )}
    </section>
  );
};

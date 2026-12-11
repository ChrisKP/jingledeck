import React from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { ColumnTheme, CuePad, VoiceSnapshot } from '../types/show';
import { formatPadDuration } from '../utils/timeFormat';

interface CuePadButtonProps {
  cue: CuePad;
  theme: ColumnTheme;
  voice?: VoiceSnapshot;
  isQueuedNext?: boolean;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  onTrigger: (cueId: string) => void;
  onEdit: (cue: CuePad) => void;
  onMoveUp: (cueId: string) => void;
  onMoveDown: (cueId: string) => void;
  onDelete: (cue: CuePad) => void;
}

export const CuePadButton: React.FC<CuePadButtonProps> = ({
  cue,
  theme,
  voice,
  isQueuedNext = false,
  editMode,
  isFirst,
  isLast,
  onTrigger,
  onEdit,
  onMoveUp,
  onMoveDown,
  onDelete,
}) => {
  const isPlaying = voice?.state === 'playing';
  const isPaused = voice?.state === 'paused';
  const isFading = voice?.state === 'fading';
  const isActive = Boolean(voice);

  const elapsed = voice ? voice.elapsed : 0;
  const total = voice ? voice.duration : cue.duration;
  const progress = voice ? voice.progress : 0;

  let statusLabel = cue.played ? 'Played' : 'Ready';
  if (isPlaying) statusLabel = 'Playing';
  else if (isFading) statusLabel = 'Fading';
  else if (isPaused) statusLabel = 'Paused';

  const backgroundColor = isActive
    ? theme.padActiveBg
    : cue.played
      ? theme.padPlayedBg
      : theme.padBg;

  if (editMode) {
    return (
      <div
        className="relative flex flex-col justify-between p-2.5 border-b-2 border-[#0a0c10] text-white"
        style={{ backgroundColor }}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0 flex-1">
            <div className="font-bold text-[15px] leading-snug line-clamp-2 pad-text-shadow">
              {cue.title}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-white/80 font-mono-tabular">
              <span>{formatPadDuration(total)}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{statusLabel}</span>
            </div>
          </div>
        </div>

        {/* Explicit Touch-Friendly Edit Controls (no hover dependency) */}
        <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-black/20">
          <button
            type="button"
            onClick={() => onMoveUp(cue.id)}
            disabled={isFirst}
            aria-label={`Move ${cue.title} up`}
            className="min-h-[44px] rounded bg-black/30 active:bg-black/50 disabled:opacity-30 flex items-center justify-center text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onMoveDown(cue.id)}
            disabled={isLast}
            aria-label={`Move ${cue.title} down`}
            className="min-h-[44px] rounded bg-black/30 active:bg-black/50 disabled:opacity-30 flex items-center justify-center text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(cue)}
            aria-label={`Edit ${cue.title}`}
            className="min-h-[44px] rounded bg-black/30 active:bg-black/50 flex items-center justify-center text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(cue)}
            aria-label={`Delete ${cue.title}`}
            className="min-h-[44px] rounded bg-black/40 active:bg-red-950/90 flex items-center justify-center text-red-100 focus-visible:outline-2 focus-visible:outline-white"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        onTrigger(cue.id);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTrigger(cue.id);
        }
      }}
      className={`group relative w-full min-h-[86px] sm:min-h-[92px] px-3 py-2.5 text-left flex flex-col justify-between overflow-hidden border-b-2 border-[#0a0c10] touch-manipulation transition-transform duration-100 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white ${
        cue.played && !isActive ? 'text-white/75' : 'text-white'
      }`}
      style={{
        backgroundColor,
        boxShadow: isActive
          ? `inset 0 0 0 2px ${theme.activeRing}`
          : isQueuedNext
            ? 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.55)'
            : undefined,
      }}
    >
      {/* Subtle Top Bevel Highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/20"
      />

      {/* Real-Time Progress Fill Overlay (compositor-only transform) */}
      {isActive && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-white/20 origin-left will-change-transform"
            style={{ transform: `scaleX(${progress})` }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/85 origin-left will-change-transform"
            style={{ transform: `scaleX(${progress})` }}
          />
        </>
      )}

      {/* Top Row: Track Title (Bold, Top-Left) + Queued NEXT Indicator */}
      <span className="relative z-10 flex items-start justify-between gap-2 w-full">
        <span className="font-bold text-[15px] sm:text-base leading-snug tracking-[0.005em] line-clamp-2 pad-text-shadow">
          {cue.title}
        </span>

        {isQueuedNext && !isActive && (
          <span
            aria-label="Queued next track"
            className="shrink-0 mt-0.5 px-1.5 py-0.5 rounded bg-black/45 border border-white/35 text-[10px] font-bold tracking-wider text-white whitespace-nowrap leading-none"
          >
            NEXT ↓
          </span>
        )}
      </span>

      {/* Bottom Metadata Row: Status (bottom-left) + Elapsed/Total (bottom-right) */}
      <span className="relative z-10 flex items-baseline justify-between gap-2 pt-2 w-full">
        <span
          className={`text-xs font-semibold tracking-wide pad-text-shadow ${
            isActive
              ? 'text-white'
              : cue.played
                ? 'text-white/65'
                : 'text-white/85'
          }`}
        >
          {statusLabel}
        </span>

        <span className="font-mono-tabular text-xs font-semibold text-white/95 pad-text-shadow whitespace-nowrap shrink-0">
          {formatPadDuration(elapsed)} / {formatPadDuration(total)}
        </span>
      </span>
    </button>
  );
};

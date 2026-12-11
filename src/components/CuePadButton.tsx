import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import {
  ColumnTheme,
  CuePad,
  VoiceSnapshot,
  getCuePlaybackParams,
} from '../types/show';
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
  onOpenSettings: (cue: CuePad) => void;
  onEdit: (cue: CuePad) => void;
  onMoveUp: (cueId: string) => void;
  onMoveDown: (cueId: string) => void;
  onDelete: (cue: CuePad) => void;
}

const LONG_PRESS_MS = 450;
const MOVE_CANCEL_PX = 10;

export const CuePadButton: React.FC<CuePadButtonProps> = ({
  cue,
  theme,
  voice,
  isQueuedNext = false,
  editMode,
  isFirst,
  isLast,
  onTrigger,
  onOpenSettings,
  onEdit,
  onMoveUp,
  onMoveDown,
  onDelete,
}) => {
  const longPressTimerRef = useRef<number | null>(null);
  const pointerOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerOriginRef.current = null;
  };

  // Guarantee no lingering long-press timer when leaving Edit Mode or unmounting
  useEffect(() => {
    if (!editMode) {
      clearLongPress();
    }
    return () => {
      clearLongPress();
    };
  }, [editMode]);

  const playbackParams = getCuePlaybackParams(cue);
  const isPlaying = voice?.state === 'playing';
  const isPaused = voice?.state === 'paused';
  const isFading = voice?.state === 'fading';
  const isActive = Boolean(voice);

  const elapsed = voice ? voice.elapsed : 0;
  const total = voice ? voice.duration : playbackParams.trimmedDuration;
  const progress = voice ? voice.progress : 0;

  const isTrimmed =
    playbackParams.startTime > 0.005 ||
    (cue.duration > 0 && cue.duration - playbackParams.endTime > 0.005);
  const volumePercent = Math.round(playbackParams.volume * 100);
  const hasCustomVolume = volumePercent !== 100;

  let statusLabel = cue.played ? 'Played' : 'Ready';
  if (isPlaying) statusLabel = 'Playing';
  else if (isFading) statusLabel = 'Fading';
  else if (isPaused) statusLabel = 'Paused';

  const backgroundColor = isActive
    ? theme.padActiveBg
    : cue.played
      ? theme.padPlayedBg
      : theme.padBg;

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // EDIT MODE: Long-press (450ms hold, <=10px movement) opens Cue Settings modal
  if (editMode) {
    const handleEditPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // Do not intercept quick taps on the explicit action buttons
      if ((e.target as HTMLElement).closest('button')) return;

      clearLongPress();
      pointerOriginRef.current = {
        x: e.clientX,
        y: e.clientY,
        pointerId: e.pointerId,
      };
      longPressTimerRef.current = window.setTimeout(() => {
        clearLongPress();
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(16);
          } catch {
            // Ignore vibration restrictions
          }
        }
        onOpenSettings(cue);
      }, LONG_PRESS_MS);
    };

    const handleEditPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const origin = pointerOriginRef.current;
      if (!origin || origin.pointerId !== e.pointerId) return;
      const dx = e.clientX - origin.x;
      const dy = e.clientY - origin.y;
      if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
        clearLongPress();
      }
    };

    const handleEditPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
      const origin = pointerOriginRef.current;
      if (origin && origin.pointerId === e.pointerId) {
        clearLongPress();
      }
    };

    return (
      <div
        onPointerDown={handleEditPointerDown}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerEnd}
        onPointerCancel={handleEditPointerEnd}
        onContextMenu={handleContextMenu}
        className="no-touch-callout relative flex flex-col justify-between p-2.5 border-b-2 border-[#0a0c10] text-white select-none touch-manipulation"
        style={{ backgroundColor }}
      >
        <div className="flex items-start justify-between gap-2 mb-2 select-none">
          <div className="min-w-0 flex-1 select-none">
            <div className="font-bold text-[15px] leading-snug line-clamp-2 pad-text-shadow select-none">
              {cue.title}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/85 font-mono-tabular select-none">
              <span className="select-none">{formatPadDuration(total)}</span>
              {hasCustomVolume && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="select-none">{volumePercent}%</span>
                </>
              )}
              {isTrimmed && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="select-none">Trimmed</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="text-white/70 font-sans select-none">Hold for audio settings</span>
            </div>
          </div>
        </div>

        {/* Explicit Touch-Friendly Edit Controls (no hover dependency) */}
        <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-black/20">
          <button
            type="button"
            onClick={() => onMoveUp(cue.id)}
            onContextMenu={handleContextMenu}
            disabled={isFirst}
            aria-label={`Move ${cue.title} up`}
            className="no-touch-callout select-none touch-manipulation min-h-[44px] rounded bg-black/30 active:bg-black/50 disabled:opacity-30 flex items-center justify-center text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onMoveDown(cue.id)}
            onContextMenu={handleContextMenu}
            disabled={isLast}
            aria-label={`Move ${cue.title} down`}
            className="no-touch-callout select-none touch-manipulation min-h-[44px] rounded bg-black/30 active:bg-black/50 disabled:opacity-30 flex items-center justify-center text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(cue)}
            onContextMenu={handleContextMenu}
            aria-label={`Edit ${cue.title}`}
            className="no-touch-callout select-none touch-manipulation min-h-[44px] rounded bg-black/30 active:bg-black/50 flex items-center justify-center text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(cue)}
            onContextMenu={handleContextMenu}
            aria-label={`Delete ${cue.title}`}
            className="no-touch-callout select-none touch-manipulation min-h-[44px] rounded bg-black/40 active:bg-red-950/90 flex items-center justify-center text-red-100 focus-visible:outline-2 focus-visible:outline-white"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // LIVE MODE: Zero long-press timers — instant trigger on pointerdown
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        onTrigger(cue.id);
      }}
      onContextMenu={handleContextMenu}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTrigger(cue.id);
        }
      }}
      className={`no-touch-callout select-none touch-manipulation group relative w-full min-h-[86px] sm:min-h-[92px] px-3 py-2.5 text-left flex flex-col justify-between overflow-hidden border-b-2 border-[#0a0c10] transition-transform duration-100 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white ${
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
      <span className="relative z-10 flex items-start justify-between gap-2 w-full select-none">
        <span className="font-bold text-[15px] sm:text-base leading-snug tracking-[0.005em] line-clamp-2 pad-text-shadow select-none">
          {cue.title}
        </span>

        {isQueuedNext && !isActive && (
          <span
            aria-label="Queued next track"
            className="shrink-0 mt-0.5 px-1.5 py-0.5 rounded bg-black/45 border border-white/35 text-[10px] font-bold tracking-wider text-white whitespace-nowrap leading-none select-none"
          >
            NEXT ↓
          </span>
        )}
      </span>

      {/* Bottom Metadata Row: Status (bottom-left) + Elapsed/Total (bottom-right) */}
      <span className="relative z-10 flex items-baseline justify-between gap-2 pt-2 w-full select-none">
        <span
          className={`text-xs font-semibold tracking-wide pad-text-shadow select-none ${
            isActive
              ? 'text-white'
              : cue.played
                ? 'text-white/65'
                : 'text-white/85'
          }`}
        >
          {statusLabel}
        </span>

        <span className="font-mono-tabular text-xs font-semibold text-white/95 pad-text-shadow whitespace-nowrap shrink-0 select-none">
          {formatPadDuration(elapsed)} / {formatPadDuration(total)}
        </span>
      </span>
    </button>
  );
};

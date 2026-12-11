import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Trash2 } from 'lucide-react';
import {
  ColumnTheme,
  CuePad,
  PadStyle,
  VoiceSnapshot,
  getCuePlaybackParams,
} from '../types/show';
import { formatPadDuration, formatPadRemaining } from '../utils/timeFormat';

interface CuePadButtonProps {
  cue: CuePad;
  theme: ColumnTheme;
  padStyle: PadStyle;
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
  padStyle,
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
  const liveTapRef = useRef<{
    startX: number;
    startY: number;
    pointerId: number;
    moved: boolean;
  } | null>(null);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerOriginRef.current = null;
  };

  // Guarantee no lingering timers or pointer tracking state across mode switches or unmounts
  useEffect(() => {
    if (!editMode) {
      clearLongPress();
    } else {
      liveTapRef.current = null;
    }
    return () => {
      clearLongPress();
      liveTapRef.current = null;
    };
  }, [editMode]);

  const playbackParams = getCuePlaybackParams(cue);
  const isPlaying = voice?.state === 'playing';
  const isPaused = voice?.state === 'paused';
  const isFading = voice?.state === 'fading';
  const isActive = Boolean(voice);
  const isDarkStyle = padStyle === 'dark';

  const elapsed = voice ? voice.elapsed : 0;
  const total = voice ? voice.duration : playbackParams.trimmedDuration;
  const remaining = Math.max(0, total - elapsed);
  const progress = voice ? voice.progress : 0;

  const isTrimmed =
    playbackParams.startTime > 0.005 ||
    (cue.duration > 0 && cue.duration - playbackParams.endTime > 0.005);
  const volumePercent = Math.round(playbackParams.volume * 100);
  const hasCustomVolume = volumePercent !== 100;

  const activeBadgeLabel = isFading ? 'FADING' : isPaused ? 'PAUSED' : 'ON AIR';

  const backgroundColor = isDarkStyle
    ? isActive
      ? '#1b202d'
      : cue.played
        ? '#12151d'
        : '#181c26'
    : isActive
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
        className={`no-touch-callout relative flex flex-col justify-between p-2.5 text-white select-none touch-pan-y overflow-hidden ${
          isDarkStyle
            ? 'rounded-xl border border-white/10'
            : 'border-b-2 border-[#0a0c10]'
        }`}
        style={{ backgroundColor }}
      >
        {isDarkStyle && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1"
            style={{ backgroundColor: theme.accent }}
          />
        )}

        <div className={`flex items-start justify-between gap-2 mb-2 select-none ${isDarkStyle ? 'pl-1.5' : ''}`}>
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
        <div className={`grid grid-cols-4 gap-1.5 pt-1 border-t border-black/25 ${isDarkStyle ? 'pl-1.5' : ''}`}>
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

  // Compute luminous active box-shadow for rapid stage visibility
  let padBoxShadow: string | undefined;
  if (isActive) {
    padBoxShadow = isDarkStyle
      ? `inset 0 0 0 2px ${theme.accent}, inset 0 0 24px ${theme.tintBg}, 0 0 18px ${theme.glow}`
      : `inset 0 0 0 2.5px #ffffff, inset 0 0 22px rgba(255, 255, 255, 0.28), 0 0 16px ${theme.glow}`;
  } else if (isQueuedNext) {
    padBoxShadow = isDarkStyle
      ? `inset 0 0 0 1.5px ${theme.accent}`
      : 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.72)';
  } else if (isDarkStyle) {
    padBoxShadow = 'inset 0 1px 0 rgba(255, 255, 255, 0.06)';
  }

  // LIVE MODE: Movement-threshold tap detection (prevents accidental triggers during vertical scroll)
  const handleLivePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    liveTapRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      moved: false,
    };
  };

  const handleLivePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const tap = liveTapRef.current;
    if (!tap || tap.pointerId !== e.pointerId || tap.moved) return;
    if (Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY) > MOVE_CANCEL_PX) {
      tap.moved = true;
    }
  };

  const handleLivePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const tap = liveTapRef.current;
    if (!tap || tap.pointerId !== e.pointerId) return;
    const moved =
      tap.moved ||
      Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY) > MOVE_CANCEL_PX;
    liveTapRef.current = null;
    if (!moved) {
      onTrigger(cue.id);
    }
  };

  const handleLivePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (liveTapRef.current?.pointerId === e.pointerId) {
      liveTapRef.current = null;
    }
  };

  return (
    <button
      type="button"
      onPointerDown={handleLivePointerDown}
      onPointerMove={handleLivePointerMove}
      onPointerUp={handleLivePointerUp}
      onPointerCancel={handleLivePointerCancel}
      onContextMenu={handleContextMenu}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTrigger(cue.id);
        }
      }}
      className={`no-touch-callout select-none touch-pan-y group relative w-full min-h-[86px] sm:min-h-[92px] px-3 py-2.5 text-left flex flex-col justify-between overflow-hidden transition-transform duration-100 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white ${
        isDarkStyle
          ? 'rounded-xl border border-white/10'
          : 'border-b-2 border-[#0a0c10]'
      } ${
        isActive ? 'z-10' : ''
      } ${cue.played && !isActive ? 'text-white/75' : 'text-white'}`}
      style={{
        backgroundColor,
        boxShadow: padBoxShadow,
      }}
    >
      {/* Left Accent Stripe in Dark Pad Style */}
      {isDarkStyle && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-1 transition-opacity ${
            cue.played && !isActive ? 'opacity-45' : 'opacity-100'
          }`}
          style={{ backgroundColor: theme.accent }}
        />
      )}

      {/* Subtle Top Bevel Highlight */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-px ${
          isDarkStyle ? 'bg-white/10' : 'bg-white/18'
        }`}
      />

      {/* Ambient Tint in Dark Pad Mode When Active */}
      {isActive && isDarkStyle && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: theme.tintBg }}
        />
      )}

      {/* Real-Time Left-to-Right Progress Sweep (compositor-only transform) */}
      {isActive && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 origin-left will-change-transform"
            style={{
              backgroundColor: isDarkStyle
                ? theme.progressFill
                : 'rgba(255, 255, 255, 0.22)',
              transform: `scaleX(${progress})`,
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 origin-left will-change-transform"
            style={{
              backgroundColor: isDarkStyle ? theme.accent : '#ffffff',
              boxShadow: isDarkStyle
                ? `0 0 12px ${theme.glow}`
                : '0 0 12px rgba(255, 255, 255, 0.9)',
              transform: `scaleX(${progress})`,
            }}
          />
        </>
      )}

      {/* Top Row: Track Title (Bold, Top-Left) + Queued NEXT Badge */}
      <span
        className={`relative z-10 flex items-start justify-between gap-2 w-full select-none ${
          isDarkStyle ? 'pl-1.5' : ''
        }`}
      >
        <span className="font-bold text-[15px] sm:text-base leading-snug tracking-[0.005em] line-clamp-2 pad-text-shadow select-none">
          {cue.title}
        </span>

        {isQueuedNext && !isActive && (
          <span
            aria-label="Queued next track"
            className="shrink-0 mt-0.5 px-1.5 py-0.5 rounded bg-black/50 border border-white/45 text-[10px] font-bold tracking-wider text-white whitespace-nowrap leading-none select-none"
          >
            NEXT ↓
          </span>
        )}
      </span>

      {/* Bottom Metadata Row: Clean Telemetry (Active Indicator or Played Checkmark + Duration / Countdown) */}
      <span
        className={`relative z-10 flex items-center justify-between gap-2 pt-2 w-full select-none ${
          isDarkStyle ? 'pl-1.5' : ''
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0 select-none">
          {isActive ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider leading-none select-none shadow-sm ${
                isPaused
                  ? 'bg-amber-300 text-zinc-950'
                  : isFading
                    ? 'bg-white/90 text-zinc-950'
                    : 'bg-white text-zinc-950'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${
                  isPlaying
                    ? 'bg-emerald-600 animate-pulse'
                    : isFading
                      ? 'bg-amber-600 animate-pulse'
                      : 'bg-zinc-900'
                }`}
              />
              <span>{activeBadgeLabel}</span>
            </span>
          ) : cue.played ? (
            <span
              aria-label="Played this session"
              title="Played this session"
              className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-black/30 border border-white/25 text-white/85 select-none"
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          ) : null}
        </span>

        <span
          className={`font-mono-tabular whitespace-nowrap shrink-0 select-none ${
            isActive
              ? 'text-sm font-bold text-white pad-text-shadow'
              : 'text-xs font-semibold text-white/85 pad-text-shadow'
          }`}
        >
          {isActive ? formatPadRemaining(remaining) : formatPadDuration(total)}
        </span>
      </span>
    </button>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Lock,
  OctagonX,
  Pause,
  Play,
  Settings,
  SlidersHorizontal,
  TrendingDown,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlaybackMode, PlaybackSnapshot } from '../types/show';
import { formatMasterElapsed, formatWallClock } from '../utils/timeFormat';

interface MasterTransportBarProps {
  showName: string;
  snapshot: PlaybackSnapshot;
  primaryCueTitle: string | null;
  primaryCueColumn: string | null;
  primaryCueColor?: string | null;
  playbackMode: PlaybackMode;
  masterVolume: number;
  editMode: boolean;
  onStopAll: () => void;
  onFadeOutAll: () => void;
  onTogglePauseResume: () => void;
  onChangePlaybackMode: (mode: PlaybackMode) => void;
  onChangeMasterVolume: (volume: number) => void;
  onToggleEditMode: () => void;
  onEditHoldHint?: () => void;
  onOpenSettings: () => void;
}

const EDIT_HOLD_MS = 1000;

export const MasterTransportBar: React.FC<MasterTransportBarProps> = ({
  showName,
  snapshot,
  primaryCueTitle,
  primaryCueColumn,
  primaryCueColor,
  playbackMode,
  masterVolume,
  editMode,
  onStopAll,
  onFadeOutAll,
  onTogglePauseResume,
  onChangePlaybackMode,
  onChangeMasterVolume,
  onToggleEditMode,
  onEditHoldHint,
  onOpenSettings,
}) => {
  const [wallClock, setWallClock] = useState<string>(() => formatWallClock(new Date()));
  const [previousVolume, setPreviousVolume] = useState<number>(0.9);
  const [isHoldingEdit, setIsHoldingEdit] = useState(false);

  const editHoldTimerRef = useRef<number | null>(null);
  const editHoldPointerIdRef = useRef<number | null>(null);
  const editHoldCompletedRef = useRef(false);

  useEffect(() => {
    const tick = () => setWallClock(formatWallClock(new Date()));
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, []);

  const hasActive = snapshot.activeCount > 0;
  const isAllPaused = hasActive && snapshot.playingCount === 0 && snapshot.fadingCount === 0;
  const isFading = snapshot.fadingCount > 0;
  const isMuted = masterVolume <= 0.001;
  const requiresHoldForEdit = hasActive && !editMode;

  const cancelEditHold = () => {
    if (editHoldTimerRef.current !== null) {
      window.clearTimeout(editHoldTimerRef.current);
      editHoldTimerRef.current = null;
    }
    editHoldPointerIdRef.current = null;
    setIsHoldingEdit(false);
  };

  useEffect(() => {
    if (!requiresHoldForEdit) {
      cancelEditHold();
    }
    return () => {
      cancelEditHold();
    };
  }, [requiresHoldForEdit]);

  const handleMuteToggle = () => {
    if (isMuted) {
      onChangeMasterVolume(previousVolume > 0.05 ? previousVolume : 0.85);
    } else {
      setPreviousVolume(masterVolume);
      onChangeMasterVolume(0);
    }
  };

  const handleEditPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!requiresHoldForEdit) return;
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    cancelEditHold();
    editHoldCompletedRef.current = false;
    editHoldPointerIdRef.current = e.pointerId;
    setIsHoldingEdit(true);

    editHoldTimerRef.current = window.setTimeout(() => {
      editHoldTimerRef.current = null;
      editHoldPointerIdRef.current = null;
      editHoldCompletedRef.current = true;
      setIsHoldingEdit(false);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(20);
        } catch {
          // Ignore vibration restrictions
        }
      }
      onToggleEditMode();
    }, EDIT_HOLD_MS);
  };

  const handleEditPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!requiresHoldForEdit) return;
    if (editHoldPointerIdRef.current !== e.pointerId) return;
    const completed = editHoldCompletedRef.current;
    cancelEditHold();
    if (!completed) {
      onEditHoldHint?.();
    }
  };

  const handleEditPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (editHoldPointerIdRef.current === e.pointerId) {
      cancelEditHold();
    }
  };

  const handleEditClick = () => {
    if (requiresHoldForEdit) {
      // Blocked while audio is playing — requires 1-second hold
      return;
    }
    onToggleEditMode();
  };

  return (
    <header className="shrink-0 bg-[#090A0F] border-b border-white/10 select-none z-20">
      {/* Top Studio Status Strip: Show Title, Centered Digital Clock, Live State */}
      <div className="relative flex items-center justify-between px-3.5 sm:px-4 h-7 bg-[#090A0F] border-b border-white/[0.06]">
        <span className="text-[11px] font-semibold tracking-wide text-zinc-400 truncate max-w-[32%]">
          {showName}
        </span>

        <div
          aria-label="Live wall clock"
          className="absolute left-1/2 -translate-x-1/2 font-mono-tabular text-sm sm:text-[15px] font-semibold tracking-[0.14em] text-zinc-100 led-clock-text leading-none"
        >
          {wallClock}
        </div>

        <span
          className={`text-[11px] font-mono-tabular whitespace-nowrap shrink-0 ${
            editMode
              ? 'text-amber-400 font-semibold'
              : hasActive
                ? 'text-emerald-400 font-semibold'
                : 'text-zinc-500'
          }`}
        >
          {snapshot.activeCount > 0
            ? `${snapshot.activeCount} active`
            : editMode
              ? 'Edit Mode'
              : 'Standby'}
        </span>
      </div>

      {/* Compact Studio Transport Strip */}
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 px-3 py-2 bg-[#11131A]">
        {/* Left: Recessed Active Cue + Digital Elapsed Readout */}
        <div
          className="flex flex-col justify-center bg-[#090A0F] border border-white/10 rounded-xl px-3.5 py-1.5 min-w-[208px] sm:min-w-[248px] max-w-[310px] shrink-0"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)' }}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium leading-none mb-1 min-w-0">
            {primaryCueTitle ? (
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                {primaryCueColor && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: primaryCueColor }}
                  />
                )}
                {primaryCueColumn && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 shrink-0">
                    {primaryCueColumn}
                  </span>
                )}
                {primaryCueColumn && (
                  <span aria-hidden="true" className="text-zinc-600 shrink-0">
                    ·
                  </span>
                )}
                <span className="truncate font-semibold text-zinc-100">
                  {primaryCueTitle}
                </span>
              </span>
            ) : (
              <span className="truncate text-zinc-500">No active cue</span>
            )}
            <span className="text-[10px] uppercase tracking-wider text-zinc-500 shrink-0">
              {isAllPaused ? 'Paused' : isFading ? 'Fading' : 'Elapsed'}
            </span>
          </div>
          <div
            aria-live="off"
            className={`font-mono-tabular text-xl sm:text-[23px] font-bold tracking-[0.04em] leading-none ${
              isAllPaused
                ? 'text-amber-300/80'
                : hasActive
                  ? 'text-[#fb6a2c] led-timer-text'
                  : 'text-zinc-500'
            }`}
          >
            {formatMasterElapsed(snapshot.primaryElapsed)}
          </div>
        </div>

        {/* Center: Primary Transport Controls & Single/Multi Pill Switch */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Prominent Crimson STOP ALL Button */}
          <button
            type="button"
            onClick={onStopAll}
            disabled={!hasActive}
            className={`min-h-[48px] px-4 rounded-full border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-all duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
              hasActive
                ? 'bg-red-600 border-red-400/60 text-white shadow-[0_0_22px_rgba(239,68,68,0.45)]'
                : 'bg-[#181B24] border-white/10 text-zinc-400 opacity-65'
            }`}
            style={{
              boxShadow: hasActive
                ? 'inset 0 1px 0 rgba(255,255,255,0.22), 0 0 22px rgba(239,68,68,0.45)'
                : 'inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            <OctagonX className="w-4 h-4 shrink-0" />
            <span className="tracking-wide uppercase">Stop All</span>
          </button>

          {/* FADE OUT ALL */}
          <button
            type="button"
            onClick={onFadeOutAll}
            disabled={!hasActive}
            className={`min-h-[48px] px-3.5 rounded-full border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-all duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              isFading
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                : hasActive
                  ? 'bg-[#181B24] border-white/15 text-zinc-100'
                  : 'bg-[#181B24] border-white/10 text-zinc-500 opacity-65'
            }`}
            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}
          >
            <TrendingDown className="w-4 h-4 shrink-0" />
            <span>Fade Out</span>
          </button>

          {/* PAUSE / RESUME */}
          <button
            type="button"
            onClick={onTogglePauseResume}
            disabled={!hasActive}
            className={`min-h-[48px] min-w-[106px] px-3.5 rounded-full border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-all duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
              isAllPaused
                ? 'bg-emerald-600 border-emerald-300/60 text-white shadow-[0_0_16px_rgba(16,185,129,0.35)]'
                : hasActive
                  ? 'bg-[#181B24] border-white/15 text-zinc-100'
                  : 'bg-[#181B24] border-white/10 text-zinc-500 opacity-65'
            }`}
            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}
          >
            {isAllPaused ? (
              <>
                <Play className="w-4 h-4 shrink-0 fill-current" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="w-4 h-4 shrink-0" />
                <span>Pause</span>
              </>
            )}
          </button>

          {/* High-Contrast Pill Toggle: SINGLE / MULTI */}
          <div
            role="group"
            aria-label="Playback mode"
            className="flex items-center bg-[#090A0F] border border-white/10 rounded-full p-1 min-h-[48px] shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangePlaybackMode('single')}
              aria-pressed={playbackMode === 'single'}
              className={`min-h-[38px] px-3.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 touch-manipulation transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                playbackMode === 'single'
                  ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                  : 'text-zinc-400'
              }`}
            >
              Single
            </button>
            <button
              type="button"
              onClick={() => onChangePlaybackMode('multi')}
              aria-pressed={playbackMode === 'multi'}
              className={`min-h-[38px] px-3.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 touch-manipulation transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                playbackMode === 'multi'
                  ? 'bg-cyan-400 text-zinc-950 shadow-sm'
                  : 'text-zinc-400'
              }`}
            >
              Multi
            </button>
          </div>
        </div>

        {/* Right: Master Volume, Hold-Guarded Edit Mode, Settings Gear */}
        <div className="flex items-center gap-2 ml-auto shrink-0">
          {/* Master Volume Fader */}
          <div className="flex items-center gap-1.5 bg-[#090A0F] border border-white/10 rounded-full pr-3.5 pl-1 min-h-[48px]">
            <button
              type="button"
              onClick={handleMuteToggle}
              aria-label={isMuted ? 'Unmute master volume' : 'Mute master volume'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-300 rounded-full active:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-zinc-200" />
              )}
            </button>
            <input
              type="range"
              aria-label="Master Volume"
              min={0}
              max={1}
              step={0.01}
              value={masterVolume}
              onChange={(e) => onChangeMasterVolume(parseFloat(e.target.value))}
              className="broadcast-fader w-20 sm:w-24 h-10"
            />
            <span className="font-mono-tabular text-xs font-semibold text-zinc-300 w-9 text-right">
              {Math.round(masterVolume * 100)}%
            </span>
          </div>

          {/* Edit Mode Toggle (Requires 1s Hold While Audio Is Playing) */}
          <button
            type="button"
            onClick={handleEditClick}
            onPointerDown={handleEditPointerDown}
            onPointerUp={handleEditPointerUp}
            onPointerCancel={handleEditPointerCancel}
            onPointerLeave={handleEditPointerCancel}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            aria-pressed={editMode}
            title={
              requiresHoldForEdit
                ? 'Hold for 1 second to enter Edit Mode while audio is playing'
                : editMode
                  ? 'Exit Edit Mode'
                  : 'Enter Edit Mode'
            }
            className={`no-touch-callout select-none relative overflow-hidden min-h-[48px] px-4 rounded-full border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-all duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              editMode
                ? 'bg-amber-400 border-amber-200/80 text-zinc-950 shadow-[0_0_18px_rgba(245,158,11,0.38)]'
                : requiresHoldForEdit
                  ? 'bg-[#181B24] border-amber-500/35 text-zinc-200'
                  : 'bg-[#181B24] border-white/10 text-zinc-100'
            }`}
            style={{
              boxShadow: editMode
                ? 'inset 0 1px 0 rgba(255,255,255,0.45), 0 0 18px rgba(245,158,11,0.35)'
                : 'inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            {/* 1-Second Hold Progress Fill Sweep */}
            {requiresHoldForEdit && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-amber-400/35 origin-left"
                style={{
                  transform: isHoldingEdit ? 'scaleX(1)' : 'scaleX(0)',
                  transition: isHoldingEdit
                    ? `transform ${EDIT_HOLD_MS}ms linear`
                    : 'transform 120ms ease-out',
                }}
              />
            )}

            <span className="relative z-10 flex items-center gap-1.5 select-none">
              {editMode ? (
                <>
                  <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
                  <span>Done Editing</span>
                </>
              ) : requiresHoldForEdit ? (
                <>
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span>{isHoldingEdit ? 'Hold 1s…' : 'Edit Mode'}</span>
                </>
              ) : (
                <>
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                  <span>Edit Mode</span>
                </>
              )}
            </span>
          </button>

          {/* Settings Gear Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Show settings, pad style, and backup"
            title="Show Settings"
            className="min-w-[48px] min-h-[48px] px-3 rounded-full bg-[#181B24] border border-white/10 text-zinc-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}
          >
            <Settings className="w-5 h-5 text-zinc-300 shrink-0" />
          </button>
        </div>
      </div>
    </header>
  );
};

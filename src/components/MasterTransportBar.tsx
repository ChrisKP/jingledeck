import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  OctagonX,
  Pause,
  Play,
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
  playbackMode: PlaybackMode;
  masterVolume: number;
  editMode: boolean;
  onStopAll: () => void;
  onFadeOutAll: () => void;
  onTogglePauseResume: () => void;
  onChangePlaybackMode: (mode: PlaybackMode) => void;
  onChangeMasterVolume: (volume: number) => void;
  onToggleEditMode: () => void;
  onOpenSettings: () => void;
}

export const MasterTransportBar: React.FC<MasterTransportBarProps> = ({
  showName,
  snapshot,
  primaryCueTitle,
  playbackMode,
  masterVolume,
  editMode,
  onStopAll,
  onFadeOutAll,
  onTogglePauseResume,
  onChangePlaybackMode,
  onChangeMasterVolume,
  onToggleEditMode,
  onOpenSettings,
}) => {
  const [wallClock, setWallClock] = useState<string>(() => formatWallClock(new Date()));
  const [previousVolume, setPreviousVolume] = useState<number>(0.9);

  useEffect(() => {
    const tick = () => setWallClock(formatWallClock(new Date()));
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, []);

  const hasActive = snapshot.activeCount > 0;
  const isAllPaused = hasActive && snapshot.playingCount === 0 && snapshot.fadingCount === 0;
  const isFading = snapshot.fadingCount > 0;
  const isMuted = masterVolume <= 0.001;

  const handleMuteToggle = () => {
    if (isMuted) {
      onChangeMasterVolume(previousVolume > 0.05 ? previousVolume : 0.85);
    } else {
      setPreviousVolume(masterVolume);
      onChangeMasterVolume(0);
    }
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
        {/* Left: Recessed Digital Elapsed Readout */}
        <div
          className="flex flex-col justify-center bg-[#090A0F] border border-white/10 rounded-xl px-3.5 py-1.5 min-w-[186px] sm:min-w-[206px] shrink-0"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)' }}
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-zinc-400 leading-none mb-1">
            <span className="truncate max-w-[136px] text-zinc-300">
              {primaryCueTitle ?? 'No active cue'}
            </span>
            <span className="uppercase tracking-wider text-zinc-500 shrink-0">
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

        {/* Right: Master Volume, Edit Mode Pill, Export / Import Pill */}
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

          {/* Edit Mode Pill Toggle */}
          <button
            type="button"
            onClick={onToggleEditMode}
            aria-pressed={editMode}
            className={`min-h-[48px] px-4 rounded-full border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-all duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              editMode
                ? 'bg-amber-400 border-amber-200/80 text-zinc-950 shadow-[0_0_18px_rgba(245,158,11,0.38)]'
                : 'bg-[#181B24] border-white/10 text-zinc-100'
            }`}
            style={{
              boxShadow: editMode
                ? 'inset 0 1px 0 rgba(255,255,255,0.45), 0 0 18px rgba(245,158,11,0.35)'
                : 'inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            {editMode ? (
              <>
                <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
                <span>Done Editing</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Edit Mode</span>
              </>
            )}
          </button>

          {/* Export / Import & Show Settings Pill */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Export, import, and show settings"
            className="min-h-[48px] px-3.5 rounded-full bg-[#181B24] border border-white/10 text-zinc-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}
          >
            <ArrowLeftRight className="w-4 h-4 text-zinc-400 shrink-0" />
            <span className="hidden sm:inline">Export / Import</span>
          </button>
        </div>
      </div>
    </header>
  );
};

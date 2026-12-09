import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  OctagonX,
  Pause,
  Play,
  SlidersHorizontal,
  Settings,
  TrendingDown,
  Volume2,
  VolumeX,
  Check,
} from 'lucide-react';
import { PlaybackMode, PlaybackSnapshot } from '../types/show';
import { formatMasterElapsed, formatWallClock } from '../utils/timeFormat';

interface MasterTransportBarProps {
  showName: string;
  snapshot: PlaybackSnapshot;
  primaryCueTitle: string | null;
  playbackMode: PlaybackMode;
  autoNext: boolean;
  masterVolume: number;
  editMode: boolean;
  onStopAll: () => void;
  onFadeOutAll: () => void;
  onTogglePauseResume: () => void;
  onChangePlaybackMode: (mode: PlaybackMode) => void;
  onToggleAutoNext: () => void;
  onChangeMasterVolume: (volume: number) => void;
  onToggleEditMode: () => void;
  onOpenSettings: () => void;
}

export const MasterTransportBar: React.FC<MasterTransportBarProps> = ({
  showName,
  snapshot,
  primaryCueTitle,
  playbackMode,
  autoNext,
  masterVolume,
  editMode,
  onStopAll,
  onFadeOutAll,
  onTogglePauseResume,
  onChangePlaybackMode,
  onToggleAutoNext,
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
    <header className="shrink-0 bg-[#151821] border-b border-black/90 select-none z-20">
      {/* Top Bezel: Centered Live Digital Wall Clock */}
      <div className="relative flex items-center justify-between px-3 sm:px-4 h-7 bg-[#0d1016] border-b border-white/[0.06]">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 truncate max-w-[30%]">
          {showName}
        </span>

        <div
          aria-label="Live wall clock"
          className="absolute left-1/2 -translate-x-1/2 font-led text-base sm:text-lg font-bold tracking-[0.14em] text-zinc-100 led-clock-text leading-none"
        >
          {wallClock}
        </div>

        <span className="text-[11px] font-mono-tabular text-zinc-500 whitespace-nowrap shrink-0">
          {snapshot.activeCount > 0
            ? `${snapshot.activeCount} active`
            : editMode
              ? 'Edit Mode'
              : 'Standby'}
        </span>
      </div>

      {/* Main Broadcast Transport Deck */}
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 px-3 py-2 bg-gradient-to-b from-[#202431] to-[#171a24]">
        {/* Left: Digital Elapsed Timer Window */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex flex-col justify-center bg-[#06070a] border border-zinc-700/70 shadow-inner rounded-md px-3 py-1.5 min-w-[186px] sm:min-w-[208px]">
            <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-zinc-400 leading-none mb-0.5">
              <span className="truncate max-w-[140px]">
                {primaryCueTitle ?? 'No active cue'}
              </span>
              <span className="text-zinc-500 shrink-0">
                {isAllPaused ? 'Paused' : isFading ? 'Fading' : 'Elapsed'}
              </span>
            </div>
            <div
              aria-live="off"
              className={`font-led text-2xl sm:text-[26px] font-bold tracking-[0.06em] leading-none ${
                isAllPaused
                  ? 'text-amber-300/80'
                  : hasActive
                    ? 'text-[#ff5d1f] led-timer-text'
                    : 'text-[#e8531b]/75 led-timer-text'
              }`}
            >
              {formatMasterElapsed(snapshot.primaryElapsed)}
            </div>
          </div>
        </div>

        {/* Center: Primary Hardware Transport Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* STOP ALL */}
          <button
            type="button"
            onClick={onStopAll}
            disabled={!hasActive}
            className={`min-h-[48px] px-3.5 rounded-md border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              hasActive
                ? 'bg-[#b91c1c] border-red-400/50 text-white shadow-sm'
                : 'bg-[#252a38] border-white/10 text-zinc-400 opacity-70'
            }`}
          >
            <OctagonX className="w-5 h-5 shrink-0" />
            <span>Stop All</span>
          </button>

          {/* FADE OUT ALL */}
          <button
            type="button"
            onClick={onFadeOutAll}
            disabled={!hasActive}
            className={`min-h-[48px] px-3.5 rounded-md border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              isFading
                ? 'bg-amber-600 border-amber-300/60 text-white'
                : hasActive
                  ? 'bg-[#2a2f3e] border-amber-500/40 text-amber-200'
                  : 'bg-[#252a38] border-white/10 text-zinc-400 opacity-70'
            }`}
          >
            <TrendingDown className="w-5 h-5 shrink-0" />
            <span>Fade Out All</span>
          </button>

          {/* PAUSE / RESUME */}
          <button
            type="button"
            onClick={onTogglePauseResume}
            disabled={!hasActive}
            className={`min-h-[48px] min-w-[116px] px-3.5 rounded-md border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              isAllPaused
                ? 'bg-emerald-600 border-emerald-300/60 text-white'
                : hasActive
                  ? 'bg-[#2a2f3e] border-white/20 text-zinc-100'
                  : 'bg-[#252a38] border-white/10 text-zinc-400 opacity-70'
            }`}
          >
            {isAllPaused ? (
              <>
                <Play className="w-5 h-5 shrink-0 fill-current" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="w-5 h-5 shrink-0" />
                <span>Pause</span>
              </>
            )}
          </button>

          {/* SINGLE vs. MULTI Segmented Switch */}
          <div
            role="group"
            aria-label="Playback mode"
            className="flex items-center bg-[#0e1118] border border-white/10 rounded-md p-1 min-h-[48px] shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangePlaybackMode('single')}
              aria-pressed={playbackMode === 'single'}
              className={`min-h-[38px] px-3 rounded text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                playbackMode === 'single'
                  ? 'bg-[#d95611] text-white shadow-sm'
                  : 'text-zinc-400'
              }`}
            >
              Single
            </button>
            <button
              type="button"
              onClick={() => onChangePlaybackMode('multi')}
              aria-pressed={playbackMode === 'multi'}
              className={`min-h-[38px] px-3 rounded text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                playbackMode === 'multi'
                  ? 'bg-[#0284c7] text-white shadow-sm'
                  : 'text-zinc-400'
              }`}
            >
              Multi
            </button>
          </div>

          {/* AUTO-NEXT Global Toggle */}
          <button
            type="button"
            onClick={onToggleAutoNext}
            aria-pressed={autoNext}
            className={`min-h-[48px] px-3.5 rounded-md border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              autoNext
                ? 'bg-emerald-600 border-emerald-300/60 text-white shadow-sm'
                : 'bg-[#252a38] border-white/10 text-zinc-300'
            }`}
          >
            <ArrowDownToLine className="w-4 h-4 shrink-0" />
            <span>Auto-Next: {autoNext ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Right: Master Volume, Edit Mode Toggle & Settings */}
        <div className="flex items-center gap-2 ml-auto shrink-0">
          {/* Master Volume Fader */}
          <div className="flex items-center gap-1.5 bg-[#11141c] border border-white/10 rounded-md pr-3 pl-1 min-h-[48px]">
            <button
              type="button"
              onClick={handleMuteToggle}
              aria-label={isMuted ? 'Unmute master volume' : 'Mute master volume'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-200 rounded active:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {isMuted ? (
                <VolumeX className="w-5 h-5 text-red-400" />
              ) : (
                <Volume2 className="w-5 h-5 text-zinc-200" />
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
              className="broadcast-fader w-24 sm:w-28 h-10"
            />
            <span className="font-mono-tabular text-xs font-semibold text-zinc-300 w-9 text-right">
              {Math.round(masterVolume * 100)}%
            </span>
          </div>

          {/* Edit Mode Toggle */}
          <button
            type="button"
            onClick={onToggleEditMode}
            aria-pressed={editMode}
            className={`min-h-[48px] px-3.5 rounded-md border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              editMode
                ? 'bg-amber-500 border-amber-300 text-zinc-950 shadow-sm'
                : 'bg-[#262b3a] border-white/15 text-zinc-100'
            }`}
          >
            {editMode ? (
              <>
                <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
                <span>Done</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Edit Mode</span>
              </>
            )}
          </button>

          {/* Settings & Show Backup */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Show settings and backup"
            className="min-w-[48px] min-h-[48px] rounded-md bg-[#262b3a] border border-white/15 text-zinc-200 flex items-center justify-center transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

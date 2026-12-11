import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  RotateCcw,
  Scissors,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import {
  CuePad,
  MIN_TRIM_GAP_SECONDS,
  getCuePlaybackParams,
} from '../types/show';
import { formatPreciseDuration } from '../utils/timeFormat';

interface CueSettingsModalProps {
  cue: CuePad;
  onSave: (
    cueId: string,
    updates: { volume: number; startTime: number; endTime: number }
  ) => void;
  onClose: () => void;
}

const WAVEFORM_BAR_COUNT = 220;
const STEP_SECONDS = 0.05;

function roundMs(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function extractWaveformPeaks(buffer: AudioBuffer, barCount: number): Float32Array {
  const peaks = new Float32Array(barCount);
  const channels = buffer.numberOfChannels;
  const totalSamples = buffer.length;
  if (totalSamples === 0 || channels === 0) return peaks;

  const channelData: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    channelData.push(buffer.getChannelData(c));
  }

  const samplesPerBar = totalSamples / barCount;
  let globalMax = 0;

  for (let i = 0; i < barCount; i++) {
    const startIdx = Math.floor(i * samplesPerBar);
    const endIdx = Math.min(totalSamples, Math.max(startIdx + 1, Math.floor((i + 1) * samplesPerBar)));
    const stride = Math.max(1, Math.floor((endIdx - startIdx) / 128));
    let peak = 0;

    for (let s = startIdx; s < endIdx; s += stride) {
      let sumAbs = 0;
      for (let c = 0; c < channels; c++) {
        sumAbs += Math.abs(channelData[c][s]);
      }
      const avg = sumAbs / channels;
      if (avg > peak) peak = avg;
    }

    peaks[i] = peak;
    if (peak > globalMax) globalMax = peak;
  }

  // Normalize softly so quiet tracks still have visible waveform detail
  if (globalMax > 0.001) {
    const scale = 1 / Math.max(globalMax, 0.25);
    for (let i = 0; i < barCount; i++) {
      peaks[i] = Math.min(1, peaks[i] * scale);
    }
  }

  return peaks;
}

export const CueSettingsModal: React.FC<CueSettingsModalProps> = ({
  cue,
  onSave,
  onClose,
}) => {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(
    () => audioEngine.getCachedBuffer(cue.id) ?? null
  );
  const [loadingBuffer, setLoadingBuffer] = useState<boolean>(!buffer);

  const totalDuration = useMemo(() => {
    if (buffer && buffer.duration > 0) return buffer.duration;
    return Math.max(0, cue.duration);
  }, [buffer, cue.duration]);

  const initialParams = useMemo(
    () => getCuePlaybackParams(cue, buffer?.duration),
    [cue, buffer]
  );

  const [volume, setVolume] = useState<number>(initialParams.volume);
  const [startTime, setStartTime] = useState<number>(roundMs(initialParams.startTime));
  const [endTime, setEndTime] = useState<number>(roundMs(initialParams.endTime));
  const [startInput, setStartInput] = useState<string>(initialParams.startTime.toFixed(3));
  const [endInput, setEndInput] = useState<string>(initialParams.endTime.toFixed(3));
  const [isPreviewing, setIsPreviewing] = useState<boolean>(false);
  const [previewPos, setPreviewPos] = useState<number | null>(null);
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const waveformContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const el = waveformContainerRef.current;
    if (!el) return;
    setContainerWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setContainerWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Ensure AudioBuffer is decoded for waveform & preview
  useEffect(() => {
    let cancelled = false;
    if (buffer) {
      setLoadingBuffer(false);
      return;
    }
    setLoadingBuffer(true);
    void audioEngine.preloadCue(cue.id).then((decoded) => {
      if (cancelled) return;
      if (decoded) {
        setBuffer(decoded);
        const params = getCuePlaybackParams(cue, decoded.duration);
        setStartTime(roundMs(params.startTime));
        setEndTime(roundMs(params.endTime));
        setStartInput(params.startTime.toFixed(3));
        setEndInput(params.endTime.toFixed(3));
      }
      setLoadingBuffer(false);
    });

    return () => {
      cancelled = true;
    };
  }, [buffer, cue]);

  // Stop preview on unmount
  useEffect(() => {
    return () => {
      audioEngine.stopPreview();
    };
  }, []);

  // Escape key closes modal safely
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        audioEngine.stopPreview();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const stopPreviewSafely = useCallback(() => {
    audioEngine.stopPreview();
    setIsPreviewing(false);
    setPreviewPos(null);
  }, []);

  // Animate preview playhead across waveform while previewing
  useEffect(() => {
    if (!isPreviewing) {
      setPreviewPos(null);
      return;
    }
    let rafId = 0;
    const tick = () => {
      const pos = audioEngine.getPreviewPosition();
      setPreviewPos(pos);
      if (pos !== null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPreviewing]);

  const peaks = useMemo(() => {
    if (!buffer) return null;
    return extractWaveformPeaks(buffer, WAVEFORM_BAR_COUNT);
  }, [buffer]);

  const commitStart = useCallback(
    (nextRaw: number) => {
      if (totalDuration <= 0) return;
      const maxAllowed = Math.max(0, endTime - MIN_TRIM_GAP_SECONDS);
      const clamped = roundMs(Math.min(maxAllowed, Math.max(0, nextRaw)));
      setStartTime(clamped);
      setStartInput(clamped.toFixed(3));
      if (isPreviewing) stopPreviewSafely();
    },
    [endTime, totalDuration, isPreviewing, stopPreviewSafely]
  );

  const commitEnd = useCallback(
    (nextRaw: number) => {
      if (totalDuration <= 0) return;
      const minAllowed = Math.min(totalDuration, startTime + MIN_TRIM_GAP_SECONDS);
      const clamped = roundMs(Math.min(totalDuration, Math.max(minAllowed, nextRaw)));
      setEndTime(clamped);
      setEndInput(clamped.toFixed(3));
      if (isPreviewing) stopPreviewSafely();
    },
    [startTime, totalDuration, isPreviewing, stopPreviewSafely]
  );

  // Draw static waveform + active trim region + live playhead
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = waveformContainerRef.current;
    if (!canvas || !container || !peaks) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const startRatio = totalDuration > 0 ? startTime / totalDuration : 0;
    const endRatio = totalDuration > 0 ? endTime / totalDuration : 1;
    const startX = startRatio * width;
    const endX = endRatio * width;

    // Subtle highlighted active region backdrop
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.fillRect(startX, 0, Math.max(0, endX - startX), height);

    // Center zero line
    const midY = height / 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, midY - 0.5, width, 1);

    // Waveform amplitude bars
    const barSlot = width / peaks.length;
    const barWidth = Math.max(1.2, barSlot - 1);

    for (let i = 0; i < peaks.length; i++) {
      const x = i * barSlot;
      const barCenterRatio = (i + 0.5) / peaks.length;
      const inRange = barCenterRatio >= startRatio && barCenterRatio <= endRatio;
      const barH = Math.max(3, peaks[i] * (height - 16));
      const y = midY - barH / 2;

      ctx.fillStyle = inRange ? '#34d399' : 'rgba(148, 163, 184, 0.22)';
      ctx.fillRect(x, y, barWidth, barH);
    }

    // Dimmed masks outside the trimmed slice
    ctx.fillStyle = 'rgba(7, 9, 14, 0.52)';
    if (startX > 0) ctx.fillRect(0, 0, startX, height);
    if (endX < width) ctx.fillRect(endX, 0, width - endX, height);

    // Live preview playhead cursor
    if (previewPos !== null && totalDuration > 0) {
      const playX = Math.min(width, Math.max(0, (previewPos / totalDuration) * width));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(playX - 1, 0, 2, height);
    }

    ctx.restore();
  }, [peaks, startTime, endTime, totalDuration, previewPos, containerWidth]);

  const timeFromClientX = useCallback(
    (clientX: number): number => {
      const container = waveformContainerRef.current;
      if (!container || totalDuration <= 0) return 0;
      const rect = container.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      return ratio * totalDuration;
    },
    [totalDuration]
  );

  const handleMarkerPointerDown = (
    handle: 'start' | 'end',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingHandle(handle);
    const t = timeFromClientX(e.clientX);
    if (handle === 'start') commitStart(t);
    else commitEnd(t);
  };

  const handleMarkerPointerMove = (
    handle: 'start' | 'end',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (draggingHandle !== handle) return;
    e.stopPropagation();
    const t = timeFromClientX(e.clientX);
    if (handle === 'start') commitStart(t);
    else commitEnd(t);
  };

  const handleMarkerPointerUp = (
    handle: 'start' | 'end',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (draggingHandle !== handle) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingHandle(null);
  };

  const handleWaveformTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || totalDuration <= 0) return;
    const t = timeFromClientX(e.clientX);
    const distToStart = Math.abs(t - startTime);
    const distToEnd = Math.abs(t - endTime);
    if (distToStart <= distToEnd) {
      commitStart(t);
    } else {
      commitEnd(t);
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    const clamped = Math.min(1.5, Math.max(0, nextVol));
    setVolume(clamped);
    audioEngine.updatePreviewVolume(clamped);
  };

  const handleTogglePreview = () => {
    if (isPreviewing) {
      stopPreviewSafely();
      return;
    }
    if (!buffer) return;
    setIsPreviewing(true);
    audioEngine.startPreview(buffer, startTime, endTime, volume, () => {
      setIsPreviewing(false);
      setPreviewPos(null);
    });
  };

  const handleResetTrim = () => {
    if (isPreviewing) stopPreviewSafely();
    const fullEnd = roundMs(totalDuration);
    setStartTime(0);
    setEndTime(fullEnd);
    setStartInput('0.000');
    setEndInput(fullEnd.toFixed(3));
  };

  const handleSave = () => {
    stopPreviewSafely();
    onSave(cue.id, {
      volume: Math.round(volume * 100) / 100,
      startTime: roundMs(startTime),
      endTime: roundMs(endTime),
    });
  };

  const handleCancel = () => {
    stopPreviewSafely();
    onClose();
  };

  const startPercent = totalDuration > 0 ? (startTime / totalDuration) * 100 : 0;
  const endPercent = totalDuration > 0 ? (endTime / totalDuration) * 100 : 100;
  const trimmedDuration = Math.max(0, endTime - startTime);
  const volumePercent = Math.round(volume * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cue-settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-4"
      onClick={handleCancel}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-[#11131A] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#0D0F16]">
          <div className="min-w-0">
            <h2
              id="cue-settings-modal-title"
              className="text-base sm:text-lg font-bold text-white truncate"
            >
              {cue.title}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-tabular text-zinc-400">
              <span>Total: {formatPreciseDuration(totalDuration)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300 font-semibold">
                Trimmed: {formatPreciseDuration(trimmedDuration)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancel}
            aria-label="Close cue settings"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg text-zinc-400 active:bg-white/10 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cartwall-scroll p-5 space-y-5">
          {/* Per-Pad Volume Control (0% – 150%) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="pad-volume-slider"
                className="flex items-center gap-2 text-xs sm:text-sm font-bold text-zinc-200"
              >
                <Volume2 className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>Pad Volume</span>
              </label>

              <div className="flex items-center gap-2.5">
                <span
                  className={`font-mono-tabular text-sm font-bold min-w-[48px] text-right ${
                    volumePercent > 100
                      ? 'text-amber-400'
                      : volumePercent === 0
                        ? 'text-red-400'
                        : 'text-zinc-100'
                  }`}
                >
                  {volumePercent}%
                </span>
                <button
                  type="button"
                  onClick={() => handleVolumeChange(1.0)}
                  disabled={volumePercent === 100}
                  className="min-h-[40px] px-3 rounded-md bg-[#23293a] border border-white/10 text-xs font-semibold text-zinc-200 active:bg-[#2f374d] disabled:opacity-40 whitespace-nowrap"
                >
                  Reset 100%
                </button>
              </div>
            </div>

            <div className="relative bg-[#0d1016] border border-white/10 rounded-lg px-3.5 py-2.5">
              <input
                id="pad-volume-slider"
                type="range"
                min={0}
                max={1.5}
                step={0.01}
                value={volume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                className="broadcast-fader w-full h-10"
              />
              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-500 mt-0.5 px-0.5">
                <span>0%</span>
                <span>50%</span>
                <span className="text-zinc-300 font-semibold">100%</span>
                <span className="text-amber-400/80">150%</span>
              </div>
            </div>
          </section>

          {/* Waveform Preview & Start/End Trimming */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-zinc-200">
                <Scissors className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>Start & End Trim</span>
              </div>
              <span className="text-[11px] text-zinc-400">
                Drag markers or fine-tune below
              </span>
            </div>

            {/* Interactive Waveform Scope */}
            <div
              ref={waveformContainerRef}
              onPointerDown={handleWaveformTrackPointerDown}
              className="relative h-28 sm:h-32 w-full rounded-lg bg-[#07090e] border border-white/12 overflow-hidden select-none touch-none"
            >
              {loadingBuffer ? (
                <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-zinc-400">
                  Decoding waveform...
                </div>
              ) : !peaks ? (
                <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-zinc-500">
                  Waveform unavailable
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  className="block w-full h-full pointer-events-none"
                />
              )}

              {/* Draggable Start Marker */}
              {totalDuration > 0 && (
                <div
                  role="slider"
                  aria-label="Trim start time"
                  aria-valuemin={0}
                  aria-valuemax={roundMs(Math.max(0, endTime - MIN_TRIM_GAP_SECONDS))}
                  aria-valuenow={startTime}
                  tabIndex={0}
                  onPointerDown={(e) => handleMarkerPointerDown('start', e)}
                  onPointerMove={(e) => handleMarkerPointerMove('start', e)}
                  onPointerUp={(e) => handleMarkerPointerUp('start', e)}
                  onPointerCancel={(e) => handleMarkerPointerUp('start', e)}
                  style={{ left: `${startPercent}%` }}
                  className="absolute top-0 bottom-0 -translate-x-1/2 w-11 z-20 cursor-ew-resize touch-none flex flex-col items-center justify-between"
                >
                  <span className="px-1.5 py-0.5 rounded-b bg-emerald-500 text-[10px] font-bold text-zinc-950 shadow leading-none">
                    IN
                  </span>
                  <span className="w-0.5 flex-1 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  <span className="w-3.5 h-3.5 rounded-t bg-emerald-500 border border-emerald-200" />
                </div>
              )}

              {/* Draggable End Marker */}
              {totalDuration > 0 && (
                <div
                  role="slider"
                  aria-label="Trim end time"
                  aria-valuemin={roundMs(Math.min(totalDuration, startTime + MIN_TRIM_GAP_SECONDS))}
                  aria-valuemax={roundMs(totalDuration)}
                  aria-valuenow={endTime}
                  tabIndex={0}
                  onPointerDown={(e) => handleMarkerPointerDown('end', e)}
                  onPointerMove={(e) => handleMarkerPointerMove('end', e)}
                  onPointerUp={(e) => handleMarkerPointerUp('end', e)}
                  onPointerCancel={(e) => handleMarkerPointerUp('end', e)}
                  style={{ left: `${endPercent}%` }}
                  className="absolute top-0 bottom-0 -translate-x-1/2 w-11 z-20 cursor-ew-resize touch-none flex flex-col items-center justify-between"
                >
                  <span className="px-1.5 py-0.5 rounded-b bg-amber-500 text-[10px] font-bold text-zinc-950 shadow leading-none">
                    OUT
                  </span>
                  <span className="w-0.5 flex-1 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
                  <span className="w-3.5 h-3.5 rounded-t bg-amber-500 border border-amber-200" />
                </div>
              )}
            </div>

            {/* Fine-Tune Start & End Numeric Inputs + ±0.05s Steppers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Start Time Fine Tune */}
              <div className="rounded-lg bg-[#10131b] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-400">Start Time (sec)</span>
                  <span className="font-mono-tabular text-zinc-400">
                    {formatPreciseDuration(startTime)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => commitStart(startTime - STEP_SECONDS)}
                    disabled={startTime <= 0}
                    className="min-h-[44px] px-2.5 rounded-md bg-[#23293a] border border-white/10 text-xs font-mono-tabular font-bold text-zinc-100 active:bg-[#31394f] disabled:opacity-35 whitespace-nowrap"
                  >
                    -0.05s
                  </button>
                  <input
                    type="number"
                    aria-label="Start time in seconds"
                    step="0.01"
                    min={0}
                    max={roundMs(Math.max(0, endTime - MIN_TRIM_GAP_SECONDS))}
                    value={startInput}
                    onChange={(e) => {
                      setStartInput(e.target.value);
                      const parsed = parseFloat(e.target.value);
                      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= endTime - MIN_TRIM_GAP_SECONDS) {
                        setStartTime(roundMs(parsed));
                      }
                    }}
                    onBlur={() => {
                      const parsed = parseFloat(startInput);
                      commitStart(Number.isFinite(parsed) ? parsed : startTime);
                    }}
                    className="w-full min-w-0 min-h-[44px] px-2.5 rounded-md bg-[#080a0f] border border-white/15 text-center font-mono-tabular text-sm font-semibold text-white focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={() => commitStart(startTime + STEP_SECONDS)}
                    disabled={startTime >= endTime - MIN_TRIM_GAP_SECONDS}
                    className="min-h-[44px] px-2.5 rounded-md bg-[#23293a] border border-white/10 text-xs font-mono-tabular font-bold text-zinc-100 active:bg-[#31394f] disabled:opacity-35 whitespace-nowrap"
                  >
                    +0.05s
                  </button>
                </div>
              </div>

              {/* End Time Fine Tune */}
              <div className="rounded-lg bg-[#10131b] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-400">End Time (sec)</span>
                  <span className="font-mono-tabular text-zinc-400">
                    {formatPreciseDuration(endTime)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => commitEnd(endTime - STEP_SECONDS)}
                    disabled={endTime <= startTime + MIN_TRIM_GAP_SECONDS}
                    className="min-h-[44px] px-2.5 rounded-md bg-[#23293a] border border-white/10 text-xs font-mono-tabular font-bold text-zinc-100 active:bg-[#31394f] disabled:opacity-35 whitespace-nowrap"
                  >
                    -0.05s
                  </button>
                  <input
                    type="number"
                    aria-label="End time in seconds"
                    step="0.01"
                    min={roundMs(Math.min(totalDuration, startTime + MIN_TRIM_GAP_SECONDS))}
                    max={roundMs(totalDuration)}
                    value={endInput}
                    onChange={(e) => {
                      setEndInput(e.target.value);
                      const parsed = parseFloat(e.target.value);
                      if (
                        Number.isFinite(parsed) &&
                        parsed >= startTime + MIN_TRIM_GAP_SECONDS &&
                        parsed <= totalDuration
                      ) {
                        setEndTime(roundMs(parsed));
                      }
                    }}
                    onBlur={() => {
                      const parsed = parseFloat(endInput);
                      commitEnd(Number.isFinite(parsed) ? parsed : endTime);
                    }}
                    className="w-full min-w-0 min-h-[44px] px-2.5 rounded-md bg-[#080a0f] border border-white/15 text-center font-mono-tabular text-sm font-semibold text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => commitEnd(endTime + STEP_SECONDS)}
                    disabled={endTime >= totalDuration}
                    className="min-h-[44px] px-2.5 rounded-md bg-[#23293a] border border-white/10 text-xs font-mono-tabular font-bold text-zinc-100 active:bg-[#31394f] disabled:opacity-35 whitespace-nowrap"
                  >
                    +0.05s
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer Actions: Preview, Reset Trim, Cancel, Save */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-t border-white/10 bg-[#0D0F16]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!buffer}
              onClick={handleTogglePreview}
              className={`min-h-[48px] px-4 rounded-full border text-sm font-bold flex items-center gap-2 whitespace-nowrap active:scale-[0.98] disabled:opacity-40 ${
                isPreviewing
                  ? 'bg-red-600 border-red-400/60 text-white'
                  : 'bg-emerald-600 border-emerald-300/60 text-white'
              }`}
            >
              {isPreviewing ? (
                <>
                  <Square className="w-4 h-4 fill-current shrink-0" />
                  <span>Stop Preview</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>Preview Cue</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetTrim}
              disabled={startTime === 0 && Math.abs(endTime - totalDuration) < 0.002}
              className="min-h-[48px] px-3.5 rounded-full bg-[#181B24] border border-white/10 text-xs sm:text-sm font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap active:bg-white/10 disabled:opacity-40"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Reset Trim</span>
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleCancel}
              className="min-h-[48px] px-4 rounded-full bg-[#181B24] border border-white/10 text-sm font-semibold text-zinc-200 active:bg-white/10 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[48px] px-5 rounded-full bg-amber-400 text-zinc-950 text-sm font-bold active:bg-amber-300 whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

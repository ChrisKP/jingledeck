import { getAllAudioFiles, getAudioFile } from '../storage/ShowDatabase';
import {
  MIN_TRIM_GAP_SECONDS,
  PlaybackMode,
  PlaybackSnapshot,
  SecondTouchAction,
  VoiceSnapshot,
  VoiceState,
} from '../types/show';

export interface CuePlaybackOptions {
  volume?: number;
  startTime?: number;
  endTime?: number;
}

interface InternalVoice {
  cueId: string;
  buffer: AudioBuffer;
  source: AudioBufferSourceNode | null;
  gainNode: GainNode;
  state: VoiceState;
  /** Per-pad gain multiplier (0.0 to 1.5) */
  volume: number;
  /** Trim start in seconds within buffer */
  trimStart: number;
  /** Trim end in seconds within buffer */
  trimEnd: number;
  /** Trimmed playback duration (trimEnd - trimStart) */
  trimmedDuration: number;
  /** AudioContext time when current play segment started */
  contextStartTime: number;
  /** Elapsed offset in seconds relative to trimStart (0 to trimmedDuration) */
  offsetSeconds: number;
  /** Monotonic sequence counter for determining the primary elapsed timer cue */
  startedOrder: number;
  /** Timeout handle for stopping after a fade-out */
  fadeTimer: number | null;
}

interface PreviewVoice {
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  contextStartTime: number;
  trimStart: number;
  trimEnd: number;
  onEnded: () => void;
}

type CueFinishedListener = (cueId: string, completedNormally: boolean) => void;
type StateChangeListener = () => void;

const FADE_OUT_ALL_SECONDS = 2.0;
const SINGLE_CROSSFADE_SECONDS = 0.08;
const ANTI_CLICK_SECONDS = 0.015;
const KEEP_ALIVE_INTERVAL_MS = 20_000;

export class CartwallAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private silentBuffer: AudioBuffer | null = null;
  private keepAliveTimer: number | null = null;
  private masterVolume = 0.9;
  private voices = new Map<string, InternalVoice>();
  private previewVoice: PreviewVoice | null = null;
  private decodedCache = new Map<string, AudioBuffer>();
  private decodeInFlight = new Map<string, Promise<AudioBuffer | null>>();
  private orderCounter = 0;

  private cueFinishedListeners = new Set<CueFinishedListener>();
  private stateChangeListeners = new Set<StateChangeListener>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      this.silentBuffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      this.startKeepAlive();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private playSilentSample(ctx: AudioContext): void {
    try {
      if (!this.silentBuffer) {
        this.silentBuffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      }
      const src = ctx.createBufferSource();
      src.buffer = this.silentBuffer;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore if audio context is not yet permitted to start
    }
  }

  private startKeepAlive(): void {
    if (this.keepAliveTimer !== null) return;
    this.keepAliveTimer = window.setInterval(() => {
      if (!this.ctx || document.visibilityState !== 'visible') return;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.voices.size === 0 && !this.previewVoice) {
        this.playSilentSample(this.ctx);
      }
    }, KEEP_ALIVE_INTERVAL_MS);
  }

  /**
   * Initializes the low-latency AudioContext on first user pointer interaction
   * and plays a silent 1-sample buffer to keep hardware audio output awake.
   */
  public warmUp(): void {
    const ctx = this.ensureContext();
    const wasSuspended = ctx.state === 'suspended';
    if (wasSuspended) {
      void ctx.resume().catch(() => {});
    }
    if (wasSuspended || (this.voices.size === 0 && !this.previewVoice)) {
      this.playSilentSample(ctx);
    }
  }

  public subscribeCueFinished(listener: CueFinishedListener): () => void {
    this.cueFinishedListeners.add(listener);
    return () => this.cueFinishedListeners.delete(listener);
  }

  public subscribeStateChange(listener: StateChangeListener): () => void {
    this.stateChangeListeners.add(listener);
    return () => this.stateChangeListeners.delete(listener);
  }

  private emitStateChange(): void {
    for (const listener of this.stateChangeListeners) {
      listener();
    }
  }

  private emitCueFinished(cueId: string, completedNormally: boolean): void {
    for (const listener of this.cueFinishedListeners) {
      listener(cueId, completedNormally);
    }
  }

  public setMasterVolume(value: number): void {
    const clamped = Math.min(1, Math.max(0, value));
    this.masterVolume = clamped;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(clamped, now, 0.015);
    }
  }

  public getCachedBuffer(cueId: string): AudioBuffer | undefined {
    return this.decodedCache.get(cueId);
  }

  public async decodeAndCacheArrayBuffer(
    cueId: string,
    arrayBuffer: ArrayBuffer
  ): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    // Clone buffer because decodeAudioData detaches the passed ArrayBuffer
    const copy = arrayBuffer.slice(0);
    const decoded = await ctx.decodeAudioData(copy);
    this.decodedCache.set(cueId, decoded);
    return decoded;
  }

  public async decodeAudioDuration(arrayBuffer: ArrayBuffer): Promise<number> {
    const ctx = this.ensureContext();
    const copy = arrayBuffer.slice(0);
    const decoded = await ctx.decodeAudioData(copy);
    return decoded.duration;
  }

  public async preloadCue(cueId: string): Promise<AudioBuffer | null> {
    const cached = this.decodedCache.get(cueId);
    if (cached) return cached;

    const existingPromise = this.decodeInFlight.get(cueId);
    if (existingPromise) return existingPromise;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const stored = await getAudioFile(cueId);
        if (!stored) return null;
        return await this.decodeAndCacheArrayBuffer(cueId, stored.arrayBuffer);
      } catch {
        return null;
      } finally {
        this.decodeInFlight.delete(cueId);
      }
    })();

    this.decodeInFlight.set(cueId, promise);
    return promise;
  }

  /**
   * Reads all stored ArrayBuffers for the active show from IndexedDB and
   * pre-decodes them into in-memory AudioBuffers so pad triggers have zero decode delay.
   */
  public async preloadShowCues(cueIds: string[]): Promise<void> {
    if (cueIds.length === 0) return;

    const needed = cueIds.filter(
      (id) => !this.decodedCache.has(id) && !this.decodeInFlight.has(id)
    );
    if (needed.length === 0) return;

    try {
      const allStored = await getAllAudioFiles();
      const neededSet = new Set(needed);
      const filesToDecode = allStored.filter((file) => neededSet.has(file.id));
      if (filesToDecode.length === 0) return;

      const concurrency = 2;
      let cursor = 0;

      const worker = async () => {
        while (cursor < filesToDecode.length) {
          const item = filesToDecode[cursor++];
          if (this.decodedCache.has(item.id)) continue;

          const existing = this.decodeInFlight.get(item.id);
          if (existing) {
            await existing;
            continue;
          }

          const decodeTask = this.decodeAndCacheArrayBuffer(item.id, item.arrayBuffer)
            .catch(() => null)
            .finally(() => {
              this.decodeInFlight.delete(item.id);
            });
          this.decodeInFlight.set(item.id, decodeTask);
          await decodeTask;
        }
      };

      const workers = Array.from(
        { length: Math.min(concurrency, filesToDecode.length) },
        () => worker()
      );
      await Promise.all(workers);
    } catch {
      // Individual pads still fall back to on-demand decode if batch preload fails
    }
  }

  public evictCache(cueId?: string): void {
    if (cueId) {
      this.decodedCache.delete(cueId);
      this.decodeInFlight.delete(cueId);
    } else {
      this.decodedCache.clear();
      this.decodeInFlight.clear();
    }
  }

  /**
   * Dedicated modal preview playback for trimmed slice & live per-pad volume testing.
   */
  public startPreview(
    buffer: AudioBuffer,
    startTime: number,
    endTime: number,
    volume: number,
    onEnded: () => void
  ): void {
    this.stopPreview();
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const safeStart = Math.min(
      Math.max(0, startTime),
      Math.max(0, buffer.duration - MIN_TRIM_GAP_SECONDS)
    );
    const safeEnd = Math.min(
      buffer.duration,
      Math.max(Math.min(buffer.duration, safeStart + MIN_TRIM_GAP_SECONDS), endTime)
    );
    const sliceDuration = Math.max(0.01, safeEnd - safeStart);
    const safeVol = Math.min(1.5, Math.max(0, volume));

    const gainNode = ctx.createGain();
    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(safeVol, now);
    gainNode.connect(this.masterGain);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gainNode);

    const preview: PreviewVoice = {
      source,
      gainNode,
      contextStartTime: now,
      trimStart: safeStart,
      trimEnd: safeEnd,
      onEnded,
    };

    source.onended = () => {
      if (this.previewVoice === preview) {
        this.previewVoice = null;
        try {
          source.disconnect();
          gainNode.disconnect();
        } catch {
          // Ignore
        }
        onEnded();
      }
    };

    this.previewVoice = preview;
    source.start(0, safeStart, sliceDuration);
  }

  public updatePreviewVolume(volume: number): void {
    if (!this.previewVoice || !this.ctx) return;
    const safeVol = Math.min(1.5, Math.max(0, volume));
    const now = this.ctx.currentTime;
    this.previewVoice.gainNode.gain.cancelScheduledValues(now);
    this.previewVoice.gainNode.gain.setTargetAtTime(safeVol, now, 0.015);
  }

  public getPreviewPosition(): number | null {
    if (!this.previewVoice || !this.ctx) return null;
    const elapsed = Math.max(0, this.ctx.currentTime - this.previewVoice.contextStartTime);
    return Math.min(this.previewVoice.trimEnd, this.previewVoice.trimStart + elapsed);
  }

  public stopPreview(): void {
    const preview = this.previewVoice;
    if (!preview) return;
    this.previewVoice = null;
    preview.source.onended = null;
    try {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        const currentGain = Math.max(preview.gainNode.gain.value, 0.0001);
        preview.gainNode.gain.cancelScheduledValues(now);
        preview.gainNode.gain.setValueAtTime(currentGain, now);
        preview.gainNode.gain.exponentialRampToValueAtTime(0.0001, now + ANTI_CLICK_SECONDS);
        preview.source.stop(now + ANTI_CLICK_SECONDS + 0.005);
      } else {
        preview.source.stop();
      }
    } catch {
      // Ignore already stopped
    }
  }

  /**
   * Triggers cue playback synchronously when the AudioBuffer is already pre-decoded
   * in memory (zero-latency hot path), falling back to async IndexedDB decode only if uncached.
   */
  public triggerCue(
    cueId: string,
    mode: PlaybackMode,
    secondTouch: SecondTouchAction,
    options?: CuePlaybackOptions
  ): boolean | Promise<boolean> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
      this.playSilentSample(ctx);
    }

    const existing = this.voices.get(cueId);

    // Handle tapping a pad that is already active
    if (existing) {
      if (existing.state === 'paused') {
        this.resumeVoice(existing);
        this.emitStateChange();
        return true;
      }

      if (secondTouch === 'stop') {
        this.stopVoiceInternal(cueId, ANTI_CLICK_SECONDS, true);
        this.emitStateChange();
        return true;
      }

      if (secondTouch === 'fade') {
        if (existing.state === 'fading') {
          this.stopVoiceInternal(cueId, ANTI_CLICK_SECONDS, true);
        } else {
          this.fadeOutVoiceInternal(cueId, 1.4);
        }
        this.emitStateChange();
        return true;
      }

      // 'retrigger': restart from trimmed startTime
      this.stopVoiceInternal(cueId, ANTI_CLICK_SECONDS, false);
    }

    // In Single mode, smoothly crossfade/stop all other active cues
    if (mode === 'single') {
      const otherIds = Array.from(this.voices.keys()).filter((id) => id !== cueId);
      for (const otherId of otherIds) {
        this.stopVoiceInternal(otherId, SINGLE_CROSSFADE_SECONDS, true);
      }
    }

    // Zero-latency synchronous path: pre-decoded AudioBuffer already in RAM
    const cachedBuffer = this.decodedCache.get(cueId);
    if (cachedBuffer) {
      this.startNewVoice(cueId, cachedBuffer, options);
      this.emitStateChange();
      return true;
    }

    // Fallback async path if pad is tapped before background pre-decode completes
    return this.preloadCue(cueId).then((buffer) => {
      if (!buffer) return false;
      this.startNewVoice(cueId, buffer, options);
      this.emitStateChange();
      return true;
    });
  }

  private resolveTrimWindow(
    buffer: AudioBuffer,
    options?: CuePlaybackOptions
  ): { volume: number; trimStart: number; trimEnd: number; trimmedDuration: number } {
    const total = buffer.duration;
    const volume =
      typeof options?.volume === 'number' && Number.isFinite(options.volume)
        ? Math.min(1.5, Math.max(0, options.volume))
        : 1.0;

    const maxStart = Math.max(0, total - MIN_TRIM_GAP_SECONDS);
    const trimStart =
      typeof options?.startTime === 'number' && Number.isFinite(options.startTime)
        ? Math.min(maxStart, Math.max(0, options.startTime))
        : 0;

    const rawEnd =
      typeof options?.endTime === 'number' &&
      Number.isFinite(options.endTime) &&
      options.endTime > 0
        ? options.endTime
        : total;

    const minEnd = Math.min(total, trimStart + MIN_TRIM_GAP_SECONDS);
    const trimEnd = Math.min(total, Math.max(minEnd, rawEnd));
    const trimmedDuration = Math.max(0.01, trimEnd - trimStart);

    return { volume, trimStart, trimEnd, trimmedDuration };
  }

  private startNewVoice(
    cueId: string,
    buffer: AudioBuffer,
    options?: CuePlaybackOptions
  ): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const { volume, trimStart, trimEnd, trimmedDuration } = this.resolveTrimWindow(
      buffer,
      options
    );

    const gainNode = ctx.createGain();
    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(volume, now);
    gainNode.connect(this.masterGain);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gainNode);

    const voice: InternalVoice = {
      cueId,
      buffer,
      source,
      gainNode,
      state: 'playing',
      volume,
      trimStart,
      trimEnd,
      trimmedDuration,
      contextStartTime: now,
      offsetSeconds: 0,
      startedOrder: ++this.orderCounter,
      fadeTimer: null,
    };

    source.onended = () => {
      // Only handle natural end if this exact source is still the live source for this cue
      const current = this.voices.get(cueId);
      if (current && current.source === source && current.state === 'playing') {
        this.cleanupVoiceResources(current);
        this.voices.delete(cueId);
        this.emitCueFinished(cueId, true);
        this.emitStateChange();
      }
    };

    this.voices.set(cueId, voice);
    source.start(0, trimStart, trimmedDuration);
  }

  private resumeVoice(voice: InternalVoice): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    if (voice.volume > 0.001) {
      gainNode.gain.setValueAtTime(0.001, now);
      gainNode.gain.linearRampToValueAtTime(voice.volume, now + 0.008);
    } else {
      gainNode.gain.setValueAtTime(0, now);
    }
    gainNode.connect(this.masterGain);

    const source = ctx.createBufferSource();
    source.buffer = voice.buffer;
    source.connect(gainNode);

    voice.gainNode = gainNode;
    voice.source = source;
    voice.state = 'playing';
    voice.contextStartTime = now;
    voice.startedOrder = ++this.orderCounter;

    const cueId = voice.cueId;
    source.onended = () => {
      const current = this.voices.get(cueId);
      if (current && current.source === source && current.state === 'playing') {
        this.cleanupVoiceResources(current);
        this.voices.delete(cueId);
        this.emitCueFinished(cueId, true);
        this.emitStateChange();
      }
    };

    const clampedOffset = Math.min(
      Math.max(0, voice.offsetSeconds),
      Math.max(0, voice.trimmedDuration - 0.01)
    );
    const remainingDuration = Math.max(0.01, voice.trimmedDuration - clampedOffset);
    source.start(0, voice.trimStart + clampedOffset, remainingDuration);
  }

  private pauseVoice(voice: InternalVoice): void {
    if (!this.ctx || voice.state === 'paused') return;
    if (voice.fadeTimer !== null) {
      window.clearTimeout(voice.fadeTimer);
      voice.fadeTimer = null;
    }

    const now = this.ctx.currentTime;
    const elapsed = this.computeVoiceElapsed(voice);
    voice.offsetSeconds = Math.min(elapsed, voice.trimmedDuration);
    voice.state = 'paused';

    const oldSource = voice.source;
    const oldGain = voice.gainNode;
    voice.source = null;

    if (oldSource) {
      oldSource.onended = null;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(oldGain.gain.value, 0.0001), now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + ANTI_CLICK_SECONDS);
        oldSource.stop(now + ANTI_CLICK_SECONDS + 0.005);
      } catch {
        // Source may already be stopped
      }
    }
  }

  private stopVoiceInternal(
    cueId: string,
    rampSeconds: number,
    markPlayed: boolean
  ): void {
    const voice = this.voices.get(cueId);
    if (!voice) return;

    if (voice.fadeTimer !== null) {
      window.clearTimeout(voice.fadeTimer);
      voice.fadeTimer = null;
    }

    const source = voice.source;
    const gainNode = voice.gainNode;
    voice.source = null;
    this.voices.delete(cueId);

    if (source && this.ctx) {
      source.onended = null;
      const now = this.ctx.currentTime;
      try {
        const currentGain = Math.max(gainNode.gain.value, 0.0001);
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(currentGain, now);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + rampSeconds);
        source.stop(now + rampSeconds + 0.01);
      } catch {
        try {
          source.stop();
        } catch {
          // Ignore already-stopped source
        }
      }
    }

    if (markPlayed) {
      this.emitCueFinished(cueId, false);
    }
  }

  private fadeOutVoiceInternal(cueId: string, durationSeconds: number): void {
    const voice = this.voices.get(cueId);
    if (!voice || !this.ctx) return;

    if (voice.state === 'paused') {
      this.voices.delete(cueId);
      this.emitCueFinished(cueId, false);
      return;
    }

    if (voice.fadeTimer !== null) {
      window.clearTimeout(voice.fadeTimer);
    }

    voice.state = 'fading';
    const now = this.ctx.currentTime;
    const currentGain = Math.max(voice.gainNode.gain.value, 0.001);

    voice.gainNode.gain.cancelScheduledValues(now);
    voice.gainNode.gain.setValueAtTime(currentGain, now);
    voice.gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSeconds);

    voice.fadeTimer = window.setTimeout(() => {
      const current = this.voices.get(cueId);
      if (!current) return;
      if (current.source) {
        current.source.onended = null;
        try {
          current.source.stop();
        } catch {
          // Ignore
        }
      }
      this.cleanupVoiceResources(current);
      this.voices.delete(cueId);
      this.emitCueFinished(cueId, false);
      this.emitStateChange();
    }, Math.ceil(durationSeconds * 1000) + 25);
  }

  private cleanupVoiceResources(voice: InternalVoice): void {
    if (voice.fadeTimer !== null) {
      window.clearTimeout(voice.fadeTimer);
      voice.fadeTimer = null;
    }
    try {
      voice.source?.disconnect();
    } catch {
      // Ignore
    }
    try {
      voice.gainNode.disconnect();
    } catch {
      // Ignore
    }
  }

  public stopCue(cueId: string): void {
    this.stopVoiceInternal(cueId, ANTI_CLICK_SECONDS, true);
    this.emitStateChange();
  }

  public stopAll(): void {
    this.stopPreview();
    const ids = Array.from(this.voices.keys());
    for (const id of ids) {
      this.stopVoiceInternal(id, ANTI_CLICK_SECONDS, true);
    }
    this.emitStateChange();
  }

  public fadeOutAll(durationSeconds: number = FADE_OUT_ALL_SECONDS): void {
    const ids = Array.from(this.voices.keys());
    if (ids.length === 0) return;

    for (const id of ids) {
      this.fadeOutVoiceInternal(id, durationSeconds);
    }
    this.emitStateChange();
  }

  public togglePauseResumeAll(): void {
    if (this.voices.size === 0) return;

    const allVoices = Array.from(this.voices.values());
    const anyPlaying = allVoices.some((v) => v.state === 'playing' || v.state === 'fading');

    if (anyPlaying) {
      for (const voice of allVoices) {
        if (voice.state === 'playing' || voice.state === 'fading') {
          this.pauseVoice(voice);
        }
      }
    } else {
      const ctx = this.ensureContext();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      for (const voice of allVoices) {
        if (voice.state === 'paused') {
          this.resumeVoice(voice);
        }
      }
    }

    this.emitStateChange();
  }

  private computeVoiceElapsed(voice: InternalVoice): number {
    if (voice.state === 'paused' || !this.ctx) {
      return voice.offsetSeconds;
    }
    const delta = Math.max(0, this.ctx.currentTime - voice.contextStartTime);
    return Math.min(voice.trimmedDuration, voice.offsetSeconds + delta);
  }

  public getPlaybackSnapshot(): PlaybackSnapshot {
    const voicesMap: Record<string, VoiceSnapshot> = {};
    let playingCount = 0;
    let pausedCount = 0;
    let fadingCount = 0;
    let primaryVoice: VoiceSnapshot | null = null;

    for (const [cueId, voice] of this.voices.entries()) {
      const duration = voice.trimmedDuration;
      const elapsed = this.computeVoiceElapsed(voice);
      const progress = duration > 0 ? Math.min(1, Math.max(0, elapsed / duration)) : 0;

      if (voice.state === 'playing') playingCount++;
      else if (voice.state === 'paused') pausedCount++;
      else if (voice.state === 'fading') fadingCount++;

      const snap: VoiceSnapshot = {
        cueId,
        state: voice.state,
        elapsed,
        duration,
        progress,
        startedOrder: voice.startedOrder,
      };
      voicesMap[cueId] = snap;

      if (!primaryVoice) {
        primaryVoice = snap;
      } else {
        const currentIsLive = snap.state !== 'paused';
        const primaryIsLive = primaryVoice.state !== 'paused';
        if (
          (currentIsLive && !primaryIsLive) ||
          (currentIsLive === primaryIsLive && snap.startedOrder > primaryVoice.startedOrder)
        ) {
          primaryVoice = snap;
        }
      }
    }

    return {
      voices: voicesMap,
      activeCount: this.voices.size,
      playingCount,
      pausedCount,
      fadingCount,
      primaryCueId: primaryVoice?.cueId ?? null,
      primaryElapsed: primaryVoice?.elapsed ?? 0,
      primaryDuration: primaryVoice?.duration ?? 0,
    };
  }
}

export const audioEngine = new CartwallAudioEngine();

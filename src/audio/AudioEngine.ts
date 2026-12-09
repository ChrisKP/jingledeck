import { getAudioFile } from '../storage/ShowDatabase';
import {
  PlaybackMode,
  PlaybackSnapshot,
  SecondTouchAction,
  VoiceSnapshot,
  VoiceState,
} from '../types/show';

interface InternalVoice {
  cueId: string;
  buffer: AudioBuffer;
  source: AudioBufferSourceNode | null;
  gainNode: GainNode;
  state: VoiceState;
  /** AudioContext time when current play segment started */
  contextStartTime: number;
  /** Track offset in seconds where current play segment started (or paused position) */
  offsetSeconds: number;
  /** Monotonic sequence counter for determining the primary elapsed timer cue */
  startedOrder: number;
  /** Timeout handle for stopping after a fade-out */
  fadeTimer: number | null;
}

type CueFinishedListener = (cueId: string, completedNormally: boolean) => void;
type StateChangeListener = () => void;

const FADE_OUT_ALL_SECONDS = 2.0;
const SINGLE_CROSSFADE_SECONDS = 0.08;
const ANTI_CLICK_SECONDS = 0.015;

export class CartwallAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.9;
  private voices = new Map<string, InternalVoice>();
  private decodedCache = new Map<string, AudioBuffer>();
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
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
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

  public async decodeAudioDuration(arrayBuffer: ArrayBuffer): Promise<number> {
    const ctx = this.ensureContext();
    // Clone buffer because decodeAudioData detaches the passed ArrayBuffer
    const copy = arrayBuffer.slice(0);
    const decoded = await ctx.decodeAudioData(copy);
    return decoded.duration;
  }

  public async preloadCue(cueId: string): Promise<AudioBuffer | null> {
    const cached = this.decodedCache.get(cueId);
    if (cached) return cached;

    const stored = await getAudioFile(cueId);
    if (!stored) return null;

    const ctx = this.ensureContext();
    const copy = stored.arrayBuffer.slice(0);
    const decoded = await ctx.decodeAudioData(copy);
    this.decodedCache.set(cueId, decoded);
    return decoded;
  }

  public evictCache(cueId?: string): void {
    if (cueId) {
      this.decodedCache.delete(cueId);
    } else {
      this.decodedCache.clear();
    }
  }

  public async triggerCue(
    cueId: string,
    mode: PlaybackMode,
    secondTouch: SecondTouchAction
  ): Promise<boolean> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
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
          // Second tap while already fading hard-stops immediately
          this.stopVoiceInternal(cueId, ANTI_CLICK_SECONDS, true);
        } else {
          this.fadeOutVoiceInternal(cueId, 1.4);
        }
        this.emitStateChange();
        return true;
      }

      // 'retrigger': restart from 0
      this.stopVoiceInternal(cueId, ANTI_CLICK_SECONDS, false);
    }

    // In Single mode, smoothly crossfade/stop all other active cues
    if (mode === 'single') {
      const otherIds = Array.from(this.voices.keys()).filter((id) => id !== cueId);
      for (const otherId of otherIds) {
        this.stopVoiceInternal(otherId, SINGLE_CROSSFADE_SECONDS, true);
      }
    }

    const buffer = await this.preloadCue(cueId);
    if (!buffer) {
      return false;
    }

    this.startNewVoice(cueId, buffer, 0);
    this.emitStateChange();
    return true;
  }

  private startNewVoice(cueId: string, buffer: AudioBuffer, offsetSeconds: number): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const gainNode = ctx.createGain();
    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.linearRampToValueAtTime(1.0, now + 0.008);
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
      contextStartTime: now,
      offsetSeconds,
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
    const safeOffset = Math.min(Math.max(0, offsetSeconds), Math.max(0, buffer.duration - 0.01));
    source.start(now, safeOffset);
  }

  private resumeVoice(voice: InternalVoice): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.linearRampToValueAtTime(1.0, now + 0.01);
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

    const safeOffset = Math.min(
      Math.max(0, voice.offsetSeconds),
      Math.max(0, voice.buffer.duration - 0.01)
    );
    source.start(now, safeOffset);
  }

  private pauseVoice(voice: InternalVoice): void {
    if (!this.ctx || voice.state === 'paused') return;
    if (voice.fadeTimer !== null) {
      window.clearTimeout(voice.fadeTimer);
      voice.fadeTimer = null;
    }

    const now = this.ctx.currentTime;
    const elapsed = this.computeVoiceElapsed(voice);
    voice.offsetSeconds = Math.min(elapsed, voice.buffer.duration);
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
        void ctx.resume();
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
    return Math.min(voice.buffer.duration, voice.offsetSeconds + delta);
  }

  public getPlaybackSnapshot(): PlaybackSnapshot {
    const voicesMap: Record<string, VoiceSnapshot> = {};
    let playingCount = 0;
    let pausedCount = 0;
    let fadingCount = 0;
    let primaryVoice: VoiceSnapshot | null = null;

    for (const [cueId, voice] of this.voices.entries()) {
      const duration = voice.buffer.duration;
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
        // Prefer actively playing/fading over paused, then most recently triggered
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

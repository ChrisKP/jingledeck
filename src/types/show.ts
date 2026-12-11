export type ColumnColorId =
  | 'crimson'
  | 'purple'
  | 'emerald'
  | 'teal'
  | 'amber'
  | 'cobalt'
  | 'orange'
  | 'rose';

export type PadStyle = 'colored' | 'dark';

export interface ColumnTheme {
  id: ColumnColorId;
  label: string;
  /** Full-bleed stage-safe idle pad color (~15% deepened for crisp white text) */
  padBg: string;
  /** Deepened muted pad color after cue has been played this session */
  padPlayedBg: string;
  /** High-energy luminous pad color while currently playing */
  padActiveBg: string;
  /** Crisp color-coded accent bar & LED color (used in dark pad mode & swatches) */
  accent: string;
  /** Ambient playing glow shadow color */
  glow: string;
  /** Subtle active background wash over #181B24 in dark pad mode */
  tintBg: string;
  /** Smooth left-to-right progress bar fill wash in dark pad mode */
  progressFill: string;
  /** Primary swatch color for pickers & column top bar */
  swatch: string;
  /** Active border highlight */
  activeRing: string;
}

export const COLUMN_THEMES: Record<ColumnColorId, ColumnTheme> = {
  crimson: {
    id: 'crimson',
    label: 'Crimson Red',
    padBg: '#a6171d',
    padPlayedBg: '#6d1014',
    padActiveBg: '#dc2626',
    accent: '#ef4444',
    glow: 'rgba(248, 113, 113, 0.55)',
    tintBg: 'rgba(239, 68, 68, 0.18)',
    progressFill: 'rgba(239, 68, 68, 0.28)',
    swatch: '#dc2626',
    activeRing: '#ffffff',
  },
  purple: {
    id: 'purple',
    label: 'Studio Violet',
    padBg: '#6b27a8',
    padPlayedBg: '#461a6e',
    padActiveBg: '#8b3cf0',
    accent: '#a855f7',
    glow: 'rgba(192, 132, 252, 0.55)',
    tintBg: 'rgba(168, 85, 247, 0.18)',
    progressFill: 'rgba(168, 85, 247, 0.28)',
    swatch: '#9333ea',
    activeRing: '#ffffff',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Green',
    padBg: '#0b7044',
    padPlayedBg: '#074a2d',
    padActiveBg: '#109c5f',
    accent: '#10b981',
    glow: 'rgba(52, 211, 153, 0.55)',
    tintBg: 'rgba(16, 185, 129, 0.18)',
    progressFill: 'rgba(16, 185, 129, 0.28)',
    swatch: '#10b981',
    activeRing: '#ffffff',
  },
  teal: {
    id: 'teal',
    label: 'Broadcast Cyan',
    padBg: '#026494',
    padPlayedBg: '#024261',
    padActiveBg: '#0288c7',
    accent: '#06b6d4',
    glow: 'rgba(56, 189, 248, 0.55)',
    tintBg: 'rgba(6, 182, 212, 0.18)',
    progressFill: 'rgba(6, 182, 212, 0.28)',
    swatch: '#0891b2',
    activeRing: '#ffffff',
  },
  amber: {
    id: 'amber',
    label: 'Amber Gold',
    padBg: '#996300',
    padPlayedBg: '#664200',
    padActiveBg: '#c78100',
    accent: '#f59e0b',
    glow: 'rgba(251, 191, 36, 0.55)',
    tintBg: 'rgba(245, 158, 11, 0.18)',
    progressFill: 'rgba(245, 158, 11, 0.28)',
    swatch: '#d97706',
    activeRing: '#ffffff',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Royal Blue',
    padBg: '#1a45a6',
    padPlayedBg: '#112d6e',
    padActiveBg: '#2563eb',
    accent: '#3b82f6',
    glow: 'rgba(96, 165, 250, 0.55)',
    tintBg: 'rgba(59, 130, 246, 0.18)',
    progressFill: 'rgba(59, 130, 246, 0.28)',
    swatch: '#2563eb',
    activeRing: '#ffffff',
  },
  orange: {
    id: 'orange',
    label: 'Signal Orange',
    padBg: '#a63f06',
    padPlayedBg: '#6e2904',
    padActiveBg: '#d9570c',
    accent: '#f97316',
    glow: 'rgba(251, 146, 60, 0.55)',
    tintBg: 'rgba(249, 115, 22, 0.18)',
    progressFill: 'rgba(249, 115, 22, 0.28)',
    swatch: '#ea580c',
    activeRing: '#ffffff',
  },
  rose: {
    id: 'rose',
    label: 'Stage Rose',
    padBg: '#a11b44',
    padPlayedBg: '#69122d',
    padActiveBg: '#db275e',
    accent: '#f43f5e',
    glow: 'rgba(251, 113, 133, 0.55)',
    tintBg: 'rgba(244, 63, 94, 0.18)',
    progressFill: 'rgba(244, 63, 94, 0.28)',
    swatch: '#e11d48',
    activeRing: '#ffffff',
  },
};

export const COLUMN_COLOR_LIST: ColumnTheme[] = Object.values(COLUMN_THEMES);

export type PlaybackMode = 'single' | 'multi';
export type SecondTouchAction = 'stop' | 'fade' | 'retrigger';

export interface CuePad {
  id: string;
  columnId: string;
  title: string;
  fileName: string;
  mimeType: string;
  duration: number;
  size: number;
  played: boolean;
  createdAt: number;
  /** Per-pad volume gain multiplier from 0.0 (0%) to 1.5 (150%), default 1.0 */
  volume?: number;
  /** Trim start offset in seconds (0 <= startTime < endTime <= duration) */
  startTime?: number;
  /** Trim end offset in seconds (defaults to full audio duration) */
  endTime?: number;
}

export interface CuePlaybackParams {
  volume: number;
  startTime: number;
  endTime: number;
  trimmedDuration: number;
}

export const MIN_TRIM_GAP_SECONDS = 0.05;

export function getCuePlaybackParams(
  cue: Pick<CuePad, 'duration' | 'volume' | 'startTime' | 'endTime'>,
  bufferDuration?: number
): CuePlaybackParams {
  const totalDuration =
    bufferDuration && Number.isFinite(bufferDuration) && bufferDuration > 0
      ? bufferDuration
      : Math.max(0, Number.isFinite(cue.duration) ? cue.duration : 0);

  const volume =
    typeof cue.volume === 'number' && Number.isFinite(cue.volume)
      ? Math.min(1.5, Math.max(0, cue.volume))
      : 1.0;

  if (totalDuration <= 0) {
    return { volume, startTime: 0, endTime: 0, trimmedDuration: 0 };
  }

  const maxStart = Math.max(0, totalDuration - MIN_TRIM_GAP_SECONDS);
  const startTime =
    typeof cue.startTime === 'number' && Number.isFinite(cue.startTime)
      ? Math.min(maxStart, Math.max(0, cue.startTime))
      : 0;

  const rawEnd =
    typeof cue.endTime === 'number' && Number.isFinite(cue.endTime) && cue.endTime > 0
      ? cue.endTime
      : totalDuration;

  const minEnd = Math.min(totalDuration, startTime + MIN_TRIM_GAP_SECONDS);
  const endTime = Math.min(totalDuration, Math.max(minEnd, rawEnd));

  return {
    volume,
    startTime,
    endTime,
    trimmedDuration: Math.max(0.01, endTime - startTime),
  };
}

export interface BoardColumn {
  id: string;
  title: string;
  color: ColumnColorId;
}

export interface ShowConfig {
  showName: string;
  columns: BoardColumn[];
  cues: CuePad[];
  playbackMode: PlaybackMode;
  secondTouchAction: SecondTouchAction;
  masterVolume: number;
}

export type VoiceState = 'playing' | 'paused' | 'fading';

export interface VoiceSnapshot {
  cueId: string;
  state: VoiceState;
  elapsed: number;
  duration: number;
  progress: number;
  startedOrder: number;
}

export interface PlaybackSnapshot {
  voices: Record<string, VoiceSnapshot>;
  activeCount: number;
  playingCount: number;
  pausedCount: number;
  fadingCount: number;
  primaryCueId: string | null;
  primaryElapsed: number;
  primaryDuration: number;
}

export interface StoredAudioFile {
  id: string;
  arrayBuffer: ArrayBuffer;
  mimeType: string;
  fileName: string;
  size: number;
}

export interface ExportedShowPayload {
  version: 1;
  exportedAt: string;
  config: ShowConfig;
  audioFiles: Record<
    string,
    {
      base64: string;
      mimeType: string;
      fileName: string;
      size: number;
    }
  >;
}

export function createDefaultShowConfig(): ShowConfig {
  return {
    showName: 'Live Show Deck',
    columns: [
      { id: 'col-show', title: 'Show', color: 'crimson' },
      { id: 'col-nadenk', title: 'Nadenk', color: 'purple' },
      { id: 'col-win', title: 'Win', color: 'emerald' },
      { id: 'col-extra', title: 'Extra', color: 'teal' },
      { id: 'col-inloop', title: 'Inloop', color: 'amber' },
    ],
    cues: [],
    playbackMode: 'single',
    secondTouchAction: 'fade',
    masterVolume: 0.9,
  };
}

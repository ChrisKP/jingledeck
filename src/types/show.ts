export type ColumnColorId =
  | 'crimson'
  | 'purple'
  | 'emerald'
  | 'teal'
  | 'amber'
  | 'cobalt'
  | 'orange'
  | 'rose';

export interface ColumnTheme {
  id: ColumnColorId;
  label: string;
  /** Primary resting pad color */
  padBg: string;
  /** Brightened / pressed pad color while playing */
  padActiveBg: string;
  /** Dimmed color when cue has already been played */
  padPlayedBg: string;
  /** Header subtle accent bar & swatch color */
  swatch: string;
  /** Active playing border highlight */
  activeRing: string;
}

export const COLUMN_THEMES: Record<ColumnColorId, ColumnTheme> = {
  crimson: {
    id: 'crimson',
    label: 'Crimson Red',
    padBg: '#c40f1d',
    padActiveBg: '#e21929',
    padPlayedBg: '#5c1118',
    swatch: '#d61524',
    activeRing: '#ff8a93',
  },
  purple: {
    id: 'purple',
    label: 'Broadcast Purple',
    padBg: '#8642cf',
    padActiveBg: '#9f57eb',
    padPlayedBg: '#3f2263',
    swatch: '#934ce0',
    activeRing: '#d8b4fe',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Green',
    padBg: '#048a5c',
    padActiveBg: '#07ab73',
    padPlayedBg: '#0c4532',
    swatch: '#059e68',
    activeRing: '#6ee7b7',
  },
  teal: {
    id: 'teal',
    label: 'Broadcast Teal',
    padBg: '#027db8',
    padActiveBg: '#0598de',
    padPlayedBg: '#0c3e59',
    swatch: '#038bcc',
    activeRing: '#7dd3fc',
  },
  amber: {
    id: 'amber',
    label: 'Amber Gold',
    padBg: '#c28000',
    padActiveBg: '#de9600',
    padPlayedBg: '#5c3f08',
    swatch: '#d68e00',
    activeRing: '#fde047',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt Blue',
    padBg: '#2752c7',
    padActiveBg: '#3867e8',
    padPlayedBg: '#182c66',
    swatch: '#2f5ee0',
    activeRing: '#93c5fd',
  },
  orange: {
    id: 'orange',
    label: 'Signal Orange',
    padBg: '#c44b0c',
    padActiveBg: '#e35c14',
    padPlayedBg: '#5e270b',
    swatch: '#d95611',
    activeRing: '#fdba74',
  },
  rose: {
    id: 'rose',
    label: 'Stage Rose',
    padBg: '#b51d60',
    padActiveBg: '#d42673',
    padPlayedBg: '#571231',
    swatch: '#c7226b',
    activeRing: '#f9a8d4',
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

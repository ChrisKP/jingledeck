import { BoardColumn, CuePad, StoredAudioFile } from '../types/show';

const SAMPLE_RATE = 44100;

interface DemoSpec {
  columnIndex: number;
  title: string;
  fileName: string;
  duration: number;
  render: (ctx: OfflineAudioContext, master: GainNode) => void;
}

function encodeAudioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return arrayBuffer;
}

function playNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType,
  gainPeak: number,
  attack = 0.015
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function createNoiseBurst(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  start: number,
  dur: number,
  filterFreq: number,
  gainPeak: number
): void {
  const frameCount = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, start);
  filter.Q.setValueAtTime(1.4, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.02, dur * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(start);
  src.stop(start + dur);
}

const DEMO_SPECS: DemoSpec[] = [
  // Column 0: Show
  {
    columnIndex: 0,
    title: 'Show Opener Fanfare',
    fileName: 'show_opener_fanfare.wav',
    duration: 5.5,
    render: (ctx, master) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, 0);
      filter.frequency.exponentialRampToValueAtTime(3600, 2.2);
      filter.connect(master);

      // Warm brassy chord hits: Cmaj9 -> Fmaj7 -> G13 -> Cmaj9
      const hits: Array<{ t: number; d: number; notes: number[] }> = [
        { t: 0.0, d: 1.0, notes: [130.81, 261.63, 329.63, 392.0, 493.88, 587.33] },
        { t: 1.05, d: 0.9, notes: [174.61, 261.63, 349.23, 440.0, 523.25] },
        { t: 2.0, d: 0.9, notes: [196.0, 293.66, 392.0, 493.88, 659.25] },
        { t: 2.95, d: 2.4, notes: [130.81, 261.63, 392.0, 523.25, 659.25, 783.99] },
      ];
      for (const hit of hits) {
        for (const freq of hit.notes) {
          playNote(ctx, filter, freq, hit.t, hit.d, 'sawtooth', 0.08, 0.04);
          playNote(ctx, master, freq * 0.5, hit.t, hit.d, 'triangle', 0.07, 0.03);
        }
      }
      // Bright bell sparkle on finale
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        playNote(ctx, master, f, 2.95 + idx * 0.07, 1.8, 'sine', 0.12, 0.005);
      });
    },
  },
  {
    columnIndex: 0,
    title: 'Walk-On Energy Bumper',
    fileName: 'walk_on_bumper.wav',
    duration: 4.5,
    render: (ctx, master) => {
      const bpm = 122;
      const step = 60 / bpm / 2;
      const bassNotes = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 110];
      for (let i = 0; i < 16; i++) {
        const t = i * step;
        if (i % 2 === 0) {
          // Kick
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.setValueAtTime(140, t);
          osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
          gain.gain.setValueAtTime(0.42, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          osc.connect(gain);
          gain.connect(master);
          osc.start(t);
          osc.stop(t + 0.2);
        } else {
          createNoiseBurst(ctx, master, t, 0.06, 6500, 0.12);
        }
        playNote(ctx, master, bassNotes[i % bassNotes.length], t, step * 0.9, 'sawtooth', 0.12, 0.01);
      }
      // Finale stab
      [220, 329.63, 440, 554.37, 659.25].forEach((f) => {
        playNote(ctx, master, f, 16 * step, 0.65, 'triangle', 0.13, 0.01);
      });
    },
  },

  // Column 1: Nadenk (Thinking)
  {
    columnIndex: 1,
    title: 'Quiz Thinking Bed',
    fileName: 'quiz_thinking_bed.wav',
    duration: 8.0,
    render: (ctx, master) => {
      const beat = 0.5;
      const melody = [392.0, 440.0, 493.88, 440.0, 392.0, 329.63, 392.0, 293.66];
      for (let i = 0; i < 15; i++) {
        const t = i * beat;
        // Crisp woodblock / clock tick
        playNote(ctx, master, i % 2 === 0 ? 1180 : 890, t, 0.055, 'sine', 0.18, 0.003);
        // Subtle plucked bass
        playNote(ctx, master, i % 4 < 2 ? 146.83 : 164.81, t, 0.35, 'triangle', 0.16, 0.01);
        // Light marimba pulse
        playNote(ctx, master, melody[i % melody.length], t + 0.25, 0.22, 'sine', 0.11, 0.006);
      }
      // Subtle resolution chime at end
      playNote(ctx, master, 587.33, 7.5, 0.48, 'sine', 0.14, 0.01);
    },
  },
  {
    columnIndex: 1,
    title: 'Time-Up Buzzer',
    fileName: 'time_up_buzzer.wav',
    duration: 2.0,
    render: (ctx, master) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, 0);
      filter.connect(master);

      playNote(ctx, filter, 155.56, 0.0, 1.5, 'sawtooth', 0.24, 0.01);
      playNote(ctx, filter, 146.83, 0.0, 1.5, 'square', 0.14, 0.01);
      playNote(ctx, filter, 77.78, 0.0, 1.6, 'triangle', 0.25, 0.01);
    },
  },

  // Column 2: Win
  {
    columnIndex: 2,
    title: 'Winner Fanfare',
    fileName: 'winner_fanfare.wav',
    duration: 4.0,
    render: (ctx, master) => {
      const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      arp.forEach((freq, idx) => {
        const t = idx * 0.11;
        playNote(ctx, master, freq, t, 0.7, 'triangle', 0.18, 0.008);
        playNote(ctx, master, freq * 0.5, t, 0.65, 'sine', 0.12, 0.008);
      });
      // Celebratory full chord sustain
      const chord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq) => {
        playNote(ctx, master, freq, 0.72, 3.0, 'triangle', 0.12, 0.03);
        playNote(ctx, master, freq, 0.72, 2.6, 'sine', 0.08, 0.02);
      });
    },
  },
  {
    columnIndex: 2,
    title: 'Correct Answer Ding',
    fileName: 'correct_answer_ding.wav',
    duration: 2.4,
    render: (ctx, master) => {
      playNote(ctx, master, 880.0, 0.0, 1.2, 'sine', 0.28, 0.004);
      playNote(ctx, master, 1760.0, 0.0, 0.7, 'sine', 0.11, 0.004);
      playNote(ctx, master, 1108.73, 0.14, 1.9, 'sine', 0.3, 0.004);
      playNote(ctx, master, 2217.46, 0.14, 1.1, 'sine', 0.11, 0.004);
    },
  },

  // Column 3: Extra
  {
    columnIndex: 3,
    title: 'Dramatic Reveal Sting',
    fileName: 'dramatic_reveal_sting.wav',
    duration: 3.4,
    render: (ctx, master) => {
      // Sub drop
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, 0);
      sub.frequency.exponentialRampToValueAtTime(36, 1.4);
      subGain.gain.setValueAtTime(0.45, 0);
      subGain.gain.exponentialRampToValueAtTime(0.0001, 2.8);
      sub.connect(subGain);
      subGain.connect(master);
      sub.start(0);
      sub.stop(2.9);

      // Suspense chord
      [220, 261.63, 311.13, 415.3].forEach((f) => {
        playNote(ctx, master, f, 0.02, 3.1, 'sawtooth', 0.06, 0.05);
      });
      createNoiseBurst(ctx, master, 0.0, 0.9, 1800, 0.22);
    },
  },
  {
    columnIndex: 3,
    title: 'PA Line Check 1kHz',
    fileName: 'pa_line_check_1khz.wav',
    duration: 3.0,
    render: (ctx, master) => {
      // Clean -12dB 1kHz test tone with gentle fade-in/out
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1000, 0);
      gain.gain.setValueAtTime(0.0001, 0);
      gain.gain.linearRampToValueAtTime(0.22, 0.05);
      gain.gain.setValueAtTime(0.22, 2.9);
      gain.gain.linearRampToValueAtTime(0.0001, 2.98);
      osc.connect(gain);
      gain.connect(master);
      osc.start(0);
      osc.stop(3.0);
    },
  },

  // Column 4: Inloop (Walk-in Music)
  {
    columnIndex: 4,
    title: 'Walk-In Lounge Rhodes',
    fileName: 'walk_in_lounge_rhodes.wav',
    duration: 9.0,
    render: (ctx, master) => {
      const chords: Array<{ t: number; notes: number[] }> = [
        { t: 0.0, notes: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
        { t: 2.2, notes: [220.0, 261.63, 329.63, 392.0] }, // Am7
        { t: 4.4, notes: [293.66, 349.23, 440.0, 523.25] }, // Dm7
        { t: 6.6, notes: [196.0, 293.66, 349.23, 440.0, 493.88] }, // G9
      ];
      for (const ch of chords) {
        ch.notes.forEach((f, idx) => {
          playNote(ctx, master, f, ch.t + idx * 0.035, 2.2, 'sine', 0.13, 0.025);
          playNote(ctx, master, f * 2, ch.t + idx * 0.035, 0.7, 'sine', 0.03, 0.01);
        });
      }
      // Soft shaker pulse
      for (let i = 0; i < 18; i++) {
        createNoiseBurst(ctx, master, i * 0.5, 0.05, 5200, i % 2 === 0 ? 0.06 : 0.035);
      }
    },
  },
  {
    columnIndex: 4,
    title: 'Doors Open Chime',
    fileName: 'doors_open_chime.wav',
    duration: 4.2,
    render: (ctx, master) => {
      const notes = [523.25, 659.25, 783.99, 523.25];
      notes.forEach((freq, i) => {
        const t = i * 0.55;
        playNote(ctx, master, freq, t, 1.9, 'sine', 0.22, 0.008);
        playNote(ctx, master, freq * 2, t, 1.1, 'triangle', 0.05, 0.008);
      });
    },
  },
];

export async function generateBuiltInDemoCues(columns: BoardColumn[]): Promise<{
  cues: CuePad[];
  audioFiles: StoredAudioFile[];
}> {
  if (columns.length === 0) {
    return { cues: [], audioFiles: [] };
  }

  const cues: CuePad[] = [];
  const audioFiles: StoredAudioFile[] = [];
  const now = Date.now();

  for (let i = 0; i < DEMO_SPECS.length; i++) {
    const spec = DEMO_SPECS[i];
    const targetColumn = columns[spec.columnIndex % columns.length];
    const frameCount = Math.ceil(spec.duration * SAMPLE_RATE);
    const offlineCtx = new OfflineAudioContext(2, frameCount, SAMPLE_RATE);
    const master = offlineCtx.createGain();
    master.gain.setValueAtTime(0.85, 0);
    master.connect(offlineCtx.destination);

    spec.render(offlineCtx, master);
    const rendered = await offlineCtx.startRendering();
    const wavBuffer = encodeAudioBufferToWav(rendered);

    const id = `demo-${now}-${i}-${Math.random().toString(36).slice(2, 7)}`;

    cues.push({
      id,
      columnId: targetColumn.id,
      title: spec.title,
      fileName: spec.fileName,
      mimeType: 'audio/wav',
      duration: rendered.duration,
      size: wavBuffer.byteLength,
      played: false,
      createdAt: now + i,
    });

    audioFiles.push({
      id,
      arrayBuffer: wavBuffer,
      mimeType: 'audio/wav',
      fileName: spec.fileName,
      size: wavBuffer.byteLength,
    });
  }

  return { cues, audioFiles };
}

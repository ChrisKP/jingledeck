import {
  ExportedShowPayload,
  ShowConfig,
  StoredAudioFile,
  createDefaultShowConfig,
} from '../types/show';

const DB_NAME = 'stagedeck-cartwall-db';
const DB_VERSION = 1;
const STORE_CONFIG = 'config';
const STORE_AUDIO = 'audioFiles';
const CONFIG_KEY = 'activeShow';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CONFIG)) {
        db.createObjectStore(STORE_CONFIG);
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function loadShowConfig(): Promise<ShowConfig | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CONFIG, 'readonly');
  const store = tx.objectStore(STORE_CONFIG);
  const saved = await requestToPromise<ShowConfig | undefined>(store.get(CONFIG_KEY));
  return saved ?? null;
}

export async function saveShowConfig(config: ShowConfig): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CONFIG, 'readwrite');
  tx.objectStore(STORE_CONFIG).put(config, CONFIG_KEY);
  await transactionComplete(tx);
}

export async function saveAudioFile(file: StoredAudioFile): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_AUDIO, 'readwrite');
  tx.objectStore(STORE_AUDIO).put(file);
  await transactionComplete(tx);
}

export async function saveAudioFilesBatch(files: StoredAudioFile[]): Promise<void> {
  if (files.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(STORE_AUDIO, 'readwrite');
  const store = tx.objectStore(STORE_AUDIO);
  for (const file of files) {
    store.put(file);
  }
  await transactionComplete(tx);
}

export async function getAudioFile(cueId: string): Promise<StoredAudioFile | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_AUDIO, 'readonly');
  const record = await requestToPromise<StoredAudioFile | undefined>(
    tx.objectStore(STORE_AUDIO).get(cueId)
  );
  return record ?? null;
}

export async function getAllAudioFiles(): Promise<StoredAudioFile[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_AUDIO, 'readonly');
  const records = await requestToPromise<StoredAudioFile[]>(
    tx.objectStore(STORE_AUDIO).getAll()
  );
  return records ?? [];
}

export async function deleteAudioFile(cueId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_AUDIO, 'readwrite');
  tx.objectStore(STORE_AUDIO).delete(cueId);
  await transactionComplete(tx);
}

export async function deleteAudioFiles(cueIds: string[]): Promise<void> {
  if (cueIds.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(STORE_AUDIO, 'readwrite');
  const store = tx.objectStore(STORE_AUDIO);
  for (const id of cueIds) {
    store.delete(id);
  }
  await transactionComplete(tx);
}

export async function clearAllShowData(): Promise<ShowConfig> {
  const db = await openDatabase();
  const freshConfig = createDefaultShowConfig();
  const tx = db.transaction([STORE_CONFIG, STORE_AUDIO], 'readwrite');
  tx.objectStore(STORE_AUDIO).clear();
  tx.objectStore(STORE_CONFIG).put(freshConfig, CONFIG_KEY);
  await transactionComplete(tx);
  return freshConfig;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    chunks.push(String.fromCharCode.apply(null, Array.from(slice)));
  }
  return btoa(chunks.join(''));
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function exportShowToPayload(config: ShowConfig): Promise<ExportedShowPayload> {
  const allFiles = await getAllAudioFiles();
  const cueIdSet = new Set(config.cues.map((c) => c.id));
  const audioFiles: ExportedShowPayload['audioFiles'] = {};

  for (const file of allFiles) {
    if (!cueIdSet.has(file.id)) continue;
    audioFiles[file.id] = {
      base64: arrayBufferToBase64(file.arrayBuffer),
      mimeType: file.mimeType,
      fileName: file.fileName,
      size: file.size,
    };
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    config,
    audioFiles,
  };
}

export async function importShowFromPayload(rawJson: string): Promise<ShowConfig> {
  const parsed = JSON.parse(rawJson) as Partial<ExportedShowPayload>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.config ||
    !Array.isArray(parsed.config.columns) ||
    !Array.isArray(parsed.config.cues)
  ) {
    throw new Error('Invalid show backup file format.');
  }

  const defaults = createDefaultShowConfig();
  const sanitizedCues = parsed.config.cues.map((cue) => {
    const duration =
      typeof cue.duration === 'number' && Number.isFinite(cue.duration) && cue.duration >= 0
        ? cue.duration
        : 0;
    const volume =
      typeof cue.volume === 'number' && Number.isFinite(cue.volume)
        ? Math.min(1.5, Math.max(0, cue.volume))
        : 1.0;
    const startTime =
      typeof cue.startTime === 'number' && Number.isFinite(cue.startTime) && cue.startTime >= 0
        ? Math.min(duration, cue.startTime)
        : 0;
    const endTime =
      typeof cue.endTime === 'number' && Number.isFinite(cue.endTime) && cue.endTime > startTime
        ? Math.min(duration > 0 ? duration : cue.endTime, cue.endTime)
        : duration;

    return {
      ...cue,
      duration,
      volume,
      startTime,
      endTime,
    };
  });

  const sanitizedConfig: ShowConfig = {
    showName:
      typeof parsed.config.showName === 'string' && parsed.config.showName.trim()
        ? parsed.config.showName.trim()
        : defaults.showName,
    columns: parsed.config.columns,
    cues: sanitizedCues,
    playbackMode: parsed.config.playbackMode === 'multi' ? 'multi' : 'single',
    secondTouchAction:
      parsed.config.secondTouchAction === 'stop' ||
      parsed.config.secondTouchAction === 'retrigger'
        ? parsed.config.secondTouchAction
        : 'fade',
    masterVolume:
      typeof parsed.config.masterVolume === 'number'
        ? Math.min(1, Math.max(0, parsed.config.masterVolume))
        : defaults.masterVolume,
  };

  const audioEntries = parsed.audioFiles ?? {};
  const audioRecords: StoredAudioFile[] = [];

  for (const cue of sanitizedConfig.cues) {
    const encoded = audioEntries[cue.id];
    if (encoded && typeof encoded.base64 === 'string') {
      const arrayBuffer = base64ToArrayBuffer(encoded.base64);
      audioRecords.push({
        id: cue.id,
        arrayBuffer,
        mimeType: encoded.mimeType || cue.mimeType || 'audio/mpeg',
        fileName: encoded.fileName || cue.fileName || `${cue.title}.mp3`,
        size: encoded.size || arrayBuffer.byteLength,
      });
    }
  }

  const db = await openDatabase();
  const tx = db.transaction([STORE_CONFIG, STORE_AUDIO], 'readwrite');
  const audioStore = tx.objectStore(STORE_AUDIO);
  audioStore.clear();
  for (const record of audioRecords) {
    audioStore.put(record);
  }
  tx.objectStore(STORE_CONFIG).put(sanitizedConfig, CONFIG_KEY);
  await transactionComplete(tx);

  return sanitizedConfig;
}

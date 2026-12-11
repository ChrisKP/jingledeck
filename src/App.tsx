import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FolderPlus, Music2, Plus, SlidersHorizontal } from 'lucide-react';
import { audioEngine } from './audio/AudioEngine';
import { generateBuiltInDemoCues } from './audio/SynthDemoGenerator';
import { ColumnModal } from './components/ColumnModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CueColumn } from './components/CueColumn';
import { CueEditModal } from './components/CueEditModal';
import { CueSettingsModal } from './components/CueSettingsModal';
import { MasterTransportBar } from './components/MasterTransportBar';
import { SettingsModal } from './components/SettingsModal';
import { UpdatePrompt } from './components/UpdatePrompt';
import { useShowHardwareGuards } from './hooks/useShowHardwareGuards';
import {
  clearAllShowData,
  deleteAudioFile,
  deleteAudioFiles,
  exportShowToPayload,
  importShowFromPayload,
  loadShowConfig,
  saveAudioFilesBatch,
  saveShowConfig,
} from './storage/ShowDatabase';
import {
  BoardColumn,
  COLUMN_THEMES,
  ColumnColorId,
  CuePad,
  PadStyle,
  PlaybackMode,
  PlaybackSnapshot,
  SecondTouchAction,
  ShowConfig,
  StoredAudioFile,
  createDefaultShowConfig,
  getCuePlaybackParams,
} from './types/show';
import { cleanAudioTitle } from './utils/timeFormat';

const EMPTY_SNAPSHOT: PlaybackSnapshot = {
  voices: {},
  activeCount: 0,
  playingCount: 0,
  pausedCount: 0,
  fadingCount: 0,
  primaryCueId: null,
  primaryElapsed: 0,
  primaryDuration: 0,
};

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'error';
}

export default function App() {
  useShowHardwareGuards();

  const [config, setConfig] = useState<ShowConfig>(() => createDefaultShowConfig());
  const [isHydrated, setIsHydrated] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const [columnModal, setColumnModal] = useState<
    { mode: 'create' } | { mode: 'edit'; column: BoardColumn } | null
  >(null);
  const [editingCue, setEditingCue] = useState<CuePad | null>(null);
  const [settingsCue, setSettingsCue] = useState<CuePad | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    { type: 'column'; column: BoardColumn } | { type: 'cue'; cue: CuePad } | null
  >(null);

  const [snapshot, setSnapshot] = useState<PlaybackSnapshot>(EMPTY_SNAPSHOT);
  const [columnAutoNext, setColumnAutoNext] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem('jingledeck_columnAutoNext');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [padStyle, setPadStyle] = useState<PadStyle>(() => {
    try {
      const saved = window.localStorage.getItem('jingledeck_padStyle');
      return saved === 'dark' ? 'dark' : 'colored';
    } catch {
      return 'colored';
    }
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const configRef = useRef(config);
  const columnAutoNextRef = useRef(columnAutoNext);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    columnAutoNextRef.current = columnAutoNext;
  }, [columnAutoNext]);

  const showToast = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  // Pre-wake AudioContext on any user interaction (touchstart, pointerdown, keydown)
  // and on page lifecycle resume (visibilitychange, pageshow) so audio is running before a tap finishes.
  useEffect(() => {
    const handleInteractionWake = () => {
      audioEngine.warmUp();
    };
    const handleVisibilityWake = () => {
      if (document.visibilityState === 'visible') {
        audioEngine.warmUp();
      }
    };
    const handlePageShowWake = () => {
      audioEngine.warmUp();
    };

    const passiveCapture: AddEventListenerOptions = {
      passive: true,
      capture: true,
    };

    window.addEventListener('pointerdown', handleInteractionWake, passiveCapture);
    window.addEventListener('touchstart', handleInteractionWake, passiveCapture);
    window.addEventListener('keydown', handleInteractionWake, passiveCapture);
    window.addEventListener('pageshow', handlePageShowWake);
    document.addEventListener('visibilitychange', handleVisibilityWake);

    return () => {
      window.removeEventListener('pointerdown', handleInteractionWake, {
        capture: true,
      });
      window.removeEventListener('touchstart', handleInteractionWake, {
        capture: true,
      });
      window.removeEventListener('keydown', handleInteractionWake, {
        capture: true,
      });
      window.removeEventListener('pageshow', handlePageShowWake);
      document.removeEventListener('visibilitychange', handleVisibilityWake);
    };
  }, []);

  // Hydrate board config from IndexedDB on first load and pre-decode all cues into RAM
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await loadShowConfig();
        if (cancelled) return;
        if (saved && Array.isArray(saved.columns) && saved.columns.length > 0) {
          setConfig(saved);
          audioEngine.setMasterVolume(saved.masterVolume);
          void audioEngine.preloadShowCues(saved.cues.map((c) => c.id));
        } else {
          const initial = createDefaultShowConfig();
          setConfig(initial);
          audioEngine.setMasterVolume(initial.masterVolume);
          await saveShowConfig(initial);
        }
      } catch {
        if (!cancelled) {
          showToast('Offline storage could not be initialized.', 'error');
        }
      } finally {
        if (!cancelled) setIsHydrated(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [showToast]);

  // Persist config changes to IndexedDB after hydration
  const persistConfig = useCallback((updater: (prev: ShowConfig) => ShowConfig) => {
    setConfig((prev) => {
      const next = updater(prev);
      void saveShowConfig(next).catch(() => {});
      return next;
    });
  }, []);

  // Subscribe to audio engine completion & state transitions
  useEffect(() => {
    const unsubFinish = audioEngine.subscribeCueFinished((cueId, completedNormally) => {
      persistConfig((prev) => ({
        ...prev,
        cues: prev.cues.map((c) => (c.id === cueId ? { ...c, played: true } : c)),
      }));

      // Only auto-advance when the track finished naturally at the end of its audio buffer
      if (!completedNormally) return;

      const currentConfig = configRef.current;
      const finishedCue = currentConfig.cues.find((c) => c.id === cueId);
      if (!finishedCue) return;

      const isColAutoNext = Boolean(columnAutoNextRef.current[finishedCue.columnId]);
      if (!isColAutoNext) return;

      const colCues = currentConfig.cues.filter(
        (c) => c.columnId === finishedCue.columnId
      );
      const currentIdx = colCues.findIndex((c) => c.id === cueId);
      if (currentIdx < 0) return;

      // Locate next loaded (non-empty) pad directly below in the same column without wrapping
      const nextCue = colCues
        .slice(currentIdx + 1)
        .find((c) => c.duration > 0 && c.size > 0);
      if (!nextCue) return;

      const nextParams = getCuePlaybackParams(nextCue);
      void Promise.resolve(
        audioEngine.triggerCue(
          nextCue.id,
          currentConfig.playbackMode,
          currentConfig.secondTouchAction,
          {
            volume: nextParams.volume,
            startTime: nextParams.startTime,
            endTime: nextParams.endTime,
          }
        )
      ).catch(() => {});
    });

    const unsubState = audioEngine.subscribeStateChange(() => {
      setSnapshot(audioEngine.getPlaybackSnapshot());
    });

    return () => {
      unsubFinish();
      unsubState();
    };
  }, [persistConfig]);

  // 60fps requestAnimationFrame loop only while at least one cue is playing or fading
  useEffect(() => {
    const needsAnimation = snapshot.playingCount > 0 || snapshot.fadingCount > 0;
    if (!needsAnimation) return;

    let rafId = 0;
    const tick = () => {
      const next = audioEngine.getPlaybackSnapshot();
      setSnapshot(next);
      if (next.playingCount > 0 || next.fadingCount > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(rafId);
  }, [snapshot.playingCount, snapshot.fadingCount]);

  // Preload cue lookup map
  const cueById = useMemo(() => {
    const map = new Map<string, CuePad>();
    for (const cue of config.cues) {
      map.set(cue.id, cue);
    }
    return map;
  }, [config.cues]);

  const cuesByColumn = useMemo(() => {
    const grouped: Record<string, CuePad[]> = {};
    for (const col of config.columns) {
      grouped[col.id] = [];
    }
    for (const cue of config.cues) {
      if (!grouped[cue.columnId]) {
        grouped[cue.columnId] = [];
      }
      grouped[cue.columnId].push(cue);
    }
    return grouped;
  }, [config.columns, config.cues]);

  const isColumnAutoNextEnabled = useCallback(
    (columnId: string): boolean => Boolean(columnAutoNext[columnId]),
    [columnAutoNext]
  );

  const handleToggleColumnAutoNext = useCallback((columnId: string) => {
    setColumnAutoNext((prev) => {
      const nextMap = { ...prev, [columnId]: !prev[columnId] };
      try {
        window.localStorage.setItem(
          'jingledeck_columnAutoNext',
          JSON.stringify(nextMap)
        );
      } catch {
        // Ignore storage write errors
      }
      return nextMap;
    });
  }, []);

  const queuedNextCueIds = useMemo(() => {
    const queued = new Set<string>();
    for (const col of config.columns) {
      if (!isColumnAutoNextEnabled(col.id)) continue;
      const colCues = cuesByColumn[col.id] ?? [];
      for (let i = 0; i < colCues.length; i++) {
        const voice = snapshot.voices[colCues[i].id];
        if (voice && voice.state === 'playing') {
          const nextCue = colCues
            .slice(i + 1)
            .find((c) => c.duration > 0 && c.size > 0);
          if (nextCue && !snapshot.voices[nextCue.id]) {
            queued.add(nextCue.id);
          }
        }
      }
    }
    return queued;
  }, [config.columns, cuesByColumn, snapshot.voices, isColumnAutoNextEnabled]);

  const primaryCue = snapshot.primaryCueId
    ? (cueById.get(snapshot.primaryCueId) ?? null)
    : null;
  const primaryCueTitle = primaryCue?.title ?? null;
  const primaryColumnObj = primaryCue
    ? (config.columns.find((col) => col.id === primaryCue.columnId) ?? null)
    : null;
  const primaryCueColumn = primaryColumnObj?.title ?? null;
  const primaryCueColor = primaryColumnObj
    ? (COLUMN_THEMES[primaryColumnObj.color]?.swatch ?? null)
    : null;

  // Audio Transport Actions (synchronous zero-latency hot path when pre-decoded)
  const handleTriggerCue = useCallback(
    (cueId: string) => {
      try {
        const cue = cueById.get(cueId);
        const params = cue ? getCuePlaybackParams(cue) : undefined;
        const result = audioEngine.triggerCue(
          cueId,
          config.playbackMode,
          config.secondTouchAction,
          params
            ? {
                volume: params.volume,
                startTime: params.startTime,
                endTime: params.endTime,
              }
            : undefined
        );
        if (result instanceof Promise) {
          void result
            .then((ok) => {
              if (!ok) {
                showToast('Audio data missing for this cue.', 'error');
              }
            })
            .catch(() => {
              showToast('Unable to decode or play this audio file.', 'error');
            });
        } else if (!result) {
          showToast('Audio data missing for this cue.', 'error');
        }
      } catch {
        showToast('Unable to decode or play this audio file.', 'error');
      }
    },
    [cueById, config.playbackMode, config.secondTouchAction, showToast]
  );

  const handleStopAll = useCallback(() => {
    audioEngine.stopAll();
  }, []);

  const handleFadeOutAll = useCallback(() => {
    audioEngine.fadeOutAll(2.0);
  }, []);

  const handleTogglePauseResume = useCallback(() => {
    audioEngine.togglePauseResumeAll();
  }, []);

  const handleChangePlaybackMode = useCallback(
    (mode: PlaybackMode) => {
      persistConfig((prev) => ({ ...prev, playbackMode: mode }));
    },
    [persistConfig]
  );

  const handleChangeMasterVolume = useCallback(
    (volume: number) => {
      audioEngine.setMasterVolume(volume);
      persistConfig((prev) => ({ ...prev, masterVolume: volume }));
    },
    [persistConfig]
  );

  // Batch Audio File Import (File Picker or Drag & Drop)
  const handleImportFiles = useCallback(
    async (columnId: string, fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((file) => {
        const lower = file.name.toLowerCase();
        return (
          file.type.startsWith('audio/') ||
          /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(lower)
        );
      });

      if (files.length === 0) {
        showToast('No supported audio files found (MP3, WAV, OGG, M4A).', 'error');
        return;
      }

      setIsBusy(true);
      const newCues: CuePad[] = [];
      const newRecords: StoredAudioFile[] = [];
      let failedCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const arrayBuffer = await file.arrayBuffer();
          const id = `cue-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;
          const decoded = await audioEngine.decodeAndCacheArrayBuffer(id, arrayBuffer);

          newCues.push({
            id,
            columnId,
            title: cleanAudioTitle(file.name),
            fileName: file.name,
            mimeType: file.type || 'audio/mpeg',
            duration: decoded.duration,
            size: arrayBuffer.byteLength,
            played: false,
            createdAt: Date.now() + i,
          });

          newRecords.push({
            id,
            arrayBuffer,
            mimeType: file.type || 'audio/mpeg',
            fileName: file.name,
            size: arrayBuffer.byteLength,
          });
        } catch {
          failedCount++;
        }
      }

      if (newRecords.length > 0) {
        try {
          await saveAudioFilesBatch(newRecords);
          persistConfig((prev) => ({
            ...prev,
            cues: [...prev.cues, ...newCues],
          }));
          const colTitle =
            config.columns.find((c) => c.id === columnId)?.title ?? 'column';
          showToast(
            `Imported ${newCues.length} track${newCues.length === 1 ? '' : 's'} into ${colTitle}${
              failedCount > 0 ? ` (${failedCount} skipped)` : ''
            }.`
          );
        } catch {
          showToast('Failed saving audio files to offline storage.', 'error');
        }
      } else if (failedCount > 0) {
        showToast('Could not decode the selected audio file(s).', 'error');
      }

      setIsBusy(false);
    },
    [config.columns, persistConfig, showToast]
  );

  // Generate Built-in Synthesized Demo Jingles
  const handleGenerateDemoJingles = useCallback(async () => {
    setIsBusy(true);
    try {
      const { cues, audioFiles } = await generateBuiltInDemoCues(config.columns);
      await saveAudioFilesBatch(audioFiles);
      persistConfig((prev) => ({
        ...prev,
        cues: [...prev.cues, ...cues],
      }));
      void audioEngine.preloadShowCues(cues.map((c) => c.id));
      showToast(`Generated ${cues.length} built-in demo jingles across your columns.`);
      setSettingsOpen(false);
    } catch {
      showToast('Could not generate synthesized demo cues.', 'error');
    } finally {
      setIsBusy(false);
    }
  }, [config.columns, persistConfig, showToast]);

  // Column Management
  const handleSaveColumn = useCallback(
    (title: string, color: ColumnColorId) => {
      if (!columnModal) return;
      if (columnModal.mode === 'create') {
        const newColumn: BoardColumn = {
          id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          color,
        };
        persistConfig((prev) => ({
          ...prev,
          columns: [...prev.columns, newColumn],
        }));
        showToast(`Added column "${title}".`);
      } else {
        const targetId = columnModal.column.id;
        persistConfig((prev) => ({
          ...prev,
          columns: prev.columns.map((c) =>
            c.id === targetId ? { ...c, title, color } : c
          ),
        }));
      }
      setColumnModal(null);
    },
    [columnModal, persistConfig, showToast]
  );

  const handleMoveColumn = useCallback(
    (columnId: string, direction: -1 | 1) => {
      persistConfig((prev) => {
        const index = prev.columns.findIndex((c) => c.id === columnId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= prev.columns.length) return prev;
        const copy = [...prev.columns];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...prev, columns: copy };
      });
    },
    [persistConfig]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete) return;

    if (pendingDelete.type === 'cue') {
      const { cue } = pendingDelete;
      audioEngine.stopCue(cue.id);
      audioEngine.evictCache(cue.id);
      await deleteAudioFile(cue.id).catch(() => {});
      persistConfig((prev) => ({
        ...prev,
        cues: prev.cues.filter((c) => c.id !== cue.id),
      }));
      showToast(`Deleted "${cue.title}".`);
    } else {
      const { column } = pendingDelete;
      const cueIdsToRemove = config.cues
        .filter((c) => c.columnId === column.id)
        .map((c) => c.id);
      for (const id of cueIdsToRemove) {
        audioEngine.stopCue(id);
        audioEngine.evictCache(id);
      }
      await deleteAudioFiles(cueIdsToRemove).catch(() => {});
      persistConfig((prev) => ({
        ...prev,
        columns: prev.columns.filter((c) => c.id !== column.id),
        cues: prev.cues.filter((c) => c.columnId !== column.id),
      }));
      showToast(`Deleted column "${column.title}".`);
    }

    setPendingDelete(null);
  }, [pendingDelete, config.cues, persistConfig, showToast]);

  // Cue Management
  const handleMoveCue = useCallback(
    (cueId: string, direction: -1 | 1) => {
      persistConfig((prev) => {
        const targetCue = prev.cues.find((c) => c.id === cueId);
        if (!targetCue) return prev;

        const colCueIds = prev.cues
          .filter((c) => c.columnId === targetCue.columnId)
          .map((c) => c.id);
        const pos = colCueIds.indexOf(cueId);
        const swapPos = pos + direction;
        if (pos < 0 || swapPos < 0 || swapPos >= colCueIds.length) return prev;

        const otherCueId = colCueIds[swapPos];
        const globalIndexA = prev.cues.findIndex((c) => c.id === cueId);
        const globalIndexB = prev.cues.findIndex((c) => c.id === otherCueId);
        const nextCues = [...prev.cues];
        [nextCues[globalIndexA], nextCues[globalIndexB]] = [
          nextCues[globalIndexB],
          nextCues[globalIndexA],
        ];
        return { ...prev, cues: nextCues };
      });
    },
    [persistConfig]
  );

  const handleSaveCueEdit = useCallback(
    (cueId: string, updates: { title: string; columnId: string; played: boolean }) => {
      persistConfig((prev) => ({
        ...prev,
        cues: prev.cues.map((c) => (c.id === cueId ? { ...c, ...updates } : c)),
      }));
      setEditingCue(null);
    },
    [persistConfig]
  );

  const handleSaveCueSettings = useCallback(
    (cueId: string, updates: { volume: number; startTime: number; endTime: number }) => {
      persistConfig((prev) => ({
        ...prev,
        cues: prev.cues.map((c) => (c.id === cueId ? { ...c, ...updates } : c)),
      }));
      setSettingsCue(null);
      showToast('Saved cue volume & trim settings.');
    },
    [persistConfig, showToast]
  );

  // Settings & Backup Actions
  const handleExportShow = useCallback(async () => {
    setIsBusy(true);
    try {
      const payload = await exportShowToPayload(config);
      const json = JSON.stringify(payload);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const safeName = config.showName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'stagedeck-show';
      const dateTag = new Date().toISOString().slice(0, 10);

      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeName}-${dateTag}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast('Exported show backup (.json) with embedded audio.');
    } catch {
      showToast('Failed to export show backup.', 'error');
    } finally {
      setIsBusy(false);
    }
  }, [config, showToast]);

  const handleImportShowFile = useCallback(
    async (file: File) => {
      setIsBusy(true);
      try {
        const text = await file.text();
        audioEngine.stopAll();
        audioEngine.evictCache();
        const restored = await importShowFromPayload(text);
        setConfig(restored);
        audioEngine.setMasterVolume(restored.masterVolume);
        void audioEngine.preloadShowCues(restored.cues.map((c) => c.id));
        setSettingsOpen(false);
        showToast(
          `Imported "${restored.showName}" (${restored.cues.length} cues).`
        );
      } catch {
        showToast('Invalid or corrupted show backup (.json) file.', 'error');
      } finally {
        setIsBusy(false);
      }
    },
    [showToast]
  );

  const handleClearBoard = useCallback(async () => {
    setIsBusy(true);
    try {
      audioEngine.stopAll();
      audioEngine.evictCache();
      const fresh = await clearAllShowData();
      setConfig(fresh);
      audioEngine.setMasterVolume(fresh.masterVolume);
      setSettingsOpen(false);
      showToast('Board cleared and reset to default columns.');
    } catch {
      showToast('Could not reset board data.', 'error');
    } finally {
      setIsBusy(false);
    }
  }, [showToast]);

  const handleResetAllPlayed = useCallback(() => {
    persistConfig((prev) => ({
      ...prev,
      cues: prev.cues.map((c) => ({ ...c, played: false })),
    }));
    showToast('All cue pads reset to Ready.');
  }, [persistConfig, showToast]);

  const handleUpdateShowName = useCallback(
    (showName: string) => {
      persistConfig((prev) => ({ ...prev, showName }));
    },
    [persistConfig]
  );

  const handleUpdateSecondTouch = useCallback(
    (secondTouchAction: SecondTouchAction) => {
      persistConfig((prev) => ({ ...prev, secondTouchAction }));
    },
    [persistConfig]
  );

  const handleUpdatePadStyle = useCallback((style: PadStyle) => {
    setPadStyle(style);
    try {
      window.localStorage.setItem('jingledeck_padStyle', style);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const handleEditHoldHint = useCallback(() => {
    showToast('Hold Edit Mode for 1 second while audio is playing.');
  }, [showToast]);

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#0a0c10] text-zinc-100">
      {/* Top Master Transport Bar */}
      <MasterTransportBar
        showName={config.showName}
        snapshot={snapshot}
        primaryCueTitle={primaryCueTitle}
        primaryCueColumn={primaryCueColumn}
        primaryCueColor={primaryCueColor}
        playbackMode={config.playbackMode}
        masterVolume={config.masterVolume}
        editMode={editMode}
        onStopAll={handleStopAll}
        onFadeOutAll={handleFadeOutAll}
        onTogglePauseResume={handleTogglePauseResume}
        onChangePlaybackMode={handleChangePlaybackMode}
        onChangeMasterVolume={handleChangeMasterVolume}
        onToggleEditMode={() => setEditMode((prev) => !prev)}
        onEditHoldHint={handleEditHoldHint}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Contextual Edit Mode Toolbar */}
      {editMode && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#1c1a14] border-b border-amber-500/35">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-amber-200">
            <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Edit Mode active — hold any pad for volume & trim settings, reorder items, or drop audio files onto any column.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setColumnModal({ mode: 'create' })}
              className="min-h-[44px] px-3.5 rounded-md bg-amber-500 text-zinc-950 text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap active:bg-amber-400"
            >
              <FolderPlus className="w-4 h-4 shrink-0" />
              <span>Add Column</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={handleGenerateDemoJingles}
              className="min-h-[44px] px-3.5 rounded-md bg-[#262b3a] border border-white/15 text-zinc-100 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap active:bg-[#31384c] disabled:opacity-45"
            >
              <Music2 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Load Demo Jingles</span>
            </button>
          </div>
        </div>
      )}

      {/* First-Load Empty Board Quickstart Bar */}
      {isHydrated && config.cues.length === 0 && !editMode && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#121621] border-b border-white/10">
          <p className="text-xs sm:text-sm text-zinc-300">
            Your show deck is empty. Generate built-in synthesized test jingles to try playback immediately, or import your own audio files.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleGenerateDemoJingles}
              className="min-h-[48px] px-4 rounded-md bg-amber-500 text-zinc-950 text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap active:bg-amber-400 disabled:opacity-50"
            >
              <Music2 className="w-4 h-4 shrink-0" />
              <span>{isBusy ? 'Generating...' : 'Generate Demo Jingles'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditMode(true)}
              className="min-h-[48px] px-4 rounded-md bg-[#252b3b] border border-white/15 text-zinc-100 text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap active:bg-[#31394f]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Edit Columns & Import</span>
            </button>
          </div>
        </div>
      )}

      {/* Multi-Column Tactile Cue Grid (bottom safe-area buffer prevents accidental home-bar swipes) */}
      <main
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="no-touch-callout select-none flex-1 min-h-0 flex overflow-x-auto overflow-y-hidden cartwall-scroll bg-[#0a0c10] pb-[calc(14px+env(safe-area-inset-bottom))]"
      >
        {config.columns.map((column, index) => (
          <CueColumn
            key={column.id}
            column={column}
            cues={cuesByColumn[column.id] ?? []}
            voices={snapshot.voices}
            padStyle={padStyle}
            autoNextEnabled={isColumnAutoNextEnabled(column.id)}
            queuedNextCueIds={queuedNextCueIds}
            editMode={editMode}
            isFirst={index === 0}
            isLast={index === config.columns.length - 1}
            canDeleteColumn={config.columns.length > 1}
            onTriggerCue={handleTriggerCue}
            onToggleColumnAutoNext={handleToggleColumnAutoNext}
            onImportFiles={handleImportFiles}
            onEditColumn={(col) => setColumnModal({ mode: 'edit', column: col })}
            onMoveColumnLeft={(id) => handleMoveColumn(id, -1)}
            onMoveColumnRight={(id) => handleMoveColumn(id, 1)}
            onDeleteColumn={(col) => setPendingDelete({ type: 'column', column: col })}
            onOpenCueSettings={(cue) => setSettingsCue(cue)}
            onEditCue={(cue) => setEditingCue(cue)}
            onMoveCueUp={(id) => handleMoveCue(id, -1)}
            onMoveCueDown={(id) => handleMoveCue(id, 1)}
            onDeleteCue={(cue) => setPendingDelete({ type: 'cue', cue })}
          />
        ))}
      </main>

      {/* Modals */}
      {columnModal && (
        <ColumnModal
          mode={columnModal.mode}
          initialColumn={columnModal.mode === 'edit' ? columnModal.column : undefined}
          onSave={handleSaveColumn}
          onClose={() => setColumnModal(null)}
        />
      )}

      {editingCue && (
        <CueEditModal
          cue={editingCue}
          columns={config.columns}
          onSave={handleSaveCueEdit}
          onClose={() => setEditingCue(null)}
        />
      )}

      {settingsCue && (
        <CueSettingsModal
          cue={settingsCue}
          onSave={handleSaveCueSettings}
          onClose={() => setSettingsCue(null)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          config={config}
          padStyle={padStyle}
          isBusy={isBusy}
          onUpdateShowName={handleUpdateShowName}
          onUpdatePadStyle={handleUpdatePadStyle}
          onUpdateSecondTouch={handleUpdateSecondTouch}
          onResetAllPlayed={handleResetAllPlayed}
          onGenerateDemoJingles={handleGenerateDemoJingles}
          onExportShow={handleExportShow}
          onImportShowFile={handleImportShowFile}
          onClearBoard={handleClearBoard}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={
            pendingDelete.type === 'column'
              ? `Delete "${pendingDelete.column.title}" column?`
              : `Delete "${pendingDelete.cue.title}"?`
          }
          message={
            pendingDelete.type === 'column'
              ? `This will remove the column and all ${(cuesByColumn[pendingDelete.column.id] ?? []).length} audio cue(s) inside it from offline storage.`
              : 'This cue pad and its stored audio file will be removed from offline storage.'
          }
          confirmLabel="Delete"
          onConfirm={handleConfirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {/* Subtle Non-Blocking Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-lg border shadow-xl text-xs sm:text-sm font-semibold max-w-[92vw] text-center ${
            toast.tone === 'error'
              ? 'bg-red-950/95 border-red-400/50 text-red-100'
              : 'bg-[#1a1f2c]/95 border-white/15 text-zinc-100'
          }`}
        >
          {toast.text}
        </div>
      )}

      <UpdatePrompt />
    </div>
  );
}

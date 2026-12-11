import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Music2,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PadStyle, SecondTouchAction, ShowConfig } from '../types/show';
import { formatFileSize } from '../utils/timeFormat';

interface SettingsModalProps {
  config: ShowConfig;
  padStyle: PadStyle;
  isBusy: boolean;
  onUpdateShowName: (name: string) => void;
  onUpdatePadStyle: (style: PadStyle) => void;
  onUpdateSecondTouch: (action: SecondTouchAction) => void;
  onResetAllPlayed: () => void;
  onGenerateDemoJingles: () => void;
  onExportShow: () => void;
  onImportShowFile: (file: File) => void;
  onClearBoard: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  config,
  padStyle,
  isBusy,
  onUpdateShowName,
  onUpdatePadStyle,
  onUpdateSecondTouch,
  onResetAllPlayed,
  onGenerateDemoJingles,
  onExportShow,
  onImportShowFile,
  onClearBoard,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(config.showName);
  const [confirmClear, setConfirmClear] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, isBusy]);

  const totalBytes = config.cues.reduce((sum, cue) => sum + (cue.size || 0), 0);
  const playedCount = config.cues.filter((c) => c.played).length;

  const handleNameBlur = () => {
    const trimmed = nameInput.trim();
    if (trimmed && trimmed !== config.showName) {
      onUpdateShowName(trimmed);
    } else if (!trimmed) {
      setNameInput(config.showName);
    }
  };

  const handleImportChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportShowFile(file);
      e.target.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-[#11131A] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 id="settings-modal-title" className="text-base font-bold text-white">
              Show Settings & Offline Backup
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono-tabular">
              {config.columns.length} columns · {config.cues.length} cues · {formatFileSize(totalBytes)} stored offline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg text-zinc-400 active:bg-white/10 flex items-center justify-center disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto cartwall-scroll p-5 space-y-6">
          {/* Show Title */}
          <div>
            <label
              htmlFor="show-name-input"
              className="block text-xs font-semibold text-zinc-300 mb-2"
            >
              Show Name
            </label>
            <input
              id="show-name-input"
              type="text"
              maxLength={48}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={handleNameBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              className="w-full min-h-[48px] px-3.5 rounded-lg bg-[#0d1016] border border-white/15 text-sm font-medium text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Pad Visual Style */}
          <div>
            <span className="block text-xs font-semibold text-zinc-300 mb-2">
              Pad Style
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'colored', label: 'Colored', hint: 'Full-bleed columns' },
                  { id: 'dark', label: 'Dark', hint: 'Dark accent cards' },
                ] as const
              ).map((option) => {
                const active = padStyle === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdatePadStyle(option.id)}
                    className={`min-h-[52px] px-3 py-2 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-amber-500 border-amber-300 text-zinc-950'
                        : 'bg-[#1f2433] border-white/10 text-zinc-200 active:bg-[#2a3145]'
                    }`}
                  >
                    <div className="text-sm font-bold leading-tight">{option.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? 'text-zinc-900/80 font-medium' : 'text-zinc-400'
                      }`}
                    >
                      {option.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2nd Touch Behavior */}
          <div>
            <span className="block text-xs font-semibold text-zinc-300 mb-2">
              When tapping an already playing cue pad
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'fade', label: 'Fade Out' },
                  { id: 'stop', label: 'Hard Stop' },
                  { id: 'retrigger', label: 'Retrigger' },
                ] as const
              ).map((option) => {
                const active = config.secondTouchAction === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onUpdateSecondTouch(option.id)}
                    className={`min-h-[48px] px-3 rounded-lg border text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-amber-500 border-amber-300 text-zinc-950'
                        : 'bg-[#1f2433] border-white/10 text-zinc-200 active:bg-[#2a3145]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Show Backup & Transfer (.json) */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-white">Backup & Transfer Show</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Export or import a single .json file containing all columns, pad order, and embedded audio files.
              </p>
            </div>

            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportChange}
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={onExportShow}
                className="min-h-[50px] px-4 rounded-lg bg-[#23293a] border border-white/15 text-sm font-semibold text-white flex items-center justify-center gap-2 active:bg-[#2f374d] disabled:opacity-45"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Export Show (.json)</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => importInputRef.current?.click()}
                className="min-h-[50px] px-4 rounded-lg bg-[#23293a] border border-white/15 text-sm font-semibold text-white flex items-center justify-center gap-2 active:bg-[#2f374d] disabled:opacity-45"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Import Show (.json)</span>
              </button>
            </div>
          </div>

          {/* Quick Show Actions */}
          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <h3 className="text-sm font-bold text-white">Show Utilities</h3>

            <button
              type="button"
              disabled={isBusy || playedCount === 0}
              onClick={onResetAllPlayed}
              className="w-full min-h-[48px] px-4 rounded-lg bg-[#1f2433] border border-white/10 text-sm font-semibold text-zinc-100 flex items-center justify-between active:bg-[#2b3246] disabled:opacity-40"
            >
              <span className="flex items-center gap-2.5">
                <RotateCcw className="w-4 h-4 shrink-0 text-zinc-300" />
                <span>Reset Played</span>
              </span>
              <span className="font-mono-tabular text-xs text-zinc-400">
                {playedCount} played
              </span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={onGenerateDemoJingles}
              className="w-full min-h-[48px] px-4 rounded-lg bg-[#1f2433] border border-amber-500/30 text-sm font-semibold text-amber-200 flex items-center justify-between active:bg-[#2b3246] disabled:opacity-40"
            >
              <span className="flex items-center gap-2.5">
                <Music2 className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Generate Built-in Test Jingles</span>
              </span>
              <span className="text-xs text-amber-300/80">10 WAV cues</span>
            </button>
          </div>

          {/* Danger Zone: Clear Board */}
          <div className="pt-4 border-t border-white/10">
            {!confirmClear ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmClear(true)}
                className="w-full min-h-[48px] px-4 rounded-lg bg-red-950/40 border border-red-500/30 text-sm font-semibold text-red-200 flex items-center justify-center gap-2 active:bg-red-950/70 disabled:opacity-40"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Reset & Clear Entire Board</span>
              </button>
            ) : (
              <div className="rounded-lg bg-red-950/50 border border-red-500/40 p-3.5 space-y-3">
                <p className="text-xs font-medium text-red-100">
                  This removes all audio files and resets columns to defaults. Export a backup first if needed.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[44px] px-4 rounded-lg bg-[#252a38] text-xs font-semibold text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setConfirmClear(false);
                      onClearBoard();
                    }}
                    className="min-h-[44px] px-4 rounded-lg bg-red-600 text-xs font-bold text-white active:bg-red-500"
                  >
                    Confirm Clear All
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

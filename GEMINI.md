# JingleDeck — Project Guide & Agent Instructions

## Overview

**JingleDeck** is an offline-first, dark-mode **Vite + React + TypeScript Progressive Web App (PWA)** designed as a live-show audio cartwall and cue soundboard (optimized for landscape tablets and laptops). It is deployed to **GitHub Pages** (`https://chriskp.github.io/jingledeck/`), delivers zero-latency **Web Audio API** playback with local **IndexedDB** storage, and supports **Google Drive integration** for importing audio cues directly through device file pickers (iPadOS Files + Google Drive provider, Android Storage Access Framework, and desktop Google Drive folders) as well as sharing exported show bundles across devices.

---

## Tech Stack & Deployment

- **Framework & Build:** React 19, TypeScript, Vite 8 (`@vitejs/plugin-react`, `@tailwindcss/vite`, Tailwind CSS v4)
- **PWA & Offline Support:** `vite-plugin-pwa` (`registerType: 'prompt'`, Workbox precaching for `**/*.{js,css,html,ico,png,svg,woff2}`) with custom reload banner in `src/components/UpdatePrompt.tsx`
- **Icons:** `lucide-react`
- **Audio:** Native browser Web Audio API (`AudioContext`, `AudioBufferSourceNode`, `GainNode`, `OfflineAudioContext`)
- **Persistence:** IndexedDB (`stagedeck-cartwall-db`) for show config and raw audio `ArrayBuffer`s; `localStorage` for UI preferences (`jingledeck_columnAutoNext`, `jingledeck_padStyle`)
- **Deployment:** Automated GitHub Actions workflow (`.github/workflows/deploy.yml`) triggered on pushes to `main` (and `workflow_dispatch`). Builds on Node 22 with `npm install --legacy-peer-deps` and `npm run build`, deploying `./dist` to GitHub Pages.
- **Base Path:** Configured as `base: '/jingledeck/'` in `vite.config.ts` (matching the PWA manifest `id`, `scope`, and `start_url`). Keep asset paths compatible with this subpath.

---

## Project Structure

```text
.
├── .github/workflows/
│   └── deploy.yml                  # GitHub Pages CI/CD (Node 22, npm install --legacy-peer-deps, npm run build)
├── public/
│   ├── favicon.ico
│   ├── icon.svg
│   ├── pwa-192x192.png             # Standard PWA icons
│   ├── pwa-512x512.png
│   └── maskable-512x512.png        # Maskable PWA icon
├── src/
│   ├── audio/
│   │   ├── AudioEngine.ts          # Singleton CartwallAudioEngine (Web Audio API playback, fades, trim, preview, RAM cache)
│   │   └── SynthDemoGenerator.ts   # OfflineAudioContext WAV synthesizer for built-in demo jingles
│   ├── components/
│   │   ├── ColumnModal.tsx         # Create/edit column title & theme color
│   │   ├── ConfirmDialog.tsx       # Reusable destructive-action confirmation modal
│   │   ├── CueColumn.tsx           # Cue column with color header, Auto-Next toggle, drag/file import, and edit controls
│   │   ├── CueEditModal.tsx        # Edit cue title, target column, and played status
│   │   ├── CuePadButton.tsx        # Touch-safe cue pad (instant trigger, countdown/progress, 450ms long-press for settings)
│   │   ├── CueSettingsModal.tsx    # Per-cue waveform viewer, start/end trim handles, volume (0–150%), and live preview
│   │   ├── MasterTransportBar.tsx  # Top bar: Stop All, Fade Out All, Pause/Resume, Single/Multi, master fader, hold-to-edit lock
│   │   ├── SettingsModal.tsx       # Show name, pad style, second-touch behavior, demo generator, JSON export/import, clear board
│   │   └── UpdatePrompt.tsx        # PWA service worker update prompt (polls every 60s and on tab visibility)
│   ├── hooks/
│   │   └── useShowHardwareGuards.ts # Requests persistent storage (navigator.storage.persist) & Screen Wake Lock
│   ├── storage/
│   │   └── ShowDatabase.ts         # IndexedDB CRUD + versioned base64 JSON show export/import
│   ├── types/
│   │   └── show.ts                 # Domain types (ShowConfig, BoardColumn, CuePad, PlaybackSnapshot), themes, trim helpers
│   ├── utils/
│   │   └── timeFormat.ts           # Broadcast LED/pad duration, countdown, wall-clock, file-size, and title formatters
│   ├── App.tsx                     # Root state orchestration, IndexedDB hydration, Auto-Next logic, 60fps RAF playback loop
│   ├── index.css                   # Tailwind v4 entry, dark stage styles, LED/tabular fonts, touch-callout guards
│   ├── main.tsx                    # React DOM entry point
│   └── vite-env.d.ts               # Vite client types
├── index.html                      # PWA meta tags, Google Fonts (Chakra Petch, JetBrains Mono, Plus Jakarta Sans)
├── package.json                    # Scripts & dependencies
├── tsconfig.json                   # TypeScript config (ES2022, bundler resolution, noEmit)
└── vite.config.ts                  # Vite + Tailwind + VitePWA config & copy-unbundled-src-assets build hook
```

---

## Key Architecture & Implementation Notes

### Web Audio API Playback (`src/audio/AudioEngine.ts`)
- Uses a singleton `audioEngine` with `AudioContext({ latencyHint: 'interactive' })` routed through a master `GainNode`.
- **Zero-latency hot path:** On hydration, `preloadShowCues()` pre-decodes all IndexedDB audio files into an in-memory `AudioBuffer` cache (`decodedCache`), so tapping a pad triggers synchronously without decode lag.
- **Hardware keep-alive:** `warmUp()` resumes the `AudioContext` on pointer interaction / visibility change and plays a 1-sample silent buffer every 20 seconds while visible to keep mobile/tablet audio hardware awake.
- **Playback behaviors:** Supports `single` mode (80 ms crossfade-out of other voices) and `multi` mode (overlapping playback), configurable `secondTouchAction` (`stop`, `fade`, `retrigger`), 15 ms anti-click ramps, per-pad gain (`0.0`–`1.5`), trim windows (`startTime`/`endTime`, minimum gap `0.05s`), and an isolated modal preview voice.
- **Column Auto-Next:** Triggered in `src/App.tsx` only when `subscribeCueFinished` reports `completedNormally === true` (manual stops and Stop All do not advance).

### Offline Storage & Google Drive Integration (`src/storage/ShowDatabase.ts`)
- All show configuration and imported audio binaries (`.mp3`, `.wav`, `.ogg`, `.m4a`) are persisted offline in IndexedDB (`stagedeck-cartwall-db`).
- **Google Drive integration:** Audio files can be selected straight from Google Drive via native device file pickers (iPadOS Apple Files with Google Drive enabled, Android Files/Drive picker, or desktop Drive folders) and are immediately copied into IndexedDB for 100% offline show playback. Full shows (layout + base64-encoded audio) can be exported/imported as JSON backups for sharing via Google Drive or messaging apps.
- `useShowHardwareGuards` requests `navigator.storage.persist()` to prevent browser cache eviction and acquires Screen Wake Lock (`navigator.wakeLock`) during live use.

### Stage & Tablet UX Conventions
- Prevent accidental edits during live shows: Edit Mode requires a 1-second press-and-hold (`EDIT_HOLD_MS = 1000`) on `MasterTransportBar`.
- Pads disable iOS/iPadOS text selection and touch callouts (`.no-touch-callout`, `touch-action: manipulation`) and open per-pad waveform trim/volume settings via a 450 ms long-press.
- Avoid running continuous animation loops when idle; `App.tsx` only schedules `requestAnimationFrame` while `playingCount > 0 || fadingCount > 0`.

---

## Development Commands

- **Install dependencies:** `npm install --legacy-peer-deps` (matches CI and avoids an optional peer conflict between `vite` and `esbuild`)
- **Start dev server:** `npm run dev` (runs Vite on port `3000` at `http://localhost:3000/jingledeck/`)
- **Type-check:** `npm run lint` (`tsc --noEmit`)
- **Production build:** `npm run build` (`vite build`)
- **Preview build:** `npm run preview`

---

## Mandatory Verification Requirement

Before completing **any** task or reporting work as done, you **MUST** run:

```bash
npm run build
```

and confirm it exits with **zero TypeScript or bundling errors**. (Because `vite build` bundles without full type-checking, also run `npm run lint` (`tsc --noEmit`) whenever TypeScript files are modified so no type errors slip through.)

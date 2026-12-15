# JingleDeck — Executive Architectural Map

Offline-first, dark-mode **Vite + React + TypeScript PWA** for live-show audio cartwall & cue playback (landscape tablets/laptops), deployed to GitHub Pages at `/jingledeck/`.

## 1. Stack & Directory Map

- **Frontend & Build:** React 19, TypeScript, Vite 8 (`@vitejs/plugin-react`, `@tailwindcss/vite`, Tailwind CSS v4), `lucide-react`
- **Audio & PWA:** Native Web Audio API (`AudioContext`, `GainNode`, `OfflineAudioContext`); `vite-plugin-pwa` (`registerType: 'prompt'`, Workbox precache)
- **Persistence:** IndexedDB (`stagedeck-cartwall-db` for `ShowConfig` + raw audio `ArrayBuffer`s); `localStorage` (`jingledeck_columnAutoNext`, `jingledeck_padStyle`)
- **Top-level folders:**
  - `.github/` — GitHub Actions CI/CD (`workflows/deploy.yml` for GitHub Pages)
  - `public/` — Static PWA icons (`pwa-192x192.png`, `pwa-512x512.png`, `maskable-512x512.png`, `icon.svg`, `favicon.ico`)
  - `src/` — Application source (`audio/`, `components/`, `hooks/`, `storage/`, `types/`, `utils/`, `App.tsx`, `main.tsx`, `index.css`)
  - `dist/` — Production build output (generated, gitignored)

## 2. Commands

- **Install:** `npm install --legacy-peer-deps` (matches CI; avoids `vite`/`esbuild` peer conflict)
- **Dev server:** `npm run dev` (`vite --port=3000 --host=0.0.0.0`, served at `/jingledeck/`)
- **Type-check:** `npm run lint` (`tsc --noEmit`)
- **Build:** `npm run build` (`vite build` -> `./dist`)
- **Preview:** `npm run preview` (`vite preview`)
- **Tests:** None configured in `package.json`
- **Deploy:** Automated via `.github/workflows/deploy.yml` on push to `main` (Node 22, `npm install --legacy-peer-deps`, `npm run build`, GitHub Pages)

> **Verification:** Always run `npm run lint` and `npm run build` after TypeScript/UI edits and confirm zero errors before finishing.

## 3. Global Conventions

- **Naming & Exports:** PascalCase for components (`CuePadButton.tsx`) and classes (`CartwallAudioEngine`); camelCase for hooks (`useShowHardwareGuards.ts`), utilities (`timeFormat.ts`), and module functions; named exports across modules with default export only on `App.tsx`.
- **Typing:** Strict domain interfaces and string-literal unions in `src/types/show.ts` (`ShowConfig`, `BoardColumn`, `CuePad`, `PlaybackSnapshot`, `PadStyle`, `PlaybackMode`, `SecondTouchAction`); props interfaces declared inline per component (`<Name>Props`).
- **State Management:** Root state lives in `App.tsx` via `useState` + `useRef` mirrors (`configRef`, `columnAutoNextRef`) for async callbacks, persisted to IndexedDB via `persistConfig()` updater; audio playback state lives in singleton `audioEngine` and syncs to React via subscriptions + 60fps `requestAnimationFrame` (scheduled only while `playingCount > 0 || fadingCount > 0`).
- **Error Handling:** Storage/audio async boundaries use `try/catch` with user-facing `showToast(msg, 'error')` in `App.tsx`; non-critical background operations (e.g., `localStorage`, `AudioContext.resume()`, `WakeLock`, cleanup deletes) fail silently via empty `catch {}` or `.catch(() => {})`; IndexedDB helpers wrap requests in explicit `Promise`s with `?? new Error(...)` fallbacks.
- **PWA & Stage UX Invariants:** Keep `base: '/jingledeck/'` compatible asset paths; pre-decode audio into `decodedCache` on hydration for zero-latency pad triggers; require 1s hold for Edit Mode and 450ms long-press for cue settings; preserve `.no-touch-callout` / `touch-action: manipulation` on pads.

## 4. Canonical References

- [`src/App.tsx`](src/App.tsx) — Root state orchestration, IndexedDB hydration, `persistConfig`, toast error handling, Auto-Next, and conditional RAF loop.
- [`src/audio/AudioEngine.ts`](src/audio/AudioEngine.ts) — Singleton Web Audio engine, `decodedCache`, crossfade/anti-click ramps, keep-alive dither, and listener subscriptions.
- [`src/storage/ShowDatabase.ts`](src/storage/ShowDatabase.ts) — Typed IndexedDB CRUD wrappers (`requestToPromise`, `transactionComplete`) and versioned base64 JSON show export/import.

## Context Maintenance

- If you add a new dependency, change a build/deploy script, or create/move a top-level directory during a task, update `GEMINI.md` before finishing, keeping it strictly under 150 lines.

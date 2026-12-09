# JingleDeck — Live Show Cartwall

A browser-based, offline-capable audio cartwall built for live shows, workshops, and events. Load your jingles, music beds, and sound effects onto a multi-column cue board and fire them with zero latency on any tablet or laptop—even in venues without Wi-Fi.

**Live App:** [https://chriskp.github.io/jingledeck/](https://chriskp.github.io/jingledeck/)

---

## Quick Start (Install as an Offline App)

JingleDeck runs directly in Chrome, Edge, or Brave and installs onto your device so it works completely offline:

1. Open **[chriskp.github.io/jingledeck](https://chriskp.github.io/jingledeck/)** in **Chrome** or **Brave** (Android tablet / Windows / Mac) or **Safari** (iPad).
2. Wait a few seconds for the page to finish loading.
3. Install it to your home screen:
   * **Android (Chrome / Brave):** Tap the `⋮` menu in the top right → **Install app**.
   * **iPad (Safari):** Tap the **Share** icon → **Add to Home Screen**.
   * **Desktop (Chrome / Edge):** Click the **Install** icon in the right side of the address bar.
4. Launch **Cartwall** from your home screen or desktop. Once installed, you can turn on **Airplane Mode**—the app and all your loaded audio files stay stored locally on your device.

---

## Running a Show

### 1. Loading & Organizing Cues
* **Add audio:** Tap an empty pad (or open Edit mode) to assign an audio file (`.mp3`, `.wav`, `.ogg`, `.m4a`) from your device.
* **Customize pads:** Give each pad a clear cue name and color-code columns or rows (for example: *Walk-in / Intro*, *Interactive Exercises*, *Stingers / SFX*, *Outro*).
* **Local storage:** Audio files are saved inside your browser's local database (IndexedDB). They do not leave your device and do not require an internet connection during the show.

### 2. Playback Controls
* **Single vs. Multi Mode:**
  * **Single:** Starting a new cue automatically stops any currently playing track. Use this for music beds, walk-ups, and sequential show cues so tracks never clash.
  * **Multi:** Allows multiple cues to play simultaneously. Use this to fire applause, rimshots, or sound effects over a running background bed.
* **Column Auto-Next:**
  * Each column has its own **Auto-Next** toggle at the top.
  * When **ON**, finishing a track naturally automatically starts the next loaded pad directly below it in that column (a `NEXT ↓` indicator highlights the queued pad).
  * Stopping a track manually or hitting **Stop All** will not trigger the next track.

### 3. Backing Up & Sharing a Show Set
Because audio files are stored locally on each individual device, use the **Export / Import** feature to move a prepared show between laptops and tablets:
* **Export Show:** Saves your column layout, pad labels, colors, and audio cues into a backup file you can send via Teams, WhatsApp, or Drive.
* **Import Show:** Loads a colleague's show file straight onto your tablet so everyone has the exact same cue board ready for rehearsal.

---

## Updating to the Latest Version

When new features or fixes are pushed to the app:
1. Open the installed **Cartwall** app while connected to Wi-Fi.
2. When the **"New version available"** banner appears in the bottom corner, tap **Reload**.
3. Your stored audio cues and show layouts remain untouched during updates.

---

## Troubleshooting

* **No sound on first tap (iPad / Android):** Mobile browsers block audio until the first screen interaction. Tap anywhere on the board once before showtime, or check that your tablet's media volume is turned up and Bluetooth isn't connected to another room.
* **Don't "Clear Site Data":** Clearing browser site data/cache in your device settings will wipe IndexedDB and delete your stored audio pads. Always export a backup first if you need to reset the browser.

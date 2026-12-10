# JingleDeck — Live Show Cartwall

A browser-based, offline-capable audio cartwall built for live shows, workshops, and events. Load your jingles, music beds, and sound effects onto a multi-column cue board and fire them with zero latency on any tablet or laptop—even in venues without Wi-Fi.

**Live App:** [https://chriskp.github.io/jingledeck/](https://chriskp.github.io/jingledeck/)

---

## Quick Start (Install as an Offline App)

JingleDeck runs directly in Chrome, Edge, Brave, or Safari and installs onto your device so it works completely offline:

1. Open **[chriskp.github.io/jingledeck](https://chriskp.github.io/jingledeck/)** in **Safari** (iPad) or **Chrome / Brave** (Android tablet / Windows / Mac).
2. Wait a few seconds for the page to finish loading.
3. Install it to your home screen:
   * **iPad (Safari):** Tap the **Share** icon → **Add to Home Screen**.
   * **Android (Chrome / Brave):** Tap the `⋮` menu in the top right → **Install app**.
   * **Desktop (Chrome / Edge):** Click the **Install** icon in the right side of the address bar.
4. Launch **Cartwall** from your home screen or desktop. Once installed, you can turn on **Airplane Mode**—the app and all your loaded audio files stay stored locally on your device.

---

## Importing Audio from Google Drive (iPad & Android)

Because audio files are stored locally inside your browser (IndexedDB), you can pull `.mp3` files straight from a shared Google Drive folder without downloading them to your desktop first.

### On iPad (One-Time Setup + Import)
1. **Install Google Drive:** Download the official **Google Drive** app from the App Store and sign into the account containing your shared audio folder.
2. **Enable Google Drive in Apple Files:**
   * Open Apple's built-in **Files** app and tap **Browse** to open the left sidebar.
   * Tap the `•••` menu at the top of the sidebar → **Edit** (or **Edit Sidebar**).
   * Toggle **Google Drive** **ON** and tap **Done**.
3. **Load a cue into JingleDeck:**
   * Open JingleDeck, tap an empty pad, and select **Choose File**.
   * In the Files popup, tap **Browse** → **Google Drive**, navigate to your audio folder, and tap the `.mp3` file. iPadOS downloads and copies it directly into JingleDeck's offline storage.

### On Android & Desktop
* Tap an empty pad in JingleDeck to open the system file picker, tap the `≡` menu (Android) or Google Drive desktop folder, and pick your `.mp3` directly.

---

## Running a Show

### 1. Organizing & Customizing Cues
* **Supported formats:** `.mp3`, `.wav`, `.ogg`, and `.m4a`.
* **Customize pads:** Give each pad a clear cue title and color-code columns or rows (for example: *Walk-in / Intro*, *Interactive Exercises*, *Stingers / SFX*, *Outro*).
* **Offline reliability:** Once imported, audio files do not leave your device and require zero internet connection during the show.

### 2. Playback Controls
* **Single vs. Multi Mode:**
  * **Single:** Starting a new cue automatically stops any currently playing track. Use this for music beds, walk-ups, and sequential show cues so tracks never clash.
  * **Multi:** Allows multiple cues to play simultaneously. Use this to fire applause, rimshots, or sound effects over a running background bed.
* **Column Auto-Next:**
  * Each column has its own **Auto-Next** toggle at the top.
  * When **ON**, finishing a track naturally automatically starts the next loaded pad directly below it in that column (a `NEXT ↓` indicator highlights the queued pad).
  * Stopping a track manually or hitting **Stop All** will not trigger the next track.

### 3. Backing Up & Sharing a Show Set
Because audio files live locally on each device, use the **Export / Import** feature to move a prepared board between laptops and tablets:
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

* **Greyed-out `.mp3` files in iPad Files picker:** Google Drive on iPadOS occasionally pauses background syncing. Open the **Google Drive** app once to wake the connection (or tap `•••` → **Open in** → **Save to Files** to save the track to **On My iPad** first).
* **No sound on first tap (iPad / Android):** Mobile browsers mute audio until the first screen interaction. Tap anywhere on the board once before showtime, and verify your tablet's media volume is up and Bluetooth isn't connected to another room.
* **Don't "Clear Site Data":** Clearing browser site data/cache in device settings wipes IndexedDB and deletes your stored audio pads. Always export a backup first if you need to reset the browser.

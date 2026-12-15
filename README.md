# JingleDeck — Live Show Cartwall

🌐 **[Nederlands](#nederlands)** | **[English](#english)**

---

<a name="nederlands"></a>
## 🇳🇱 Nederlands

Een browsergebaseerde audio-cartwall die volledig offline werkt—ontwikkeld voor live shows, workshops en evenementen. Laad je jingles, muziekbedjes en geluidseffecten op een overzichtelijk cue-board en start ze zonder vertraging op elke tablet of laptop, ook op locaties zonder wifi.

**Live App:** [https://chriskp.github.io/jingledeck/](https://chriskp.github.io/jingledeck/)

### Snelstart (Installeren als offline app)

JingleDeck draait direct in Safari, Chrome, Edge of Brave en installeer je op je apparaat zodat hij 100% offline werkt:

1. Open **[chriskp.github.io/jingledeck](https://chriskp.github.io/jingledeck/)** in **Safari** (iPad) of **Chrome / Brave** (Android-tablet / Windows / Mac).
2. Wacht een paar seconden tot de pagina volledig is geladen.
3. Voeg de app toe aan je beginscherm:
   * **iPad (Safari):** Tik op het **Deel-icoon** → **Zet op beginscherm**.
   * **Android (Chrome / Brave):** Tik rechtsboven op het menu (`⋮`) → **App installeren**.
   * **Desktop (Chrome / Edge):** Klik rechts in de adresbalk op het **Installeren**-icoon.
4. Open **JingleDeck** vanaf je beginscherm of bureaublad. Eenmaal geïnstalleerd kun je de **Vliegtuigmodus** aanzetten—de app en al je geladen audiobestanden blijven lokaal op je apparaat bewaard.

### Audio importeren vanuit Google Drive (iPad & Android)

Omdat audiobestanden lokaal in je browser worden opgeslagen (IndexedDB), kun je `.mp3`-bestanden direct vanuit een gedeelde Google Drive-map laden zonder ze eerst op een computer te downloaden.

#### Op iPad (Eenmalige instelling + importeren)
1. **Installeer Google Drive:** Download de officiële **Google Drive**-app uit de App Store en log in met het account waarin de gedeelde audiomap staat.
2. **Zet Google Drive aan in Apple Bestanden:**
   * Open de standaard **Bestanden**-app op je iPad en tik op **Bladeren** om de linker zijbalk te openen.
   * Tik bovenaan de zijbalk op `•••` → **Wijzig** (of **Wijzig navigatiekolom**).
   * Zet **Google Drive** **AAN** en tik op **Gereed**.
3. **Laad een cue in JingleDeck:**
   * Open JingleDeck, tik op een lege pad en kies **Kies bestand**.
   * Tik in het pop-upvenster op **Bladeren** → **Google Drive**, ga naar je audiomap en tik op het `.mp3`-bestand. iPadOS downloadt het bestand en slaat het direct op in de offline opslag van JingleDeck.

#### Op Android & Desktop
* Tik op een lege pad in JingleDeck om de bestandsverkenner te openen, tik op het menu (`≡` op Android) of je Google Drive-map op desktop en selecteer direct het `.mp3`-bestand.

### Tijdens de show

#### 1. Cues indelen & aanpassen
* **Ondersteunde formaten:** `.mp3`, `.wav`, `.ogg` en `.m4a`.
* **Pads aanpassen:** Geef elke pad een duidelijke titel en geef kolommen of rijen een eigen kleur (bijvoorbeeld: *Inloop / Intro*, *Oefeningen*, *Stingers / SFX*, *Afsluiting*).
* **Offline zekerheid:** Eenmaal geïmporteerd verlaten audiobestanden je apparaat niet en heb je tijdens de show geen internetverbinding nodig.

#### 2. Afspeelopties
* **Single vs. Multi:**
  * **Single:** Zodra je een nieuwe cue start, stopt de track die op dat moment speelt automatisch. Gebruik dit voor muziekbedjes, opkomstmuziek en opeenvolgende show-cues zodat tracks niet door elkaar lopen.
  * **Multi:** Meerdere cues kunnen tegelijkertijd afspelen. Handig om applaus, een rimshot of geluidseffecten over een lopend muziekbedje heen te starten.
* **Auto-Next per kolom:**
  * Elke kolom heeft bovenaan een eigen **Auto-Next**-schakelaar.
  * Staat deze **AAN**, dan start de eerstvolgende gevulde pad direct daaronder in dezelfde kolom automatisch zodra een track natuurlijk afloopt (een `NEXT ↓`-label markeert de volgende cue).
  * Als je een track handmatig stopt of op **Stop All** drukt, start de volgende track niet.

#### 3. Show-indeling back-uppen & delen
Omdat audiobestanden lokaal op elk apparaat staan, gebruik je **Export / Import** om een voorbereide show te delen met collega's:
* **Export Show:** Slaat je kolomindeling, pad-titels, kleuren en audiobestanden op in één back-upbestand dat je via Teams, WhatsApp of Drive kunt delen.
* **Import Show:** Laadt het showbestand van een collega direct op jouw tablet zodat iedereen met exact hetzelfde cue-board werkt.

### Updaten naar de nieuwste versie

Wanneer er nieuwe functies of verbeteringen zijn toegevoegd:
1. Open de geïnstalleerde **Cartwall**-app terwijl je verbonden bent met wifi.
2. Zodra onderin de melding **"New version available"** verschijnt, tik je op **Reload**.
3. Je opgeslagen audiobestanden en indeling blijven bij een update gewoon bewaard.

### Problemen oplossen

* **Uitgegrijsde `.mp3`-bestanden in de iPad Bestanden-kiezer:** Google Drive pauzeert op iPadOS soms de achtergrondverbinding. Open de **Google Drive**-app één keer om de verbinding wakker te maken (of tik op `•••` → **Open in** → **Bewaar in Bestanden** om de track eerst onder **Op mijn iPad** op te slaan).
* **Geen geluid bij de eerste tik (iPad / Android):** Mobiele browsers dempen audio tot de eerste aanraking van het scherm. Tik vóór aanvang van de show één keer ergens op het scherm en controleer of het mediavolume aanstaat en er geen Bluetooth-speaker in een andere ruimte verbonden is.
* **Wis geen "Websitegegevens":** Het wissen van sitegegevens/cache in je browserinstellingen verwijdert IndexedDB en daarmee al je geladen audio-pads. Maak altijd eerst een Export-back-up voordat je browsergegevens wist.

---

<a name="english"></a>
## 🇬🇧 English

A browser-based, offline-capable audio cartwall built for live shows, workshops, and events. Load your jingles, music beds, and sound effects onto a multi-column cue board and fire them with zero latency on any tablet or laptop—even in venues without Wi-Fi.

**Live App:** [https://chriskp.github.io/jingledeck/](https://chriskp.github.io/jingledeck/)

### Quick Start (Install as an Offline App)

JingleDeck runs directly in Safari, Chrome, Edge, or Brave and installs onto your device so it works completely offline:

1. Open **[chriskp.github.io/jingledeck](https://chriskp.github.io/jingledeck/)** in **Safari** (iPad) or **Chrome / Brave** (Android tablet / Windows / Mac).
2. Wait a few seconds for the page to finish loading.
3. Install it to your home screen:
   * **iPad (Safari):** Tap the **Share** icon → **Add to Home Screen**.
   * **Android (Chrome / Brave):** Tap the `⋮` menu in the top right → **Install app**.
   * **Desktop (Chrome / Edge):** Click the **Install** icon in the right side of the address bar.
4. Launch **JingleDeck** from your home screen or desktop. Once installed, you can turn on **Airplane Mode**—the app and all your loaded audio files stay stored locally on your device.

### Importing Audio from Google Drive (iPad & Android)

Because audio files are stored locally inside your browser (IndexedDB), you can pull `.mp3` files straight from a shared Google Drive folder without downloading them to your desktop first.

#### On iPad (One-Time Setup + Import)
1. **Install Google Drive:** Download the official **Google Drive** app from the App Store and sign into the account containing your shared audio folder.
2. **Enable Google Drive in Apple Files:**
   * Open Apple's built-in **Files** app and tap **Browse** to open the left sidebar.
   * Tap the `•••` menu at the top of the sidebar → **Edit** (or **Edit Sidebar**).
   * Toggle **Google Drive** **ON** and tap **Done**.
3. **Load a cue into JingleDeck:**
   * Open JingleDeck, tap an empty pad, and select **Choose File**.
   * In the Files popup, tap **Browse** → **Google Drive**, navigate to your audio folder, and tap the `.mp3` file. iPadOS downloads and copies it directly into JingleDeck's offline storage.

#### On Android & Desktop
* Tap an empty pad in JingleDeck to open the system file picker, tap the `≡` menu (Android) or Google Drive desktop folder, and pick your `.mp3` directly.

### Running a Show

#### 1. Organizing & Customizing Cues
* **Supported formats:** `.mp3`, `.wav`, `.ogg`, and `.m4a`.
* **Customize pads:** Give each pad a clear cue title and color-code columns or rows (for example: *Walk-in / Intro*, *Interactive Exercises*, *Stingers / SFX*, *Outro*).
* **Offline reliability:** Once imported, audio files do not leave your device and require zero internet connection during the show.

#### 2. Playback Controls
* **Single vs. Multi Mode:**
  * **Single:** Starting a new cue automatically stops any currently playing track. Use this for music beds, walk-ups, and sequential show cues so tracks never clash.
  * **Multi:** Allows multiple cues to play simultaneously. Use this to fire applause, rimshots, or sound effects over a running background bed.
* **Column Auto-Next:**
  * Each column has its own **Auto-Next** toggle at the top.
  * When **ON**, finishing a track naturally automatically starts the next loaded pad directly below it in that column (a `NEXT ↓` indicator highlights the queued pad).
  * Stopping a track manually or hitting **Stop All** will not trigger the next track.

#### 3. Backing Up & Sharing a Show Set
Because audio files live locally on each device, use the **Export / Import** feature to move a prepared board between laptops and tablets:
* **Export Show:** Saves your column layout, pad labels, colors, and audio cues into a backup file you can send via Teams, WhatsApp, or Drive.
* **Import Show:** Loads a colleague's show file straight onto your tablet so everyone has the exact same cue board ready for rehearsal.

### Updating to the Latest Version

When new features or fixes are pushed to the app:
1. Open the installed **Cartwall** app while connected to Wi-Fi.
2. When the **"New version available"** banner appears in the bottom corner, tap **Reload**.
3. Your stored audio cues and show layouts remain untouched during updates.

### Troubleshooting

* **Greyed-out `.mp3` files in iPad Files picker:** Google Drive on iPadOS occasionally pauses background syncing. Open the **Google Drive** app once to wake the connection (or tap `•••` → **Open in** → **Save to Files** to save the track to **On My iPad** first).
* **No sound on first tap (iPad / Android):** Mobile browsers mute audio until the first screen interaction. Tap anywhere on the board once before showtime, and verify your tablet's media volume is up and Bluetooth isn't connected to another room.
* **Don't "Clear Site Data":** Clearing browser site data/cache in device settings wipes IndexedDB and deletes your stored audio pads. Always export a backup first if you need to reset the browser.

# Lyric Miniplayer (fork)

A Spicetify extension that puts Spotify's lyrics into a **floating Picture-in-Picture window** that stays on top of other applications — like YouTube's mini player, but for lyrics.

![Preview](preview.png)

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Usage](#usage)
- [Keyboard](#keyboard)
- [Settings](#settings)
- [Themes](#themes)
- [Lyrics sources](#lyrics-sources)
- [Window behaviour](#window-behaviour)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Uninstall](#uninstall)
- [License](#license)

## Features

**Lyrics**
- Synced lines with the current one highlighted and scrolled into view
- Bilingual view: a translation is shown under the original line and highlighted with it
- Official Spotify lyrics first, with third-party providers as a fallback
- When a provider has a bilingual copy of the same song, it replaces the official lyrics in the background, so the text and its translation always share one timeline
- Click any line to seek to it; scrolling by hand pauses auto-follow until the active line is visible again
- Per-track cache and a watchdog, so a lookup always ends in lyrics or a clear "no lyrics" state

**Window**
- Always-on-top floating window, 280 × 360 by default
- Playback controls: previous, play/pause, next, shuffle, repeat
- Like button, volume slider with mute, seekable progress bar
- Header with the current title and artist, reload and close buttons
- Idle fade: the chrome dims after a configurable delay and comes back on any activity

**Look and feel**
- 12 themes, light and dark mode
- Adjustable lyric font size, centred or left-aligned lyrics
- Every preference is remembered between sessions
- Interface languages: Auto, English, 简体中文, 繁體中文

## Requirements

- Spotify desktop with [Spicetify](https://spicetify.app/) installed
- A Spotify client whose embedded Chromium supports the Document Picture-in-Picture API (Chrome 116+); otherwise the extension falls back to a normal popup window

## Installation

### Manual installation

1. Download `lyrics-overlay.js`.
2. Copy it into your Spicetify extensions folder:
   - **Windows:** `%appdata%\spicetify\Extensions\`
   - **macOS/Linux:** `~/.config/spicetify/Extensions/`
3. Register and apply it:

   ```bash
   spicetify config extensions lyrics-overlay.js
   spicetify apply
   ```

4. Restart Spotify completely.

## Usage

1. Click the **music note icon** in Spotify's top bar. If Spotify's own top bar is not recognised by your Spicetify build, the extension adds a fallback icon next to your profile button.
2. The mini player opens with the current track's lyrics.
3. Click the **menu icon** in its header to open settings.
4. Drag the header to move the window and drag the lyrics to scroll them.

## Keyboard

Everything in the window can be reached with <kbd>Tab</kbd>; focused controls get a visible ring.

| Key | Action |
| --- | --- |
| <kbd>Space</kbd> | Play/pause (when focus is not on a control) |
| <kbd>←</kbd> / <kbd>→</kbd> | Seek back/forward 5 seconds |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Volume up/down by 5% |
| <kbd>Enter</kbd> / <kbd>Space</kbd> | Toggle the focused switch or theme |
| <kbd>Esc</kbd> | Close the theme picker, then the settings panel, then the window |

Shortcuts stand down while a panel is open, while focus is in a button, input, select, textarea or link, and whenever <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>/<kbd>Alt</kbd> is held.

## Settings

Open the panel with the menu icon in the header.

**General**

| Setting | Description |
| --- | --- |
| Theme | Opens the theme picker (12 themes) |
| Language | Auto, English, 简体中文, 繁體中文 |

**Appearance**

| Setting | Description |
| --- | --- |
| Light mode | Switch between the dark and light variant of the current theme |
| Idle fade | Delay before the controls fade, from 0.5 s to 10 s |

**Display**

| Toggle | Shows or hides |
| --- | --- |
| Show lyrics | The lyrics section |
| Bilingual Lyrics | The translation under each lyric; off keeps the official lyrics and stops the provider copy from replacing them |
| Center lyrics | Centred instead of left-aligned lines |
| Shuffle button | Shuffle in the controls |
| Repeat button | Repeat off/all/one |
| Like button | Save to Liked Songs |
| Close button | The close button in the header |
| Font size slider | Lyric size control in the footer |
| Volume slider | Volume control in the footer |
| Progress bar | Seekable progress row |
| Controls | The whole controls row |

All preferences are stored in Spotify's local storage and survive restarts.

## Themes

| Theme | Mood |
| --- | --- |
| Spotify | Classic green accent |
| Pink Pop | Vibrant pink |
| Kawaii | Soft pastel pink |
| Ocean Blue | Cool blue tones |
| Racing Red | Bold red |
| Sunset | Warm orange |
| Galaxy | Purple magic |
| Mint Fresh | Fresh teal |
| Luxury Gold | Elegant gold |
| Cyberpunk | Neon magenta |
| Frost | Icy light blue |
| Rose Gold | Romantic rose |

Every theme has a hand-written light variant; changing the theme or the colour mode only rewrites a small block of CSS variables, the stylesheet itself is static.

## Lyrics sources

1. **Spotify's official lyrics** (`Spicetify.Platform.Lyrics`), including the colour-lyrics endpoint. All official lookups share one 4.5 s budget, so a hanging method cannot starve the fallbacks.
2. **Third-party providers**, queried in parallel:
   - [LRCLib](https://lrclib.net/api) — open database, sends `Access-Control-Allow-Origin: *`
   - [More Lyrics](https://lyrics.kamiloo13.me/api) — the server behind the more-lyrics extension
   - QQ Music via `api.vkeys.cn`
   - NetEase via `api.vkeys.cn`
   - QQ Music via `oiapi.net`

A synced result that also carries translations wins once another provider agrees with it. A plain synced result waits out a 1.2 s grace window so a bilingual provider can still answer; after that the best candidate that arrived is used. Candidates are ranked by how many of their lines carry translations, so three stray translated lines cannot beat a fully bilingual copy.

When Spotify has no lyrics for the track there is no official text to compare a provider against, so a candidate is only preferred when a second, independent provider returned the same text (at least half of it, compared by character sequence so different line breaks do not count against it). A lone answer is still used when it is all that arrives, and candidates with fewer than six lines are dropped as long as a fuller one exists.

Official lyrics never carry translations. When the official copy is on screen and the Bilingual Lyrics switch is on, the translation-capable providers are queried in the background; if one of them returns a synced bilingual copy of the same song, it replaces the official lyrics outright. Splicing translations onto the official timeline is what used to put a translation under the wrong line: two sources time the same song several lines apart. A copy may only take over when its text resembles the official text (at least half of it, compared by character sequence rather than line by line, because two sources break and space the same song differently), so a search hit for another recording (or a live version that only shares the chorus) is discarded. With the switch off the official lyrics are left untouched, and turning the switch off after a provider copy took over puts the official lyrics back.

Results are cached per track for 30 minutes (up to 40 tracks). Every load has a hard deadline, two automatic retries with backoff, and a watchdog; the reload button in the header forces a fresh lookup.

### Why LRC.cx and NetEase Official are not queried

`api.lrc.cx` and `music.163.com` cannot be called from the Spotify client: neither sends an `Access-Control-Allow-Origin` header on any endpoint (LRC.cx answers `OPTIONS` with `405`), so the browser discards every response no matter how the URL is built. They are left out on purpose instead of filling the console with CORS errors on every track. The same lyrics are covered by the providers above.

## Window behaviour

The floating window is a [Document Picture-in-Picture](https://developer.chrome.com/docs/web-platform/document-picture-in-picture) window. It floats above other windows, cannot outlive Spotify, and cannot be navigated.

Its position belongs to the browser: the specification forbids a page from setting it (`moveTo()`/`moveBy()` are disabled for PiP windows). Some clients do not enforce that restriction, and the header drag works there; where it is enforced the drag does nothing and the window can only be moved through the browser's own frame, if the client offers one. For the same reason the window opens on the monitor that hosts Spotify, and moving it to another display may not stick — that is a client limitation, not a setting of the extension.

If the client has no Document PiP support, the extension opens a normal popup window instead. That window can be moved and resized freely.

## Troubleshooting

### Lyrics not showing

- Not every track has lyrics, and Spotify's lyrics availability varies by region.
- When Spotify's official lyrics fail, the third-party providers are queried automatically; if all of them miss, the window says so and the reload button retries.
- More Lyrics sits behind Cloudflare and may answer with a challenge on some networks; that only makes it lose its turn.

### The loading ring will not finish

Every lookup has a deadline (20 s), two retries and a watchdog, so it always ends in lyrics or a "no lyrics" message. The spinner is animated purely in CSS, so it keeps turning even when Spotify's window is in the background. If a lookup still looks stuck, press the reload button in the header.

### The window does not appear

- Click the music note icon in Spotify's top bar again.
- Check that no window manager rule hides always-on-top windows.
- If the client has no Document PiP support, check that popups are not blocked.

### The extension does not load

1. Verify `lyrics-overlay.js` is in the Extensions folder.
2. Run `spicetify config extensions lyrics-overlay.js`.
3. Run `spicetify apply`.
4. Restart Spotify completely.

## Development

`lyrics-overlay.js` is a build artifact: edit `src/` and rebuild, never edit the bundle. Keep the rebuilt file committed — it is what Spicetify loads.

```bash
npm install
npm run build   # bundles src/main.js into lyrics-overlay.js
npm run check   # syntax-checks the bundle and the source
npm test        # node:test suites (unit + jsdom boot)
npm run preview # visual fixture on http://localhost:3000
```

### Layout

```
src/main.js          extension UI, network and window code (single bundle entry)
src/lib/             pure helpers: LRC parsing, bilingual merge, ranking, i18n, providers
test/*.test.js       node:test suites; the jsdom ones boot the real bundle
test/harness/        mocked Spicetify client for the jsdom suites
test/preview/        fixture that renders the overlay at PiP size against a mock
lyrics-overlay.js    build output loaded by Spicetify
```

The jsdom suites build `src/main.js` with esbuild on every run, so they always test the shipped source. They cover the boot path, the settings wiring, keyboard operation, scroll follow, lyric loading with a paused frame loop, and the provider/merge helpers. The preview fixture accepts `?theme=ocean&mode=light&panel=settings` (plus `theme`/`mode`/`panel`/`all`) so a single state can be inspected without Spotify.

## Uninstall

```bash
spicetify config extensions lyrics-overlay.js-
spicetify apply
```

## License

MIT — modify and share freely.

## Credits

- Built for [Spicetify](https://spicetify.app/)
- Uses Spotify's lyrics API and the providers listed above
- Font: [DM Sans](https://fonts.google.com/specimen/DM+Sans)

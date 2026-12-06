# Lyric Miniplayer (fork)

A Spicetify extension that creates a **floating Picture-in-Picture lyrics window** that stays on top of other applications - like YouTube's mini-player, but for lyrics!

![Preview](preview.png)

## Features

- **Floating Window** - Opens lyrics in a separate always-on-top window
- **Synced Lyrics** - Automatically highlights and scrolls to the current line
- **Bilingual Highlight** - When a provider returns translations (QQ Music, NetEase), the translated line is shown under the original and both are highlighted in sync. Official Spotify lyrics are backfilled with translations from those providers in the background.
- **Playback Controls** - Previous, Play/Pause, Next, Shuffle, Repeat buttons
- **Like Button** - Save songs to your Liked Songs directly from the miniplayer
- **Shuffle Button** - Toggle shuffle mode
- **Repeat (Loop) Button** - Toggle repeat off/all/one
- **Volume Control** - Adjust volume with slider, click speaker to mute
- **Adjustable Font Size** - Slider to make lyrics larger or smaller
- **12 Beautiful Themes** - Spotify, Pink Pop, Kawaii, Ocean Blue, Racing Red, Sunset, Galaxy, Mint Fresh, Luxury Gold, Cyberpunk, Frost, Rose Gold
- **Light/Dark Mode** - Switch between light and dark UI
- **Center/Left Align** - Toggle between centered or left-aligned lyrics
- **Click to Seek** - Click any lyric line to jump to that part of the song
- **Progress Bar** - Track progress with click-to-seek
- **Controls Auto-hide** - Idle fade for a cleaner view
- **Full Settings Panel** - Customize everything to your liking
- **Remembers Preferences** - All settings are saved automatically

## Installation

### Manual Installation

1. Download `lyrics-overlay.js`
2. Copy to your Spicetify Extensions folder:
   - **Windows:** `%appdata%\spicetify\Extensions\`
   - **macOS/Linux:** `~/.config/spicetify/Extensions/`
3. Run:
   ```bash
   spicetify config extensions lyrics-overlay.js
   spicetify apply
   ```
4. Restart Spotify

## Usage

1. **Click the music note icon** in Spotify's top bar

2. A floating window will appear with your lyrics!

3. **Click the ⠿ dots** in the header to open settings

## Themes

Choose from **12 beautiful themes**:

| Theme | Preview |
|-------|---------|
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

**To change theme:** Settings → Click the theme button → Choose your theme

## Settings & Display Options

Click the **⠿** in the header to access settings:

### Theme
- Click to open the theme picker
- Choose from 12 themes
- Changes apply instantly

### Display Options
| Toggle | Description |
|--------|-------------|
| **Show Lyrics** | Show/hide the lyrics section |
| **Light Mode** | Toggle light/dark UI |
| **Idle Fade** | Auto-hide controls after a short idle delay |
| **Center Lyrics** | Toggle centered or left-aligned lyrics |
| **Shuffle Button** | Show/hide shuffle button in controls |
| **Repeat Button** | Show/hide repeat button in controls |
| **Like Button** | Show/hide the heart button |
| **Close Button** | Show/hide the close button |
| **Font Size Slider** | Show/hide the font size control |
| **Volume Slider** | Show/hide the volume control |

All preferences are saved and persist between sessions.

## Controls

| Control | Action |
|---------|--------|
| Previous | Previous track |
| Play/Pause | Play/Pause |
| Next | Next track |
| Shuffle | Toggle shuffle |
| Repeat | Repeat off/all/one |
| Heart | Like/Unlike song |
| Progress Bar | Seek within track |
| Close | Close miniplayer |

## Troubleshooting

### Lyrics not showing?
- Some tracks don't have lyrics available on Spotify
- Lyrics are a Spotify feature (availability varies by region)
- If Spotify lyrics fail, the extension falls back to external providers (LRCLib, More Lyrics, QQ Music, NetEase, QQ Music (oiapi))

## Lyrics Sources

The extension first tries Spotify's native lyrics endpoints. If those fail, it will automatically query third-party providers:

1. **LRCLib** (`https://lrclib.net/api`) - open database, sends `Access-Control-Allow-Origin: *`
2. **More Lyrics** (`https://lyrics.kamiloo13.me/api`) - the lyrics server the more-lyrics extension talks to
3. **QQ Music API** (`https://api.vkeys.cn/v2/music/tencent`)
4. **NetEase API** (`https://api.vkeys.cn/v2/music/netease`)
5. **QQ Music API (oiapi.net)** (`https://oiapi.net/api/QQMusicLyric`)

All providers run in parallel, so one slow or blocked source cannot hold up the rest. A synced result that also carries translations wins immediately; a plain synced result settles after a short 1.2 s grace window so a bilingual provider can still answer; otherwise the best candidate that arrived is used. More Lyrics is behind Cloudflare and may answer with a challenge on some networks; that only makes it lose its turn.

### Why LRC.cx and NetEase Official are not queried

`api.lrc.cx` and `music.163.com` cannot be called from the Spotify client: neither sends an `Access-Control-Allow-Origin` header on any endpoint (LRC.cx answers `OPTIONS` with `405`), so the browser discards every response no matter how the URL is built. They are left out on purpose instead of filling the console with CORS errors on every track. The same lyrics are covered by the providers above.

### Lyrics stuck on the loading spinner?
- The extension now gives every lookup a hard deadline, retries automatically up to two times, and caches results per track, so the spinner always ends in lyrics or a "no lyrics" message. If you still want to force a fresh lookup, press the reload button in the header.

### Window not appearing?
- Click the music note icon in Spotify's top bar
- Check if popups are blocked in your system

### Extension not loading?
1. Verify the file is in the correct Extensions folder
2. Run `spicetify config extensions lyrics-overlay.js`
3. Run `spicetify apply`
4. Restart Spotify completely

## Uninstall

```bash
spicetify config extensions lyrics-overlay.js-
spicetify apply
```

## Development

`lyrics-overlay.js` is a build artifact. Edit the sources under `src/` (with the pure helpers in `src/lib/`) and rebuild:

```bash
npm install
npm run build   # bundles src/main.js into lyrics-overlay.js
npm test        # node:test suites for src/lib
```

Keep the rebuilt `lyrics-overlay.js` committed: that is the file Spicetify loads.

## License

MIT License - Feel free to modify and share!

## Credits

- Built for [Spicetify](https://spicetify.app/)
- Uses Spotify's lyrics API
- Font: [DM Sans](https://fonts.google.com/specimen/DM+Sans)

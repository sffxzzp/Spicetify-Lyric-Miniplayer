// Boots the real extension inside jsdom against a mocked Spicetify client.
// The bundle under test is built from src/main.js on every run, so the tests
// never drift from the shipped source.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { build } from 'esbuild';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

let cachedBundle = null;

export function bundleSource() {
    cachedBundle ??= build({
        entryPoints: [path.join(ROOT, 'src', 'main.js')],
        bundle: true,
        format: 'iife',
        target: 'chrome110',
        write: false,
        logLevel: 'silent',
    }).then(result => result.outputFiles[0].text);
    return cachedBundle;
}

export const TRACK = {
    uri: 'spotify:track:test1234',
    name: 'Test Song',
    artists: [{ name: 'Tester' }],
    album: { name: 'Test Album' },
    duration: { milliseconds: 240000 },
};

// The ten display switches, described independently of src/main.js so the test
// states the expected behaviour instead of repeating the implementation.
export const PREFS = [
    { id: 'Lyrics', item: 'toggleLyricsItem', target: 'lyricsContainer', storage: 'lyrics-overlay-showlyrics', defaultOn: true, offClass: 'collapsed' },
    { id: 'Translation', item: 'toggleTranslationItem', target: 'lyricsContainer', storage: 'lyrics-overlay-showtranslation', defaultOn: true, offClass: 'hide-translations' },
    { id: 'Center', item: 'toggleCenterItem', target: 'lyricsContainer', storage: 'lyrics-overlay-centerlyrics', defaultOn: true, onClass: 'centered' },
    { id: 'Shuffle', item: 'toggleShuffleItem', target: 'shuffleBtn', storage: 'lyrics-overlay-showshuffle', defaultOn: true, offClass: 'hidden' },
    { id: 'Repeat', item: 'toggleRepeatItem', target: 'repeatBtn', storage: 'lyrics-overlay-showrepeat', defaultOn: true, offClass: 'hidden' },
    { id: 'Like', item: 'toggleLikeItem', target: 'likeBtn', storage: 'lyrics-overlay-showlike', defaultOn: true, offClass: 'hidden' },
    { id: 'Close', item: 'toggleCloseItem', target: 'closeBtn', storage: 'lyrics-overlay-showclose', defaultOn: true, offClass: 'hidden' },
    { id: 'Font', item: 'toggleFontItem', target: 'fontRow', storage: 'lyrics-overlay-showfont', defaultOn: false, offClass: 'collapsed' },
    { id: 'Vol', item: 'toggleVolItem', target: 'volumeRow', storage: 'lyrics-overlay-showvol', defaultOn: true, offClass: 'collapsed' },
    { id: 'Progress', item: 'toggleProgressItem', target: 'progressRow', storage: 'lyrics-overlay-showprogress', defaultOn: true, offClass: 'hidden' },
    { id: 'Controls', item: 'toggleControlsItem', target: 'controls', storage: 'lyrics-overlay-showcontrols', defaultOn: true, offClass: 'hidden' },
];

export function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export async function waitFor(condition, { timeout = 3000, interval = 20, label = 'condition' } = {}) {
    const started = Date.now();
    for (;;) {
        const value = await condition();
        if (value) return value;
        if (Date.now() - started > timeout) throw new Error(`Timed out after ${timeout}ms waiting for ${label}`);
        await wait(interval);
    }
}

export function makeLines(count, { step = 2000, withTranslation = false } = {}) {
    return Array.from({ length: count }, (_, index) => ({
        startTime: index * step,
        text: `line ${index + 1}`,
        ...(withTranslation ? { translation: `译文 ${index + 1}` } : {}),
    }));
}

export function toLrc(lines) {
    const stamp = (ms) => {
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const hundredths = Math.floor((ms % 1000) / 10);
        return `[${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}]`;
    };
    return lines.map(line => `${stamp(line.startTime)}${line.text}`).join('\n');
}

export function asPlatformLyrics(lines) {
    return { lines: lines.map(line => ({ startTimeMs: String(line.startTime), words: line.text })) };
}

export function jsonResponse(data, { ok = true, status = ok ? 200 : 404, contentType = 'application/json' } = {}) {
    return {
        ok,
        status,
        headers: { get: (name) => (String(name).toLowerCase() === 'content-type' ? contentType : null) },
        json: async () => data,
    };
}

/**
 * Build a fake Spotify client in its own jsdom window and boot the extension.
 *
 * `documentPictureInPicture.requestWindow` resolves with the same window, so
 * the overlay is written into this document and can be inspected directly.
 */
export async function createWorld(options = {}) {
    const {
        storage = new Map(),
        track = TRACK,
        token = false,
        official = null,
        hangOfficialLyrics = false,
        cosmos = () => null,
        fetchHandler = () => jsonResponse(null, { ok: false }),
        playerOverrides = {},
    } = options;

    const virtualConsole = new VirtualConsole();
    const consoleEvents = [];
    for (const level of ['log', 'warn', 'error']) {
        virtualConsole.on(level, (...args) => consoleEvents.push({ level, args: args.map(String) }));
    }

    const dom = new JSDOM(
        '<!DOCTYPE html><html><body><div id="global-nav-bar"><button data-testid="user-widget-link"></button></div></body></html>',
        { url: 'https://open.spotify.com/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole },
    );

    const win = dom.window;
    const ctx = dom.getInternalVMContext();

    // jsdom leaves these unimplemented; the overlay only needs them to not throw.
    win.Element.prototype.scrollIntoView = () => {};

    const requests = [];
    win.fetch = (url) => {
        requests.push(String(url));
        return Promise.resolve(fetchHandler(String(url))).then(response => response || jsonResponse(null, { ok: false }));
    };

    const world = { requests, storage, consoleEvents, buttons: [], progressMs: 0 };

    const player = {
        data: track === null ? null : { item: track, isPaused: false, duration: track.duration, repeat: 0 },
        addEventListener: (event, handler) => {
            world.listeners[event] = world.listeners[event] || [];
            world.listeners[event].push(handler);
        },
        emit: (event) => (world.listeners[event] || []).forEach(handler => handler()),
        getVolume: () => 0.5,
        getDuration: () => 240000,
        getProgress: () => world.progressMs,
        isPlaying: () => true,
        getHeart: () => false,
        getShuffle: () => false,
        getRepeat: () => 0,
        back: () => {},
        next: () => {},
        togglePlay: () => {},
        toggleShuffle: () => {},
        toggleHeart: () => {},
        setVolume: () => {},
        seek: () => {},
        ...playerOverrides,
    };
    world.listeners = {};

    const lyricsApi = hangOfficialLyrics
        ? () => new Promise(() => {})
        : async () => (official?.length ? asPlatformLyrics(official) : null);

    win.Spicetify = {
        Player: player,
        Platform: {
            version: '1.2.3',
            PlatformData: { app_platform: 'Linux' },
            AuthorizationAPI: { getState: () => (token ? { token: { accessToken: 'test-token' } } : {}) },
            Lyrics: { getLyrics: lyricsApi },
        },
        CosmosAsync: { get: async (url) => cosmos(String(url)) },
        LocalStorage: {
            get: (key) => (storage.has(key) ? String(storage.get(key)) : null),
            set: (key, value) => storage.set(key, String(value)),
            remove: (key) => storage.delete(key),
        },
        Topbar: {
            Button: class Button {
                constructor(label, icon, onClick) {
                    this.label = label;
                    this.icon = icon;
                    this.onClick = onClick;
                    this.element = win.document.createElement('button');
                    win.document.body.appendChild(this.element);
                    world.buttons.push(this);
                }
            },
        },
        showNotification: () => {},
    };

    world.requestWindowOptions = null;
    win.documentPictureInPicture = {
        requestWindow: async (options) => {
            world.requestWindowOptions = options;
            return win;
        },
    };

    // jsdom leaves window.closed undefined, so record the close request instead.
    world.closeRequests = 0;
    const nativeClose = win.close.bind(win);
    win.close = () => {
        world.closeRequests += 1;
        nativeClose();
    };

    vm.runInContext(await bundleSource(), ctx);

    world.win = win;
    world.ctx = ctx;
    world.player = player;

    Object.defineProperty(world, 'doc', { get: () => win.document });

    world.fire = (element, type = 'click') => {
        element.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, view: win }));
    };

    world.open = async () => {
        if (!world.buttons.length) throw new Error('The topbar button was never created');
        await world.buttons[0].onClick();
        return win.document;
    };

    world.byId = (id) => win.document.getElementById(id);

    world.close = () => {
        try {
            win.close();
        } catch (error) {
            // Closing an already-closed window is not a failure.
        }
    };

    return world;
}

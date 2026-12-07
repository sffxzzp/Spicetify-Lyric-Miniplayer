import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorld, makeLines, PREFS, TRACK, wait, waitFor } from './harness/world.js';

const overlay = (world) => world.win.document;

const luminance = (color) => {
    const hex = String(color).trim();
    let r;
    let g;
    let b;
    if (/^#[0-9a-f]{3}$/i.test(hex)) {
        [r, g, b] = [1, 2, 3].map(index => parseInt(hex[index] + hex[index], 16));
    } else if (/^#[0-9a-f]{6}$/i.test(hex)) {
        [r, g, b] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
    } else {
        const parts = hex.match(/[\d.]+/g)?.map(Number) || [];
        [r, g, b] = parts;
    }
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

const cssVar = (world, name) =>
    world.win.getComputedStyle(world.win.document.body).getPropertyValue(name).trim();

const expectPrefClass = (world, pref, on) => {
    // The controls bar is bound by class, every other target by id.
    const element = world.byId(pref.target) || world.doc.querySelector(`.${pref.target}`);
    assert.ok(element, `${pref.target} should exist`);
    if (pref.onClass) {
        assert.equal(element.classList.contains(pref.onClass), on, `${pref.id} should ${on ? 'add' : 'remove'} ${pref.onClass}`);
    } else {
        assert.equal(element.classList.contains(pref.offClass), !on, `${pref.id} should ${on ? 'remove' : 'add'} ${pref.offClass}`);
    }
};

test('the extension boots and opens the overlay even before a track is playing', async () => {
    const world = await createWorld({ track: null, official: makeLines(20) });
    try {
        await world.open();
        const doc = overlay(world);

        assert.ok(doc.getElementById('themeStyles'), 'stylesheet should be written into the PiP document');
        assert.ok(doc.getElementById('themeVars'), 'theme variables should be written into the PiP document');
        assert.ok(doc.getElementById('chrome'), 'overlay chrome should be present');
        assert.equal(doc.querySelectorAll('.theme-item').length, 12, 'all twelve themes should be offered');
        assert.equal(world.consoleEvents.filter(event => event.level === 'error').length, 0);

        // A fresh client has no track data; the window must still be usable.
        assert.ok(doc.querySelector('#lyricsContainer .spinner'), 'the overlay should wait with a spinner');

        world.player.data = { item: TRACK, isPaused: false, duration: TRACK.duration, repeat: 0 };
        world.player.emit('songchange');

        await waitFor(() => doc.querySelectorAll('.lyric').length === 20, { label: 'lyrics for the new track' });
        assert.match(doc.getElementById('trackLine').textContent, /Test Song - Tester/);
    } finally {
        world.close();
    }
});

test('lyrics still load while the window produces no animation frames', async () => {
    const world = await createWorld({ official: makeLines(12) });
    try {
        // A covered Spotify window stops its rAF loop; loading must not wait on it.
        world.win.requestAnimationFrame = () => 0;
        await world.open();
        await waitFor(() => world.doc.querySelectorAll('.lyric').length === 12, { label: 'lyrics with a paused window' });
    } finally {
        world.close();
    }
});

test('the overlay window is not given Spotify\'s style sheets', async () => {
    const world = await createWorld();
    try {
        await world.open();
        assert.equal(world.requestWindowOptions.copyStyleSheets, false, 'the player CSS would override the overlay');
    } finally {
        world.close();
    }
});

test('the overlay exposes every element the settings panel drives', async () => {
    const world = await createWorld();
    try {
        await world.open();
        const doc = overlay(world);

        for (const pref of PREFS) {
            assert.ok(doc.getElementById(pref.item), `${pref.item} should exist`);
            assert.ok(doc.getElementById(`toggle${pref.id}`), `toggle${pref.id} should exist`);
            expectPrefClass(world, pref, pref.defaultOn);
        }

        const lyricsContainer = doc.getElementById('lyricsContainer');
        assert.ok(lyricsContainer.classList.contains('centered'), 'lyrics are centred by default');
        assert.ok(!lyricsContainer.classList.contains('collapsed'), 'lyrics are expanded by default');
        assert.ok(doc.getElementById('settingsPanel'));
        assert.ok(doc.getElementById('themePicker'));
        assert.ok(doc.querySelector('.controls'));
    } finally {
        world.close();
    }
});

test('switching theme rewrites only the variables block', async () => {
    const world = await createWorld();
    try {
        await world.open();
        const doc = overlay(world);

        const stylesBefore = doc.getElementById('themeStyles').textContent;
        const varsBefore = doc.getElementById('themeVars').textContent;
        const accentBefore = cssVar(world, '--accent');

        world.fire(doc.querySelector('.theme-item[data-theme="pink"]'));

        const varsAfter = doc.getElementById('themeVars').textContent;
        assert.equal(doc.getElementById('themeStyles').textContent, stylesBefore, 'the static sheet must not be rebuilt');
        assert.notEqual(varsAfter, varsBefore);
        assert.equal(world.storage.get('lyrics-overlay-theme'), 'pink');
        assert.notEqual(cssVar(world, '--accent'), accentBefore);
        assert.equal(doc.querySelector('.theme-item.active').dataset.theme, 'pink');
    } finally {
        world.close();
    }
});

test('light mode writes light colours into the variables block', async () => {
    const world = await createWorld();
    try {
        await world.open();
        const doc = overlay(world);

        const stylesBefore = doc.getElementById('themeStyles').textContent;
        const darkText = cssVar(world, '--text');
        const darkSettingsBg = cssVar(world, '--settings-bg');
        assert.ok(darkSettingsBg, '--settings-bg must always resolve');

        world.fire(world.byId('toggleModeItem'));

        const lightText = cssVar(world, '--text');
        const lightSettingsBg = cssVar(world, '--settings-bg');

        assert.equal(world.storage.get('lyrics-overlay-colormode'), 'light');
        assert.equal(doc.body.dataset.colorMode, 'light');
        assert.equal(doc.getElementById('themeStyles').textContent, stylesBefore, 'the static sheet must not be rebuilt');
        assert.ok(luminance(darkText) > 0.5, `dark text should be light, got ${darkText}`);
        assert.ok(luminance(lightText) < 0.5, `light text should be dark, got ${lightText}`);
        assert.ok(lightSettingsBg, '--settings-bg must resolve in light mode too');
        assert.notEqual(lightSettingsBg, darkSettingsBg);
        assert.equal(world.byId('toggleModeItem').getAttribute('aria-checked'), 'true');

        world.fire(world.byId('toggleModeItem'));
        assert.equal(cssVar(world, '--text'), darkText);
        assert.equal(world.storage.get('lyrics-overlay-colormode'), 'dark');
    } finally {
        world.close();
    }
});

test('each display switch flips its element and survives an extension restart', async () => {
    const first = await createWorld();
    let restarted;
    try {
        await first.open();

        for (const pref of PREFS) {
            const before = first.byId(pref.item);
            first.fire(before);
            const expected = !pref.defaultOn;
            assert.equal(first.storage.get(pref.storage), String(expected), `${pref.storage} should store ${expected}`);
            expectPrefClass(first, pref, expected);
            assert.equal(first.byId(pref.item).getAttribute('aria-checked'), String(expected));
        }

        // Same storage, brand new client: the saved state has to come back.
        restarted = await createWorld({ storage: new Map(first.storage) });
        await restarted.open();
        for (const pref of PREFS) {
            const expected = !pref.defaultOn;
            expectPrefClass(restarted, pref, expected);
            assert.equal(restarted.byId(`toggle${pref.id}`).classList.contains('on'), expected);
        }
    } finally {
        first.close();
        restarted?.close();
    }
});

test('the close button asks the PiP window to close', async () => {
    const world = await createWorld();
    try {
        await world.open();
        assert.equal(world.closeRequests, 0);
        world.fire(world.byId('closeBtn'));
        await wait(20);
        assert.equal(world.closeRequests, 1);
    } finally {
        world.close();
    }
});

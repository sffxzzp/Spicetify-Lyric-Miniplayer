// Keyboard operation of the mini player: dismissal, the custom switches and
// the playback shortcuts. Like the other suites this drives the real bundle.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorld } from './harness/world.js';

async function boot(options) {
    const world = await createWorld(options);
    await world.open();
    return world;
}

function press(world, target, key) {
    const event = new world.win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    (target || world.doc.body).dispatchEvent(event);
    return event;
}

test('Escape closes the settings panel and returns focus to the menu button', async () => {
    const world = await boot();
    try {
        const doc = world.doc;
        world.fire(world.byId('menuBtn'));
        assert.equal(world.byId('settingsPanel').classList.contains('open'), true);
        assert.equal(doc.activeElement, world.byId('settingsClose'), 'opening the panel should move focus into it');

        const event = press(world, doc.activeElement, 'Escape');

        assert.equal(event.defaultPrevented, true);
        assert.equal(world.byId('settingsPanel').classList.contains('open'), false);
        assert.equal(world.byId('settingsPanel').getAttribute('aria-hidden'), 'true');
        assert.equal(doc.activeElement, world.byId('menuBtn'));
        assert.equal(world.closeRequests, 0, 'Escape must not close the window while a panel was open');
    } finally {
        world.close();
    }
});

test('Escape steps back from the theme picker before closing anything', async () => {
    const world = await boot();
    try {
        world.fire(world.byId('menuBtn'));
        world.fire(world.byId('openThemePicker'));
        assert.equal(world.byId('themePicker').classList.contains('open'), true);

        press(world, world.doc.activeElement, 'Escape');

        assert.equal(world.byId('themePicker').classList.contains('open'), false);
        assert.equal(world.byId('settingsPanel').classList.contains('open'), true);
        assert.equal(world.doc.activeElement, world.byId('openThemePicker'));
        assert.equal(world.closeRequests, 0);
    } finally {
        world.close();
    }
});

test('Escape closes the mini player when no panel is open', async () => {
    const world = await boot();
    try {
        const event = press(world, world.doc.body, 'Escape');
        assert.equal(event.defaultPrevented, true);
        assert.equal(world.closeRequests, 1);
    } finally {
        world.close();
    }
});

test('space plays, the arrows seek and shift the volume', async () => {
    const calls = { play: 0, seeks: [], volumes: [] };
    let volume = 0.5;
    const world = await boot({
        playerOverrides: {
            getVolume: () => volume,
            setVolume: (value) => {
                volume = value;
                calls.volumes.push(value);
            },
            togglePlay: () => {
                calls.play += 1;
            },
            seek: (ms) => {
                calls.seeks.push(ms);
                world.progressMs = ms;
            },
        },
    });
    try {
        const body = world.doc.body;
        world.progressMs = 30000;

        press(world, body, ' ');
        assert.equal(calls.play, 1, 'space should toggle playback');

        press(world, body, 'ArrowRight');
        press(world, body, 'ArrowLeft');
        press(world, body, 'ArrowLeft');
        assert.deepEqual(calls.seeks, [35000, 30000, 25000], 'the arrows should seek by five seconds');

        press(world, body, 'ArrowUp');
        press(world, body, 'ArrowDown');
        assert.deepEqual(calls.volumes, [0.55, 0.5], 'up and down should step the volume by five percent');
        assert.equal(world.byId('volumeSlider').value, '50');
        assert.equal(world.byId('volumePercent').textContent, '50%');
    } finally {
        world.close();
    }
});

test('the playback shortcuts stay out of the way of the sliders', async () => {
    const seeks = [];
    const world = await boot({ playerOverrides: { seek: (ms) => seeks.push(ms) } });
    try {
        const slider = world.byId('volumeSlider');
        slider.focus();
        press(world, slider, 'ArrowLeft');
        press(world, slider, ' ');
        assert.deepEqual(seeks, [], 'a focused slider keeps the arrows for itself');
    } finally {
        world.close();
    }
});

test('a display switch is a focusable switch that toggles from the keyboard', async () => {
    const world = await boot();
    try {
        const row = world.byId('toggleLyricsItem');
        assert.equal(row.getAttribute('role'), 'switch');
        assert.equal(row.getAttribute('tabindex'), '0');

        // The rows live in the settings panel, so open it before focusing one.
        world.fire(world.byId('menuBtn'));
        row.focus();
        assert.equal(world.doc.activeElement, row, 'the row must be reachable with Tab');

        const event = press(world, row, 'Enter');
        assert.equal(event.defaultPrevented, true);
        assert.equal(world.storage.get('lyrics-overlay-showlyrics'), 'false');
        assert.equal(row.getAttribute('aria-checked'), 'false');
        assert.equal(world.byId('lyricsContainer').classList.contains('collapsed'), true);

        press(world, row, ' ');
        assert.equal(world.storage.get('lyrics-overlay-showlyrics'), 'true');
        assert.equal(row.getAttribute('aria-checked'), 'true');
    } finally {
        world.close();
    }
});

test('theme rows are reachable and selectable from the keyboard', async () => {
    const world = await boot();
    try {
        world.fire(world.byId('menuBtn'));
        world.fire(world.byId('openThemePicker'));
        assert.equal(world.doc.activeElement, world.byId('themePickerBack'));

        const item = world.doc.querySelector('.theme-item[data-theme="pink"]');
        assert.equal(item.getAttribute('tabindex'), '0');
        item.focus();
        press(world, item, 'Enter');

        assert.equal(world.storage.get('lyrics-overlay-theme'), 'pink');
        assert.equal(world.doc.querySelector('.theme-item.active').dataset.theme, 'pink');
        assert.equal(item.getAttribute('aria-pressed'), 'true');
        assert.equal(world.byId('themePicker').classList.contains('open'), false);
        assert.equal(world.doc.activeElement, world.byId('openThemePicker'));
    } finally {
        world.close();
    }
});

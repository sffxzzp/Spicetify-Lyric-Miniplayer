// The follow loop must yield to the listener: scrolling the list by hand holds
// auto-scroll until the active line is back on screen, and clicking a lyric
// both seeks and hands the list back.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorld, makeLines, wait, waitFor } from './harness/world.js';

const rect = (top, height = 30) => ({ top, bottom: top + height, left: 0, right: 280, width: 280, height });

// jsdom has no layout, so the viewport is stated explicitly: a 300px tall list
// and lines stacked far below it until a test brings one into view.
function layout(world) {
    const container = world.doc.getElementById('lyricsContainer');
    const lyrics = [...world.doc.querySelectorAll('.lyric')];
    container.getBoundingClientRect = () => rect(0, 300);
    for (const line of lyrics) line.getBoundingClientRect = () => rect(1000);
    return {
        container,
        show(line) {
            line.getBoundingClientRect = () => rect(120);
        },
    };
}

async function boot(options = {}) {
    const world = await createWorld({ official: makeLines(12), ...options });
    await world.open();
    await waitFor(() => world.doc.querySelectorAll('.lyric').length === 12, { label: 'the lyrics' });

    const scrolled = [];
    world.win.Element.prototype.scrollIntoView = function scrollIntoView() {
        scrolled.push(this);
    };
    return { world, scrolled };
}

test('scrolling by hand pauses follow until the active line is back in view', async () => {
    const { world, scrolled } = await boot();
    try {
        const view = layout(world);
        await wait(150);

        world.progressMs = 4100;
        await waitFor(() => scrolled.length > 0, { label: 'the first auto scroll' });

        view.container.dispatchEvent(new world.win.WheelEvent('wheel', { bubbles: true }));
        const before = scrolled.length;

        world.progressMs = 6100;
        await wait(350);
        assert.equal(scrolled.length, before, 'the list must stay where the listener left it');

        view.show(world.doc.querySelector('.lyric.active'));
        await waitFor(() => scrolled.length > before, { timeout: 2000, label: 'follow to resume' });
    } finally {
        world.close();
    }
});

test('clicking a lyric seeks and hands the list back to the follow loop', async () => {
    const seeks = [];
    const { world, scrolled } = await boot({ playerOverrides: { seek: (ms) => seeks.push(ms) } });
    try {
        const view = layout(world);
        await wait(150);

        world.progressMs = 4100;
        await waitFor(() => scrolled.length > 0, { label: 'the first auto scroll' });

        view.container.dispatchEvent(new world.win.WheelEvent('wheel', { bubbles: true }));
        world.progressMs = 6100;
        await wait(300);
        const pausedAt = scrolled.length;

        world.fire(world.doc.querySelectorAll('.lyric')[7]);

        assert.deepEqual(seeks, [14000], 'the click still seeks to the line');
        await waitFor(() => scrolled.length > pausedAt, { timeout: 2000, label: 'follow to resume after a seek' });
    } finally {
        world.close();
    }
});

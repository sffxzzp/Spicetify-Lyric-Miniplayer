// The overlay repaints ten times a second; the loop must not rewrite DOM that
// has not changed.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorld, makeLines, wait, waitFor } from './harness/world.js';

test('the update loop leaves an unchanged track line alone', async () => {
    const world = await createWorld({ official: makeLines(12) });
    try {
        await world.open();
        const trackLine = world.byId('trackLine');
        await waitFor(() => trackLine.textContent === 'Test Song - Tester', { label: 'the track line' });

        const records = [];
        const observer = new world.win.MutationObserver((list) => records.push(...list));
        observer.observe(trackLine, { childList: true, characterData: true, attributes: true, subtree: true });

        await wait(500);
        observer.disconnect();

        assert.deepEqual(records.map(record => record.type), [], 'no DOM writes while the song is unchanged');
    } finally {
        world.close();
    }
});

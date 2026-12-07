// Drives the lyrics pipeline through the real extension code with mocked
// providers, covering the official-first chain, its time budget, the bilingual
// merge and the candidate ranking.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorld, jsonResponse, makeLines, toLrc, wait, waitFor } from './harness/world.js';

const notFound = () => jsonResponse(null, { ok: false });

const errors = (world) => world.consoleEvents.filter(event => event.level === 'error');

const qqTranslationRoutes = (lines, translations) => (url) => {
    if (url.includes('/v2/music/tencent/search/song')) return jsonResponse({ data: [{ mid: 'mid-1' }] });
    if (url.includes('/v2/music/tencent/lyric')) {
        return jsonResponse({ data: { lrc: toLrc(lines), trans: toLrc(translations) } });
    }
    if (url.includes('/v2/music/netease')) return jsonResponse({ data: [] });
    return notFound();
};

const translated = (lines) => lines.map((line, index) => ({ ...line, text: `译文 ${index + 1}` }));

// Spotify's own lyrics plus a bilingual provider answer for the same track.
const colorLyricsWorld = (officialLines, providerLines, options = {}) =>
    createWorld({
        ...options,
        cosmos: (url) =>
            url.includes('/color-lyrics/v2/track/')
                ? {
                      lyrics: {
                          syncType: 'LINE_SYNCED',
                          lines: officialLines.map(line => ({ startTimeMs: String(line.startTime), words: line.text })),
                      },
                  }
                : null,
        fetchHandler: qqTranslationRoutes(providerLines, translated(providerLines)),
    });

test('official platform lyrics render without touching the network', async () => {
    const world = await createWorld({ official: makeLines(20) });
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length === 20, { label: 'rendered lyrics' });

        assert.equal(doc.querySelectorAll('.lyric-translation').length, 0);
        assert.equal(world.requests.length, 0, 'no provider should be called when Spotify has lyrics');
        assert.equal(errors(world).length, 0);
    } finally {
        world.close();
    }
});

test('a bilingual provider answer renders the translation under each line', async () => {
    const lines = makeLines(20);
    const world = await createWorld({ fetchHandler: qqTranslationRoutes(lines, translated(lines)) });
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length === 20, { label: 'rendered lyrics' });
        await waitFor(() => doc.querySelectorAll('.lyric-translation').length === 20, { label: 'translations' });

        assert.match(doc.querySelector('.lyric').textContent, /line 1.*译文 1/s);
    } finally {
        world.close();
    }
});

test('a bilingual provider copy replaces the official lyrics wholesale', async () => {
    const world = await colorLyricsWorld(makeLines(20), makeLines(25));
    try {
        const doc = await world.open();

        // The provider knows five more lines than Spotify does; if the official
        // copy were kept and translated, the count would stay at twenty.
        await waitFor(() => doc.querySelectorAll('.lyric').length === 25, { label: 'provider copy' });
        assert.equal(doc.querySelectorAll('.lyric-translation').length, 25);
        assert.match(doc.querySelector('.lyric').textContent, /line 1.*译文 1/s);
    } finally {
        world.close();
    }
});

test('with the bilingual switch off the official lyrics are never replaced', async () => {
    const world = await colorLyricsWorld(makeLines(20), makeLines(25), {
        storage: new Map([['lyrics-overlay-showtranslation', 'false']]),
    });
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length === 20, { label: 'official lyrics' });
        await wait(600);

        assert.equal(doc.querySelectorAll('.lyric').length, 20);
        assert.equal(doc.querySelectorAll('.lyric-translation').length, 0);
    } finally {
        world.close();
    }
});

test('turning the bilingual switch off puts the official lyrics back', async () => {
    const world = await colorLyricsWorld(makeLines(20), makeLines(25));
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length === 25, { label: 'provider copy' });

        world.fire(world.byId('toggleTranslationItem'));
        await waitFor(() => doc.querySelectorAll('.lyric').length === 20, { label: 'official lyrics back' });

        assert.equal(doc.querySelectorAll('.lyric-translation').length, 0);
        assert.match(doc.querySelector('.lyric').textContent, /line 1/);
    } finally {
        world.close();
    }
});

test('turning the bilingual switch off mid-answer keeps the official lyrics', async () => {
    const officialLines = makeLines(20);
    const providerLines = makeLines(25);
    let release;
    const gate = new Promise(resolve => {
        release = resolve;
    });
    const routes = qqTranslationRoutes(providerLines, translated(providerLines));
    const world = await createWorld({
        cosmos: (url) =>
            url.includes('/color-lyrics/v2/track/')
                ? {
                      lyrics: {
                          syncType: 'LINE_SYNCED',
                          lines: officialLines.map(line => ({ startTimeMs: String(line.startTime), words: line.text })),
                      },
                  }
                : null,
        fetchHandler: async (url) => {
            if (url.includes('/v2/music/tencent/lyric')) await gate;
            return routes(url);
        },
    });
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length === 20, { label: 'official lyrics' });
        await waitFor(() => world.requests.some(url => url.includes('/v2/music/tencent/lyric')), {
            label: 'the provider request',
        });

        world.fire(world.byId('toggleTranslationItem'));
        release();
        await wait(500);

        assert.equal(doc.querySelectorAll('.lyric').length, 20, 'the provider copy must be dropped');
        assert.equal(doc.querySelectorAll('.lyric-translation').length, 0);
    } finally {
        world.close();
    }
});

test('a provider copy of another song leaves the official lyrics alone', async () => {
    const otherLines = makeLines(20).map((line, index) => ({ ...line, text: `other song ${index + 1}` }));
    const world = await colorLyricsWorld(makeLines(20), otherLines);
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length === 20, { label: 'official lyrics' });
        await wait(600);

        assert.equal(doc.querySelectorAll('.lyric').length, 20);
        assert.equal(doc.querySelectorAll('.lyric-translation').length, 0);
        assert.match(doc.querySelector('.lyric').textContent, /line 1/);
    } finally {
        world.close();
    }
});

test('a hanging official lookup gives up on budget and lets a provider answer', async () => {
    const world = await createWorld({
        hangOfficialLyrics: true,
        fetchHandler: (url) =>
            url.includes('lrclib.net/api/get') ? jsonResponse({ syncedLyrics: toLrc(makeLines(30)) }) : notFound(),
    });
    try {
        const startedAt = Date.now();
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length === 30, { timeout: 9000, label: 'provider lyrics' });
        const elapsed = Date.now() - startedAt;

        assert.ok(elapsed >= 4300, `the official budget should be spent before falling back, took ${elapsed}ms`);
        assert.ok(elapsed < 9000, `the lookup must not hang, took ${elapsed}ms`);
    } finally {
        world.close();
    }
});

test('a two-line junk candidate loses to a provider with the full song', async () => {
    const junk = makeLines(2);
    const full = makeLines(30);
    const world = await createWorld({
        fetchHandler: (url) => {
            if (url.includes('lrclib.net/api/get')) return jsonResponse({ syncedLyrics: toLrc(junk) });
            if (url.includes('/v2/music/tencent/search/song')) return jsonResponse({ data: [{ mid: 'mid-1' }] });
            if (url.includes('/v2/music/tencent/lyric')) return jsonResponse({ data: { lrc: toLrc(full) } });
            return notFound();
        },
    });
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelectorAll('.lyric').length > 0, { label: 'rendered lyrics' });
        assert.equal(doc.querySelectorAll('.lyric').length, 30);
        assert.match(doc.querySelector('#lyricsContainer').textContent, /line 30/);
    } finally {
        world.close();
    }
});

test('no provider answer ends in the no-lyrics state, not a spinner', async () => {
    const world = await createWorld({ fetchHandler: notFound });
    try {
        const doc = await world.open();
        await waitFor(() => doc.querySelector('.status-msg .icon')?.textContent === '!', { label: 'no-lyrics state' });
        assert.equal(doc.querySelectorAll('.spinner').length, 0);
        assert.equal(errors(world).length, 0);
    } finally {
        world.close();
    }
});

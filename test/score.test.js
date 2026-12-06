import test from 'node:test';
import assert from 'node:assert/strict';

import { MIN_CANDIDATE_LINES, scoreLyrics, pickBestLyrics } from '../src/lib/score.js';

const lines = (count, translated = 0) =>
    Array.from({ length: count }, (_, i) => ({
        startTime: i * 1000,
        text: `line ${i}`,
        ...(i < translated ? { translation: `译文 ${i}` } : {}),
    }));

test('scoreLyrics rewards synced lyrics over unsynced ones', () => {
    assert.ok(scoreLyrics({ synced: true, lines: lines(10) }) > scoreLyrics({ synced: false, lines: lines(10) }));
    assert.equal(scoreLyrics(null), -1);
    assert.equal(scoreLyrics({ synced: true, lines: [] }), -1);
});

test('scoreLyrics scales the translation bonus with coverage', () => {
    const full = scoreLyrics({ synced: true, lines: lines(10, 10) });
    const half = scoreLyrics({ synced: true, lines: lines(10, 5) });
    const one = scoreLyrics({ synced: true, lines: lines(40, 1) });

    assert.ok(full > half);
    assert.ok(half > one);
});

test('pickBestLyrics ignores candidates too short to be the right song', () => {
    const junk = { synced: true, lines: lines(MIN_CANDIDATE_LINES - 2, MIN_CANDIDATE_LINES - 2) };
    const plain = { synced: false, lines: lines(30) };

    assert.equal(pickBestLyrics([junk, plain]), plain);
});

test('pickBestLyrics still answers when every candidate is short', () => {
    const shortSynced = { synced: true, lines: lines(2, 2) };
    const shortPlain = { synced: false, lines: lines(3) };

    assert.equal(pickBestLyrics([shortPlain, shortSynced]), shortSynced);
});

test('pickBestLyrics prefers the bilingual copy among plausible candidates', () => {
    const plain = { synced: true, lines: lines(20) };
    const bilingual = { synced: true, lines: lines(20, 20) };

    assert.equal(pickBestLyrics([plain, bilingual]), bilingual);
    assert.equal(pickBestLyrics([]), null);
});

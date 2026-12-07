import test from 'node:test';
import assert from 'node:assert/strict';

import { isConfirmedLyrics, MIN_CANDIDATE_LINES, scoreLyrics, pickBestLyrics } from '../src/lib/score.js';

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

test('isConfirmedLyrics requires another candidate to back the answer up', () => {
    const candidate = { synced: true, lines: lines(10) };
    const same = { synced: true, lines: lines(10) };
    const different = { synced: true, lines: lines(10).map(line => ({ ...line, text: `other ${line.text}` })) };

    assert.equal(isConfirmedLyrics(candidate, [candidate]), false);
    assert.equal(isConfirmedLyrics(candidate, [candidate, same]), true);
    assert.equal(isConfirmedLyrics(candidate, [candidate, different]), false);
    assert.equal(isConfirmedLyrics(null, [same]), false);
});

test('a lone long candidate loses to two providers that agree', () => {
    const different = (count, prefix) =>
        Array.from({ length: count }, (_, i) => ({ startTime: i * 1000, text: `${prefix} ${i}` }));

    // Without confirmation the 30-line copy would win on length alone.
    const lone = { synced: true, lines: different(30, 'different song') };
    const agreedA = { synced: true, lines: lines(10) };
    const agreedB = { synced: true, lines: lines(10) };

    const best = pickBestLyrics([lone, agreedA, agreedB]);
    assert.notEqual(best, lone);
    assert.ok(best === agreedA || best === agreedB);
});

test('a lone answer is still used when it is all that arrives', () => {
    const only = { synced: true, lines: lines(10) };

    assert.equal(pickBestLyrics([only]), only);
});

test('pickBestLyrics prefers the bilingual copy among plausible candidates', () => {
    const plain = { synced: true, lines: lines(20) };
    const bilingual = { synced: true, lines: lines(20, 20) };

    assert.equal(pickBestLyrics([plain, bilingual]), bilingual);
    assert.equal(pickBestLyrics([]), null);
});

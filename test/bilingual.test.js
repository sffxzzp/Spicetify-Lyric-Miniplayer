// Before a provider's bilingual copy may replace the official lyrics, it has to
// look like the same song.
import test from 'node:test';
import assert from 'node:assert/strict';

import { lyricsShareText } from '../src/lib/lrc.js';

const lyrics = (...texts) => ({
    synced: true,
    lines: texts.map((text, index) => ({ startTime: index * 2000, text })),
});

test('a copy of the same lyrics is accepted', () => {
    const base = lyrics('First line', 'Second line', 'Third line');
    const candidate = lyrics('First line', 'Second line', 'Third line');

    assert.equal(lyricsShareText(base, candidate), true);
});

test('case, punctuation and spacing do not count as a different song', () => {
    const base = lyrics('Don’t Stop Me Now', 'Tonight, I’m gonna have myself a real good time');
    const candidate = lyrics("don't stop me now!", 'Tonight I’m gonna have myself a real good time');

    assert.equal(lyricsShareText(base, candidate), true);
});

test('timings do not matter, and extra lines are tolerated', () => {
    const base = lyrics('First line', 'Second line');
    const candidate = {
        synced: true,
        lines: [
            { startTime: 9000, text: 'First line' },
            { startTime: 13000, text: 'Second line' },
            { startTime: 17000, text: 'An extra line the official copy does not have' },
        ],
    };

    assert.equal(lyricsShareText(base, candidate), true);
});

test('a copy of another recording is rejected', () => {
    const base = lyrics('First line', 'Second line', 'Third line');
    const candidate = lyrics('A different song entirely', 'With its own words', 'And its own chorus');

    assert.equal(lyricsShareText(base, candidate), false);
});

test('a different version that only shares the chorus is rejected', () => {
    const base = lyrics(
        'First line',
        'Second line',
        'Chorus line',
        'Fourth line',
        'Fifth line',
        'Sixth line',
    );
    const live = lyrics(
        'A live version intro',
        'Some other words',
        'Chorus line',
        'More other words',
        'And more',
        'Outro',
    );

    assert.equal(lyricsShareText(base, live), false, 'two shared lines out of six is not the same recording');
});

test('a same-song copy with one reworded line is still accepted', () => {
    const base = lyrics('First line', 'Second line', 'Third line', 'Fourth line');
    const candidate = lyrics('First line', 'Second line', 'Third line', 'Fourth line (remastered)');

    assert.equal(lyricsShareText(base, candidate), true);
});

test('nothing comparable is rejected', () => {
    const base = lyrics('First line');

    assert.equal(lyricsShareText(base, lyrics()), false);
    assert.equal(lyricsShareText(lyrics(), lyrics('First line')), false);
    assert.equal(lyricsShareText(base, lyrics('♪')), false);
});

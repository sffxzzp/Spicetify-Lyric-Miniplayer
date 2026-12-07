// Before a provider's bilingual copy may replace the official lyrics, it has to
// look like the same song.
import test from 'node:test';
import assert from 'node:assert/strict';

import { lyricsShareText } from '../src/lib/lrc.js';

const lyrics = (...texts) => ({
    synced: true,
    lines: texts.map((text, index) => ({ startTime: index * 2000, text })),
});

const SONG = [
    'When I find myself in times of trouble',
    'Mother Mary comes to me',
    'Speaking words of wisdom, let it be',
    'And in my hour of darkness',
    'She is standing right in front of me',
    'Speaking words of wisdom, let it be',
];

test('a copy of the same lyrics is accepted', () => {
    assert.equal(lyricsShareText(lyrics(...SONG), lyrics(...SONG)), true);
});

test('a copy that splits the lines differently is still the same song', () => {
    const split = lyrics(
        'When I find myself in times of trouble Mother Mary comes to me',
        'Speaking words of wisdom, let it be',
        'And in my hour of darkness she is standing right in front of me',
        'Speaking words of wisdom, let it be',
    );

    assert.equal(lyricsShareText(lyrics(...SONG), split), true);
});

test('case, punctuation and spacing do not count as a different song', () => {
    const base = lyrics('Don’t Stop Me Now', 'Tonight, I’m gonna have myself a real good time');
    const candidate = lyrics("don't stop me now!", 'Tonight I’m gonna have myself a real good time');

    assert.equal(lyricsShareText(base, candidate), true);
});

test('timings do not matter, and extra lines are tolerated', () => {
    const candidate = {
        synced: true,
        lines: [
            { startTime: 9000, text: SONG[0] },
            { startTime: 13000, text: SONG[1] },
            ...SONG.slice(2).map((text, index) => ({ startTime: 17000 + index * 2000, text })),
            { startTime: 30000, text: 'Lyrics by: John Lennon, Paul McCartney' },
        ],
    };

    assert.equal(lyricsShareText(lyrics(...SONG), candidate), true);
});

test('a copy of another recording is rejected', () => {
    const candidate = lyrics(
        'A different song entirely',
        'With its own words',
        'And its own chorus',
        'Nothing here is shared',
    );

    assert.equal(lyricsShareText(lyrics(...SONG), candidate), false);
});

test('a different version that only shares the chorus is rejected', () => {
    const live = lyrics(
        'A live version intro with some talking',
        'Some other words the studio cut never had',
        'And a completely different verse here',
        'Speaking words of wisdom, let it be',
        'An improvised outro',
        'Thank you, good night',
    );

    assert.equal(lyricsShareText(lyrics(...SONG), live), false, 'one shared line out of six is not the same recording');
});

test('a same-song copy with one reworded line is still accepted', () => {
    const candidate = lyrics(...SONG.slice(0, 5), 'Speaking words of wisdom, let it be (remastered)');

    assert.equal(lyricsShareText(lyrics(...SONG), candidate), true);
});

test('nothing comparable is rejected', () => {
    const base = lyrics(...SONG);

    assert.equal(lyricsShareText(base, lyrics()), false);
    assert.equal(lyricsShareText(lyrics(), base), false);
    assert.equal(lyricsShareText(base, lyrics('♪', '…')), false);
});

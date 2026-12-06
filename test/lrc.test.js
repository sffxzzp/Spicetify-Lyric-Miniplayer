import test from 'node:test';
import assert from 'node:assert/strict';

import {
    parseLrcLines,
    parseLrcToLyrics,
    hasTranslationText,
    mergeBilingualLyrics,
} from '../src/lib/lrc.js';

test('parseLrcToLyrics reads timestamps and marks the result synced', () => {
    const lyrics = parseLrcToLyrics('[00:01.50]first line\n[01:02.25]second line');
    assert.equal(lyrics.synced, true);
    assert.deepEqual(lyrics.lines, [
        { startTime: 1500, text: 'first line' },
        { startTime: 62250, text: 'second line' },
    ]);
});

test('parseLrcToLyrics splits one source line carrying several timestamps', () => {
    const lyrics = parseLrcToLyrics('[00:01.00][00:03.00]chorus');
    assert.deepEqual(lyrics.lines.map((line) => line.startTime), [1000, 3000]);
});

test('parseLrcToLyrics keeps untimed text but reports it as unsynced', () => {
    const lyrics = parseLrcToLyrics('just words\nand more words');
    assert.equal(lyrics.synced, false);
    assert.deepEqual(lyrics.lines, [
        { startTime: 0, text: 'just words' },
        { startTime: 0, text: 'and more words' },
    ]);
});

test('parseLrcLines drops metadata and structural tags', () => {
    const parsed = parseLrcLines('[ti:Song]\n[ar:Someone]\n[Verse 1]\nla la');
    assert.deepEqual(parsed.lines, [{ startTime: 0, text: 'la la' }]);
});

test('parseLrcLines reads short fractions as tenths and hundredths of a second', () => {
    assert.equal(parseLrcToLyrics('[00:01.5]a').lines[0].startTime, 1500);
    assert.equal(parseLrcToLyrics('[00:01.05]a').lines[0].startTime, 1050);
});

test('parseLrcLines returns null when there is nothing to show', () => {
    assert.equal(parseLrcLines(''), null);
    assert.equal(parseLrcLines(undefined), null);
    assert.equal(parseLrcToLyrics('[00:01.00]'), null);
});

test('hasTranslationText ignores placeholder rows', () => {
    assert.equal(hasTranslationText('//'), false);
    assert.equal(hasTranslationText('…'), false);
    assert.equal(hasTranslationText(''), false);
    assert.equal(hasTranslationText('歌词'), true);
    assert.equal(hasTranslationText('lyrics'), true);
});

test('mergeBilingualLyrics attaches translations within the tolerance window', () => {
    const base = { synced: true, lines: [{ startTime: 0, text: 'a' }, { startTime: 2000, text: 'b' }] };
    const translation = { synced: true, lines: [{ startTime: 0, text: '甲' }, { startTime: 2100, text: '乙' }] };

    const merged = mergeBilingualLyrics(base, translation);
    assert.deepEqual(merged.lines, [
        { startTime: 0, text: 'a', translation: '甲' },
        { startTime: 2000, text: 'b', translation: '乙' },
    ]);
});

test('mergeBilingualLyrics leaves lines alone when nothing matches', () => {
    const base = { synced: true, lines: [{ startTime: 0, text: 'a' }] };
    const translation = { synced: true, lines: [{ startTime: 5000, text: '甲' }] };

    assert.deepEqual(mergeBilingualLyrics(base, translation).lines, [{ startTime: 0, text: 'a' }]);
    assert.equal(mergeBilingualLyrics(base, { synced: false, lines: [{ startTime: 0, text: '甲' }] }), base);
    assert.deepEqual(
        mergeBilingualLyrics({ synced: true, lines: [{ startTime: 0, text: 'a' }] }, {
            synced: true,
            lines: [{ startTime: 0, text: '//' }],
        }).lines,
        [{ startTime: 0, text: 'a' }],
    );
});

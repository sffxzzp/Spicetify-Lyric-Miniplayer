import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveLanguage } from '../src/lib/language.js';
import { formatTime } from '../src/lib/format.js';
import { mapMoreLyricsResult, extractQq1Lyrics } from '../src/lib/parse.js';

test('resolveLanguage maps every Chinese locale onto the right pack', () => {
    assert.equal(resolveLanguage('zh-TW'), 'zh-TW');
    assert.equal(resolveLanguage('zh-Hant-HK'), 'zh-TW');
    assert.equal(resolveLanguage('zh-hk'), 'zh-TW');
    assert.equal(resolveLanguage('zh-MO'), 'zh-TW');
    assert.equal(resolveLanguage('zh-CN'), 'zh');
    assert.equal(resolveLanguage('zh'), 'zh');
});

test('resolveLanguage falls back to English', () => {
    assert.equal(resolveLanguage('en-US'), 'en');
    assert.equal(resolveLanguage('de'), 'en');
    assert.equal(resolveLanguage(''), 'en');
    assert.equal(resolveLanguage(null), 'en');
});

test('formatTime renders minutes and seconds', () => {
    assert.equal(formatTime(0), '0:00');
    assert.equal(formatTime(-100), '0:00');
    assert.equal(formatTime(undefined), '0:00');
    assert.equal(formatTime(59000), '0:59');
    assert.equal(formatTime(61000), '1:01');
    assert.equal(formatTime(3600000), '60:00');
});

test('mapMoreLyricsResult keeps timed non-empty lines', () => {
    assert.deepEqual(
        mapMoreLyricsResult({
            isSynced: true,
            lines: [{ startTimeMs: '1500', words: 'hello' }, { startTimeMs: '0', words: '   ' }],
        }),
        { synced: true, lines: [{ startTime: 1500, text: 'hello' }] },
    );
});

test('mapMoreLyricsResult rejects payloads without usable lines', () => {
    assert.equal(mapMoreLyricsResult(null), null);
    assert.equal(mapMoreLyricsResult({ lines: [] }), null);
    assert.equal(mapMoreLyricsResult({ lines: [{ words: ' ' }] }), null);
    assert.equal(mapMoreLyricsResult({ isSynced: true }), null);
});

test('extractQq1Lyrics reads plain and base64 payloads', () => {
    assert.equal(extractQq1Lyrics({ content: '[00:01.00]a' }), '[00:01.00]a');
    assert.equal(extractQq1Lyrics({ conteng: '[00:01.00]b' }), '[00:01.00]b');

    const encoded = Buffer.from('[00:01.00]encoded', 'utf8').toString('base64');
    assert.equal(extractQq1Lyrics({ base64: encoded }), '[00:01.00]encoded');
    assert.equal(extractQq1Lyrics({ base64: 'not base64!' }), null);
    assert.equal(extractQq1Lyrics(null), null);
    assert.equal(extractQq1Lyrics({}), null);
});

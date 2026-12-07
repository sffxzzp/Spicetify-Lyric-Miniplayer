// Static checks over src/main.js. The overlay builds its UI as one HTML string
// and then looks elements up by id, so a renamed id fails silently at runtime.
// These assertions catch that class of regression without booting a DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

const unique = (values) => [...new Set(values)];
const idsInMarkup = unique([...source.matchAll(/(?<![\w-])id="([A-Za-z0-9_]+)"/g)].map(match => match[1]));

const withIdsBlock = source.match(/withIds\(doc, \[([\s\S]*?)\]\)/);
const boundIds = withIdsBlock
    ? unique([...withIdsBlock[1].matchAll(/'([A-Za-z0-9_]+)'/g)].map(match => match[1]))
    : [];

const literalLookups = unique(
    [...source.matchAll(/getElementById\(['"`]([A-Za-z0-9_]+)['"`]\)/g)].map(match => match[1]),
);

const prefDefsBlock = source.match(/const PREF_DEFS = \[([\s\S]*?)\n    \];/);
const prefTargetsBlock = source.match(/const PREF_TARGETS = \{([\s\S]*?)\n    \};/);

const prefIds = prefDefsBlock ? [...prefDefsBlock[1].matchAll(/id: '([A-Za-z0-9_]+)'/g)].map(match => match[1]) : [];
const prefLabels = prefDefsBlock ? [...prefDefsBlock[1].matchAll(/label: '([A-Za-z0-9_]+)'/g)].map(match => match[1]) : [];
const prefTargets = prefTargetsBlock
    ? [...prefTargetsBlock[1].matchAll(/([A-Za-z0-9_]+): '([A-Za-z0-9_]+)'/g)].map(match => ({ id: match[1], target: match[2] }))
    : [];

// Some ids are passed to the markup helpers rather than written inline.
const helperIds = [...source.matchAll(/(?:controlButton|toggleItem)\(\s*'([A-Za-z0-9_]+)'/g)].map(match => match[1]);

// The toggle rows are generated from PREF_DEFS, so their ids exist by construction.
const generatedToggleIds = prefIds.flatMap(id => [`toggle${id}`, `toggle${id}Item`, `toggle${id}Label`]);

const knownIds = new Set([...idsInMarkup, ...helperIds, ...generatedToggleIds]);

// The controls bar is the one target bound through a class, not an id.
const classTargets = new Set(['controls']);

test('the wiring tables can be read out of the source', () => {
    assert.ok(boundIds.length > 40, `expected the withIds list, found ${boundIds.length} entries`);
    assert.equal(prefIds.length, 10);
    assert.equal(prefTargets.length, 10);
});

test('every element bound with withIds is produced by the markup', () => {
    const missing = boundIds.filter(id => !knownIds.has(id));
    assert.deepEqual(missing, []);
});

test('every literal getElementById lookup is produced by the markup', () => {
    const missing = literalLookups.filter(id => !knownIds.has(id));
    assert.deepEqual(missing, []);
});

test('the preference table and its element targets stay in panel order', () => {
    assert.deepEqual(prefTargets.map(entry => entry.id), prefIds);
});

test('every preference target is a real element or class', () => {
    const missing = prefTargets
        .map(entry => entry.target)
        .filter(target => !knownIds.has(target) && !classTargets.has(target));
    assert.deepEqual(missing, []);
});

test('every preference label is translated in all three language packs', () => {
    const untranslated = prefLabels.filter((label) => {
        const occurrences = [...source.matchAll(new RegExp(`\\b${label}:\\s*'`, 'g'))].length;
        return occurrences < 3;
    });
    assert.deepEqual(untranslated, []);
});

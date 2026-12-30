/**
 * Unit test: category anchors (lighterpack#201).
 * Run with: node test/unit-category-anchor.js
 */

'use strict';

const assert = require('assert');
const { slugify, categoryAnchors } = require('../client/utils/category-anchor.js');

assert.strictEqual(slugify('Vêtements'), 'vetements');
assert.strictEqual(slugify('  Cuisine & eau / filtre  '), 'cuisine-eau-filtre');
assert.strictEqual(slugify('Тент'), 'тент');
// Marks that make a letter or carry a vowel are kept.
assert.strictEqual(slugify('Йод'), 'йод');
assert.strictEqual(slugify('हिन्दी'), 'हिन्दी');
assert.strictEqual(slugify('ガス'), 'ガス');
assert.strictEqual(slugify('🏕️'), '');
assert.strictEqual(slugify('"><script>'), 'script');

assert.deepStrictEqual(
    categoryAnchors(['Sleep', 'sleep', 'Sleep!', '', '🏕️']),
    ['sleep', 'sleep-2', 'sleep-3', 'categorie-4', 'categorie-5'],
);
// A name never takes an id of the page, nor one already given.
assert.deepStrictEqual(categoryAnchors(['App', 'Main']), ['app-2', 'main-2']);
assert.deepStrictEqual(categoryAnchors(['a', 'a-2', 'a']), ['a', 'a-2', 'a-3']);

console.log('unit-category-anchor: OK');

/**
 * Unit test: the /changelog entries are the same in the four languages, newest first, and the date that
 * lights the dot in the menu is the one of the newest entry.
 * Run with: node test/unit-changelog.js
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const CLIENT = path.join(__dirname, '..', 'client');
const read = (file) => fs.readFileSync(path.join(CLIENT, file), 'utf8');
const shape = (entries) => entries.map(({ date, items }) => [date, items.length]);

const english = require('../client/data/changelog/en.json');

const dates = english.map((entry) => entry.date);
dates.forEach((date) => assert.match(date, /^\d{4}-\d{2}-\d{2}$/));
assert.strictEqual(new Set(dates).size, dates.length, 'one entry per date');
assert.deepStrictEqual(dates, [...dates].sort().reverse(), 'newest first');

['fr', 'de', 'es'].forEach((locale) => {
    const entries = JSON.parse(read(`data/changelog/${locale}.json`));
    assert.deepStrictEqual(shape(entries), shape(english), `${locale} has the same entries as en`);
    entries.forEach((entry) => assert.ok(entry.title && entry.items.every(Boolean), `${locale}: ${entry.date} has its texts`));
});

const [, latest] = read('composables/useNews.js').match(/LATEST_NEWS = '([^']+)'/);
assert.strictEqual(latest, dates[0], 'LATEST_NEWS is the date of the newest entry');

// Left out of this list, the page sends a visitor without an account back to /welcome.
const [, publicPaths] = read('lighterpack.js').match(/const PUBLIC_PATHS = (\[.*\]);/);
assert.ok(publicPaths.includes("'/changelog'"), 'the page opens without an account');

console.log('unit-changelog OK');

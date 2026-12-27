/**
 * Unit test: every question of the /help page has its text in the four languages, names buttons that
 * exist, and has a unique anchor.
 * Run with: node test/unit-help-topics.js
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CLIENT = path.join(__dirname, '..', 'client');
const source = fs.readFileSync(path.join(CLIENT, 'data', 'help-topics.js'), 'utf8').replace(/export const (\w+)/g, 'this.$1');
const { HELP_TOPICS, HELP_LABELS } = vm.runInNewContext(`${source}; this`, {});

const lookup = (messages, key) => key.split('.').reduce((node, part) => node && node[part], messages);

assert.strictEqual(new Set(HELP_TOPICS.map((topic) => topic.id)).size, HELP_TOPICS.length, 'anchors are unique');

// Left out of this list, the page sends a visitor without an account back to /welcome.
const publicPaths = fs.readFileSync(path.join(CLIENT, 'lighterpack.js'), 'utf8').match(/const PUBLIC_PATHS = (\[.*\]);/);
assert.ok(publicPaths[1].includes("'/help'"), 'the help opens without an account');

['en', 'fr', 'de', 'es'].forEach((locale) => {
    const messages = JSON.parse(fs.readFileSync(path.join(CLIENT, 'locales', `${locale}.json`), 'utf8'));
    const used = new Set();
    HELP_TOPICS.forEach(({ key, link }) => {
        assert.ok(messages.help[`${key}Q`], `${locale}: question ${key}`);
        const answer = messages.help[`${key}A`];
        assert.ok(answer, `${locale}: answer ${key}`);
        // vue-i18n reads @ and | as syntax.
        assert.ok(!/[@|]/.test(answer), `${locale}: ${key} holds no vue-i18n syntax`);
        for (const [, name] of answer.matchAll(/\{(\w+)\}/g)) {
            assert.ok(HELP_LABELS[name], `${locale}: ${key} names an unknown label {${name}}`);
            used.add(name);
        }
        if (link) assert.ok(lookup(messages, link.label), `${locale}: link of ${key}`);
    });
    Object.entries(HELP_LABELS).forEach(([name, key]) => {
        assert.ok(lookup(messages, key), `${locale}: ${key} exists`);
        assert.ok(used.has(name), `${locale}: {${name}} is used`);
    });
});

console.log('unit-help-topics OK');

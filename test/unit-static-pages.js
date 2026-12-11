/**
 * Unit test: the French versions of the server pages (pricing, privacy, terms, legal) are picked by ?lang
 * or by the browser, reuse the English head, and keep the English structure: same sections, same list
 * items, same links. A change to one language that is not made in the other fails here.
 * Run with: node test/unit-static-pages.js
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
    FRENCH_PAGES, pageLanguage, loadFrenchPages, composeFrench,
} = require('../server/static-pages.js');

// Language choice: the link wins, then the browser's first language, English otherwise.
const ask = (query, header) => pageLanguage({ query, headers: header === undefined ? {} : { 'accept-language': header } });
assert.strictEqual(ask({}, 'fr-FR,fr;q=0.9,en;q=0.8'), 'fr');
assert.strictEqual(ask({}, 'en-US,en;q=0.9,fr;q=0.5'), 'en', 'first language counts');
assert.strictEqual(ask({}, 'de-DE'), 'en', 'no German page yet');
assert.strictEqual(ask({}), 'en');
assert.strictEqual(ask({ lang: 'fr' }, 'en-US'), 'fr', '?lang=fr wins');
assert.strictEqual(ask({ lang: 'EN' }, 'fr-FR'), 'en', '?lang=en wins');
assert.strictEqual(ask({ lang: 'xx' }, 'fr-FR'), 'fr', 'an unknown ?lang is ignored');
assert.strictEqual(ask({ lang: ['fr', 'en'] }), 'en', 'a repeated ?lang is ignored');

const french = loadFrenchPages(path.join(__dirname, '../templates/fr'));
const hrefs = (html) => (html.match(/href="[^"]*"/g) || []).filter((h) => !h.includes('?lang=')).sort();
const count = (html, tag) => (html.match(new RegExp(`<${tag}[ >]`, 'g')) || []).length;

FRENCH_PAGES.forEach((name) => {
    const english = fs.readFileSync(path.join(__dirname, `../templates/${name}.mustache`), 'utf8');
    const page = composeFrench(english, french[name]);

    assert.ok(page.includes('<html lang="fr">') && !page.includes('<html lang="en">'), `${name}: French page`);
    assert.ok(page.includes('<style>') && page.includes('page-theme.css'), `${name}: the English head and style are reused`);
    assert.strictEqual(count(page, 'body'), 1, `${name}: one body`);
    assert.ok(page.trimEnd().endsWith('</html>'), `${name}: closed`);
    assert.ok(page.includes('href="?lang=en"') && english.includes('href="?lang=fr"'), `${name}: a link to the other language`);

    ['h1', 'h2', 'li', 'p', 'dt', 'dd', 'a', 'strong'].forEach((tag) => {
        assert.strictEqual(count(page, tag), count(english, tag), `${name}: same number of <${tag}>`);
    });
    assert.deepStrictEqual(hrefs(page), hrefs(english), `${name}: same links`);
    ['data-umami-event="plan-click"', 'SIRET', '75082412000026', 'support@zenpak.app'].forEach((needle) => {
        assert.strictEqual(page.split(needle).length, english.split(needle).length, `${name}: ${needle} kept`);
    });
});

// A French file without a body leaves the English page as it is.
assert.strictEqual(composeFrench('<html lang="en"><body>x</body></html>', '<title>t</title>'), '<html lang="en"><body>x</body></html>');

console.log('unit-static-pages: ok');

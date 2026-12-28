'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const express = require('express');

require.cache[require.resolve('../server/db.js')] = {
    exports: { users: { findOne: async () => null }, listVersions: { findSorted: async () => [] }, publicListStats: null },
};

const { SITEMAP_PATHS } = require('../server/page-meta.js');
const views = require('../server/views.js');

test('public pages give search engines a title, a description and one address', async (t) => {
    const app = express();
    app.use(views);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => { server.close(resolve); }));
    const origin = `http://127.0.0.1:${server.address().port}`;

    async function read(path, language = '') {
        const response = await fetch(`${origin}${path}`, { headers: { 'accept-language': language } });
        const html = await response.text();
        const all = (pattern) => [...html.matchAll(pattern)].map((match) => match[1]);
        return {
            response,
            html,
            titles: all(/<title>([^<]*)<\/title>/g),
            descriptions: all(/<meta name="description" content="([^"]*)"/g),
            canonicals: all(/<link rel="canonical" href="([^"]*)"/g),
        };
    }

    // The templates of the static pages are read in the background when the server starts.
    while (!(await read('/pricing')).canonicals.length) await new Promise((resolve) => { setTimeout(resolve, 10); });

    const titles = new Set();
    for (const path of SITEMAP_PATHS) {
        for (const language of ['', 'fr-FR']) {
            const page = await read(path, language);
            assert.equal(page.response.status, 200, path);
            assert.equal(page.response.headers.get('x-robots-tag'), null, path);
            assert.match(page.response.headers.get('vary'), /Accept-Language/i, path);
            assert.equal(page.titles.length, 1, path);
            assert.equal(page.descriptions.length, 1, path);
            assert.ok(!/undefined/.test(page.titles[0] + page.descriptions[0]), path);
            assert.deepEqual(page.canonicals, [`${origin}${path}`], path);
            assert.ok(page.html.includes(`lang="${language ? 'fr' : 'en'}">`), path);
            if (!language) titles.add(page.titles[0]);
        }
    }
    assert.equal(titles.size, SITEMAP_PATHS.length - 1, 'only the two community tabs share a title');

    assert.deepEqual((await read('/welcome?ref=x')).canonicals, [`${origin}/`]);
    assert.deepEqual((await read('/pricing?lang=fr')).canonicals, [`${origin}/pricing?lang=fr`]);
    assert.deepEqual((await read('/p/abc?from=community')).canonicals, [`${origin}/p/abc`]);
    const missing = await read('/no-such-page');
    assert.equal(missing.response.status, 404);
    assert.deepEqual(missing.canonicals, []);

    const robots = await read('/robots.txt');
    assert.match(robots.response.headers.get('content-type'), /^text\/plain/);
    assert.ok(robots.html.includes(`Sitemap: ${origin}/sitemap.xml`));

    const sitemap = await read('/sitemap.xml');
    assert.match(sitemap.response.headers.get('content-type'), /^application\/xml/);
    assert.deepEqual([...sitemap.html.matchAll(/<loc>([^<]*)</g)].map((match) => match[1]), SITEMAP_PATHS.map((path) => `${origin}${path}`));
});

/**
 * Unit test: the People search never lists link-only (shareable) profiles, and
 * shows a bio only for Kin and Wayfarer accounts, as the public profile page does.
 * Run with: node test/unit-people-search-visibility.js
 */

'use strict';

process.env.NODE_CONFIG = JSON.stringify({
    environment: 'test',
    stripeSecretKey: '',
    stripeWebhookSecret: '',
    kofiWebhookToken: '',
    databaseUrl: 'localhost/test',
    deployUrl: 'http://localhost:3000',
});

const assert = require('assert');
const { stubServerModule } = require('./fixtures/list-versions-fixtures.js');

const pipelines = [];
stubServerModule('db.js', {
    users: {
        aggregate(pipeline) { pipelines.push(pipeline); return Promise.resolve([]); },
    },
});
stubServerModule('auth.js', {
    authenticateUser() {},
    authenticateModerator() {},
    isModerator() { return false; },
});

const router = require('../server/community-endpoints.js');

const layer = router.stack.find((l) => l.route && l.route.path === '/users' && l.route.methods.get);
assert.ok(layer, 'the route exists');

function people(q) {
    return new Promise((resolve) => {
        const res = {
            status() { return this; },
            json(data) { resolve(data); },
        };
        layer.route.stack[0].handle({ query: { q }, cookies: {} }, res);
    });
}

(async () => {
    await people('Zen.Pak');
    const match = pipelines[0].find((stage) => stage.$match).$match;
    assert.deepStrictEqual(
        match['library.publicProfile.visibility'],
        { $in: ['discoverable', 'indexable'] },
        'only discoverable and indexable profiles match the search',
    );
    assert.ok(!JSON.stringify(match).includes('shareable'), 'a link-only profile is not found, even by exact username');

    const project = pipelines[0].find((stage) => stage.$project).$project;
    assert.deepStrictEqual(project.bio.$cond[0], { $in: [{ $ifNull: ['$library.entitlements.plan', 'free'] }, ['supporter', 'creator']] }, 'the bio is read only for Kin and Wayfarer accounts');
    assert.strictEqual(project.bio.$cond[2], '', 'other accounts get an empty bio');

    console.log('unit-people-search-visibility: ok');
})().catch((err) => {
    console.error(err);
    process.exit(1);
});

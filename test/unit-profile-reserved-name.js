/**
 * Unit test: a reserved display name cannot be chosen in the profile, but the account that already
 * has it (set in the database) can still save its profile.
 * Run with: node test/unit-profile-reserved-name.js
 */

'use strict';

const assert = require('assert');
const { ObjectId } = require('mongodb');
const { stubServerModule } = require('./fixtures/list-versions-fixtures.js');

let account;
let lastSet = null;

stubServerModule('db.js', {
    users: { updateOne(filter, update) { lastSet = update.$set; return Promise.resolve({ matchedCount: 1 }); } },
});
stubServerModule('auth.js', {
    authenticateUser(req, res, next) { next(req, res, account); },
});
stubServerModule('public-list-projections.js', {
    syncUserPublicLists: async () => {},
    publicListIds: () => [],
});

const profileRouter = require('../server/profile-endpoints.js');

function put(body) {
    const layer = profileRouter.stack.find((l) => l.route && l.route.path === '/api/profile' && l.route.methods.put);
    return new Promise((resolve) => {
        const res = {
            statusCode: 200,
            status(code) { this.statusCode = code; return this; },
            json(data) { resolve({ status: this.statusCode, data }); },
        };
        layer.route.stack[0].handle({ cookies: {}, params: {}, body }, res, () => resolve({ status: 404 }));
    });
}

const user = (displayName) => ({
    _id: new ObjectId(),
    username: 'eve',
    emailVerified: true,
    library: { entitlements: { plan: 'supporter' }, publicProfile: { displayName, visibility: 'discoverable' } },
});

(async () => {
    account = user('Eve');
    lastSet = null;
    let result = await put({ displayName: 'ZenPak' });
    assert.strictEqual(result.status, 400, 'a reserved name cannot be chosen');
    assert.strictEqual(lastSet, null);

    account = user('ZenPak');
    result = await put({ displayName: 'ZenPak', bio: 'Official account' });
    assert.strictEqual(result.status, 200, 'the account that has the reserved name can save');
    assert.strictEqual(lastSet['library.publicProfile.bio'], 'Official account');

    account = user('ZenPak');
    result = await put({ displayName: 'Zenpack' });
    assert.strictEqual(result.status, 400, 'another reserved name is still refused');

    console.log('unit-profile-reserved-name: ok');
    process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });

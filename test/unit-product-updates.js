/**
 * Unit test: the "keep me posted" consent. Only an explicit true counts as a yes, at sign-up (form and
 * Google) and in the account settings; the record says when, where, in which language and to which wording.
 * Run with: node test/unit-product-updates.js
 */

'use strict';

process.env.NODE_CONFIG = JSON.stringify({
    environment: 'test',
    stripeSecretKey: '',
    stripeWebhookSecret: '',
    kofiWebhookToken: '',
    databaseUrl: 'localhost/test',
    deployUrl: 'http://localhost:3000',
    googleClientId: 'test-id',
    googleClientSecret: 'test-secret',
    googleCallbackUrl: 'http://localhost:3000/api/auth/google/callback',
    moderators: [],
});

const assert = require('assert');
const { stubServerModule } = require('./fixtures/list-versions-fixtures.js');

const registered = [];
const updates = [];
stubServerModule('db.js', {
    users: {
        find(query, callback) { callback(null, []); },
        // The error ends the request here: what follows (session, e-mail) is not under test.
        save(user, callback) { registered.push(user); callback({ code: 1, message: 'stop here' }); },
        findOne(query) {
            return Promise.resolve(query.setupToken ? { _id: 'g1', setupToken: query.setupToken, setupTokenExpiry: Date.now() + 60000 } : null);
        },
        updateOne(filter, update) { updates.push(update); return Promise.resolve({ matchedCount: 1 }); },
    },
});
let signedIn = true;
stubServerModule('auth.js', {
    authenticateUser(req, res, callback) {
        if (!signedIn) return res.status(401).json({ message: 'Denied.' });
        return callback(req, res, req.user);
    },
    verifyPassword() { return Promise.resolve(); },
    generateSession(req, res, user, callback) { callback(req, res); },
    isModerator() { return false; },
    SESSION_MAX_AGE_MS: 1000,
});
stubServerModule('list-versions.js', { deleteVersionsForOwner() { return Promise.resolve(); } });

const { CONSENT_TEXT_VERSION } = require('../server/product-updates.js');
const authRouter = require('../server/auth-endpoints.js');
const oauthRouter = require('../server/oauth.js');
const accountRouter = require('../server/account-endpoints.js');

function call(router, method, path, req) {
    const layer = router.stack.find((entry) => entry.route && entry.route.path === path && entry.route.methods[method]);
    assert.ok(layer, `${path} exists`);
    const handler = layer.route.stack[layer.route.stack.length - 1].handle;
    return new Promise((resolve) => {
        const res = {
            statusCode: 200,
            status(code) { this.statusCode = code; return this; },
            cookie() {},
            json(body) { resolve({ status: this.statusCode, body }); },
        };
        handler({
            headers: {}, cookies: {}, ip: '127.0.0.1', ...req,
        }, res);
    });
}

const NOT_A_YES = [undefined, false, null, 'true', 1, {}, []];

(async () => {
    // Sign-up form.
    const form = {
        username: 'hiker', email: 'hiker@example.com', password: 'testtest', language: 'fr',
    };
    await call(authRouter, 'post', '/register', { body: { ...form, productUpdates: true } });
    const consent = registered.pop().productUpdates;
    assert.ok(consent.updatedAt instanceof Date);
    assert.deepStrictEqual({ ...consent, updatedAt: null }, {
        accepted: true, updatedAt: null, language: 'fr', source: 'register', textVersion: CONSENT_TEXT_VERSION,
    });
    for (const value of NOT_A_YES) {
        await call(authRouter, 'post', '/register', { body: { ...form, productUpdates: value } });
        assert.strictEqual(registered.pop().productUpdates, undefined, `${JSON.stringify(value)} is not a yes`);
    }

    // First Google sign-in.
    const google = { username: 'climber', setupToken: 'token', language: 'de' };
    let result = await call(oauthRouter, 'post', '/api/auth/google/set-username', { body: { ...google, productUpdates: true } });
    assert.strictEqual(result.status, 200);
    let set = updates.pop().$set;
    assert.strictEqual(set.username, 'climber');
    assert.strictEqual(set.productUpdates.accepted, true);
    assert.strictEqual(set.productUpdates.source, 'google');
    assert.strictEqual(set.productUpdates.language, 'de');
    for (const value of NOT_A_YES) {
        await call(oauthRouter, 'post', '/api/auth/google/set-username', { body: { ...google, productUpdates: value } });
        assert.deepStrictEqual(updates.pop().$set, { username: 'climber' }, `${JSON.stringify(value)} is not a yes`);
    }

    // Account settings: on, on again, off.
    const path = '/api/account/product-updates';
    const user = { _id: 'u1', username: 'alice' };
    updates.length = 0;
    result = await call(accountRouter, 'post', path, { user, body: { accepted: true, language: 'es' } });
    assert.deepStrictEqual(result, { status: 200, body: { accepted: true } });
    set = updates.pop().$set;
    assert.deepStrictEqual(Object.keys(set), ['productUpdates'], 'nothing else of the account is written');
    assert.strictEqual(set.productUpdates.source, 'settings');

    result = await call(accountRouter, 'post', path, { user, body: { accepted: true, language: 'es' } });
    assert.strictEqual(result.status, 200);
    assert.strictEqual(updates.length, 0, 'the same choice keeps its first date');

    result = await call(accountRouter, 'post', path, { user, body: { accepted: false, language: 'es' } });
    assert.deepStrictEqual(result, { status: 200, body: { accepted: false } });
    set = updates.pop().$set;
    assert.strictEqual(set.productUpdates.accepted, false, 'a withdrawal is kept');
    assert.ok(set.productUpdates.updatedAt instanceof Date);

    result = await call(accountRouter, 'post', path, { user, body: { accepted: 'true' } });
    assert.strictEqual(result.status, 400);
    assert.strictEqual(updates.length, 0);

    // The settings read the current choice from here; an account that never chose is a no.
    result = await call(authRouter, 'get', '/api/auth/me', { user: { username: 'bob' } });
    assert.strictEqual(result.body.productUpdates, false);
    result = await call(authRouter, 'get', '/api/auth/me', { user: { username: 'bob', productUpdates: { accepted: true } } });
    assert.strictEqual(result.body.productUpdates, true);

    signedIn = false;
    result = await call(accountRouter, 'post', path, { user, body: { accepted: true } });
    assert.strictEqual(result.status, 401);

    console.log('unit-product-updates OK');
    process.exit(0);
})().catch((error) => { console.error(error); process.exit(1); });

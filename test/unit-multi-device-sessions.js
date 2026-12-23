/**
 * Unit test: one account stays signed in on several devices (lighterpack#252). Signing in on a
 * phone no longer signs the desktop out; signing out ends one device only; a new password ends
 * the others. Sessions from before the list (one plain `token`) keep working.
 * Run with: node test/unit-multi-device-sessions.js
 */

'use strict';

process.env.NODE_CONFIG = JSON.stringify({
    environment: 'test',
    stripeSecretKey: '',
    stripeWebhookSecret: '',
    kofiWebhookToken: '',
    databaseUrl: 'localhost/test',
    deployUrl: 'http://localhost:3000',
    moderators: [],
});

const assert = require('assert');
const { stubServerModule } = require('./fixtures/list-versions-fixtures.js');

// A small in-memory users collection that applies the update operators sessions.js uses.
const accounts = [];
let lookups = 0;

function matches(user, query) {
    if (query.$or) return query.$or.some((part) => matches(user, part));
    if (query._id) return user._id === query._id;
    if (query.token) return user.token === query.token;
    if (query['sessions.hash']) return (user.sessions || []).some((s) => s.hash === query['sessions.hash']);
    if (query.sessions && query.sessions.$elemMatch) {
        const { hash, expiresAt } = query.sessions.$elemMatch;
        return (user.sessions || []).some((s) => s.hash === hash && s.expiresAt > expiresAt.$gt);
    }
    return false;
}

function apply(user, update) {
    Object.assign(user, update.$set || {});
    Object.keys(update.$unset || {}).forEach((key) => { delete user[key]; });
    if (update.$push) {
        const { $each, $slice } = update.$push.sessions;
        user.sessions = [...(user.sessions || []), ...$each]
            .sort((a, b) => a.createdAt - b.createdAt)
            .slice($slice);
    }
    if (update.$pull) user.sessions = (user.sessions || []).filter((s) => s.hash !== update.$pull.sessions.hash);
}

stubServerModule('db.js', {
    users: {
        findOne(query, callback) {
            lookups += 1;
            const found = accounts.find((user) => matches(user, query)) || null;
            return callback ? callback(null, found) : Promise.resolve(found);
        },
        updateOne(filter, update) {
            const user = accounts.find((u) => matches(u, filter));
            if (user) apply(user, update);
            return Promise.resolve({ matchedCount: user ? 1 : 0 });
        },
    },
});

const { generateSession } = require('../server/auth.js');
const {
    findUserBySession, removeSession, hashToken, MAX_SESSIONS,
} = require('../server/sessions.js');

function signIn(user, options) {
    return new Promise((resolve) => {
        let token;
        const res = { cookie(name, value) { token = value; } };
        generateSession({}, res, user, () => resolve(token), options);
    });
}

async function owner(token) {
    const user = await findUserBySession(token);
    return user ? user.username : null;
}

(async () => {
    const alice = { _id: 'a', username: 'alice', token: 'legacy-cookie' };
    accounts.push(alice);

    // A cookie from before the session list still works.
    assert.strictEqual(await owner('legacy-cookie'), 'alice');

    // Desktop then phone: both stay signed in, and so does the old cookie.
    const desktop = await signIn(alice);
    const phone = await signIn(alice);
    assert.notStrictEqual(desktop, phone);
    assert.strictEqual(await owner(desktop), 'alice', 'the desktop is still signed in after the phone');
    assert.strictEqual(await owner(phone), 'alice');
    assert.strictEqual(await owner('legacy-cookie'), 'alice');

    // Only a hash is stored: the database does not hold a working cookie.
    assert.ok(alice.sessions.every((s) => s.hash !== desktop && s.hash !== phone));
    assert.ok(alice.sessions.some((s) => s.hash === hashToken(desktop)));

    // Signing out the phone leaves the desktop signed in.
    await removeSession(phone);
    assert.strictEqual(await owner(phone), null, 'the phone is signed out');
    assert.strictEqual(await owner(desktop), 'alice', 'the desktop is not');

    // An expired session is refused even if the browser still sends it.
    alice.sessions.find((s) => s.hash === hashToken(desktop)).expiresAt = new Date(Date.now() - 1000);
    assert.strictEqual(await owner(desktop), null, 'an expired session is refused');

    // Past MAX_SESSIONS devices, the oldest sign-in is pushed out.
    const tokens = [];
    for (let i = 0; i < MAX_SESSIONS + 1; i += 1) {
        // Distinct creation times, so the order is the sign-in order.
        await new Promise((r) => { setTimeout(r, 2); });
        tokens.push(await signIn(alice));
    }
    assert.strictEqual(alice.sessions.length, MAX_SESSIONS);
    assert.strictEqual(await owner(tokens[0]), null, 'the oldest device is signed out');
    assert.strictEqual(await owner(tokens[tokens.length - 1]), 'alice');

    // A new password keeps this device and ends every other, the old cookie included.
    const kept = await signIn(alice, { endOtherSessions: true });
    assert.strictEqual(await owner(kept), 'alice');
    assert.strictEqual(await owner(tokens[tokens.length - 1]), null, 'other devices are signed out');
    assert.strictEqual(await owner('legacy-cookie'), null, 'the old cookie is signed out');
    assert.strictEqual(alice.sessions.length, 1);

    // An operator or an empty cookie never reaches the database.
    lookups = 0;
    assert.strictEqual(await findUserBySession({ $ne: null }), null);
    assert.strictEqual(await findUserBySession(''), null);
    await removeSession({ $ne: null });
    assert.strictEqual(lookups, 0);

    console.log('unit-multi-device-sessions: ok');
    process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });

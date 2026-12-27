/**
 * Unit test: the two short-lived cookies of a first Google sign-in are SameSite=Lax, and Secure when the
 * site runs on https. The page reads them, so they cannot be httpOnly.
 * Run with: node test/unit-oauth-setup-cookie.js
 */

'use strict';

const assert = require('assert');
const { execFileSync } = require('child_process');

// The deploy address is read once, when the module loads: each case runs in its own process.
if (!process.env.OAUTH_COOKIE_CASE) {
    ['https://zenpak.test', 'http://localhost:3000'].forEach((deployUrl) => {
        execFileSync(process.execPath, [__filename], {
            stdio: 'inherit',
            env: {
                ...process.env,
                OAUTH_COOKIE_CASE: deployUrl,
                NODE_CONFIG: JSON.stringify({
                    environment: 'test',
                    databaseUrl: 'localhost/test',
                    deployUrl,
                    googleClientId: 'test-id',
                    googleClientSecret: 'test-secret',
                    googleCallbackUrl: `${deployUrl}/api/auth/google/callback`,
                }),
            },
        });
    });
    console.log('unit-oauth-setup-cookie OK');
    process.exit(0);
}

const { stubServerModule } = require('./fixtures/list-versions-fixtures.js');

stubServerModule('db.js', { users: { updateOne: () => Promise.resolve({ matchedCount: 1 }) } });
stubServerModule('auth.js', { generateSession() {} });

const router = require('../server/oauth.js');

const layer = router.stack.find((entry) => entry.route && entry.route.path === '/api/auth/google/callback');
const handler = layer.route.stack[layer.route.stack.length - 1].handle;
const secure = process.env.OAUTH_COOKIE_CASE.startsWith('https');
const cookies = {};

handler({ user: { _id: 'g1', needsUsername: true, suggestedUsername: 'climber' } }, {
    cookie(name, value, options) { cookies[name] = options; },
    redirect(path) {
        assert.strictEqual(path, '/welcome');
        ['oauth_setup_token', 'oauth_setup_suggested'].forEach((name) => {
            assert.deepStrictEqual(cookies[name], {
                path: '/', httpOnly: false, maxAge: 10 * 60 * 1000, sameSite: 'lax', secure,
            }, `${name} on ${process.env.OAUTH_COOKIE_CASE}`);
        });
        process.exit(0);
    },
}).catch((error) => { console.error(error); process.exit(1); });

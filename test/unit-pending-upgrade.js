/**
 * Unit test: the plan picked on the pricing page is kept through sign-in, then offered once.
 * Run with: node test/unit-pending-upgrade.js
 */

'use strict';

const assert = require('assert');
const { rememberUpgradeFromUrl, takePendingUpgrade } = require('../client/utils/pending-upgrade.js');

function memoryStorage() {
    const data = {};
    return {
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: (k) => { delete data[k]; },
    };
}

let storage = memoryStorage();
rememberUpgradeFromUrl('?upgrade=trail', storage);
assert.strictEqual(takePendingUpgrade(storage), 'trail', 'Kin is kept');
assert.strictEqual(takePendingUpgrade(storage), null, 'offered once only');

storage = memoryStorage();
rememberUpgradeFromUrl('?upgrade=guide&x=1', storage);
assert.strictEqual(takePendingUpgrade(storage), 'guide', 'Wayfarer is kept');

storage = memoryStorage();
rememberUpgradeFromUrl('?upgrade=admin', storage);
rememberUpgradeFromUrl('', storage);
assert.strictEqual(takePendingUpgrade(storage), null, 'anything else is ignored');

const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() {} };
rememberUpgradeFromUrl('?upgrade=trail', broken);
assert.strictEqual(takePendingUpgrade(broken), null, 'no storage, no crash');

console.log('unit-pending-upgrade: ok');

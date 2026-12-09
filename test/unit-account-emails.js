/**
 * Unit test: the account emails (verify, reset, username) come in the account's language,
 * fall back to English, and always carry the link and the username.
 * Run with: node test/unit-account-emails.js
 */

'use strict';

const assert = require('assert');
const { accountEmail } = require('../server/account-emails.js');
const { TEXTS } = require('../server/account-email-texts.js');
const { SUPPORTED_LOCALES } = require('../shared/locales.js');

const url = 'https://zenpak.app/some-link?token=abc';
const username = 'trailfox';

for (const language of SUPPORTED_LOCALES) {
    for (const kind of ['verify', 'reset', 'username']) {
        const mail = accountEmail(kind, { language, username, url });
        assert.strictEqual(mail.subject, TEXTS[language][kind].subject, `${language} ${kind}: subject in that language`);
        assert.ok(mail.text.includes(url) && mail.html.includes(url), `${language} ${kind}: the link is in both versions`);
        assert.ok(mail.text.includes(username) && mail.html.includes(username), `${language} ${kind}: the username is in both versions`);
        assert.ok(mail.html.includes(TEXTS[language][kind].button), `${language} ${kind}: the button label`);
        assert.ok(mail.text.includes(TEXTS[language].signature), `${language} ${kind}: the signature`);
        assert.ok(!/\{\w+\}/.test(mail.text + mail.html), `${language} ${kind}: no placeholder left`);
    }
}

assert.strictEqual(accountEmail('reset', { language: 'xx', username, url }).subject, TEXTS.en.reset.subject, 'an unknown language falls back to English');
assert.strictEqual(accountEmail('reset', { language: undefined, username, url }).subject, TEXTS.en.reset.subject, 'no language falls back to English');
assert.strictEqual(accountEmail('verify', { language: 'fr', username, url }).subject, 'Confirmez votre e-mail ZenPak', 'French is picked');

const wording = JSON.stringify(TEXTS).toLowerCase();
assert.ok(!/\btrail\b|\bhiker/.test(wording), 'no hiking-only wording in the account emails');

console.log('unit-account-emails: ok');

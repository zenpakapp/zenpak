const { normalizeLanguage } = require('./user-language.js');

// Consent to receive ZenPak news by e-mail. Nothing is sent yet. Change the version whenever the
// wording of the box (misc.productUpdatesLabel and Hint) changes meaning: it says what the person agreed to.
const CONSENT_TEXT_VERSION = '2026-12-27';

function consentRecord(accepted, { source, language }) {
    return {
        accepted,
        updatedAt: new Date(),
        language: normalizeLanguage(language),
        source,
        textVersion: CONSENT_TEXT_VERSION,
    };
}

// At sign-up only an explicit true is recorded: no record means no.
function signupConsent(body, source) {
    return body.productUpdates === true ? consentRecord(true, { source, language: body.language }) : undefined;
}

function hasAccepted(user) {
    return !!(user.productUpdates && user.productUpdates.accepted);
}

module.exports = {
    CONSENT_TEXT_VERSION, consentRecord, signupConsent, hasAccepted,
};

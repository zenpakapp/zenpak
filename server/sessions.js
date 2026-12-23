const crypto = require('crypto');
const db = require('./db.js');

// How long a sign-in lasts. The old value, 365 * 24 * 60 * 1000, was missing a factor 60 and meant
// about six days; this is deliberate.
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

// One account can stay signed in on this many devices; a new sign-in pushes out the oldest.
const MAX_SESSIONS = 10;

// Only a hash of each session token is stored: a database read does not give working cookies.
function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function newSession(token, now = Date.now()) {
    return {
        hash: hashToken(token),
        createdAt: new Date(now),
        expiresAt: new Date(now + SESSION_MAX_AGE_MS),
    };
}

// The account a session cookie belongs to. Accounts signed in before sessions were a list still
// carry one plain `token`; it stays valid until sign out, reset or ban removes it.
// Only a non-empty string is looked up, so a Mongo operator in the cookie matches nobody.
function sessionQuery(token) {
    if (typeof token !== 'string' || !token) return null;
    return {
        $or: [
            { sessions: { $elemMatch: { hash: hashToken(token), expiresAt: { $gt: new Date() } } } },
            { token },
        ],
    };
}

async function findUserBySession(token) {
    const query = sessionQuery(token);
    if (!query) return null;
    return db.users.findOne(query);
}

// Adds a session for this device and keeps the newest MAX_SESSIONS. With endOthers (a new
// password), this session becomes the only one.
function addSession(user, token, { endOthers = false } = {}) {
    const session = newSession(token);
    if (endOthers) {
        user.sessions = [session];
        user.token = undefined;
        return db.users.updateOne({ _id: user._id }, { $set: { sessions: [session] }, $unset: { token: '' } });
    }
    return db.users.updateOne({ _id: user._id }, {
        $push: { sessions: { $each: [session], $sort: { createdAt: 1 }, $slice: -MAX_SESSIONS } },
    });
}

// Ends the session of this cookie only: the account's other devices stay signed in.
async function removeSession(token) {
    if (typeof token !== 'string' || !token) return;
    const hash = hashToken(token);
    await db.users.updateOne({ 'sessions.hash': hash }, { $pull: { sessions: { hash } } });
    await db.users.updateOne({ token }, { $unset: { token: '' } });
}

module.exports = {
    SESSION_MAX_AGE_MS,
    MAX_SESSIONS,
    hashToken,
    newSession,
    sessionQuery,
    findUserBySession,
    addSession,
    removeSession,
};

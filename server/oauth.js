const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const config = require('config');
const crypto = require('crypto');
const express = require('express');
const db = require('./db.js');
const { removeSession } = require('./sessions.js');
const { writeFields } = require('./user-field-writes.js');
const { generateSession } = require('./auth.js');
const { canonicalEmail, emailLookup } = require('./email-policy.js');
const { canonicalUsername, isReservedUsername, isValidUsername } = require('./username-policy.js');
const { signupConsent } = require('./product-updates.js');
const { Library } = require('../client/dataTypes.js');

const router = express.Router();

function slugifyEmail(email) {
    return email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 20);
}

const googleClientId = config.get('googleClientId');
const googleClientSecret = config.get('googleClientSecret');
const oauthEnabled = !!(googleClientId && googleClientSecret);
// The welcome page reads these two cookies, so they cannot be httpOnly.
const setupCookieOptions = {
    path: '/',
    httpOnly: false,
    maxAge: 10 * 60 * 1000,
    sameSite: 'lax',
    secure: (config.get('deployUrl') || '').startsWith('https'),
};

if (oauthEnabled) {
    passport.use(new GoogleStrategy(
        {
            clientID: googleClientId,
            clientSecret: googleClientSecret,
            callbackURL: config.get('googleCallbackUrl'),
        },
        async (accessToken, refreshToken, profile, done) => {
            try {
                const email = profile.emails && profile.emails[0] ? canonicalEmail(profile.emails[0].value) : null;
                const googleId = profile.id;
                const avatarUrl = profile.photos && profile.photos[0] ? profile.photos[0].value : undefined;
                const googleVerifiedEmail = !!email && (
                    (profile._json && profile._json.email_verified === true)
                    || (profile.emails[0].verified === true)
                );

                const byGoogleId = await db.users.findOne({ googleId });
                if (byGoogleId) return done(null, byGoogleId);

                if (email) {
                    const byEmail = await db.users.findOne(emailLookup(email));
                    if (byEmail) {
                        // Never attach a Google identity to a local account whose email was not
                        // verified: whoever registered it first holds its password.
                        if (!byEmail.emailVerified) return done(null, false);
                        byEmail.googleId = googleId;
                        if (!byEmail.avatarUrl && avatarUrl) byEmail.avatarUrl = avatarUrl;
                        await writeFields(byEmail, ['googleId', 'avatarUrl']);
                        return done(null, byEmail);
                    }
                }

                const tempUsername = `oauth_${googleId.slice(-12)}`;
                const suggestedUsername = slugifyEmail(email || googleId);

                const newUser = {
                    username: tempUsername,
                    googleId,
                    email: email || undefined,
                    emailVerified: googleVerifiedEmail,
                    needsUsername: true,
                    suggestedUsername,
                    library: new Library().save(),
                };

                if (avatarUrl) newUser.avatarUrl = avatarUrl;

                const inserted = await db.users.save(newUser);
                return done(null, inserted);
            } catch (err) {
                return done(err);
            }
        },
    ));

    router.get('/api/auth/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));

    router.get(
        '/api/auth/google/callback',
        passport.authenticate('google', { session: false, failureRedirect: '/welcome?error=oauth' }),
        async (req, res) => {
            const user = req.user;

            if (user.needsUsername) {
                const setupToken = crypto.randomUUID();
                user.setupToken = setupToken;
                user.setupTokenExpiry = Date.now() + 10 * 60 * 1000;
                await writeFields(user, ['setupToken', 'setupTokenExpiry']);
                const suggested = user.suggestedUsername ? encodeURIComponent(user.suggestedUsername) : '';
                res.cookie('oauth_setup_token', setupToken, setupCookieOptions);
                res.cookie('oauth_setup_suggested', suggested, setupCookieOptions);
                return res.redirect('/welcome');
            }

            generateSession(req, res, user, (_req, _res) => {
                _res.redirect('/');
            });
        },
    );

    router.post('/api/auth/google/set-username', express.json(), async (req, res) => {
        const { username, setupToken } = req.body;

        if (!setupToken || typeof setupToken !== 'string') return res.status(400).json({ message: 'Missing setup token.' });
        if (!username) return res.status(400).json({ message: 'Username is required.' });

        const clean = canonicalUsername(username);
        if (!isValidUsername(clean, { maxLength: 20 })) {
            return res.status(400).json({ message: 'Username must be 3-20 characters: letters, numbers, or underscores.' });
        }

        if (isReservedUsername(clean)) {
            return res.status(400).json({ message: 'This username is reserved.' });
        }

        try {
            const user = await db.users.findOne({ setupToken });
            if (!user || !user.setupTokenExpiry || Date.now() > user.setupTokenExpiry) {
                return res.status(404).json({ message: 'Invalid or expired setup token.' });
            }

            const taken = await db.users.findOne({ username: clean, _id: { $ne: user._id } });
            if (taken) return res.status(409).json({ message: 'Username already taken.' });

            const productUpdates = signupConsent(req.body, 'google');

            // generateSession persists only the new session token, so the username and the end of
            // the setup state are written here: the setup token is single use.
            await db.users.updateOne(
                { _id: user._id },
                {
                    $set: { username: clean, ...(productUpdates && { productUpdates }) },
                    $unset: {
                        setupToken: '', setupTokenExpiry: '', needsUsername: '', suggestedUsername: '',
                    },
                },
            );
            user.username = clean;
            user.setupToken = undefined;
            user.setupTokenExpiry = undefined;
            user.needsUsername = undefined;
            user.suggestedUsername = undefined;

            generateSession(req, res, user, (_req, _res) => {
                _res.json({ ok: true });
            });
        } catch (err) {
            res.status(500).json({ message: 'An error occurred, please try again later.' });
        }
    });
}

router.post('/api/auth/signout', async (req, res) => {
    const token = req.cookies && req.cookies.lp;
    if (typeof token === 'string' && token) {
        // Clearing the cookie only forgets it in this browser: end the session on the server too.
        try {
            await removeSession(token);
        } catch (err) { /* the cookie is cleared anyway */ }
    }
    res.clearCookie('lp', { path: '/' });
    res.json({ ok: true });
});

module.exports = router;

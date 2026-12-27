const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { authRateLimitMax } = require('./auth-rate-limit.js');
const config = require('config');

const { logWithRequest } = require('./log.js');
const { sendMail } = require('./email-provider.js');
const {
    authenticateUser, verifyPassword, isModerator, SESSION_MAX_AGE_MS,
} = require('./auth.js');
const { canonicalEmail, emailLookup } = require('./email-policy.js');
const {
    canonicalUsername,
    isReservedDisplayName,
    isReservedUsername,
    isValidUsername,
} = require('./username-policy.js');
const db = require('./db.js');
const { newSession } = require('./sessions.js');
const { writeFields } = require('./user-field-writes.js');
const { normalizeLanguage } = require('./user-language.js');
const { accountEmail } = require('./account-emails.js');
const { hasAccepted, signupConsent } = require('./product-updates.js');
const { pinServerOwnedFields } = require('./library-server-fields.js');
const dataTypes = require('../client/dataTypes.js');

const Library = dataTypes.Library;
const secureCookie = (config.get('deployUrl') || '').startsWith('https');

const router = express.Router();

function isSessionRestoreSignin(req) {
    return req.method === 'POST'
        && req.path === '/signin'
        && !(req.body && req.body.username)
        && !(req.body && req.body.password);
}

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: authRateLimitMax(process.env.AUTH_RATE_LIMIT_MAX),
    skip: isSessionRestoreSignin,
    standardHeaders: true,
    legacyHeaders: false,
    message: { errors: [{ message: 'Too many attempts. Try again in 15 minutes.' }] },
});

// Requests per hour per IP on the e-mail routes. FORGOT_RATE_LIMIT_MAX raises it for the e2e suite.
const forgotLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: authRateLimitMax(process.env.FORGOT_RATE_LIMIT_MAX, 5),
    standardHeaders: true,
    legacyHeaders: false,
    message: { errors: [{ message: 'Too many requests. Try again in 1 hour.' }] },
});

// one day in many years this can go away.
eval(`${fs.readFileSync(path.join(__dirname, './sha3.js'))}`);

router.post('/register', authLimiter, (req, res) => {
    const username = canonicalUsername(req.body.username);
    const password = String(req.body.password);
    const email = canonicalEmail(req.body.email);

    const errors = [];

    if (!username) {
        errors.push({ field: 'username', message: 'Please enter a username.' });
    }

    if (username && !isValidUsername(username, { maxLength: 32 })) {
        errors.push({ field: 'username', message: 'Please enter a username between 3 and 32 characters.' });
    }

    if (username && isReservedUsername(username)) {
        errors.push({ field: 'username', message: 'This username is reserved.' });
    }

    if (!email) {
        errors.push({ field: 'email', message: 'Please enter an email.' });
    }

    if (!password) {
        errors.push({ field: 'password', message: 'Please enter a password.' });
    }

    if (password && (password.length < 5 || password.length > 60)) {
        errors.push({ field: 'password', message: 'Please enter a password between 5 and 60 characters.' });
    }

    if (errors.length) {
        return res.status(400).json({ errors });
    }

    logWithRequest(req, { message: 'Attempting to register', username });

    db.users.find({ username }, (err, users) => {
        if (err) {
            logWithRequest(req, { message: 'DB error on username lookup', username, error: err.message });
            return res.status(500).json({ errors: [{ message: 'An error occurred, please try again later.' }] });
        }
        if (users.length) {
            logWithRequest(req, { message: 'User exists', username });
            return res.status(400).json({ errors: [{ field: 'username', message: 'That username already exists, please pick a different username.' }] });
        }

        db.users.find(emailLookup(email), (err, users) => {
            if (err) {
                logWithRequest(req, { message: 'DB error on email lookup', email, error: err.message });
                return res.status(500).json({ errors: [{ message: 'An error occurred, please try again later.' }] });
            }
            if (users.length) {
                logWithRequest(req, { message: 'User email exists', email });
                return res.status(400).json({ errors: [{ field: 'email', message: 'A user with that email already exists.' }] });
            }

            bcrypt.genSalt(10, (err, salt) => {
                bcrypt.hash(password, salt, (err, hash) => {
                    crypto.randomBytes(48, (ex, buf) => {
                        const token = buf.toString('hex');
                        let library;
                        if (req.body.library) {
                            try {
                                library = JSON.parse(req.body.library);
                            } catch (e) {
                                logWithRequest(req, { message: 'Library parsing issue', username });
                                return res.status(400).json({ errors: [{ message: 'Unable to parse your library. Contact support.' }] });
                            }
                        } else {
                            library = new Library().save();
                        }

                        const displayName = library && library.publicProfile && library.publicProfile.displayName;
                        if (isReservedDisplayName(displayName)) {
                            return res.status(400).json({ errors: [{ field: 'displayName', message: 'This display name is reserved for the ZenPak team.' }] });
                        }

                        if (library && typeof library === 'object') {
                            pinServerOwnedFields(library, null);
                            // A new account is unverified: its profile starts private.
                            if (library.publicProfile) library.publicProfile.visibility = 'private';
                        }

                        const emailVerifyToken = crypto.randomBytes(32).toString('hex');
                        const newUser = {
                            username,
                            password: hash,
                            email,
                            sessions: [newSession(token)],
                            library,
                            syncToken: 0,
                            emailVerified: false,
                            emailVerifyToken,
                            language: normalizeLanguage(req.body.language) || undefined,
                        };
                        const productUpdates = signupConsent(req.body, 'register');
                        if (productUpdates) newUser.productUpdates = productUpdates;
                        logWithRequest(req, { message: 'Saving new user', username });
                        db.users.save(newUser, (err) => {
                            if (err) {
                                logWithRequest(req, {
                                    message: 'DB error on user save', username, email, error: err.message,
                                });
                                if (err.code === 11000 && err.message.includes('email')) {
                                    return res.status(400).json({ errors: [{ field: 'email', message: 'A user with that email already exists.' }] });
                                }
                                // Two registrations of the same name at once both pass the lookup above;
                                // the unique index stops the second one.
                                if (err.code === 11000 && err.message.includes('username')) {
                                    return res.status(400).json({ errors: [{ field: 'username', message: 'That username already exists, please pick a different username.' }] });
                                }
                                return res.status(500).json({ errors: [{ message: 'An error occurred, please try again later.' }] });
                            }

                            const deployUrl = (config.has('deployUrl') && config.get('deployUrl')) || 'https://zenpak.app';
                            const verifyUrl = `${deployUrl}/verify-email?token=${emailVerifyToken}`;
                            const emailMessage = accountEmail('verify', { language: normalizeLanguage(req.body.language), username, url: verifyUrl });
                            sendMail({
                                from: 'ZenPak <noreply@zenpak.app>',
                                to: email,
                                'h:Reply-To': 'ZenPak <support@zenpak.app>',
                                subject: emailMessage.subject,
                                text: emailMessage.text,
                                html: emailMessage.html,
                            }).catch((e) => logWithRequest(req, e));

                            const out = {
                                username, library: JSON.stringify(newUser.library), syncToken: 0, emailVerified: false,
                            };
                            res.cookie('lp', token, {
                                path: '/', maxAge: SESSION_MAX_AGE_MS, httpOnly: true, sameSite: 'lax', secure: secureCookie,
                            });
                            return res.status(200).json(out);
                        });
                    });
                });
            });
        });
    });
});

router.post('/signin', authLimiter, (req, res) => {
    authenticateUser(req, res, returnLibrary);
});

function returnLibrary(req, res, user) {
    logWithRequest(req, { message: 'signed in', username: user.username });
    if (!user.syncToken) {
        user.syncToken = 0;
        db.users.updateOne({ _id: user._id }, { $set: { syncToken: 0 } });
    }
    return res.json({
        username: user.username, library: JSON.stringify(user.library), syncToken: user.syncToken, emailVerified: !!user.emailVerified, language: user.language || null,
    });
}

router.post('/forgotPassword', forgotLimiter, (req, res) => {
    logWithRequest(req);
    const username = String(req.body.username).toLowerCase().trim();
    if (!username || username.length < 1 || username.length > 32) {
        return res.status(400).json({ errors: [{ message: 'Please enter a username.' }] });
    }

    db.users.findOne({ username }, (err, user) => {
        if (err) return res.status(500).json({ errors: [{ message: 'An error occurred, please try again.' }] });
        // The same answer as for a known account, so the route does not tell who has an account.
        if (!user) return res.status(200).json({ message: 'A reset link has been sent to your email.' });

        const cooldown = 15 * 60 * 1000;
        if (user.resetTokenExpiry && user.resetTokenExpiry - Date.now() > (60 * 60 * 1000 - cooldown)) {
            return res.status(200).json({ message: 'A reset link has been sent to your email.' });
        }

        const token = require('crypto').randomBytes(32).toString('hex');
        user.resetToken = token;
        user.resetTokenExpiry = Date.now() + 60 * 60 * 1000;

        writeFields(user, ['resetToken', 'resetTokenExpiry'], (saveErr) => {
            if (saveErr) return res.status(500).json({ message: 'An error occurred' });

            const deployUrl = (config.has('deployUrl') && config.get('deployUrl')) || 'https://zenpak.app';
            const resetUrl = `${deployUrl}/reset-password?token=${token}`;

            const emailMessage = accountEmail('reset', { language: user.language, username, url: resetUrl });

            sendMail({
                from: 'ZenPak <noreply@zenpak.app>',
                to: user.email,
                'h:Reply-To': 'ZenPak <support@zenpak.app>',
                subject: emailMessage.subject,
                text: emailMessage.text,
                html: emailMessage.html,
            }).catch((e) => logWithRequest(req, e));

            return res.status(200).json({ message: 'A reset link has been sent to your email.' });
        });
    });
});

router.post('/resetPassword', authLimiter, (req, res) => {
    logWithRequest(req);
    const { token, password } = req.body;

    if (typeof token !== 'string' || !token || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ errors: [{ message: 'Password must be at least 6 characters.' }] });
    }

    db.users.findOne({ resetToken: token }, (err, user) => {
        if (err || !user) {
            return res.status(400).json({ errors: [{ message: 'Invalid or expired reset link.' }] });
        }
        if (!user.resetTokenExpiry || Date.now() > user.resetTokenExpiry) {
            return res.status(400).json({ errors: [{ message: 'Reset link has expired. Please request a new one.' }] });
        }

        bcrypt.genSalt(10, (saltErr, salt) => {
            bcrypt.hash(password, salt, (hashErr, hash) => {
                user.password = hash;
                user.resetToken = null;
                user.resetTokenExpiry = null;
                // A reset ends every session opened with the old password. Unset, not null: the
                // token index is unique, and a second null would collide.
                user.token = undefined;
                user.sessions = undefined;
                writeFields(user, ['password', 'resetToken', 'resetTokenExpiry', 'token', 'sessions'], (saveErr) => {
                    if (saveErr) return res.status(500).json({ message: 'An error occurred' });
                    logWithRequest(req, { message: 'Password reset for user', username: user.username });
                    return res.status(200).json({ message: 'Password updated successfully.' });
                });
            });
        });
    });
});

router.post('/forgotUsername', forgotLimiter, (req, res) => {
    logWithRequest(req);
    const email = canonicalEmail(req.body.email);
    if (!email || email.length < 1) {
        logWithRequest(req, { message: 'Bad forgot username', email });
        return res.status(400).json({ errors: [{ message: 'Please enter a valid email.' }] });
    }

    db.users.findOne(emailLookup(email), (err, user) => {
        if (err) {
            logWithRequest(req, { message: 'Forgot email lookup error', email });
            return res.status(500).json({ message: 'An error occurred' });
        } if (!user) {
            logWithRequest(req, { message: 'Forgot email for unknown user', email });
            return res.status(200).json({ email });
        }
        const cooldown = 15 * 60 * 1000;
        if (user.forgotUsernameSentAt && Date.now() - user.forgotUsernameSentAt < cooldown) {
            return res.status(200).json({ email });
        }

        user.forgotUsernameSentAt = Date.now();
        writeFields(user, ['forgotUsernameSentAt'], () => {});

        const username = user.username;

        const signinUrl = 'https://zenpak.app/welcome';

        const emailMessage = accountEmail('username', { language: user.language, username, url: signinUrl });

        const mailOptions = {
            from: 'ZenPak <noreply@zenpak.app>',
            to: email,
            'h:Reply-To': 'ZenPak <support@zenpak.app>',
            subject: emailMessage.subject,
            text: emailMessage.text,
            html: emailMessage.html,
        };

        logWithRequest(req, { message: 'Attempting to send username', email, username });
        sendMail(mailOptions).then((response) => {
            const out = { email };
            logWithRequest(req, { message: 'Message sent', response: response.message });
            logWithRequest(req, { message: 'sent username message for user', username, email });
            return res.status(200).json(out);
        }).catch((error) => {
            logWithRequest(req, error);
            return res.status(500).json({ message: 'An error occurred' });
        });
    });
});

router.get('/api/auth/me', (req, res) => {
    authenticateUser(req, res, (req, res, user) => res.json({
        username: user.username,
        emailVerified: !!user.emailVerified,
        // A Google account has no password: the delete dialog then asks only for the typed phrase.
        hasPassword: !!user.password,
        isModerator: isModerator(user.username),
        language: user.language || null,
        productUpdates: hasAccepted(user),
    }));
});

router.get('/verify-email', (req, res, next) => {
    const { token } = req.query;
    if (!token) return next();
    if (typeof token !== 'string') return res.redirect('/verify-email?error=1');

    db.users.findOne({ emailVerifyToken: token }, (err, user) => {
        if (err || !user) return res.redirect('/verify-email?error=1');
        // The link stays valid after use: a mail scanner or a preview may open it before the person
        // does, and they would then land on an error for an address that is verified. It can only
        // confirm this same address again, and a new link or a new address replaces it.
        user.emailVerified = true;
        writeFields(user, ['emailVerified']);
        return res.redirect('/verify-email?success=1');
    });
});

router.post('/resendVerification', forgotLimiter, (req, res) => {
    authenticateUser(req, res, (req, res, user) => {
        if (user.emailVerified) {
            return res.status(200).json({ alreadyVerified: true, message: 'Your email is already verified.' });
        }

        const cooldown = 5 * 60 * 1000;
        if (user.verifyEmailSentAt && Date.now() - user.verifyEmailSentAt < cooldown) {
            return res.status(429).json({ errors: [{ message: 'Please wait 5 minutes before requesting another verification email.' }] });
        }

        const emailVerifyToken = crypto.randomBytes(32).toString('hex');
        user.emailVerifyToken = emailVerifyToken;

        const deployUrl = (config.has('deployUrl') && config.get('deployUrl')) || 'https://zenpak.app';
        const verifyUrl = `${deployUrl}/verify-email?token=${emailVerifyToken}`;
        const emailMessage = accountEmail('verify', { language: user.language, username: user.username, url: verifyUrl });
        sendMail({
            from: 'ZenPak <noreply@zenpak.app>',
            to: user.email,
            'h:Reply-To': 'ZenPak <support@zenpak.app>',
            subject: emailMessage.subject,
            text: emailMessage.text,
            html: emailMessage.html,
        }).then(() => {
            user.verifyEmailSentAt = Date.now();
            writeFields(user, ['emailVerifyToken', 'verifyEmailSentAt'], (saveErr) => {
                if (saveErr) {
                    logWithRequest(req, saveErr);
                    return res.status(500).json({ message: 'An error occurred, please try again later.' });
                }
                return res.status(200).json({ message: 'Verification email sent.' });
            });
        }).catch((e) => {
            logWithRequest(req, e);
            return res.status(500).json({ message: 'Verification email could not be sent. Please try again later.' });
        });
    });
});

module.exports = router;

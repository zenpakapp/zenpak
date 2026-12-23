// server/report-endpoints.js
const express = require('express');
const { ObjectId } = require('mongodb');

const router = express.Router();
const db = require('./db.js');
const auth = require('./auth.js');
const { syncUserPublicLists } = require('./public-list-projections.js');
const { getPublishedOwner } = require('./list-versions.js');
const { noticeListUnpublished, noticeAccountBanned, noticeAccountRestored } = require('./moderation-notices.js');
const { createRateLimiter } = require('./rate-limiter.js');
const { canListForSearch, configuredDelayDays } = require('./account-age.js');

// A member reports a few things an hour, not thousands: a flood of reports hides the real ones.
const REPORT_LIMIT = 20;
const reportLimiter = createRateLimiter({ limit: REPORT_LIMIT, windowMs: 60 * 60 * 1000 });

const VALID_REASONS = ['spam', 'inappropriate', 'fake', 'other'];
const TARGET_TYPES = ['list', 'user'];
const REPORTS_PAGE_SIZE = 50;
const MAX_SKIP = 5000;
const REPORTER_SAMPLE = 5;

// A moderator write must not undo, or be undone by, an owner's /saveLibrary running at the same
// time. The library is written only if nobody saved since it was read, and the sync token moves so
// that an owner's save made from an older read is refused.
async function saveOwnerLibrary(owner) {
    const filter = { _id: owner._id };
    if (typeof owner.syncToken !== 'undefined') filter.syncToken = owner.syncToken;
    const result = await db.users.updateOne(filter, { $set: { library: owner.library }, $inc: { syncToken: 1 } });
    return Boolean(result && result.matchedCount);
}

// What the public could read of a target when it was reported, kept on the report. A list is edited
// afterwards, so without this copy a later review (by a moderator or a model) would judge the new
// text, not the one that was reported. Public fields only, each cut short.
const SNAPSHOT_FIELD_MAX = 500;
function clipField(value) {
    return typeof value === 'string' ? value.slice(0, SNAPSHOT_FIELD_MAX) : '';
}

function buildTargetSnapshot(targetType, target, targetId) {
    if (targetType === 'list') {
        const list = ((target.library && target.library.lists) || []).find((l) => l.externalId === targetId) || {};
        return {
            ownerUsername: target.username,
            name: clipField(list.name),
            summary: clipField(list.summary),
            description: clipField(list.description),
            destination: clipField(list.destination),
        };
    }
    const profile = (target.library && target.library.publicProfile) || {};
    return {
        username: target.username,
        displayName: clipField(profile.displayName),
        bio: clipField(profile.bio),
    };
}

// The decision taken on the pending reports of a target, kept on each of them: what was done
// ('unpublished', 'banned') and by whom. A later close adds 'dismissed' or 'none' when no action was
// recorded. This is the labelled history a future triage could learn from.
async function recordAction(targetType, targetId, action, moderator) {
    try {
        const pending = await db.reports.findMany({ status: 'pending', targetType, targetId });
        const actionAt = new Date();
        await Promise.all(pending.map((report) => db.reports.save({
            ...report, action, actionBy: moderator && moderator.username, actionAt,
        })));
    } catch (err) {
        // The decision itself is already made: keeping its trace must never undo it.
    }
}

const NOTE_MAX_LENGTH = 200;
function resolutionOf(report, status, moderator, note) {
    return {
        resolvedAt: new Date(),
        resolvedBy: moderator && moderator.username,
        resolution: report.action || (status === 'dismissed' ? 'dismissed' : 'none'),
        ...(typeof note === 'string' && note.trim() ? { resolutionNote: note.trim().slice(0, NOTE_MAX_LENGTH) } : {}),
    };
}

function refuseConflict(res) {
    return res.status(409).json({ message: 'The list changed while you were acting on it. Try again.', code: 'conflict' });
}

// One line per reported target: how many reports it has, why, who reported, and the latest date.
function groupReports(reports) {
    const groups = new Map();
    reports.forEach((report) => {
        const key = `${report.targetType}:${report.targetId}`;
        let group = groups.get(key);
        if (!group) {
            group = {
                targetType: report.targetType,
                targetId: report.targetId,
                count: 0,
                trustedCount: 0,
                reasons: {},
                reporters: [],
                latestAt: report.createdAt,
            };
            groups.set(key, group);
        }
        group.count += 1;
        // A report saved before the field existed counts as trusted: it is not demoted after the fact.
        if (report.reporterTrusted !== false) group.trustedCount += 1;
        group.reasons[report.reason] = (group.reasons[report.reason] || 0) + 1;
        if (group.reporters.length < REPORTER_SAMPLE && !group.reporters.includes(report.reporterUsername)) {
            group.reporters.push(report.reporterUsername);
        }
        if (new Date(report.createdAt) > new Date(group.latestAt)) group.latestAt = report.createdAt;
    });
    // Most reported first, then the most recent
    // The queue is ordered by the reports that count (verified, established accounts) first, so a
    // crowd of new accounts cannot push a target to the top; then by all reports, then the latest.
    return [...groups.values()].sort((a, b) => b.trustedCount - a.trustedCount
        || b.count - a.count
        || new Date(b.latestAt) - new Date(a.latestAt));
}

// POST /api/reports — créer un signalement
router.post('/', (req, res) => {
    auth.authenticateUser(req, res, async (req, res, user) => {
        const { targetType, targetId, reason } = req.body || {};

        if (!['list', 'user'].includes(targetType)) {
            return res.status(400).json({ message: 'Invalid target type' });
        }
        if (!targetId || typeof targetId !== 'string') {
            return res.status(400).json({ message: 'Invalid target' });
        }
        if (!VALID_REASONS.includes(reason)) {
            return res.status(400).json({ message: 'Invalid reason' });
        }

        const rate = reportLimiter.check(String(user._id));
        if (rate.limited) {
            res.set('Retry-After', String(rate.retryAfterMinutes * 60));
            return res.status(429).json({ message: 'Too many reports', retryAfterMinutes: rate.retryAfterMinutes });
        }

        try {
            // A report is about a list or an account that exists.
            const target = targetType === 'list'
                ? await getPublishedOwner(String(targetId))
                : await db.users.findOne({ username: String(targetId).toLowerCase().trim() });
            if (!target) {
                return res.status(404).json({ message: 'Target not found' });
            }

            // Éviter les doublons — un user ne peut signaler le même target qu'une fois
            const existing = await db.reports.findOne({
                reporterId: new ObjectId(user._id),
                targetType,
                targetId: String(targetId),
            });
            if (existing) {
                return res.json({ ok: true, alreadyReported: true });
            }

            await db.reports.save({
                reporterId: new ObjectId(user._id),
                reporterUsername: user.username,
                targetType,
                targetId: String(targetId),
                reason,
                targetSnapshot: buildTargetSnapshot(targetType, target, String(targetId)),
                // A report counts fully when it comes from a verified e-mail and an account that is not
                // new: a throw-away account can still report, but it does not move the queue.
                reporterTrusted: Boolean(user.emailVerified) && canListForSearch(user, { delayDays: configuredDelayDays() }),
                status: 'pending',
                createdAt: new Date(),
            });

            return res.json({ ok: true });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// GET /api/reports?type=&reason=&skip= — signalements en attente, groupés par cible (modérateurs uniquement)
router.get('/', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res) => {
        try {
            const { type, reason } = req.query;
            const skip = Math.min(Math.max(parseInt(req.query.skip, 10) || 0, 0), MAX_SKIP);
            const pending = await db.reports.findMany({ status: 'pending' });
            const matching = pending.filter((report) => (!TARGET_TYPES.includes(type) || report.targetType === type)
                && (!VALID_REASONS.includes(reason) || report.reason === reason));
            const groups = groupReports(matching);
            const page = groups.slice(skip, skip + REPORTS_PAGE_SIZE);
            // A list group names its author, so the moderator can ban them without typing a name.
            // The stored report is left as it is; null when the list is no longer published.
            const withOwner = await Promise.all(page.map(async (group) => {
                if (group.targetType !== 'list') return group;
                const owner = await getPublishedOwner(group.targetId).catch(() => null);
                return { ...group, targetOwnerUsername: owner ? owner.username : null };
            }));
            return res.json({ reports: withOwner, total: groups.length, hasMore: skip + REPORTS_PAGE_SIZE < groups.length });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// PATCH /api/reports/target — résoudre tous les signalements en attente d'une cible (modérateurs uniquement)
// Declared before /:id so that "target" is not read as a report id.
router.patch('/target', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res, moderator) => {
        const {
            targetType, targetId, status, note,
        } = req.body || {};
        if (!['resolved', 'dismissed'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }
        if (!TARGET_TYPES.includes(targetType)) {
            return res.status(400).json({ message: 'Invalid target type' });
        }
        if (!targetId || typeof targetId !== 'string') {
            return res.status(400).json({ message: 'Invalid target' });
        }
        try {
            const reports = await db.reports.findMany({ status: 'pending', targetType, targetId });
            await Promise.all(reports.map((report) => db.reports.save({
                ...report, status, ...resolutionOf(report, status, moderator, note),
            })));
            return res.json({ ok: true, updated: reports.length });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// PATCH /api/reports/:id — résoudre un signalement (modérateurs uniquement)
router.patch('/:id', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res, moderator) => {
        const { status, note } = req.body || {};
        if (!['resolved', 'dismissed'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }
        try {
            const report = await db.reports.findOne({ _id: new ObjectId(req.params.id) });
            if (!report) return res.status(404).json({ message: 'Not found' });
            await db.reports.save({ ...report, status, ...resolutionOf(report, status, moderator, note) });
            return res.json({ ok: true });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// POST /api/reports/ban/:username — bannir un user (modérateurs uniquement)
// A ban ends the session, takes the account's lists out of Discover and search, and stops its
// public pages and sign-in. Nothing is deleted: a ban can be lifted. A moderator cannot be banned.
router.post('/ban/:username', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res, moderator) => {
        const username = String(req.params.username || '').toLowerCase().trim();
        try {
            const user = await db.users.findOne({ username });
            if (!user) return res.status(404).json({ message: 'User not found' });
            if (auth.isModerator(user.username)) {
                return res.status(409).json({ message: 'A moderator cannot be banned.', code: 'moderator' });
            }
            const wasBanned = Boolean(user.banned);
            user.banned = true;
            user.token = undefined;
            user.sessions = undefined;
            // Only the ban fields are written, so a library save running at the same time is untouched.
            await db.users.updateOne({ _id: user._id }, { $set: { banned: true }, $unset: { token: '', sessions: '' } });
            syncUserPublicLists(user).catch(() => {});
            if (!wasBanned) noticeAccountBanned(user).catch(() => {});
            await recordAction('user', username, 'banned', moderator);
            return res.json({ ok: true });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// POST /api/reports/unban/:username — rétablir un compte banni (modérateurs uniquement)
router.post('/unban/:username', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res) => {
        const username = String(req.params.username || '').toLowerCase().trim();
        try {
            const user = await db.users.findOne({ username });
            if (!user) return res.status(404).json({ message: 'User not found' });
            const wasBanned = Boolean(user.banned);
            user.banned = false;
            await db.users.updateOne({ _id: user._id }, { $set: { banned: false } });
            syncUserPublicLists(user).catch(() => {});
            if (wasBanned) noticeAccountRestored(user).catch(() => {});
            return res.json({ ok: true });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// POST /api/reports/feature/:externalId — featured toggle (modérateurs uniquement)
router.post('/feature/:externalId', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res) => {
        const externalId = String(req.params.externalId || '').trim();
        try {
            const owner = await getPublishedOwner(externalId);
            if (!owner) return res.status(404).json({ message: 'List not found' });
            const list = (owner.library.lists || []).find((l) => l.externalId === externalId);
            if (!list) return res.status(404).json({ message: 'List not found' });
            list.featured = !list.featured;
            if (!await saveOwnerLibrary(owner)) return refuseConflict(res);
            syncUserPublicLists(owner).catch(() => {});
            return res.json({ ok: true, featured: list.featured });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// POST /api/reports/unpublish/:externalId — dépublier une liste (modérateurs uniquement)
router.post('/unpublish/:externalId', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res, moderator) => {
        const externalId = String(req.params.externalId || '').trim();
        try {
            const owner = await getPublishedOwner(externalId);
            if (!owner) return res.status(404).json({ message: 'List not found' });
            const list = (owner.library.lists || []).find((l) => l.externalId === externalId);
            if (!list) return res.status(404).json({ message: 'List not found' });
            const wasPrivate = list.visibility === 'private';
            list.visibility = 'private';
            // The owner cannot publish it again until a moderator lifts this.
            list.takenDown = true;
            if (!await saveOwnerLibrary(owner)) return refuseConflict(res);
            syncUserPublicLists(owner).catch(() => {});
            if (!wasPrivate) noticeListUnpublished(owner, list).catch(() => {});
            await recordAction('list', externalId, 'unpublished', moderator);
            return res.json({ ok: true });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

// POST /api/reports/lift/:externalId — lets the owner publish a list taken down again (moderators only)
router.post('/lift/:externalId', (req, res) => {
    auth.authenticateModerator(req, res, async (req, res) => {
        const externalId = String(req.params.externalId || '').trim();
        try {
            const owner = await getPublishedOwner(externalId);
            if (!owner) return res.status(404).json({ message: 'List not found' });
            const list = ((owner.library && owner.library.lists) || []).find((l) => l.externalId === externalId);
            if (!list) return res.status(404).json({ message: 'List not found' });
            delete list.takenDown;
            if (!await saveOwnerLibrary(owner)) return refuseConflict(res);
            return res.json({ ok: true });
        } catch (err) {
            return res.status(500).json({ message: 'An error occurred' });
        }
    });
});

module.exports = router;

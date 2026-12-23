const { MongoClient, ObjectId } = require('mongodb');
const config = require('config');

const { parseDatabaseUrl } = require('./mongo-url.js');

const { url, dbName } = parseDatabaseUrl(config.get('databaseUrl'));

let _db = null;
const _client = new MongoClient(url);

async function connect() {
    await _client.connect();
    _db = _client.db(dbName);
}

const ready = connect();

// A real round trip, for /healthz: `ready` only says the first connection worked.
async function ping() {
    await ready;
    await _db.command({ ping: 1 });
}

ready.catch((err) => {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
});

function normalizeId(value) {
    return typeof value === 'string' ? new ObjectId(value) : value;
}

function getCollection(name) {
    return ready.then(() => _db.collection(name));
}

function collection(name) {
    function deleteOne(filter) {
        return getCollection(name)
            .then((mongoCollection) => mongoCollection.deleteOne(filter._id ? { _id: normalizeId(filter._id) } : filter));
    }

    function deleteMany(filter) {
        return getCollection(name)
            .then((mongoCollection) => mongoCollection.deleteMany(filter));
    }

    return {
        find(query, callback) {
            if (!callback) {
                throw new TypeError('db.collection.find requires a callback. Use findMany for promise-based reads.');
            }

            return getCollection(name)
                .then((mongoCollection) => mongoCollection.find(query).toArray())
                .then((docs) => callback(null, docs))
                .catch((err) => callback(err, null));
        },
        count(query = {}) {
            return getCollection(name)
                .then((mongoCollection) => mongoCollection.countDocuments(query));
        },
        findMany(query, options) {
            return getCollection(name)
                .then((mongoCollection) => mongoCollection.find(query, options).toArray());
        },
        findSorted(query, sort, limit) {
            return getCollection(name)
                .then((mongoCollection) => mongoCollection.find(query).sort(sort).limit(limit).toArray());
        },
        findOne(query, callback) {
            const op = getCollection(name)
                .then((mongoCollection) => mongoCollection.findOne(query));

            if (!callback) {
                return op;
            }

            return op
                .then((doc) => callback(null, doc))
                .catch((err) => callback(err, null));
        },
        save(doc, callback) {
            const { _id, ...rest } = doc;
            const filter = _id ? { _id: normalizeId(_id) } : { _id: new ObjectId() };
            const setFields = {};
            const unsetFields = {};
            for (const [k, v] of Object.entries(rest)) {
                if (v === undefined) unsetFields[k] = '';
                else setFields[k] = v;
            }
            const update = Object.keys(unsetFields).length
                ? { $set: setFields, $unset: unsetFields }
                : { $set: setFields };
            const options = { upsert: true, returnDocument: 'after' };

            const op = getCollection(name)
                .then((mongoCollection) => mongoCollection.findOneAndUpdate(filter, update, options))
                .then((result) => {
                    if (!doc._id && result && result._id) doc._id = result._id;
                    if (callback) callback(null, result);
                    return result;
                });

            if (!callback) {
                op.catch(() => {});
                return op;
            }

            return op.catch((err) => {
                callback(err);
                return null;
            });
        },
        aggregate(pipeline) {
            return getCollection(name)
                .then((mongoCollection) => mongoCollection.aggregate(pipeline).toArray());
        },
        updateOne(filter, update, options) {
            return getCollection(name).then((col) => col.updateOne(filter, update, options));
        },
        updateMany(filter, update) {
            return getCollection(name).then((col) => col.updateMany(filter, update));
        },
        deleteOne(filter) {
            return deleteOne(filter);
        },
        deleteMany(filter) {
            return deleteMany(filter);
        },
        remove(doc, justOne, callback) {
            const filter = doc._id ? { _id: normalizeId(doc._id) } : doc;
            const op = justOne ? deleteOne(filter) : deleteMany(filter);

            if (!callback) {
                op.catch(() => {});
                return op;
            }

            return op
                .then((result) => {
                    callback(null, result);
                    return result;
                })
                .catch((err) => {
                    callback(err);
                    return null;
                });
        },
    };
}

module.exports = {
    ready,
    ping,
    users: collection('users'),
    libraries: collection('libraries'),
    follows: collection('follows'),
    feedEvents: collection('feed_events'),
    notifications: collection('notifications'),
    publicLists: collection('public_lists'),
    publicListStats: collection('public_list_stats'),
    publicListViewers: collection('public_list_viewers'),
    listVersions: collection('list_versions'),
    listCopies: collection('list_copies'),
    reports: collection('reports'),
    billingEvents: collection('billing_events'),
    async ensureIndexes() {
        await ready;
        // createIndex is not exposed by the wrapper — use raw _db collections directly
        const users = _db.collection('users');
        await users.createIndex({ token: 1 }, { unique: true, sparse: true });
        // Session cookies are found by the hash of their token (server/sessions.js).
        await users.createIndex({ 'sessions.hash': 1 }, { sparse: true });
        await users.createIndex({ username: 1 }, { unique: true });
        await users.createIndex(
            { email: 1 },
            {
                unique: true, sparse: true, collation: { locale: 'en', strength: 2 }, name: 'users_email_unique_ci',
            },
        );
        await users.createIndex({ 'library.lists.externalId': 1 }, { sparse: true });
        // Only the few accounts with a list a moderator took down, to find them without reading every account.
        await users.createIndex(
            { 'library.lists.takenDown': 1 },
            { partialFilterExpression: { 'library.lists.takenDown': true }, name: 'users_lists_taken_down' },
        );

        const follows = _db.collection('follows');
        await follows.createIndex({ followerId: 1, followedId: 1 }, { unique: true });
        await follows.createIndex({ followedId: 1 });

        const events = _db.collection('feed_events');
        await events.createIndex({ userId: 1, createdAt: -1 });
        await events.createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

        const notifications = _db.collection('notifications');
        await notifications.createIndex({ userId: 1, createdAt: -1 });
        await notifications.createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

        const publicLists = _db.collection('public_lists');
        try {
            await publicLists.dropIndex('seasons_1_listTypes_1');
        } catch (err) {
            // NamespaceNotFound: the collection does not exist yet (first start on an empty database).
            if (err.codeName !== 'IndexNotFound' && err.codeName !== 'NamespaceNotFound') throw err;
        }
        await publicLists.createIndex({ externalId: 1 }, { unique: true });
        await publicLists.createIndex({ visibility: 1, updatedAt: -1 });
        await publicLists.createIndex({ visibility: 1, viewCount: -1, updatedAt: -1 });
        await publicLists.createIndex({ ownerId: 1 });
        await publicLists.createIndex({ seasons: 1 });
        await publicLists.createIndex({ listTypes: 1 });
        await publicLists.createIndex({ durations: 1 });
        // Discover search: an anchored regex on a word prefix walks this multikey index.
        await publicLists.createIndex({ searchTokens: 1 });

        const publicListStats = _db.collection('public_list_stats');
        await publicListStats.createIndex({ externalId: 1 }, { unique: true });

        const publicListViewers = _db.collection('public_list_viewers');
        await publicListViewers.createIndex({ externalId: 1, viewerKey: 1 }, { unique: true });
        await publicListViewers.createIndex({ externalId: 1, createdAt: -1 });

        const listVersions = _db.collection('list_versions');
        await listVersions.createIndex({ externalId: 1, version: 1 }, { unique: true });
        await listVersions.createIndex({ ownerId: 1 });

        const listCopies = _db.collection('list_copies');
        await listCopies.createIndex({ userId: 1, externalId: 1, version: 1 }, { unique: true });

        const reports = _db.collection('reports');
        await reports.createIndex({ reporterId: 1, targetType: 1, targetId: 1 }, { unique: true });
        await reports.createIndex({ status: 1, createdAt: -1 });

        const billingEvents = _db.collection('billing_events');
        await billingEvents.createIndex({ stripeEventId: 1 }, { unique: true, sparse: true, name: 'billing_events_stripeEventId_unique' });
        await billingEvents.createIndex({ kofiTransactionId: 1 }, { unique: true, sparse: true, name: 'billing_events_kofiTransactionId_unique' });

        await users.createIndex({ 'billing.customerId': 1 }, { unique: true, sparse: true, name: 'users_billing_customerId_unique' });
    },
};

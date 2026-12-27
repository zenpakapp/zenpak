/**
 * Unit test: the periodic cleanup destroys only the photos in our folders at the image host that no
 * account, published version or public list still shows, and only once past the grace period. A dry
 * run, a failed scan or an empty reference set destroys nothing. The host is mocked.
 * Run with: node test/unit-orphan-image-cleanup.js
 */

'use strict';

process.env.NODE_CONFIG = JSON.stringify({
    environment: 'test',
    cloudinaryCloudName: 'demo-cloud',
    cloudinaryApiKey: 'demo-key',
    cloudinaryApiSecret: 'demo-secret',
});

const assert = require('assert');
const {
    cleanupOrphanImages, listStoredImages, referencedIdsIn,
} = require('../server/orphan-image-cleanup.js');

const NOW = new Date('2026-12-27T12:00:00Z');
const OLD = new Date('2026-12-01T00:00:00Z');
const FRESH = new Date('2026-12-25T00:00:00Z');
const url = (id) => `https://res.cloudinary.com/demo-cloud/image/upload/v1792351260/${id}.jpg`;

function fakeDb({ users = [], listVersions = [], publicLists = [] } = {}) {
    const collection = (docs) => ({ findMany: async () => docs });
    return { users: collection(users), listVersions: collection(listVersions), publicLists: collection(publicLists) };
}

function stored(images) {
    return async (folder) => images.filter((image) => image.publicId.startsWith(folder));
}

async function run(options) {
    const destroyed = [];
    const summary = await cleanupOrphanImages({
        now: NOW,
        destroy: async (id) => { destroyed.push(id); return true; },
        ...options,
    });
    return { summary, destroyed };
}

(async () => {
    // Addresses that point to one of our photos, and those that do not.
    assert.deepStrictEqual(referencedIdsIn(url('zenpak/items/abc'), 'demo-cloud'), ['zenpak/items/abc', 'zenpak/items/abc']);
    assert.strictEqual(referencedIdsIn('https://res.cloudinary.com/demo-cloud/image/upload/f_auto/v1/zenpak/avatars/me.png', 'demo-cloud')[0], 'zenpak/avatars/me', 'a transformation is skipped');
    assert.deepStrictEqual(referencedIdsIn('https://res.cloudinary.com/other/image/upload/v1/zenpak/items/abc.jpg', 'demo-cloud'), []);
    assert.deepStrictEqual(referencedIdsIn('https://example.com/photo.jpg', 'demo-cloud'), []);

    const images = [
        { publicId: 'zenpak/items/kept', createdAt: OLD },
        { publicId: 'zenpak/items/own-version', createdAt: OLD },
        { publicId: 'zenpak/items/copied', createdAt: OLD },
        { publicId: 'zenpak/items/copied-version', createdAt: OLD },
        { publicId: 'zenpak/items/orphan', createdAt: OLD },
        { publicId: 'zenpak/items/fresh', createdAt: FRESH },
        { publicId: 'zenpak/avatars/current', createdAt: OLD },
        { publicId: 'zenpak/avatars/frozen', createdAt: OLD },
        { publicId: 'zenpak/avatars/projected', createdAt: OLD },
        { publicId: 'zenpak/avatars/replaced', createdAt: OLD },
    ];
    const db = fakeDb({
        users: [
            { library: { items: [{ imageUrl: url('zenpak/items/kept') }, {}], publicProfile: { avatarUrl: url('zenpak/avatars/current') } } },
            // Another account's copy keeps the original address.
            { library: { items: [{ imageUrl: url('zenpak/items/copied') }] } },
            { avatarUrl: 'https://lh3.googleusercontent.com/a/photo' },
        ],
        listVersions: [
            // The owner's own published version, frozen with a photo since replaced.
            { library: { items: [{ imageUrl: url('zenpak/items/own-version') }], publicProfile: { avatarUrl: url('zenpak/avatars/frozen') } } },
            { library: { items: [{ imageUrl: url('zenpak/items/copied-version') }] } },
        ],
        publicLists: [{ ownerAvatarUrl: url('zenpak/avatars/projected') }],
    });

    // A dry run reports the orphans and destroys nothing.
    {
        const { summary, destroyed } = await run({ db, listImages: stored(images) });
        assert.strictEqual(summary.mode, 'dry-run');
        assert.strictEqual(summary.aborted, '');
        assert.deepStrictEqual(summary.orphans.sort(), ['zenpak/avatars/replaced', 'zenpak/items/orphan']);
        assert.strictEqual(summary.listed, 10);
        assert.strictEqual(summary.referenced, 7);
        assert.strictEqual(summary.recent, 1, 'a photo uploaded two days ago is not saved yet, maybe');
        assert.deepStrictEqual(destroyed, []);
    }

    // Applied, only the orphans past the grace period go.
    {
        const { summary, destroyed } = await run({ db, listImages: stored(images), apply: true });
        assert.deepStrictEqual(destroyed.sort(), ['zenpak/avatars/replaced', 'zenpak/items/orphan']);
        assert.strictEqual(summary.destroyed, 2);
    }

    // A shorter grace period lets the fresh upload go too.
    {
        const { destroyed } = await run({ db, listImages: stored(images), apply: true, graceDays: 1 });
        assert.ok(destroyed.includes('zenpak/items/fresh'));
    }

    // One refused photo does not stop the others.
    {
        const { summary } = await run({
            db,
            listImages: stored(images),
            apply: true,
            destroy: async (id) => { if (id === 'zenpak/items/orphan') throw new Error('refused'); return true; },
        });
        assert.deepStrictEqual(summary.failed, ['zenpak/items/orphan']);
        assert.strictEqual(summary.destroyed, 1);
    }

    // A failed database scan destroys nothing.
    {
        const broken = fakeDb();
        broken.listVersions = { findMany: async () => { throw new Error('connection lost'); } };
        const { summary, destroyed } = await run({ db: broken, listImages: stored(images), apply: true });
        assert.match(summary.aborted, /scan failed: connection lost/);
        assert.deepStrictEqual(destroyed, []);
    }

    // A failed listing at the host destroys nothing.
    {
        const { summary, destroyed } = await run({ db, listImages: async () => { throw new Error('401'); }, apply: true });
        assert.match(summary.aborted, /scan failed/);
        assert.deepStrictEqual(destroyed, []);
    }

    // A database that references nothing looks incomplete: nothing is destroyed, even forced.
    {
        const { summary, destroyed } = await run({ db: fakeDb(), listImages: stored(images), apply: true, force: true });
        assert.match(summary.aborted, /no reference/);
        assert.deepStrictEqual(destroyed, []);
    }

    // More than half the photos would go: report only, unless forced.
    {
        const few = fakeDb({ users: [{ library: { items: [{ imageUrl: url('zenpak/items/kept') }] } }] });
        const { summary, destroyed } = await run({ db: few, listImages: stored(images), apply: true });
        assert.match(summary.aborted, /more than 50%/);
        assert.deepStrictEqual(destroyed, []);
        const forced = await run({ db: few, listImages: stored(images), apply: true, force: true });
        assert.strictEqual(forced.summary.aborted, '');
        assert.strictEqual(forced.destroyed.length, 8);
    }

    // Listing the host: signed with basic auth, paginated, only direct children of the folder kept.
    {
        const calls = [];
        const pages = [
            { resources: [{ public_id: 'zenpak/items/a', created_at: '2026-12-01T00:00:00Z' }, { public_id: 'zenpak/items/sub/b', created_at: '2026-12-01T00:00:00Z' }], next_cursor: 'c1' },
            { resources: [{ public_id: 'zenpak/items/c', created_at: '2026-12-02T00:00:00Z' }] },
        ];
        const fetchImpl = async (requestUrl, options) => {
            calls.push({ requestUrl, options });
            return { ok: true, headers: new Map([['x-featureratelimit-remaining', '400']]), json: async () => pages[calls.length - 1] };
        };
        const listed = await listStoredImages('zenpak/items/', { fetchImpl });
        assert.deepStrictEqual(listed.map((image) => image.publicId), ['zenpak/items/a', 'zenpak/items/c']);
        assert.strictEqual(calls.length, 2);
        const first = new URL(calls[0].requestUrl);
        assert.strictEqual(first.pathname, '/v1_1/demo-cloud/resources/image/upload');
        assert.strictEqual(first.searchParams.get('prefix'), 'zenpak/items/');
        assert.strictEqual(first.searchParams.get('max_results'), '500');
        assert.strictEqual(new URL(calls[1].requestUrl).searchParams.get('next_cursor'), 'c1');
        assert.strictEqual(calls[0].options.headers.Authorization, `Basic ${Buffer.from('demo-key:demo-secret').toString('base64')}`);

        // The hourly limit reached mid-way stops the listing rather than return part of it.
        const exhausted = async () => ({ ok: true, headers: new Map([['x-featureratelimit-remaining', '0']]), json: async () => pages[0] });
        await assert.rejects(listStoredImages('zenpak/items/', { fetchImpl: exhausted }), /hourly limit/);
        const refused = async () => ({ ok: false, status: 420, headers: new Map(), json: async () => ({ error: { message: 'Rate Limit Exceeded' } }) });
        await assert.rejects(listStoredImages('zenpak/items/', { fetchImpl: refused }), /Rate Limit Exceeded/);
    }

    console.log('unit-orphan-image-cleanup: ok');
})().catch((err) => {
    console.error(err);
    process.exit(1);
});

const config = require('config');
const { destroyImage, cloudName } = require('./avatar-storage.js');

// Photos stored at the image host that nothing shows any more: a replaced or removed item or
// profile photo, the photo of a deleted item, an upload never saved. They are found by listing our
// folders at the host and keeping every photo the database still points to, anywhere.

const FOLDERS = ['zenpak/items/', 'zenpak/avatars/'];
const PAGE_SIZE = 500; // The most the Admin API returns per page.
const DAY_MS = 24 * 60 * 60 * 1000;

function itemImageUrls(library) {
    const items = library && Array.isArray(library.items) ? library.items : [];
    return items.map((item) => item && item.imageUrl);
}

// Every place a photo address is kept. A new place (private list snapshots, say) is one more entry.
const REFERENCE_SOURCES = [
    {
        // Each account's library and profile, and copies made by other accounts (they keep the
        // original address).
        collection: 'users',
        projection: { 'library.items.imageUrl': 1, 'library.publicProfile.avatarUrl': 1, avatarUrl: 1 },
        urls: (doc) => [
            ...itemImageUrls(doc.library),
            doc.library && doc.library.publicProfile && doc.library.publicProfile.avatarUrl,
            doc.avatarUrl,
        ],
    },
    {
        // Published versions are frozen: they keep a photo the owner has since replaced.
        collection: 'listVersions',
        projection: { 'library.items.imageUrl': 1, 'library.publicProfile.avatarUrl': 1 },
        urls: (doc) => [
            ...itemImageUrls(doc.library),
            doc.library && doc.library.publicProfile && doc.library.publicProfile.avatarUrl,
        ],
    },
    {
        collection: 'publicLists',
        projection: { ownerAvatarUrl: 1 },
        urls: (doc) => [doc.ownerAvatarUrl],
    },
];

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The public ids an address may point to. Deliberately lenient (a transformation or version in the
// path is skipped): a wrong match only keeps a photo, it never destroys one.
function referencedIdsIn(url, name) {
    if (typeof url !== 'string' || !name) return [];
    const pattern = new RegExp(`res\\.cloudinary\\.com/${escapeRegex(name)}/.*?(zenpak/(?:items|avatars)/[^/?#]+?)(?:\\.[A-Za-z0-9]+)?(?:[?#]|$)`);
    const match = url.match(pattern);
    if (!match) return [];
    let id = match[1];
    try {
        id = decodeURIComponent(id);
    } catch (e) {
        // Keep the raw id.
    }
    return [id, match[1]];
}

async function collectReferencedIds(db, name, sources = REFERENCE_SOURCES) {
    const referenced = new Set();
    let documents = 0;
    /* eslint-disable no-restricted-syntax, no-await-in-loop */
    for (const source of sources) {
        const docs = await db[source.collection].findMany({}, { projection: source.projection });
        if (!Array.isArray(docs)) throw new Error(`Reading ${source.collection} gave no documents`);
        documents += docs.length;
        for (const doc of docs) {
            for (const url of source.urls(doc || {})) {
                for (const id of referencedIdsIn(url, name)) referenced.add(id);
            }
        }
    }
    /* eslint-enable no-restricted-syntax, no-await-in-loop */
    return { referenced, documents };
}

// Every image stored directly in one of our folders, with its upload date. Throws on any refusal,
// so that nothing is deleted from a partial list.
async function listStoredImages(folder, { fetchImpl = fetch } = {}) {
    const name = cloudName();
    const apiKey = config.has('cloudinaryApiKey') ? config.get('cloudinaryApiKey') : '';
    const apiSecret = config.has('cloudinaryApiSecret') ? config.get('cloudinaryApiSecret') : '';
    if (!name || !apiKey || !apiSecret) throw new Error('Cloudinary is not configured');
    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');

    const images = [];
    let cursor = '';
    /* eslint-disable no-await-in-loop */
    do {
        const params = new URLSearchParams({ prefix: folder, max_results: String(PAGE_SIZE) });
        if (cursor) params.set('next_cursor', cursor);
        const response = await fetchImpl(`https://api.cloudinary.com/v1_1/${name}/resources/image/upload?${params}`, {
            headers: { Authorization: `Basic ${auth}` },
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.error || !Array.isArray(data.resources)) {
            throw new Error(`Cloudinary refused to list ${folder}: ${(data.error && data.error.message) || response.status}`);
        }
        data.resources.forEach((resource) => {
            const rest = String(resource.public_id || '').slice(folder.length);
            if (String(resource.public_id).startsWith(folder) && rest && !rest.includes('/')) {
                images.push({ publicId: resource.public_id, createdAt: new Date(resource.created_at) });
            }
        });
        cursor = data.next_cursor || '';
        const remaining = response.headers && response.headers.get && response.headers.get('x-featureratelimit-remaining');
        if (cursor && remaining !== null && remaining !== undefined && Number(remaining) <= 0) {
            throw new Error('Cloudinary Admin API hourly limit reached');
        }
    } while (cursor);
    /* eslint-enable no-await-in-loop */
    return images;
}

// Lists the host, then reads the database: a photo saved in between is seen as referenced. In a dry
// run (the default) nothing is destroyed. Any doubt about the reference scan destroys nothing.
async function cleanupOrphanImages({
    db,
    apply = false,
    force = false,
    now = new Date(),
    graceDays = config.has('imageCleanupGraceDays') ? Number(config.get('imageCleanupGraceDays')) : 7,
    maxShare = config.has('imageCleanupMaxShare') ? Number(config.get('imageCleanupMaxShare')) : 0.5,
    listImages = listStoredImages,
    destroy = destroyImage,
    sources = REFERENCE_SOURCES,
}) {
    const summary = {
        mode: apply ? 'apply' : 'dry-run', listed: 0, referenced: 0, recent: 0, orphans: [], destroyed: 0, failed: [], aborted: '',
    };
    const abort = (reason) => Object.assign(summary, { aborted: reason });

    let stored;
    let references;
    try {
        stored = [];
        /* eslint-disable no-restricted-syntax, no-await-in-loop */
        for (const folder of FOLDERS) stored.push(...await listImages(folder));
        /* eslint-enable no-restricted-syntax, no-await-in-loop */
        references = await collectReferencedIds(db, cloudName(), sources);
    } catch (err) {
        return abort(`scan failed: ${err.message}`);
    }

    summary.listed = stored.length;
    if (!stored.length) return summary;
    if (!references.documents || !references.referenced.size) return abort('no reference found in the database');

    const cutoff = now.getTime() - graceDays * DAY_MS;
    stored.forEach((image) => {
        if (references.referenced.has(image.publicId)) summary.referenced += 1;
        // An image with no valid date is kept, like a recent one.
        else if (!(image.createdAt.getTime() < cutoff)) summary.recent += 1;
        else summary.orphans.push(image.publicId);
    });

    if (summary.orphans.length > stored.length * maxShare && !force) {
        return abort(`${summary.orphans.length} of ${stored.length} images would go, more than ${maxShare * 100}%: check, then rerun with --force`);
    }
    if (!apply) return summary;

    // One at a time, through the Upload API (not rate-limited); one failure does not stop the others.
    /* eslint-disable no-restricted-syntax, no-await-in-loop */
    for (const publicId of summary.orphans) {
        try {
            if (await destroy(publicId)) summary.destroyed += 1;
            else summary.failed.push(publicId);
        } catch (err) {
            summary.failed.push(publicId);
        }
    }
    /* eslint-enable no-restricted-syntax, no-await-in-loop */
    return summary;
}

module.exports = {
    cleanupOrphanImages, listStoredImages, collectReferencedIds, referencedIdsIn, REFERENCE_SOURCES,
};

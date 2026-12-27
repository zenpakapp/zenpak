// Removes the photos stored at the image host that nothing in the database shows any more.
// Dry run by default: it only reports. Add --apply to destroy, and --force to go past the share
// safeguard once the report has been checked. Exits 1 when the run was aborted.
//   node scripts/cleanup-orphan-images.js [--apply] [--force]

const db = require('../server/db.js');
const { logger } = require('../server/log.js');
const { cleanupOrphanImages } = require('../server/orphan-image-cleanup.js');

async function run() {
    await db.ready;
    const summary = await cleanupOrphanImages({
        db,
        apply: process.argv.includes('--apply'),
        force: process.argv.includes('--force'),
    });
    const { orphans, failed, ...counts } = summary;
    logger.info('Orphan image cleanup', { ...counts, orphans: orphans.length, failed: failed.length });
    if (orphans.length) logger.info('Orphan images', { ids: orphans });
    if (failed.length) logger.error('Orphan images not destroyed', { ids: failed });
    if (summary.aborted) logger.error(`Orphan image cleanup aborted, nothing destroyed: ${summary.aborted}`);
    return summary.aborted ? 1 : 0;
}

run()
    .then((code) => process.exit(code))
    .catch((err) => {
        logger.error('Orphan image cleanup failed', { error: err.message });
        process.exit(1);
    });

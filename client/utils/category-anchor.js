// The anchors of a list's categories (lighterpack#201): /p/<list>#vetements. Made from the names
// when the page is shown, so nothing is stored. CommonJS: the unit test requires it.

// Ids the pages already use: a category of that name must not take one.
const RESERVED = ['app', 'main', 'public-chart-categories-1', 'public-chart-categories-2'];

// Lower case, letters and digits of any script, "-" for the rest. Accents are dropped after Latin
// letters only: elsewhere a mark can make another letter (й) or carry a vowel (हिन्दी).
function slugify(name) {
    return String(name || '')
        .normalize('NFD')
        .replace(/(\p{Script=Latin})[\u0300-\u036f]+/gu, '$1')
        .normalize('NFC')
        .toLowerCase()
        // Emoji leave invisible selectors, which count as marks.
        .replace(/[\uFE00-\uFE0F\u20E3]/g, '')
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '');
}

// One anchor per name, in order: an unnamed category takes its position, a repeat gets -2, -3.
function categoryAnchors(names) {
    const used = new Set(RESERVED);
    return names.map((name, index) => {
        const base = slugify(name) || `categorie-${index + 1}`;
        let anchor = base;
        for (let suffix = 2; used.has(anchor); suffix += 1) anchor = `${base}-${suffix}`;
        used.add(anchor);
        return anchor;
    });
}

module.exports = { slugify, categoryAnchors };

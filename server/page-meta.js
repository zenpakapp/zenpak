// What search engines read in the first HTML of a page: title, description, canonical address, and the
// sitemap and robots.txt that lead to it. The app keeps the title and the address current afterwards.
const fs = require('fs');
const path = require('path');
const { SUPPORTED_LOCALES } = require('../shared/locales.js');
const { canonicalPath } = require('../shared/canonical-path.js');

const SITEMAP_PATHS = [
    '/', '/community', '/community/people', '/about', '/help', '/changelog', '/pricing', '/privacy', '/terms', '/legal',
];

const readLocale = (dir, lang) => JSON.parse(fs.readFileSync(path.join(__dirname, dir, `${lang}.json`), 'utf8'));

// The pages with their own text use the title and introduction they already show, in each language.
const pageTexts = {};
SUPPORTED_LOCALES.forEach((lang) => {
    const { misc, help, news } = readLocale('../client/locales', lang);
    const own = readLocale('locales', lang);
    const community = { title: `${own.communityTitle} — ZenPak`, description: own.communityDescription };
    pageTexts[lang] = {
        '/': { title: `ZenPak — ${own.homeTitle}`, description: own.homeDescription },
        '/community': community,
        '/community/people': community,
        '/about': { title: `${misc.aboutTitle} — ZenPak`, description: misc.aboutDeck },
        '/help': { title: `${misc.helpTitle} — ZenPak`, description: help.deck },
        '/changelog': { title: `${news.title} — ZenPak`, description: news.deck },
    };
});

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function absoluteUrl(origin, pathname) {
    return `${origin.replace(/\/+$/, '')}${pathname}`;
}

function addCanonical(html, url) {
    return html.replace('</title>', () => `</title>\n        <link rel="canonical" href="${escapeHtml(url)}">`);
}

// The app's HTML for one address. A page without its own text (a list, a profile) keeps the plain title,
// which the app replaces once its data is there.
function composeAppPage(html, { origin, pathname, lang }) {
    const page = canonicalPath(pathname);
    const text = pageTexts[lang][page];
    const described = text
        ? html
            .replace('<html class="lp" lang="en">', `<html class="lp" lang="${lang}">`)
            .replace('<title>ZenPak</title>', () => `<title>${escapeHtml(text.title)}</title>\n        <meta name="description" content="${escapeHtml(text.description)}">`)
        : html;
    return addCanonical(described, absoluteUrl(origin, page));
}

function renderSitemap(origin) {
    const urls = SITEMAP_PATHS.map((page) => `    <url><loc>${escapeHtml(absoluteUrl(origin, page))}</loc></url>`);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

// Nothing is disallowed: a crawler must open a page to read its "noindex", and must reach /api to render the app.
function renderRobots(origin) {
    return `User-agent: *\nDisallow:\n\nSitemap: ${absoluteUrl(origin, '/sitemap.xml')}\n`;
}

module.exports = {
    SITEMAP_PATHS, absoluteUrl, addCanonical, composeAppPage, renderSitemap, renderRobots,
};

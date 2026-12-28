// The pages the server renders itself (pricing, privacy, terms, legal) come in English and French. The English
// template is the reference and holds the head and the style; the French file holds only its <title>, its
// description and its <body>, so the style exists once. English is the default: only French has a translation for now.
const fs = require('fs');
const path = require('path');

const FRENCH_PAGES = ['pricing', 'privacy', 'terms', 'legal'];

// ?lang=fr or ?lang=en (the link on the page) wins, then the browser's first language.
function pageLanguage(req) {
    const asked = req && req.query && typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : '';
    if (asked === 'fr' || asked === 'en') return asked;
    const header = String((req && req.headers && req.headers['accept-language']) || '');
    return /^\s*fr/i.test(header) ? 'fr' : 'en';
}

function loadFrenchPages(dir) {
    const pages = {};
    FRENCH_PAGES.forEach((name) => {
        try {
            pages[name] = fs.readFileSync(path.join(dir, `${name}.mustache`), 'utf8');
        } catch (err) {
            pages[name] = '';
        }
    });
    return pages;
}

// The English head with the French title, description and language, then the French body.
function composeFrench(english, french) {
    const title = french.match(/<title>[\s\S]*?<\/title>/);
    const description = french.match(/<meta name="description"[^>]*>/);
    const bodyAt = french.indexOf('<body>');
    const headEnd = english.indexOf('<body>');
    if (!title || !description || bodyAt === -1 || headEnd === -1) return english;
    const head = english
        .slice(0, headEnd)
        .replace('<html lang="en">', '<html lang="fr">')
        .replace(/<title>[\s\S]*?<\/title>/, () => title[0])
        .replace(/<meta name="description"[^>]*>/, () => description[0]);
    return `${head}${french.slice(bodyAt).trimEnd()}\n</html>\n`;
}

module.exports = {
    FRENCH_PAGES, pageLanguage, loadFrenchPages, composeFrench,
};

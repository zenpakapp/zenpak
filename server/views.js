const path = require('path');
const fs = require('fs');
const express = require('express');

const { SUPPORTED_LOCALES, DEFAULT_LOCALE } = require('../shared/locales.js');
const { pageLanguage, loadFrenchPages, composeFrench } = require('./static-pages.js');

const serverLocales = {};
SUPPORTED_LOCALES.forEach((lang) => {
    serverLocales[lang] = JSON.parse(
        fs.readFileSync(path.join(__dirname, `locales/${lang}.json`), 'utf8'),
    );
});

function resolveLocale(req) {
    const header = req.headers['accept-language'] || '';
    const lang = header.slice(0, 2).toLowerCase();
    return SUPPORTED_LOCALES.includes(lang) ? lang : DEFAULT_LOCALE;
}

const router = express.Router();
const Mustache = require('mustache');
const { renderDescription } = require('./markdown-safe.js');
const config = require('config');
const { logWithRequest, logger } = require('./log.js');
const { escapeCsvText, escapeCsvNumber, safeCommentLine } = require('./csv.js');
const { resolvePublicOrigin } = require('./request-origin.js');
const { incrementPublicListStat } = require('./public-list-projections.js');
const { clipDescription } = require('./text-limits.js');
const { publicImageUrl } = require('./public-image-url.js');
const {
    isSearchIndexable, listIsIndexable, profileIsIndexable, setRobotsHeader, robotsHeader,
} = require('./search-robots.js');
const { analyticsConfig, analyticsTag } = require('./analytics.js');
const {
    absoluteUrl, addCanonical, composeAppPage, renderSitemap, renderRobots,
} = require('./page-meta.js');

const { findUserBySession } = require('./sessions.js');
const { loadPublishedLibraryByExternalId, getPublishedOwner, findLiveList } = require('./list-versions.js');
const { registerOfficialLinks } = require('./official-links.js');
const { isPublicVisibility } = require('../client/services/public-visibility.js');

async function loadPublishedListView(id, res) {
    const published = await loadPublishedLibraryByExternalId(id);
    setRobotsHeader(res, isSearchIndexable(published?.served, published?.list.visibility));
    return published;
}

// Legacy handlers used a callback-style findOne; async work inside one becomes an unhandled
// rejection if it throws. Run each view inside this guard so failures log and answer 500.
async function runLegacyView(req, res, view) {
    try {
        await view();
    } catch (error) {
        logWithRequest(req, { message: 'legacy list view failed', path: req.path, error: error.message });
        if (!res.headersSent) {
            setRobotsHeader(res, false);
            res.status(500).send('An error occurred.');
        }
    }
}

const weightUtils = require('../client/utils/weight.js');
const { categoryAnchors } = require('../client/utils/category-anchor.js');
const { formatDisplayPrice } = require('../client/utils/currency.js');
const { renderLibraryTotals, renderUnitSelect } = require('./list-totals-view.js');

function getDeployUrl(req) {
    return resolvePublicOrigin(req, {
        environment: getRuntimeEnvironment(),
        configuredOrigin: process.env.DEPLOY_URL || config.get('deployUrl'),
    });
}

function getRuntimeEnvironment() {
    return process.env.NODE_ENV || config.get('environment');
}

const templates = {};

let shareTemplate = '';
let embedTemplate = '';
let embedJTemplate = '';
let privacyTemplate = '';
let termsTemplate = '';
let legalTemplate = '';
let pricingTemplate = '';
const frenchPages = loadFrenchPages(path.join(__dirname, '../templates/fr'));

const vueRoutes = [ /* TODO - get this from same data source as Vue */
    { path: '/' },
    { path: '/signin' },
    { path: '/signin/reset-password' },
    { path: '/signin/forgot-username' },
    { path: '/welcome' },
    { path: '/register' },
    { path: '/forgot-password' },
    { path: '/reset-password' },
    { path: '/feed' },
    { path: '/community' },
    { path: '/community/feed' },
    { path: '/community/people' },
    { path: '/u/:username' },
    { path: '/p/:externalId' },
    { path: '/about' },
    { path: '/help' },
    { path: '/changelog' },
    { path: '/guide' },
    { path: '/verify-email' },
];

let index = fs.readFileSync(path.join(__dirname, '../_index.html'), 'utf8');
let assetData;
let shareStylesHtml = '';
const shareStylesLinks = [];
let shareScriptsHtml = '';
const shareScriptsLinks = [];
let appScriptsHtml = '';
let appStylesHtml = '';

const assetManifestPath = path.join(__dirname, '../public/dist/assets.json');
if (getRuntimeEnvironment() === 'production') {
    assetData = JSON.parse(fs.readFileSync(assetManifestPath, 'utf8'));
    const appAssetFiles = assetData.files.app;

    appAssetFiles.forEach((assetName) => {
        if (assetName.substr(assetName.length - 3) === '.js') {
            appScriptsHtml += `<script src='/dist/${assetName}'></script>`;
        } else if (assetName.substr(assetName.length - 4) === '.css') {
            appStylesHtml += `<link rel='stylesheet' href='/dist/${assetName}' />`;
        }
    });

    const shareAssetFiles = assetData.files.share;
    shareAssetFiles.forEach((assetName) => {
        if (assetName.substr(assetName.length - 3) === '.js') {
            shareScriptsHtml += `<script src='/dist/${assetName}'></script>`;
            shareScriptsLinks.push(assetName);
        } else if (assetName.substr(assetName.length - 4) === '.css') {
            shareStylesHtml += `<link rel='stylesheet' href='/dist/${assetName}' />`;
            shareStylesLinks.push(assetName);
        }
    });
} else {
    appStylesHtml = '<link rel=\'stylesheet\' href=\'/dist/app.css\' />';
    appScriptsHtml = '<script src=\'/dist/app.js\'></script>';
    shareStylesHtml = '<link rel=\'stylesheet\' href=\'/dist/share.css\' />';
    shareScriptsHtml = '<script src=\'/dist/share.js\'></script>';
}

index = index.replace('{{styles}}', appStylesHtml);
index = index.replace('{{scripts}}', appScriptsHtml);
index = index.replace('{{analytics}}', analyticsTag(analyticsConfig()));

// Search engines receive the policy with the initial HTML, before the SPA fetches its data.
router.get('/p/:externalId', robotsHeader((req) => listIsIndexable(req.params.externalId.trim())));
router.get('/u/:username', robotsHeader((req) => profileIsIndexable(req.params.username.toLowerCase().trim())));

for (let i = 0; i < vueRoutes.length; i++) {
    router.get(vueRoutes[i].path, (req, res) => {
        res.vary('Accept-Language');
        res.send(composeAppPage(index, { origin: getDeployUrl(req), pathname: req.path, lang: resolveLocale(req) }));
    });
}

router.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(renderRobots(getDeployUrl(req)));
});

router.get('/sitemap.xml', (req, res) => {
    res.type('application/xml').send(renderSitemap(getDeployUrl(req)));
});

// English or French by ?lang or the browser; the answer changes with the header, so caches must know.
function staticPage(name, getTemplate, loading) {
    return (req, res) => {
        res.set('Vary', 'Accept-Language');
        const english = getTemplate();
        // The French version has its own address, ?lang=fr; the plain one follows the browser.
        const canonical = absoluteUrl(getDeployUrl(req), `/${name}${req.query.lang === 'fr' ? '?lang=fr' : ''}`);
        if (english && frenchPages[name] && pageLanguage(req) === 'fr') {
            res.send(addCanonical(composeFrench(english, frenchPages[name]), canonical));
            return;
        }
        res.send(english ? addCanonical(english, canonical) : loading);
    };
}

router.get('/privacy', staticPage('privacy', () => privacyTemplate, '<h1>Privacy Policy</h1><p>Loading...</p>'));
router.get('/terms', staticPage('terms', () => termsTemplate, '<h1>Terms of Service</h1><p>Loading...</p>'));
router.get('/legal', staticPage('legal', () => legalTemplate, '<h1>Legal Notice</h1><p>Loading...</p>'));
router.get('/pricing', staticPage('pricing', () => pricingTemplate, '<h1>Plans</h1><p>Loading...</p>'));

router.get('/r/:id', (req, res) => {
    const id = req.params.id;

    if (!id) {
        res.status(400).send('No list specified!');
        return;
    }
    runLegacyView(req, res, async () => {
        const published = await loadPublishedListView(id, res);
        if (!published) {
            res.status(400).send('Invalid list specified.');
            return;
        }
        const { library, list } = published;

        const chartData = escape(JSON.stringify(list.renderChart('total', false)));
        const renderedCategories = renderLibrary(library, {
            itemTemplate: templates.t_itemShare,
            categoryTemplate: templates.t_categoryShare,
            optionalFields: library.optionalFields,
            unitSelectTemplate: templates.t_unitSelect,
            currencySymbol: library.currencySymbol,
            namedAnchors: true,
        });

        const t = serverLocales[resolveLocale(req)];
        const renderedTotals = renderLibraryTotals(library, templates.t_totals, templates.t_unitSelect, t);

        let model = {
            listName: list.name,
            chartData,
            renderedCategories,
            renderedTotals,
            optionalFields: library.optionalFields,
            renderedDescription: renderDescription(clipDescription(list.description)),
            scripts: shareScriptsHtml,
            styles: shareStylesHtml,
            t,
        };

        model = Object.assign(model, templates);
        res.send(Mustache.render(shareTemplate, model));
    });
});

router.get('/e/:id', (req, res) => {
    const id = req.params.id;

    if (!id) {
        res.status(400).send('No list specified!');
        return;
    }

    runLegacyView(req, res, async () => {
        const published = await loadPublishedListView(id, res);
        if (!published) {
            res.status(400).send('Invalid list specified.');
            return;
        }
        const { library, list } = published;

        const chartData = escape(JSON.stringify(list.renderChart('total', false)));

        const renderedCategories = renderLibrary(library, {
            itemTemplate: templates.t_itemShare,
            categoryTemplate: templates.t_categoryShare,
            optionalFields: library.optionalFields,
            unitSelectTemplate: templates.t_unitSelect,
            renderedDescription: renderDescription(clipDescription(list.description)),
            currencySymbol: library.currencySymbol,
        });

        const t = serverLocales[resolveLocale(req)];
        const renderedTotals = renderLibraryTotals(library, templates.t_totals, templates.t_unitSelect, t);

        let model = {
            externalId: id,
            listName: list.name,
            chartData,
            renderedCategories,
            renderedTotals,
            optionalFields: library.optionalFields,
            renderedDescription: renderDescription(clipDescription(list.description)),
            baseUrl: getDeployUrl(req),
            styles: shareStylesLinks,
            scripts: shareScriptsLinks,
            t,
        };
        model = Object.assign(model, templates);
        model.renderedTemplate = escape(Mustache.render(embedTemplate, model));
        res.send(Mustache.render(embedJTemplate, model));
    });
});

router.get('/csv/:id', (req, res) => {
    const id = req.params.id;

    if (!id) {
        res.status(400).send('No list specified!');
        return;
    }

    runLegacyView(req, res, async () => {
        const published = await loadPublishedListView(id, res);
        if (!published) {
            res.status(400).send('Invalid list specified.');
            return;
        }
        const { library, list, served } = published;

        // Check download permission against the published list settings
        const downloadable = list.publicFields && list.publicFields.downloadable;

        const token = req.cookies && req.cookies.lp;
        const isOwner = token ? await findUserBySession(token).then((u) => u && String(u._id) === String(served._id)).catch(() => false) : false;

        if (!downloadable) {
            if (!isOwner) {
                res.status(403).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Not available — ZenPak</title>
  <style>
    body { background: #F7F3EB; color: #1A1A1A; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .box { max-width: 400px; padding: 40px 20px; text-align: center; }
    .icon { font-size: 48px; margin-bottom: 16px; }
    h1 { font-size: 20px; font-weight: 700; margin: 0 0 8px; }
    p { color: #6F6B63; font-size: 14px; line-height: 1.6; margin: 0 0 24px; }
    a { color: #2D7A4F; font-size: 13px; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="box">
    <div class="icon">⛰️</div>
    <h1>Leave no trace.</h1>
    <p>The owner of this list hasn't made it available for download.</p>
    <a href="/">← Back to ZenPak</a>
  </div>
</body>
</html>`);
                return;
            }
        }

        const fullUnits = {
            oz: 'ounce', lb: 'pound', g: 'gram', kg: 'kilogram',
        };
        const itemUnit = library.itemUnit || 'oz';
        // Price, links and images follow the list's share settings, as on the public page. The owner
        // keeps a complete file of their own list.
        const shared = list.publicFields || {};
        const showPrice = Boolean(isOwner || shared.price);
        const showLinks = Boolean(isOwner || shared.links);
        const showImages = Boolean(isOwner || shared.images);
        let out = '';
        if (list.description && list.description.trim()) {
            out += `# List description: ${safeCommentLine(list.description.replace(/\r?\n/g, ' '))}\n`;
        }
        out += 'Item Name,Category,desc,qty,weight,unit,url,price,worn,consumable,brand,image_url\n';

        for (const categoryId of Object.values(list.categoryIds || {})) {
            const category = library.getCategoryById(categoryId);
            if (category) {
                for (const categoryItem of Object.values(category.categoryItems || {})) {
                    if (categoryItem) {
                        const item = library.getItemById(categoryItem.itemId);

                        const itemRow = [item.name];
                        itemRow.push(category.name);
                        itemRow.push(item.description);
                        itemRow.push(`${categoryItem.qty}`);
                        const exportUnit = itemUnit || item.authorUnit;
                        itemRow.push(`${weightUtils.MgToItemWeight(item.weight, exportUnit)}`);
                        itemRow.push(fullUnits[exportUnit]);
                        itemRow.push(showLinks ? item.url : '');
                        itemRow.push(showPrice ? `${item.price}` : '');
                        itemRow.push(categoryItem.worn ? 'Worn' : '');
                        itemRow.push(categoryItem.consumable ? 'Consumable' : '');
                        itemRow.push(item.brand || '');
                        const imageUrl = item.image
                            ? `https://i.imgur.com/${item.image}.jpg`
                            : publicImageUrl(item.imageUrl, config.has('cloudinaryCloudName') ? config.get('cloudinaryCloudName') : '');
                        itemRow.push(showImages ? imageUrl : '');

                        // Text columns and numeric columns (qty, weight, price) are written differently
                        // so that no cell can start a spreadsheet formula.
                        const numericColumns = [3, 4, 7];
                        out += itemRow.map((cell, index) => (numericColumns.includes(index) ? escapeCsvNumber(cell) : escapeCsvText(cell))).join(',');
                        out += '\n';
                    }
                }
            }
        }

        let filename = list.name;
        if (!filename) filename = id;
        filename = filename.replace(/[^a-z0-9-]/gi, '_');

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment;filename=${filename}.csv`);
        res.send(`\uFEFF${out}`);
        // A download the owner allowed for everyone. Counted for the ZenPak figures only.
        if (downloadable) incrementPublicListStat(id, 'csvDownloadCount').catch(() => {});
    });
});

// Official short links for printed material (see server/official-links.js). Registered after every
// page of the site and before the 404, so an alias can never hide a real page.
const siteTopLevelPaths = new Set([
    ...vueRoutes.map((route) => route.path.split('/')[1]).filter(Boolean),
    'api', 'dist', 'brand', 'images', 'css', 'js', 'r', 'e', 'csv', 'p', 'u', 'privacy', 'terms', 'legal', 'pricing',
]);
async function officialListIsServable(externalId) {
    const owner = await getPublishedOwner(externalId);
    if (!owner || owner.banned) return false;
    const live = findLiveList(owner, externalId);
    return Boolean(live) && !live.takenDown && isPublicVisibility(live.visibility);
}
registerOfficialLinks(router, {
    links: config.has('officialLinks') ? config.get('officialLinks') : {},
    reserved: siteTopLevelPaths,
    listIsServable: officialListIsServable,
    warn: (message) => logger.info(message),
});

router.get('*', (req, res) => {
    res.status(404).send(index);
});

function init() {
    fs.readdir(path.join(__dirname, '../templates'), (err, files) => {
        if (err) {
            logger.info('Error loading templates');
            logger.info(err);
        }
        files.filter((file) => (file.substr(0, 2) === 't_' && file.substr(-9) === '.mustache')).forEach((file) => {
            const fileShort = file.substr(0, file.length - 9);
            const data = fs.readFileSync(path.join(__dirname, '../templates/', file));
            templates[fileShort] = data.toString();
        });

        fs.readFile(path.join(__dirname, '../templates/share.mustache'), (err, data) => {
            if (!err) {
                shareTemplate = data.toString();
                shareTemplate = shareTemplate.replace(/\r?\n|\r/g, '');
            } else {
                logger.info('ERROR reading share.mustache');
            }
        });

        fs.readFile(path.join(__dirname, '../templates/embed.mustache'), (err, data) => {
            if (!err) {
                embedTemplate = data.toString();
                embedTemplate = embedTemplate.replace(/\r?\n|\r/g, '');
            } else {
                logger.info('ERROR reading embed.mustache');
            }
        });

        fs.readFile(path.join(__dirname, '../templates/privacy.mustache'), (err, data) => {
            if (!err) {
                privacyTemplate = data.toString();
            } else {
                logger.info('ERROR reading privacy.mustache');
            }
        });

        fs.readFile(path.join(__dirname, '../templates/terms.mustache'), (err, data) => {
            if (!err) {
                termsTemplate = data.toString();
            } else {
                logger.info('ERROR reading terms.mustache');
            }
        });

        fs.readFile(path.join(__dirname, '../templates/legal.mustache'), (err, data) => {
            if (!err) {
                legalTemplate = data.toString();
            } else {
                logger.info('ERROR reading legal.mustache');
            }
        });

        fs.readFile(path.join(__dirname, '../templates/pricing.mustache'), (err, data) => {
            if (!err) {
                pricingTemplate = data.toString().replace('</head>', `${analyticsTag(analyticsConfig())}</head>`);
            } else {
                logger.info('ERROR reading pricing.mustache');
            }
        });

        fs.readFile(path.join(__dirname, '../templates/embed.jmustache'), (err, data) => {
            if (!err) {
                embedJTemplate = data.toString();
            } else {
                logger.info('ERROR reading embed.jmustache');
            }
        });

        // fs.writeFile(filePath, data, function(err) {
        logger.info('views init complete.');
    });
}

const renderItem = function (item, args) {
    let classes = '';
    if (args.classes) classes = args.classes;
    if (item.deleteIfEmpty) classes += ' deleteIfEmpty';

    let unit = args.itemUnit || item.authorUnit;
    if (args.unit) unit = args.unit;

    const displayWeight = weightUtils.MgToItemWeight(item.weight, unit);

    const displayPrice = formatDisplayPrice(item.price || 0, args.currencySymbol);

    const unitSelect = renderUnitSelect(unit, args.unitSelectTemplate, item.weight);

    const starClass = item.star ? `lpStar${item.star}` : '';
    const out = {
        ...item,
        classes,
        unit,
        displayWeight,
        unitSelect,
        showImages: args.showImages,
        showPrices: args.showPrices,
        showLinks: args.showLinks,
        starClass,
        displayPrice,
    };

    return Mustache.render(args.itemTemplate, out);
};

const renderCategory = function (category, anchor, args) {
    let items = '';
    for (const categoryItem of Object.values(category.categoryItems || {})) {
        const item = category.library.getItemById(categoryItem.itemId);
        Object.assign(item, categoryItem);
        const rowClasses = [];
        if (args.classes) rowClasses.push(args.classes);
        if (parseFloat(categoryItem.qty) <= 0) rowClasses.push('lpQtyZero');
        const renderArgs = { ...args };
        renderArgs.classes = rowClasses.join(' ').trim();
        items += renderItem(item, renderArgs);
    }

    category.calculateSubtotal();
    category.subtotalWeightDisplay = weightUtils.MgToWeight(category.subtotalWeight, args.totalUnit);
    category.subtotalPriceDisplay = formatDisplayPrice(category.subtotalPrice || 0, args.currencySymbol);
    const temp = {
        ...category, anchor, items, subtotalUnit: args.totalUnit, showPrices: args.showPrices,
    };

    return Mustache.render(args.categoryTemplate, temp);
};

const renderList = function (list, args) {
    // The owner's display toggles apply only to what this list's share settings allow, as on the
    // public list page and in the API.
    const shared = list.publicFields || {};
    args.showPrices = Boolean(list.library.optionalFields.price && shared.price);
    args.showImages = Boolean(list.library.optionalFields.images && shared.images);
    args.showLinks = Boolean(shared.links);
    const categories = Object.values(list.categoryIds || {})
        .map((categoryId) => list.library.getCategoryById(categoryId))
        .filter(Boolean);
    // Named anchors on /r/ only: the embed goes into another site, where they could clash.
    const anchors = args.namedAnchors
        ? categoryAnchors(categories.map((category) => category.name))
        : categories.map((category) => category.id);
    return categories.map((category, i) => renderCategory(category, anchors[i], args)).join('');
};

var renderLibrary = function (library, args) {
    const renderArgs = { ...args, itemUnit: library.itemUnit, totalUnit: library.totalUnit };
    return renderList(library.getListById(library.defaultListId), renderArgs);
};

init();

module.exports = router;

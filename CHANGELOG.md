# Changelog

All notable changes to ZenPak are documented here, by month. The [commit history](https://github.com/zenpakapp/zenpak/commits/main) has every change, and the [What's new](https://zenpak.app/changelog) page tells it for the people who use the app.

---

## January 2027

### Lists & packing
- **List summary** — on wide screens, categories in two columns with the totals beside them; a category name or its donut slice scrolls to the category
- **Prices in the summary** — the three columns stay when prices are shown, with the total price on its own row
- **Sort by weight** — the "Weight" header of a category sorts it heaviest first, with Undo
- **Drag and drop** — the page scrolls while a row is dragged near an edge
- **Item link** — the product page opens from the link dialog
- **Donut on phones** — a tap names the right slice, and that text links to the category

### Sharing & community
- **Public list summary** — on wide screens, categories in two columns with the totals beside them, with or without prices; a category name or its donut slice goes to the category
- **Category anchors** — each category of a public list has its own address, with a button to copy it
- **Embedded lists** — shown again on other sites, with their own style that no longer leaks into the host page
- **Old share page** — `/r/:id` removed; `/p/:id` is the public page

## December 2026

### Lists & packing
- **Save status** — the header shows whether the list is saved; a failed save is retried, and at once when the connection is back
- **Undo** — a deleted category can be put back in place
- **Weight totals** — read as a cascade: worn, pack weight, consumables, base weight
- **Packing** — a packed list keeps a "Bag ready" mark; ticks stay with their own list when switching
- **Drag and drop** — the row that is dragged is the one that moves, even when an item is in the list twice

### Account & emails
- **Sessions** — an account stays signed in on several devices (10 at most, 30 days each); only a hash of each session token is stored
- **Product news** — unticked consent box at sign-up and in the account settings, recorded with its date and wording version
- **Account emails** — sent in the language of the member
- **Google sign-up** — verifies the email and loads the library; the setup cookies are now `SameSite=Lax` and `Secure` on https

### Pages & community
- **Help page** — public `/help` in four languages, with a link per question; replaces the help dialog
- **What's new page** — public `/changelog` in four languages, with a dot in the account menu until it is read
- **French pages** — pricing, terms, privacy and legal
- **Search engines** — public pages have their own title, description and canonical address; `/sitemap.xml` and `/robots.txt` added
- **Filters** — grouped chips on Discover and on public profiles
- **Loading** — skeletons on slow public pages

### Stack
- **MongoDB driver 7**, patched vulnerable dependencies
- **CI** — unit tests, production build and Chromium flows run on each pull request
- **Cloudinary** — orphaned photos are cleaned up

## November 2026

### Lists & packing
- **Packing mode** — read-only rows that are ticked with a tap, sticky progress bar with the base weight
- **Editor rows** — redrawn icons, keyboard access, undo of a removed row, larger touch targets
- **Phone layout** — item rows, dialogs and dragging reworked for touch
- **Categories** — can be moved with up and down buttons
- **Item names** — suggestions from the gear room

### Sharing & community
- **My card** — `/card` page with a QR code of the public profile
- **QR code and short links** — for a list, in the share dialog
- **Discover** — destination and community filters, open tags for public lists
- **Moderation** — take-downs can be lifted, reports keep the reported text and the decision, new accounts wait before appearing in search
- **Wayfarer insights** — on the Wayfarer page and per list

### App
- **Design** — new background, green palette, SVG icons instead of the sprite, one footer everywhere
- **Dark mode** — covers pricing and legal pages; contrast raised in both themes
- **Accessibility** — skip link, keyboard popovers, reduced motion, 24 to 44px targets

### Removed
- `/api/restore` endpoint

## October 2026

### Lists & sharing
- **Updates for copied lists** — a copy is told when its source has a new version, shows the differences and can apply them, with an undo
- **Templates** — a list can start from a template: bikepacking, light travel, via ferrata, trail running and others
- **Discover search** — runs in the database, by relevance, and covers item descriptions
- **Descriptions** — clickable links, folded when long
- **Import review** — duplicates are matched whatever the name convention, with a choice of merge direction
- **List deletion** — option to delete the items no other list uses

### Account & moderation
- **My data** — download of all account data, erasure of the account and its photos
- **Moderation** — in-app ban, unpublish and offered plans, with a notification to the members concerned
- **Visit statistics** — optional, with Umami

### Security
- Several audit rounds on sessions, sharing, billing, image uploads and link handling
- Sessions end when the password is reset

## August and September 2026

- **Published versions** — a shared list serves its last published version; later edits stay private until they are published
- **Optional items** — quantity 0 keeps an item in the list without counting it, with a toggle in the editor
- **Performance** — faster editor, item library and gear room on large accounts
- **Charts** — category share shown on hover

## July 2026, after the 7th

- **Pricing page** and Stripe customer portal
- **Keyboard shortcuts** — with a dialog that lists them
- **Without an account** — settings available to guests
- **Copy toggle** — an owner chooses whether an unlisted list can be copied
- **Weight units** — one unit per library, with a converter
- **Virtualised item library** — and an animated loading shell for the editor
- **Emails** — sent with Resend
- **Security** — secure cookies, rate limits on sign-in routes, blocked unsafe link protocols

## Until 7 July 2026

### Database & performance
- **Public list projections** — Discover/Community now reads denormalized `public_lists` instead of scanning every user library
- **Public stats collections** — views, copies, gear clicks, promo clicks and unique viewers moved to dedicated public stats/viewer collections
- **Backfill script** — `npm run backfill:public-lists` rebuilds public projections and migrates legacy public stats
- **MongoDB indexes** — added dedicated indexes for public list discovery, stats and viewer dedupe; avoided invalid compound indexes on parallel arrays

### Public lists & sharing
- **Fork attribution** — copied lists keep lightweight source metadata for private and public display
- **Copy privacy** — copied lists stay private by default and do not inherit public sharing options
- **Copy fidelity** — copied lists preserve quantities, including `0`, and adapt item/list units to the destination user
- **Public CSV** — public CSV download respects sharing settings and exports a fuller item payload including brands
- **Hidden prices** — public charts/totals respect the “show prices” sharing option
- **Unavailable list page** — inaccessible public lists use the same compact error template as email verification

### App & UX
- **Public navigation** — profile/list/community links now avoid dead-end loops and expose clearer “open app” navigation
- **Notifications** — notification panel auto-refreshes, uses profile display names with username fallback, and supports deletion
- **Dialogs** — critical item details dialog restored to a stable direct mount after lazy-loading regressions
- **Preload states** — dashboard/community/library loading states now keep app-like spacing instead of unstyled content

### Community
- **Discover tab** — public lists browsable without account, paginated with cursor
- **People tab** — search users by username with visibility filter
- **My Feed tab** — activity feed from followed users (list published, updated, copied)
- **Follow system** — follow/unfollow any public profile, follower/following counts
- **Copy list** — duplicate a public list into your own gear library (rate-limited, client-side dedup)
- **Featured lists** — moderator toggle, dedicated section at top of Discover
- **Report system** — report button on any public list, moderation inbox with resolve/ban/unpublish actions
- **Notifications** — bell icon with unread badge, follow and copy events, per-type preference toggles

### Public profiles
- **Public profile** at `/@username` — display name, bio, trail name, avatar, tier badge, gear philosophy (Wayfarer tier)
- **Public list page** — weight chart (donut), share controls, copy button, downloadable toggle
- **Visibility levels** — private / shareable / discoverable / indexable per profile

### User tiers (Base / Kin / Wayfarer)
- **Kin** — badge on public profile, locked slot shown on own profile
- **Wayfarer** — affiliate links + promo codes with rules per brand/shop/domain, `/guide` dashboard with insights, upsell zones in dashboard
- **Upgrade prompts** — inline and modal variants, redirects for locked routes

### Gear & packing
- **Packing mode** — checkbox per item, progress bar, completion modal, persisted in localStorage
- **Gear Room (Item Library)** — full-viewport table with filters, batch actions (swap, move, tag, delete), comparison panel, orphan filter, star/favorite, merge duplicates, used-in badges
- **Item detail** — image upload via Cloudinary (optimised at 800 px, `q_auto f_auto`), gear scraper, direct edit mode
- **Smart Library** — insights endpoint powering Wayfarer dashboard

### Profile & settings
- **Avatar upload** — Cloudinary (`200×200`, face crop, `q_auto f_auto`), remove button with immediate server persistence
- **Random avatar** — hash-based HSL color + initials for users without a photo (free tier)
- **Public profile settings** — display name, trail name, bio, visibility, search indexing toggle — saved via `PUT /api/profile`, available to all users; avatar/bio/trail name gated behind Kin+
- **Default units** — item weight, list totals, currency symbol

### App & UX
- **Dark mode** — theme toggle in navbar, CSS vars propagated to all surfaces including charts
- **`/about` page** — Ko-fi CTA, interest form, rewritten as canonical founder page
- **Welcome page** — conversion-first redesign, `Create account` dominant, `Sign in` secondary, `Skip account` link
- **CSV** — description field in export/import, protection on download, dedup on import
- **Import from URL** — import a list directly from a LighterPack URL
- **Import from text** — paste gear list as plain text, parsed into items
- **Legal pages** — `/privacy`, `/terms`, `/legal` (LCEN compliance)
- **Billing** — Stripe checkout + customer portal, plan-aware UI, cancel banner, trial awareness

### Internationalisation (i18n Phase 1 + 2)
- **vue-i18n@9** — installed, browser-language auto-detection, localStorage override
- **Language selector** — in account settings, immediate locale switch without reload
- **EN/FR/DE/ES complete** — 500+ keys across all views and components, 100% parity
- **Migrated views** — dashboard, welcome, signin, register, list, share, list-summary, public-list, public-profile, about, community, feed, guide, item detail, gear room, account, upgrade prompts
- **Server-side Mustache** — `resolveLocale()`, `t_totals.mustache`, `embed.mustache`, `server/locales/` folder
- **hreflang meta tags** — `<teleport to="head">` on 3 public routes (`/u/:username`, `/list/:id`, `/community`)
- **Copy polish** — symmetric "Already a member / Not yet a member" kickers, welcome page copy rewritten across 4 locales, shortened button labels for long-form languages

### Stack modernisation
- **Vue 3** — full migration from Vue 2 (Composition API, `setup()`, composables)
- **SCSS design tokens** — global variable system (`$color-*`, `$fontSize-*`, `$radius-*`) via `_globals.scss`, all surfaces migrated
- **Cloudinary** — shared helper for upload and automatic image optimisation
- **`mongojs` removed** — consolidated Mongo access layer, compatible with modern Node
- **`event-bus` / `navigation` services** — store decoupling, removed `window.bus` / `window.router` globals
- **ESM** — native imports on shared utilities
- **Chart.js v4.5.1** — replaced homegrown `pies.js`, interactive hover on all 3 donut surfaces

### Security & infrastructure
- **Auth** — `httpOnly: true, sameSite: 'lax'` on all session cookies
- **Image upload** — endpoint re-authenticated (was accidentally open)
- **ReDoS** — user input escaped before MongoDB `$regex` in discover and users search
- **Moderator config** — usernames stored in gitignored `config/local.json`, not in source
- **MongoDB indexes** — compound indexes on hot community queries
- **pm2 cluster mode** — multi-core utilisation
- **Billing guards** — plan checks on all Wayfarer-tier routes, non-blocking portal error logging
- **Restore endpoint** — `POST /api/restore` idempotent for all plans

---

*Started: June 2026 — Upstream: [lighterpack.com](https://lighterpack.com) open-source fork*

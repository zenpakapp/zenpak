<template>
    <main class="lpPublicList">
        <HreflangLinks :href="canonicalBase + $route.path" />
        <meta v-if="list && !list.allowSearchIndexing" name="robots" content="noindex">

        <public-skeleton v-if="isLoading" />
        <div v-else-if="error" class="lpPublicUnavailable">
            <section class="lpPublicUnavailableCard">
                <div class="lpPublicUnavailableIcon">
                    ×
                </div>
                <h1>{{ unavailableTitle }}</h1>
                <p>{{ unavailableMessage }}</p>
                <router-link :to="$store.state.loggedIn ? '/' : '/welcome'" class="lpPublicUnavailablePrimary">
                    {{ $store.state.loggedIn ? $t('public.openApp') : $t('public.joinZenPak') }}
                </router-link>
                <router-link to="/community" class="lpPublicUnavailableSecondary">
                    {{ $t('public.backToCommunity') }}
                </router-link>
            </section>
            <router-link :to="$store.state.loggedIn ? '/' : '/welcome'" class="lpPublicUnavailableBrand">
                Made with ♥ ZenPak
            </router-link>
        </div>
        <template v-else-if="list">
            <nav class="lpPublicNav">
                <span class="lpPublicNavLeft">
                    <span v-if="sourceProfile" class="lpPublicNavAuthor">
                        <router-link :to="profileTo(username)">{{ $t('public.backToProfile', { username: authorName }) }}</router-link>
                    </span>
                    <router-link v-else-if="backTo === '/community'" to="/community">{{ $t('public.backToCommunity') }}</router-link>
                    <span v-else-if="username" class="lpPublicNavAuthor">
                        <router-link :to="profileTo(username)">{{ $t('public.backToProfile', { username: authorName }) }}</router-link>
                        <span v-if="authorTier === 'guide'" class="lpPublicListBadge">{{ tierLabel('guide') }}</span>
                        <span v-else-if="authorTier === 'trail'" class="lpPublicListBadge">{{ tierLabel('trail') }}</span>
                    </span>
                    <router-link v-else :to="$store.state.loggedIn ? '/' : '/welcome'">{{ $store.state.loggedIn ? $t('public.backToZenPak') : $t('public.joinZenPak') }}</router-link>
                </span>
                <span class="lpPublicNavRight">
                    <router-link v-if="isLoggedIn" to="/" class="lpPublicNavMyLists">
                        {{ $t('public.openApp') }}
                    </router-link>
                    <ThemeToggle v-if="!isLoggedIn" show-label />
                </span>
            </nav>

            <h1 class="lpPublicListTitle">
                {{ list.name }}
            </h1>
            <p v-if="username" class="lpPublicListAuthor">
                <span class="lpInvisible">{{ $t('public.byAuthor') }}</span>
                <PersonAvatar :avatar-url="authorAvatarUrl" :display-name="authorDisplayName" :username="username" />
                <router-link :to="profileTo(username)" class="lpPublicListAuthorLink">
                    {{ authorName }}
                </router-link>
                <span v-if="authorTier === 'guide'" class="lpPublicListBadge">{{ tierLabel('guide') }}</span>
                <span v-else-if="authorTier === 'trail'" class="lpPublicListBadge">{{ tierLabel('trail') }}</span>
            </p>
            <p v-if="forkSource" class="lpPublicForkSource">
                {{ $t('dash.source') }}
                <router-link v-if="forkSource.externalId && !sourceGone" class="lpPublicForkSourceLink" :to="listTo(forkSource.externalId)">
                    {{ forkSource.listName }}
                </router-link>
                <span v-else>{{ forkSource.listName }}</span>
                <span v-if="forkSource.ownerName" class="lpPublicForkSourceOwner">
                    ·
                    <router-link v-if="forkSource.ownerUsername && !sourceGone" class="lpPublicForkSourceLink" :to="profileTo(forkSource.ownerUsername)">
                        {{ forkSource.ownerName }}
                    </router-link>
                    <span v-else>{{ forkSource.ownerName }}</span>
                </span>
                <span v-if="sourceGone" class="lpForkSourceGone">({{ $t('dash.sourceUnavailable') }})</span>
            </p>
            <p v-if="copyCount > 0" class="lpPublicListCopies">
                {{ $t('public.copyCount', { n: copyCount }) }}
            </p>
            <div class="lpPublicListActions">
                <button
                    v-if="isLoggedIn && !isOwnList && isCopyable"
                    class="lpBtn lpCopyListBtn"
                    :disabled="copying"
                    @click="handleCopy"
                >
                    {{ copyLabel }}
                </button>
                <router-link v-else-if="!isLoggedIn && isCopyable" :to="`/welcome?redirect=/p/${list.externalId}`" class="lpCopyListSignIn">
                    {{ $t('public.signInToCopy') }}
                </router-link>
                <p v-if="copyError" class="lpCopyListError">
                    {{ formatCopyError(copyError) }}
                </p>
                <report-button
                    v-if="isLoggedIn && !isOwnList"
                    class="noprint"
                    target-type="list"
                    :target-id="list.externalId"
                />
                <button v-if="isOwnList" class="lpBtn lpPrintBtn noprint" @click="printList">
                    {{ $t('public.printSaveAsPdf') }}
                </button>
                <a v-if="canDownloadCsv" class="lpPublicCsvLink noprint" :href="csvUrl" target="_blank" rel="noopener noreferrer">
                    {{ $t('share.exportToCsv') }}
                </a>
                <select
                    class="lpPublicUnitSelect noprint"
                    :aria-label="$t('public.totalWeightUnit')"
                    :value="totalUnit"
                    @change="setDisplayUnit($event.target.value)"
                >
                    <option value="oz">
                        oz
                    </option>
                    <option value="g">
                        g
                    </option>
                    <option value="kg">
                        kg
                    </option>
                    <option value="lb">
                        lb
                    </option>
                </select>
            </div>
            <list-card-tags :list="list" class="lpPublicListTripTags" show-season-details />
            <p v-if="list.summary || list.description" class="lpPublicListSummary">
                <linkified-text :text="list.summary || list.description" />
            </p>

            <!-- Chart + tableau catégories -->
            <div v-show="chartCategories.length" class="lpPublicChart">
                <div class="lpPublicChartPlot">
                    <canvas ref="chartCanvas" class="lpPublicChartCanvas" width="200" height="200" />
                </div>
                <!-- The roles keep it a table for screen readers once the CSS lays its groups side by side. -->
                <table role="table" class="lpPublicChartTable" :class="{ lpPublicChartTableFolded: !categoriesOpen, lpPublicChartTableSplit: categoryColumns.length > 1 }">
                    <caption class="lpPublicChartCaption">
                        <button
                            type="button"
                            class="lpPublicChartToggle"
                            :aria-expanded="categoriesOpen"
                            :aria-controls="categoryColumns.map((column, index) => `public-chart-categories-${index + 1}`).join(' ')"
                            @click="categoriesOpen = !categoriesOpen"
                        >
                            {{ $t('list.categoriesToggle', { count: chartCategories.length }) }}
                            <icon :name="categoriesOpen ? 'chevron-up' : 'chevron-down'" class="lpIconCompact" />
                        </button>
                    </caption>
                    <tbody v-for="(column, index) in categoryColumns" :id="`public-chart-categories-${index + 1}`" :key="index" role="rowgroup">
                        <tr role="row" class="lpPublicChartHeader">
                            <th role="columnheader" scope="col">{{ $t('public.category') }}</th>
                            <th v-if="publicFields.price" role="columnheader" scope="col" class="lpPublicChartPrice">
                                {{ $t('public.price') }}
                            </th>
                            <th role="columnheader" scope="col">{{ $t('public.weight') }}</th>
                        </tr>
                        <tr v-for="cat in column" :key="cat.id || cat.name" role="row" :class="{ lpPublicChartRowActive: chartCategories[hoveredCategoryIdx] === cat }">
                            <td role="cell">
                                <span class="lpPublicChartSwatch" :style="{ background: cat.color }" />
                                <a class="lpPublicChartLink" :href="`#${cat.anchor}`">{{ cat.name || $t('gearroom.unnamed') }}</a>
                            </td>
                            <td v-if="publicFields.price" role="cell" class="lpPublicChartPrice">
                                {{ currencySymbol }}{{ formatPrice(cat.subtotalPrice) }}
                            </td>
                            <td role="cell"><strong>{{ displayWeight(cat.subtotalWeight) }}</strong> {{ totalUnit }}</td>
                        </tr>
                    </tbody>
                    <tfoot role="rowgroup">
                        <tr role="row">
                            <td role="cell">{{ $t('public.total') }}</td>
                            <td v-if="publicFields.price" role="cell" class="lpPublicChartPrice">
                                {{ currencySymbol }}{{ formatPrice(list.totalPrice) }}
                            </td>
                            <td role="cell"><strong>{{ displayWeight(list.totalWeight) }}</strong> {{ totalUnit }}</td>
                        </tr>
                        <tr v-if="publicFields.price" role="row" class="lpPublicChartPriceRow">
                            <td role="cell">{{ $t('public.price') }}</td>
                            <td role="cell"><strong>{{ currencySymbol }}{{ formatPrice(list.totalPrice) }}</strong></td>
                        </tr>
                        <tr v-if="list.totalWornWeight" role="row">
                            <td role="cell">{{ $t('public.worn') }}</td>
                            <td v-if="publicFields.price" role="cell" class="lpPublicChartPrice" />
                            <td role="cell"><strong>{{ displayWeight(list.totalWornWeight) }}</strong> {{ totalUnit }}</td>
                        </tr>
                        <tr v-if="list.totalWornWeight && list.totalConsumableWeight" role="row" class="lpPublicPackWeight">
                            <td role="cell">{{ $t('public.packWeight') }}</td>
                            <td v-if="publicFields.price" role="cell" class="lpPublicChartPrice" />
                            <td role="cell"><strong>{{ displayWeight(list.totalPackWeight) }}</strong> {{ totalUnit }}</td>
                        </tr>
                        <tr v-if="list.totalConsumableWeight" role="row">
                            <td role="cell">{{ $t('public.consumable') }}</td>
                            <td v-if="publicFields.price" role="cell" class="lpPublicChartPrice">
                                {{ currencySymbol }}{{ formatPrice(list.totalConsumablePrice) }}
                            </td>
                            <td role="cell"><strong>{{ displayWeight(list.totalConsumableWeight) }}</strong> {{ totalUnit }}</td>
                        </tr>
                        <tr v-if="list.totalWornWeight || list.totalConsumableWeight" role="row" class="lpPublicBaseWeight">
                            <td role="cell">{{ $t('public.baseWeight') }}</td>
                            <td v-if="publicFields.price" role="cell" class="lpPublicChartPrice" />
                            <td role="cell"><strong>{{ displayWeight(list.totalBaseWeight) }}</strong> {{ totalUnit }}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            <aside v-if="affiliateDisclosure || creatorCodes.length" class="lpPublicDisclosure">
                <p v-if="affiliateDisclosure">
                    {{ affiliateDisclosure }}
                </p>
                <div v-if="creatorCodes.length" class="lpPublicCreatorCodes">
                    <strong>{{ $t('public.creatorCodes') }}</strong>
                    <ul>
                        <li v-for="cc in creatorCodes" :key="cc.code">
                            <a v-if="cc.url" :href="cc.url" target="_blank" :rel="sponsoredRel"><span v-if="cc.name">{{ cc.name }}: </span><strong>{{ cc.code }}</strong><span v-if="cc.label"> — {{ cc.label }}</span></a>
                            <span v-else><span v-if="cc.name">{{ cc.name }}: </span><strong>{{ cc.code }}</strong><span v-if="cc.label"> — {{ cc.label }}</span></span>
                        </li>
                    </ul>
                </div>
            </aside>

            <p class="lpSrOnly" role="status">
                {{ copiedAnchor ? $t('public.linkCopied') : '' }}
            </p>

            <!-- Items par catégorie -->
            <section class="lpPublicListCategories">
                <div v-for="category in categoriesWithColors" :id="category.anchor" :key="category.id || category.name" class="lpPublicListCategory">
                    <div class="lpPublicListCategoryHeader">
                        <div class="lpPublicListCategoryTitle">
                            <h2>
                                <span class="lpPublicListCategorySwatch" :style="{ background: category.color }" />
                                {{ category.name }}
                            </h2>
                            <button type="button" class="lpPublicListAnchor noprint" :title="copyAnchorLabel(category)" :aria-label="copyAnchorLabel(category)" @click="copyAnchor(category)">
                                <icon :name="copiedAnchor === category.anchor ? 'check' : 'link'" :size="14" />
                            </button>
                        </div>
                        <div class="lpPublicListCategoryTotals">
                            <span v-if="publicFields.price">{{ currencySymbol }}{{ formatPrice(category.subtotalPrice) }}</span>
                            <span><strong>{{ displayWeight(category.subtotalWeight) }}</strong> {{ totalUnit }}</span>
                        </div>
                    </div>
                    <div
                        v-for="item in category.items"
                        :key="item.id || item.name"
                        class="lpPublicListItem"
                        :class="{ 'lpPublicListItemWithPrice': publicFields.price, 'lpPublicListItemOptional': isOptionalItem(item) }"
                    >
                        <img loading="lazy" v-if="publicFields.images && item.imageUrl" class="lpPublicListItemImage" :src="item.imageUrl" :alt="item.name">
                        <div v-else class="lpPublicListItemImagePlaceholder" />
                        <div class="lpPublicListItemBody">
                            <div><a v-if="publicFields.links && item.publicUrl" :href="item.publicUrl" target="_blank" :rel="item.hasAffiliateLink ? sponsoredRel : ugcRel" class="lpPublicListItemName lpPublicListItemNameLink" @click="trackItemClick(item)">{{ item.name }}<svg class="lpPublicListItemLinkIcon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg></a><span v-else class="lpPublicListItemName">{{ item.name }}</span><span v-if="isOptionalItem(item)" class="lpPublicListItemBadge">{{ $t('public.option') }}</span><span v-if="item.brand || item.description" class="lpPublicListItemMeta"> · <span v-if="item.brand">{{ item.brand }}</span><span v-if="item.brand && item.description"> · </span><span v-if="item.description">{{ item.description }}</span></span></div>
                            <div v-if="item.promoCode" class="lpPublicListItemPromo">
                                <span v-if="item.promoLabel" class="lpPublicListItemPromoLabel">{{ item.promoLabel }}</span>
                                <span class="lpPublicListItemPromoCode">{{ item.promoCode }}</span>
                            </div>
                        </div>
                        <span v-if="publicFields.price" class="lpPublicListItemPrice">{{ item.price ? `${currencySymbol}${formatPrice(item.price)}` : '' }}</span>
                        <span class="lpPublicListItemWeight">{{ displayItemWeight(item) }} {{ itemUnit }}<span v-if="item.qty > 1" class="lpPublicListItemQty"> ×{{ item.qty }}</span></span>
                    </div>
                </div>
            </section>
        </template>
        <footer class="lpPublicMadeWith">
            <router-link :to="$store.state.loggedIn ? '/' : '/welcome'">
                Made with ❤️ ZenPak
            </router-link>
        </footer>
    </main>
</template>

<script>
import { useRouter } from 'vue-router';
import { FEEDBACK_MS } from '../services/timings';
import HreflangLinks from '../components/hreflang-links.vue';
import Icon from '../components/icon.vue';
import ListCardTags from '../components/list-card-tags.vue';
import { fetchJson } from '../utils/utils';
import { trackEvent } from '../utils/analytics';
import { tierLabel } from '../services/tier-labels';
import { useTheme } from '../composables/useTheme';
import ThemeToggle from '../components/theme-toggle.vue';
import { useBackNav } from '../composables/useBackNav';
import ReportButton from '../components/report-button.vue';
import PublicSkeleton from '../components/public-skeleton.vue';
import LinkifiedText from '../components/linkified-text.vue';
import PersonAvatar from '../components/person-avatar.vue';
import { UGC_REL, SPONSORED_REL } from '../utils/linkify';

const weightUtils = require('../utils/weight.js');
const colorUtils = require('../utils/color.js');
const breakpoints = require('../utils/breakpoints.js');
const { slugify, categoryAnchors } = require('../utils/category-anchor.js');
const { donutDatasetStyle, donutOptions } = require('../services/donut-settings');

const SPLIT_CATEGORIES_FROM = 6;

let chartModulePromise = null;

async function loadChart() {
    if (!chartModulePromise) {
        chartModulePromise = import(/* webpackChunkName: "vendor-chart" */ 'chart.js')
            .then(({
                Chart, DoughnutController, ArcElement, Tooltip,
            }) => {
                Chart.register(DoughnutController, ArcElement, Tooltip);
                return Chart;
            });
    }
    return chartModulePromise;
}

export default {
    name: 'PublicList',
    components: {
        HreflangLinks, Icon, ListCardTags, ReportButton, LinkifiedText, ThemeToggle, PersonAvatar, PublicSkeleton,
    },
    setup() {
        useTheme();
        const router = useRouter();
        const { backTo } = useBackNav();
        return {
            router, backTo, sponsoredRel: SPONSORED_REL, ugcRel: UGC_REL,
        };
    },
    data() {
        return {
            isLoading: true,
            copiedAnchor: '',
            error: null,
            errorType: null,
            username: null,
            authorDisplayName: '',
            authorAvatarUrl: '',
            list: null,
            totalUnit: 'oz',
            itemUnit: 'oz',
            currencySymbol: '$',
            publicFields: {
                price: false, links: false, images: false, downloadable: false,
            },
            categories: [],
            categoriesOpen: false,
            affiliateDisclosure: null,
            creatorCodes: [],
            authorTier: null,
            forkedFrom: null,
            sourceGone: false,
            copyCount: 0,
            chart: null,
            copying: false,
            copyError: null,
            copySuccess: false,
            hoveredCategoryIdx: null,
            themeObserver: null,
        };
    },
    computed: {
        canonicalBase() {
            return window.location.origin;
        },
        isLoggedIn() {
            return Boolean(this.$store.state.loggedIn);
        },
        authorName() {
            return this.authorDisplayName || this.username;
        },
        sourceProfile() {
            const profile = this.$route.query.profile;
            return typeof profile === 'string' && profile ? profile : null;
        },
        isOwnList() {
            return this.$store.state.loggedIn === this.username;
        },
        isCopyable() {
            const v = this.list?.visibility;
            if (v === 'discoverable' || v === 'indexable') return true;
            if (v === 'shareable') return this.list?.copyable === true;
            return false;
        },
        canDownloadCsv() {
            return this.isOwnList || this.publicFields.downloadable === true;
        },
        copyLabel() {
            if (this.copying) return this.$t('public.copying');
            if (this.copySuccess) return this.$t('public.copied');
            return this.$t('public.copyList');
        },
        unavailableTitle() {
            return this.errorType === 'not-found'
                ? this.$t('public.listUnavailableTitle')
                : this.$t('public.unableToLoadTitle');
        },
        unavailableMessage() {
            return this.errorType === 'not-found'
                ? this.$t('public.listUnavailableMessage')
                : this.$t('public.unableToLoadMessage');
        },
        csvUrl() {
            return this.list && this.list.externalId ? `/csv/${this.list.externalId}` : '';
        },
        forkSource() {
            const forkedFrom = this.forkedFrom;
            if (!forkedFrom || !forkedFrom.listName) return null;
            if (forkedFrom.ownerUsername && forkedFrom.ownerUsername === this.username) return null;
            return forkedFrom;
        },
        chartCategories() {
            return this.categoryViews.chartCategories;
        },
        // Two halves, shown side by side when there is room; a short list stays whole.
        categoryColumns() {
            const { chartCategories } = this;
            if (chartCategories.length < SPLIT_CATEGORIES_FROM) return [chartCategories];
            const half = Math.ceil(chartCategories.length / 2);
            return [chartCategories.slice(0, half), chartCategories.slice(half)];
        },
        categoriesWithColors() {
            return this.categoryViews.categoriesWithColors;
        },
        categoryViews() {
            const anchors = categoryAnchors(this.categories.map((cat) => cat.name));
            const chartCategories = [];
            const categoriesWithColors = this.categories.map((cat, i) => {
                const category = {
                    ...cat,
                    color: colorUtils.rgbToString(colorUtils.getColor(i)),
                    anchor: anchors[i],
                };
                if (category.subtotalWeight > 0) chartCategories.push(category);
                return category;
            });
            return { categoriesWithColors, chartCategories };
        },
    },
    watch: {
        '$route.hash': function onHashChange() {
            this.scrollToAnchor();
        },
        // The page is drawn once the list has arrived, too late for the browser's own jump.
        isLoading() {
            this.$nextTick(this.scrollToAnchor);
        },
        categories() {
            this.$nextTick(() => {
                this.$nextTick(() => {
                    this.$nextTick(this.renderChart);
                });
            });
        },
    },
    mounted() {
        if (this.chartCategories.length) {
            this.$nextTick(this.renderChart);
        }
        this.themeObserver = new MutationObserver(() => this.renderChart());
        this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    },
    beforeUnmount() {
        if (this.themeObserver) this.themeObserver.disconnect();
        if (this.chart && typeof this.chart.destroy === 'function') {
            this.chart.destroy();
        }
    },
    created() {
        fetchJson(`/api/public/list/${this.$route.params.externalId}`)
            .then((payload) => {
                this.username = payload.username;
                this.authorDisplayName = payload.authorDisplayName || payload.username || '';
                this.authorAvatarUrl = payload.authorAvatarUrl || '';
                this.authorTier = payload.authorTier || null;
                this.list = payload.list;
                this.totalUnit = localStorage.getItem('lpGuestUnit') || payload.totalUnit || 'oz';
                this.itemUnit = payload.itemUnit || 'oz';
                this.currencySymbol = payload.currencySymbol || '$';
                this.publicFields = payload.publicFields || {
                    price: false, links: false, images: false, downloadable: false,
                };
                this.categories = payload.categories || [];
                this.affiliateDisclosure = payload.affiliateDisclosure;
                this.creatorCodes = payload.creatorCodes || [];
                this.forkedFrom = payload.forkedFrom || null;
                this.sourceGone = payload.sourceGone === true;
                this.copyCount = Number(payload.copyCount) || 0;
                this.updateDocumentMeta();
                this.track('listView');
            })
            .catch((err) => {
                this.errorType = err && err.status === 404 ? 'not-found' : 'load-error';
                this.error = true;
            })
            .finally(() => {
                this.isLoading = false;
            });
    },
    methods: {
        tierLabel,
        copyAnchorLabel(category) {
            return this.$t('public.copyCategoryLink', { name: category.name || this.$t('gearroom.unnamed') });
        },
        async copyAnchor(category) {
            const url = new URL(window.location.pathname, window.location.origin);
            url.hash = category.anchor;
            try {
                await navigator.clipboard.writeText(url.href);
            } catch (err) {
                // No clipboard access (insecure address): the address bar gets the link instead.
                this.$router.replace({ path: this.$route.path, query: this.$route.query, hash: `#${category.anchor}` });
                return;
            }
            this.copiedAnchor = category.anchor;
            clearTimeout(this.copiedTimer);
            this.copiedTimer = setTimeout(() => { this.copiedAnchor = ''; }, FEEDBACK_MS);
        },
        // Exact anchor first, then the hash read as a name (#Clothing).
        scrollToAnchor() {
            const hash = this.$route.hash.slice(1);
            if (!hash) return;
            const anchors = this.categoriesWithColors.map((category) => category.anchor);
            const anchor = anchors.includes(hash) ? hash : anchors.find((a) => a === slugify(hash));
            if (anchor) document.getElementById(anchor).scrollIntoView();
        },
        setDisplayUnit(unit) {
            this.totalUnit = unit;
            localStorage.setItem('lpGuestUnit', unit);
        },
        routeWithSource(path) {
            return this.$route.query.from === 'community'
                ? { path, query: { from: 'community' } }
                : path;
        },
        listTo(externalId) {
            return this.routeWithSource(`/p/${externalId}`);
        },
        profileTo(username) {
            return this.routeWithSource(`/u/${username}`);
        },
        printList() {
            window.print();
        },
        displayWeight(value) {
            return weightUtils.MgToWeight(value || 0, this.totalUnit);
        },
        displayItemWeight(item) {
            const qty = Number(item.qty);
            const multiplier = qty === 0 ? 1 : (qty || 1);
            return weightUtils.MgToItemWeight((item.weight || 0) * multiplier, this.itemUnit);
        },
        isOptionalItem(item) {
            return Number(item.qty) === 0;
        },
        formatPrice(value) {
            return value ? Number(value).toFixed(2).replace(/\.00$/, '') : '0';
        },
        async renderChart() {
            const canvas = this.$refs.chartCanvas;
            const categories = this.chartCategories;
            if (!canvas || !categories.length) return;
            const labels = [];
            const weights = [];
            const colors = [];
            let total = 0;

            categories.forEach((cat) => {
                labels.push(cat.name);
                weights.push(cat.subtotalWeight);
                colors.push(cat.color);
                total += cat.subtotalWeight;
            });

            if (!total) return;
            const Chart = await loadChart();

            if (this.chart) {
                this.chart.destroy();
                this.chart = null;
            }

            this.chart = new Chart(canvas, {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{
                        data: weights,
                        backgroundColor: colors,
                        ...donutDatasetStyle(),
                    }],
                },
                options: {
                    ...donutOptions(),
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            caretSize: 0,
                            displayColors: false,
                            callbacks: {
                                label: (context) => {
                                    const cat = categories[context.dataIndex];
                                    const percent = Math.round((cat.subtotalWeight / total) * 100);
                                    return `${this.displayWeight(cat.subtotalWeight)} ${this.totalUnit} (${percent}%)`;
                                },
                            },
                        },
                    },
                    // Phones and touch screens: a tap names the slice, it must not scroll the page away.
                    onClick: (event, elements) => {
                        if (!elements.length || window.matchMedia(`(hover: none), (max-width: ${breakpoints.phone}px)`).matches) return;
                        window.location.hash = categories[elements[0].index].anchor;
                    },
                    onHover: (event, elements) => {
                        this.hoveredCategoryIdx = elements.length > 0 ? elements[0].index : null;
                        if (event.native) {
                            event.native.target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
                        }
                    },
                },
            });
        },
        track(type, itemId) {
            if (!this.list || !this.list.externalId) return Promise.resolve();
            return fetchJson('/api/public/insight', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ externalId: this.list.externalId, type, itemId }),
            }).catch(() => {});
        },
        trackItemClick(item) { this.track('gearClick', item.id); },
        async handleCopy() {
            this.copying = true;
            this.copyError = null;
            try {
                if (!this.$store.state.library && this.$store.state.loggedIn) {
                    await this.$store.dispatch('loadRemote');
                }
                const data = await fetchJson(`/api/community/copy-list/${this.$route.params.externalId}`, { method: 'POST' });
                this.$store.commit('importPublicList', data);
                trackEvent('list-copied');
                this.router.push('/');
                this.copySuccess = true;
                setTimeout(() => { this.copySuccess = false; }, FEEDBACK_MS);
            } catch (err) {
                if (err && err.status === 403 && err.message === 'Cannot copy your own list') {
                    this.copyError = 'public.copyOwnList';
                } else if (err && err.status === 404) {
                    this.copyError = 'public.copyListUnavailable';
                } else if (err && err.status === 429) {
                    this.copyError = {
                        key: 'public.copyRateLimited',
                        params: {
                            limit: err.limit || 5,
                            minutes: err.retryAfterMinutes || 60,
                        },
                    };
                } else {
                    this.copyError = 'public.copyListFailed';
                }
            } finally {
                this.copying = false;
            }
        },
        formatCopyError(error) {
            if (!error) return '';
            if (typeof error === 'string') return this.$t(error);
            return this.$t(error.key, error.params || {});
        },
        updateDocumentMeta() {
            if (!this.list) return;
            const title = `${this.list.name || 'Public list'} - ZenPak`;
            const description = this.list.summary || this.list.description || `A gear list on ZenPak by ${this.username || 'a hiker'}.`;
            const url = window.location.href;

            document.title = title;

            const setMeta = (attr, key, value) => {
                let el = document.querySelector(`meta[${attr}="${key}"]`);
                if (!el) {
                    el = document.createElement('meta');
                    el.setAttribute(attr, key);
                    document.head.appendChild(el);
                }
                el.setAttribute('content', value);
            };

            setMeta('property', 'og:type', 'website');
            setMeta('property', 'og:title', title);
            setMeta('property', 'og:description', description);
            setMeta('property', 'og:url', url);
            setMeta('property', 'og:site_name', 'ZenPak');
            setMeta('name', 'twitter:card', 'summary');
            setMeta('name', 'twitter:title', title);
            setMeta('name', 'twitter:description', description);
            setMeta('name', 'description', description);

            let robots = document.querySelector('meta[name="robots"]');
            if (!this.list.allowSearchIndexing) {
                if (!robots) {
                    robots = document.createElement('meta');
                    robots.setAttribute('name', 'robots');
                    document.head.appendChild(robots);
                }
                robots.setAttribute('content', 'noindex');
            } else if (robots) {
                robots.remove();
            }
        },
    },
};
</script>

<style lang="scss">
@import "../css/_public-list";
</style>

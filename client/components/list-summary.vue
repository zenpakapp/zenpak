<template>
    <div class="lpListSummary">
        <div class="lpChartContainer">
            <canvas ref="chartCanvas" class="lpChart" height="260" width="260" />
            <p class="lpChartReadout" aria-live="polite">
                <a v-if="readoutCategory" class="lpChartReadoutLink" :href="`#${readoutCategory.id}`" @click.prevent="goToCategory(readoutCategory.id)">{{ readoutCategory.name || $t('misc.categoryName') }} · {{ displayWeight(readoutCategory.subtotalWeight, displayUnit) }} {{ displayUnit }}</a>
            </p>
        </div>
        <div ref="totals" class="lpTotalsContainer" :class="{ lpTotalsThree: categoryColumns.length > 1 }">
            <button type="button" class="lpCategoriesToggle" :aria-expanded="categoriesOpen ? 'true' : 'false'" @click="categoriesOpen = !categoriesOpen">
                {{ $t('list.categoriesToggle', { count: categories.length }) }}
            </button>
            <div class="lpTotals lpTable lpDataTable" :class="{ lpCategoriesFolded: !categoriesOpen }">
                <div class="lpTotalsCategories">
                    <ul v-for="(column, index) in categoryColumns" :key="index" class="lpTotalsGroup">
                        <li class="lpRow lpHeader">
                            <span class="lpCell">&nbsp;</span>
                            <span class="lpCell">
                                {{ $t('public.category') }}
                            </span>
                            <span v-if="library.optionalFields['price']" class="lpCell lpNumber lpTotalsPrice">
                                {{ $t('public.price') }}
                            </span>
                            <span class="lpCell lpNumber">
                                {{ $t('public.weight') }}
                            </span>
                            <span class="lpCell" />
                        </li>
                        <li v-for="category in column" :key="category.id" :class="{'hover': hoveredCategoryId === category.id, 'lpTotalCategory lpRow': true}">
                            <span class="lpCell lpLegendCell">
                                <colorPicker v-if="category.displayColor && category.subtotalWeight > 0" :color="colorToHex(category.displayColor)" @colorChange="updateColor(category, $event)" />
                            </span>
                            <span class="lpCell">
                                <a class="lpCategoryLink" :href="`#${category.id}`" @click.prevent="goToCategory(category.id)">{{ category.name || $t('misc.categoryName') }}</a>
                            </span>
                            <span v-if="library.optionalFields['price']" class="lpCell lpNumber lpTotalsPrice">
                                {{ displayPrice(category.subtotalPrice, library.currencySymbol) }}
                            </span>
                            <span class="lpCell lpNumber">
                                <span class="lpDisplaySubtotal" :mg="category.subtotalWeight">{{ displayWeight(category.subtotalWeight, displayUnit) }}</span>
                            </span>
                            <span class="lpCell lpSummaryWeightUnit">{{ displayUnit }}</span>
                        </li>
                    </ul>
                </div>
                <ul class="lpTotalsGroup lpTotalsWeights">
                    <li class="lpRow lpFooter lpTotal">
                        <span class="lpCell" />
                        <span class="lpCell lpSubtotal" :title="list.totalQty + ' ' + $t('public.items')">
                            {{ $t('public.total') }}
                        </span>
                        <span v-if="library.optionalFields['price']" class="lpCell lpNumber lpSubtotal lpTotalsPrice" :title="list.totalQty + ' ' + $t('public.items')">
                            {{ displayPrice(list.totalPrice, library.currencySymbol) }}
                        </span>
                        <span class="lpCell lpNumber lpSubtotal">
                            <span class="lpTotalValue" :title="list.totalQty + ' ' + $t('public.items')">
                                {{ displayWeight(list.totalWeight, displayUnit) }}
                            </span>
                        </span>
                        <span class="lpCell lpSubtotal lpSummaryWeightUnit">{{ displayUnit }}</span>
                    </li>
                    <li v-if="library.optionalFields['price']" class="lpRow lpFooter lpTotalsPriceRow">
                        <span class="lpCell" />
                        <span class="lpCell lpSubtotal">
                            {{ $t('public.price') }}
                        </span>
                        <span class="lpCell lpNumber lpSubtotal">
                            {{ displayPrice(list.totalPrice, library.currencySymbol) }}
                        </span>
                        <span class="lpCell" />
                    </li>
                    <li v-if="list.totalWornWeight" data-weight-type="worn" class="lpRow lpFooter lpBreakdown lpWornWeight">
                        <span class="lpCell" />
                        <span class="lpCell lpSubtotal">
                            {{ $t('public.worn') }}
                        </span>
                        <span v-if="library.optionalFields['price']" class="lpCell lpNumber lpTotalsPrice" />
                        <span class="lpCell lpNumber lpSubtotal">
                            <span class="lpDisplaySubtotal" :mg="list.totalWornWeight">{{ displayWeight(list.totalWornWeight, displayUnit) }}</span>
                        </span>
                        <span class="lpCell lpSubtotal lpSummaryWeightUnit">{{ displayUnit }}</span>
                    </li>
                    <li v-if="list.totalWornWeight && list.totalConsumableWeight" data-weight-type="pack" class="lpRow lpFooter lpBreakdown lpPackWeight">
                        <span class="lpCell" />
                        <span class="lpCell lpSubtotal">
                            {{ $t('public.packWeight') }}
                        </span>
                        <span v-if="library.optionalFields['price']" class="lpCell lpNumber lpTotalsPrice" />
                        <span class="lpCell lpNumber lpSubtotal">
                            <span class="lpDisplaySubtotal" :mg="list.totalPackWeight">{{ displayWeight(list.totalPackWeight, displayUnit) }}</span>
                        </span>
                        <span class="lpCell lpSubtotal lpSummaryWeightUnit">{{ displayUnit }}</span>
                    </li>
                    <li v-if="list.totalConsumableWeight" data-weight-type="consumable" class="lpRow lpFooter lpBreakdown lpConsumableWeight">
                        <span class="lpCell" />
                        <span class="lpCell lpSubtotal">
                            {{ $t('public.consumable') }}
                        </span>
                        <span v-if="library.optionalFields['price']" class="lpCell lpNumber lpSubtotal lpTotalsPrice">
                            {{ displayPrice(list.totalConsumablePrice, library.currencySymbol) }}
                        </span>
                        <span class="lpCell lpNumber lpSubtotal">
                            <span class="lpDisplaySubtotal" :mg="list.totalConsumableWeight">{{ displayWeight(list.totalConsumableWeight, displayUnit) }}</span>
                        </span>
                        <span class="lpCell lpSubtotal lpSummaryWeightUnit">{{ displayUnit }}</span>
                    </li>
                    <li v-if="list.totalWornWeight || list.totalConsumableWeight" data-weight-type="base" class="lpRow lpFooter lpBreakdown lpBaseWeight">
                        <span class="lpCell" />
                        <span class="lpCell lpSubtotal">
                            {{ $t('public.baseWeight') }}
                        </span>
                        <span v-if="library.optionalFields['price']" class="lpCell lpNumber lpTotalsPrice" />
                        <span class="lpCell lpNumber lpSubtotal">
                            <span class="lpDisplaySubtotal" :mg="list.totalBaseWeight">
                                {{ displayWeight(list.totalBaseWeight, displayUnit) }}
                            </span>
                        </span>
                        <span class="lpCell lpSubtotal lpSummaryWeightUnit">{{ displayUnit }}</span>
                    </li>
                </ul>
            </div>
            <div v-if="$slots.default" class="lpTotalsActions">
                <slot />
            </div>
        </div>
    </div>
</template>

<script>
import { SUMMARY_IDLE_MS, TOTALS_GROWTH_MS } from '../services/timings';
import { markRaw } from 'vue';
import colorPicker from './colorpicker.vue';
import { prefersReducedMotion, scrollBehavior } from '../utils/motion';
import renderListChart from '../services/list-chart';
import { useUtils } from '../composables/useUtils';

const colorUtils = require('../utils/color.js');

const { displayWeight, displayPrice } = useUtils();

const SPLIT_CATEGORIES_FROM = 6;
const CATEGORY_SCROLL_GAP = 16;

function scheduleIdle(callback) {
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(callback, { timeout: SUMMARY_IDLE_MS });
        return;
    }
    setTimeout(callback, 0);
}

export default {
    name: 'ListSummary',
    components: {
        colorPicker,
    },
    props: {
        list: { type: Object, required: true },
    },
    data() {
        return {
            chart: null,
            hoveredCategoryId: null,
            readoutCategoryId: null,
            chartFrame: null,
            chartScheduled: false,
            themeObserver: null,
            categoriesOpen: false,
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        // Phones: the canvas tooltip is too small to read, so the touched slice is named here instead.
        readoutCategory() {
            return this.categories.find((c) => c.id === this.readoutCategoryId);
        },
        categories() {
            return this.list.categoryIds
                .map((id) => this.library.getCategoryById(id))
                .filter(Boolean);
        },
        // Two halves, shown side by side when there is room; a short list stays whole.
        categoryColumns() {
            const { categories } = this;
            if (categories.length < SPLIT_CATEGORIES_FROM) return [categories];
            const half = Math.ceil(categories.length / 2);
            return [categories.slice(0, half), categories.slice(half)];
        },
        // Everything the donut draws, read from the model: its slices (one per category, with their weights
        // and colours). When any of it changes, the donut is drawn again. The list totals alone cannot say:
        // moving an item to another category changes the slices and leaves every total as it was.
        chartShape() {
            return JSON.stringify(this.categories.map((category) => [
                category.id, category.name, category.color,
                category.subtotalWeight, category.subtotalWornWeight, category.subtotalConsumableWeight, category.subtotalBaseWeight,
            ]));
        },
        displayUnit() {
            return this.library.totalUnit;
        },
        // Consumable, worn and base weight rows show up only once an item is marked, so the table grows.
        breakdownRows() {
            const { totalWornWeight, totalConsumableWeight } = this.list;
            return (totalConsumableWeight ? 1 : 0) + (totalWornWeight ? 1 : 0) + (totalWornWeight || totalConsumableWeight ? 1 : 0);
        },
    },
    watch: {
        // flush 'pre' runs before the rows are added or removed, so the old height can still be read.
        breakdownRows: { handler: 'animateTotalsHeight', flush: 'pre' },
        '$store.state.library.defaultListId': 'scheduleChartUpdate',
        'list.totalWeight': 'scheduleChartUpdate',
        'list.categoryIds': 'scheduleChartUpdate',
        chartShape: 'scheduleChartUpdate',
        // The tooltip percentages are shares of the base weight. Marking an item worn or consumable
        // changes them without changing the total weight.
        'list.totalBaseWeight': 'scheduleChartUpdate',
        'list.totalWornWeight': 'scheduleChartUpdate',
        'list.totalConsumableWeight': 'scheduleChartUpdate',
        displayUnit: 'scheduleChartUpdate',
    },
    mounted() {
        this.scheduleChartUpdate();
        this.themeObserver = new MutationObserver(() => this.scheduleChartUpdate());
        this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    },
    beforeUnmount() {
        if (this.chartFrame) cancelAnimationFrame(this.chartFrame);
        if (this.themeObserver) this.themeObserver.disconnect();
        if (this.chart && typeof this.chart.destroy === 'function') {
            this.chart.destroy();
            this.chart = null;
        }
    },
    methods: {
        displayWeight,
        displayPrice,
        // Rows of a table cannot animate their own height, so the container takes the change instead:
        // it holds the old height, then eases to the new one instead of pushing everything below.
        async animateTotalsHeight() {
            const el = this.$refs.totals;
            if (!el || prefersReducedMotion()) return;
            const from = el.offsetHeight;
            await this.$nextTick();
            const to = el.offsetHeight;
            if (!from || from === to) return;
            el.style.overflow = 'hidden';
            el.style.height = `${from}px`;
            el.getBoundingClientRect();
            el.style.transition = `height ${TOTALS_GROWTH_MS}ms ease`;
            el.style.height = `${to}px`;
            const done = () => {
                el.removeEventListener('transitionend', done);
                el.style.cssText = '';
            };
            el.addEventListener('transitionend', done);
        },
        scheduleChartUpdate() {
            if (this.chartScheduled) return;
            this.chartScheduled = true;
            this.chartFrame = requestAnimationFrame(() => {
                this.chartFrame = null;
                scheduleIdle(() => {
                    this.chartScheduled = false;
                    this.updateChart();
                });
            });
        },
        async updateChart() {
            if (!this.library || typeof this.library.renderChart !== 'function') return;
            const chartData = this.library.renderChart();

            if (!chartData) {
                // No weight to draw (empty list, or switched to one): drop the previous list's donut.
                if (this.chart && typeof this.chart.destroy === 'function') {
                    this.chart.destroy();
                    this.chart = null;
                }
                const canvas = this.$refs.chartCanvas;
                const context = canvas && canvas.getContext('2d');
                if (context) context.clearRect(0, 0, canvas.width, canvas.height);
            }

            if (chartData) {
                this.chart = markRaw(await renderListChart({
                    chart: this.chart,
                    canvas: this.$refs.chartCanvas,
                    processedData: chartData,
                    hoverCallback: this.chartHover,
                    clickCallback: (category) => this.goToCategory(category.id),
                    unit: this.displayUnit,
                }));
            }
            // What the tooltips show, as text: each slice's share of the base weight. The chart is
            // drawn on a canvas, so a test cannot read it otherwise.
            const canvas = this.$refs.chartCanvas;
            if (canvas) {
                const slices = (this.chart && this.chart.lpCategories) || [];
                canvas.dataset.shares = chartData ? slices.map((c) => Math.round((c.basePercent || 0) * 100)).join(',') : '';
            }
            return chartData;
        },
        chartHover(chartItem) {
            if (chartItem && chartItem.id) {
                this.hoveredCategoryId = chartItem.id;
                // Kept when the finger leaves the donut, or the link would vanish under the tap.
                this.readoutCategoryId = chartItem.id;
            } else {
                this.hoveredCategoryId = null;
            }
        },
        // Categories off the screen are not laid out (content-visibility) and count for a guessed height,
        // so a scroll to one of them would miss. Shown for one frame, the browser remembers their real one.
        async measureCategories() {
            const categories = document.querySelectorAll('.lpCategory');
            categories.forEach((el) => { el.style.contentVisibility = 'visible'; });
            await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
            categories.forEach((el) => { el.style.contentVisibility = ''; });
        },
        // The focus follows, so the keyboard goes on from the category and not from the summary.
        async goToCategory(id) {
            const target = document.querySelector(`.lpCategory[data-category-id="${id}"]`);
            if (!target) return;
            await this.measureCategories();
            target.tabIndex = -1;
            target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
            target.focus({ preventScroll: true });
            // The header sticks to the top of the screen: stop just below it.
            const header = document.getElementById('header');
            target.style.scrollMarginTop = `${(header ? header.offsetHeight : 0) + CATEGORY_SCROLL_GAP}px`;
            target.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
        },
        updateColor(category, color) {
            category.color = colorUtils.hexToRgb(color);
            category.displayColor = colorUtils.rgbToString(colorUtils.hexToRgb(color));
            this.$store.commit('updateCategoryColor', category);
            this.updateChart();
        },
        colorToHex(color) {
            return colorUtils.rgbToHex(colorUtils.stringToRgb(color));
        },
    },
};

</script>

<style lang="scss">
@import "../css/_globals";

.lpLegend {
    &:hover {
        border-color: $color-text-muted;
        cursor: pointer;
    }
}

.lpChart {
    aspect-ratio: 1;
    height: auto !important;
    max-width: 100%;
}

.lpTotals {
    .lpSummaryWeightUnit {
        text-align: left;
        white-space: nowrap;
    }

    .lpDisplaySubtotal,
    .lpTotalValue {
        padding-right: 0;
    }

    // Total opens its own group, but in the single table it still follows the categories.
    .lpRow.lpTotal > .lpCell {
        border-top: 1px solid $color-border;
    }
}

// The padding makes a finger-sized target, the margin gives its height back to the page.
.lpChartReadoutLink {
    color: $color-accent-text;
    display: inline-block;
    margin: (-$space-12) 0;
    padding: $space-12 $space-8;
}

.lpCategoryLink {
    color: inherit;
    text-decoration: none;

    &:hover,
    &:focus-visible {
        text-decoration: underline;
    }
}

// The total price gets its own row only where the price column has no room.
.lpTotalsPriceRow {
    display: none;
}

// Every group feeds the rows of one table, so the columns line up when stacked. The second half of
// the categories then follows the first: no second header, and the usual line between two rows.
.lpTotalsCategories,
.lpTotalsGroup {
    display: contents;
}

.lpTotalsGroup + .lpTotalsGroup {
    .lpHeader {
        display: none;
    }

    .lpHeader + .lpRow > .lpCell {
        border-top: 1px dotted $color-border;
    }
}

// Categories in two columns, then the totals: about 1040px with the donut. A price column in each
// would not fit, so the total price moves to a row and the prices per category stay in the list.
@mixin lpTotalsThreeColumns() {
    .lpTotalsThree {
        flex: 1;
        grid-template-columns: auto auto auto;
        justify-content: space-between;

        .lpTotalsPrice {
            display: none;
        }

        .lpTotalsPriceRow {
            display: table-row;
        }

        .lpRow:not(.lpBaseWeight) > .lpCell {
            padding-bottom: $space-4;
            padding-top: $space-4;
        }

        .lpTotalsCategories {
            display: contents;
        }

        .lpTotalsGroup {
            display: table;
            grid-row: 1 / span 2;
            margin: 0;
            padding: 0;
        }

        .lpTotalsGroup + .lpTotalsGroup {
            .lpHeader {
                display: table-row;
            }

            .lpHeader + .lpRow > .lpCell {
                border-top: none;
            }
        }

        .lpTotalsWeights {
            grid-row: 1;
        }

        .lpTotalsWeights,
        .lpTotalsActions {
            grid-column: 3;
        }
    }
}

// Wide screens: the categories on the left, the totals and the pack button on the right.
// Editor only: the share and embed pages load this CSS too, with a single list of totals.
@media (min-width: $bp-wide) {
    .lpEditorSummary .lpChartContainer {
        flex-shrink: 0;
    }

    .lpEditorSummary .lpTotalsContainer {
        align-items: start;
        column-gap: $space-32;
        display: grid;
        grid-template-rows: auto 1fr;

        .lpTotals {
            display: contents;
        }

        .lpTotalsCategories {
            display: table;
            grid-row: 1 / span 2;
        }

        .lpTotalsWeights {
            display: table;
            margin: 0;
            padding: 0;
        }

        .lpTotalsWeights,
        .lpTotalsActions {
            grid-column: 2;
        }

        .lpRow.lpTotal > .lpCell {
            border-top: none;
        }
    }

    #main:not(.lpHasSidebar) .lpEditorSummary {
        @include lpTotalsThreeColumns();
    }
}

// The open sidebar takes 320px and the editor's padding 40px, so three columns fit from here.
@media (min-width: $bp-wide-sidebar) {
    #main.lpHasSidebar .lpEditorSummary {
        @include lpTotalsThreeColumns();
    }
}

// Desktop reads the canvas tooltip; the readout is for phones only.
.lpChartReadout {
    display: none;
}

// The toggle only exists on phones, where nine category rows would push the list off the screen.
.lpCategoriesToggle {
    display: none;
}

@media (max-width: $bp-phone) {
    .lpChartReadout {
        display: block;
        font-size: $fontSize-sm;
        margin: $space-4 0 0;
        min-height: 1.4em;
        text-align: center;
    }

    .lpCategoriesToggle {
        background: transparent;
        border: 0;
        color: $color-accent-text;
        cursor: pointer;
        display: block;
        font-size: $fontSize-sm;
        font-weight: $fontWeight-bold;
        margin: 0 auto $space-8;
        padding: $space-8 $space-12;

        &::after {
            content: " ▾";
        }

        &[aria-expanded="true"]::after {
            content: " ▴";
        }
    }

    .lpCategoriesFolded {
        .lpHeader,
        .lpTotalCategory {
            display: none;
        }
    }
}
</style>

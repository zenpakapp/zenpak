<template>
    <div id="lpListBody" class="lpListBody" :class="{ lpHidePacked: isPackingMode && hidePacked }" tabindex="-1">
        <!-- Packing mode bar -->
        <div v-if="isPackingMode" class="lpPackingBar">
            <span class="lpPackingProgress">{{ $t('list.itemsPacked', { packed: packingProgress.packed, total: packingProgress.total }) }}</span>
            <span v-if="!isListNew" class="lpPackingBase">{{ $t('list.packBaseWeight', { weight: packBaseWeight }) }}</span>
            <div class="lpPackingProgressTrack">
                <div class="lpPackingProgressFill" :style="{ width: packingProgressPct + '%' }" />
            </div>
            <button type="button" class="lpPackBtn lpHidePackedBtn" :aria-pressed="hidePacked" @click="hidePacked = !hidePacked">
                {{ hidePacked ? $t('list.showPacked') : $t('list.hidePacked') }}
            </button>
            <button class="lpPackBtn lpPackBtnExit" @click="exitPackingMode">
                {{ $t('list.exitPacking') }}
            </button>
        </div>

        <!-- Completion modal -->
        <div v-if="showCompletionModal" class="lpPackModal" @click.self="exitPackingMode">
            <div class="lpPackModalInner">
                <svg class="lpPackModalCheck" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
                    <circle cx="28" cy="28" r="28" />
                    <path d="M17 29l8 8 15-17" pathLength="1" />
                </svg>
                <p class="lpPackModalPhrase">
                    {{ completionPhrase }}
                </p>
                <p class="lpPackModalWeight">
                    {{ $t('list.packTotal', { weight: packTotalWeight }) }}
                </p>
                <div class="lpPackModalActions">
                    <button class="lpPackModalBtn lpPackModalBtnReview" @click="showCompletionModal = false">
                        {{ $t('list.packReview') }}
                    </button>
                    <button class="lpPackModalBtn lpPackModalBtnClose" @click="exitPackingMode">
                        {{ $t('list.backToList') }}
                    </button>
                </div>
            </div>
        </div>

        <div v-if="isListNew" id="getStarted">
            <h2>
                <zenpak-brand-asset class="lpGetStartedBrandIcon" variant="app" alt="" :decorative="true" />
                {{ getStartedTitle }}
            </h2>
            <p>{{ categories.length ? $t('list.getStartedText') : $t('list.getStartedTextEmpty') }}</p>
            <p class="lpGetStartedCommunity">
                {{ $t('list.communityHint') }}
                <router-link to="/community" class="lpHref">
                    {{ $t('list.communityHintCta') }}
                </router-link>
            </p>
        </div>
        <list-summary v-if="!isListNew && !isPackingMode" class="lpEditorSummary" :list="list">
            <p v-if="savedPacking.ready" class="lpPackStatus">
                <icon name="check" />
                {{ $t('list.packReady') }}
            </p>
            <button v-if="!isPackingMode" type="button" class="lpPackBtn" @click="enterPackingMode">
                <icon name="backpack" filled />
                {{ packButtonLabel }}
            </button>
            <button v-if="savedPacking.ready" type="button" class="lpAddListDescription lpPackReset" @click="reset(list.id)">
                {{ $t('list.reset') }}
            </button>
            <button v-if="!library.optionalFields['listDescription']" type="button" class="lpAddListDescription" @click="addListDescription">
                + {{ $t('list.addListDescription') }}
            </button>
        </list-summary>

        <div style="clear: both;" />

        <details v-if="library.optionalFields['listDescription']" id="listDescriptionContainer">
            <summary class="lpListDescriptionSummary">
                <h3>{{ $t('list.listDescription') }}</h3>
                <span v-if="list.description" class="lpListDescriptionPreview">{{ list.description }}</span>
            </summary>
            <p>{{ $t('list.descriptionHelp') }}</p>
            <textarea id="listDescription" v-model="list.description" :maxlength="descriptionMaxLength" @input="updateListDescription" />
        </details>

        <TransitionGroup ref="categories" :name="isSwitchingList ? '' : 'lp-list'" tag="ul" class="lpCategories" :class="{ lpListSwitching: isSwitchingList }">
            <category
                v-for="category in categories"
                :key="category.id"
                :category="category"
                :is-packing-mode="isPackingMode"
                :packed-item-ids="packedItemIds"
                @toggle-pack="onTogglePack"
            />
        </TransitionGroup>

        <hr>

        <a v-if="!isPackingMode" class="lpAdd addCategory" role="button" tabindex="0" @click="newCategory" @keydown.enter="newCategory" @keydown.space.prevent="newCategory"><i class="lpGlyph"><icon name="plus" :size="14" /></i>{{ $t('list.addCategory') }}</a>

        <div v-if="showGuestHint && !isPackingMode" class="lpCommunityHint">
            <span>{{ $t('list.guestHint') }}</span>
            <router-link to="/register" class="lpCommunityHintCta">
                {{ $t('list.guestHintCta') }}
            </router-link>
            <button class="lpCommunityHintDismiss" @click="dismissGuestHint">
                ✕
            </button>
        </div>

        <div v-if="showCommunityHint && !isPackingMode" class="lpCommunityHint">
            <span>{{ $t('list.communityHint') }}</span>
            <router-link to="/community" class="lpCommunityHintCta" @click="dismissCommunityHint">
                {{ $t('list.communityHintCta') }}
            </router-link>
            <button class="lpCommunityHintDismiss" @click="dismissCommunityHint">
                ✕
            </button>
        </div>
    </div>
</template>

<script>
import { IDLE_TIMEOUT_MS } from '../services/timings';
import category from './category.vue';
import Icon from './icon.vue';
import listSummary from './list-summary.vue';
import ZenpakBrandAsset from './zenpak-brand-asset.vue';
import { getElementIndex } from '../utils/utils';
import { MAX_DESCRIPTION_LENGTH } from '../utils/linkify';
import { createDragDrop, getDatasetInt, queryContainers } from '../services/drag-drop';
import { usePackingMode } from '../composables/usePackingMode';
import { registerShortcut, unregisterShortcut } from '../services/shortcuts';
import phrasesEn from '../data/packing-phrases.en';
import phrasesFr from '../data/packing-phrases.fr';
import phrasesDe from '../data/packing-phrases.de';
import phrasesEs from '../data/packing-phrases.es';
import { normalizeLocale } from '../../shared/locales';
import weightUtils from '../utils/weight';

// Completion phrases per language. A language without its own list uses the English one.
const PACKING_PHRASES = {
    en: phrasesEn, fr: phrasesFr, de: phrasesDe, es: phrasesEs,
};

export default {
    name: 'List',
    components: {
        Icon,
        listSummary,
        category,
        ZenpakBrandAsset,
    },
    setup() {
        const {
            isPackingMode, packedItemIds, readPacked, activate, deactivate, toggleItem, reset,
        } = usePackingMode();
        return {
            isPackingMode, packedItemIds, readPacked, activate, deactivate, toggleItem, reset,
        };
    },
    data() {
        return {
            itemDrake: null,
            categoryDrake: null,
            itemDragId: null,
            categoryDragStartIndex: null,
            itemReorderFrame: null,
            itemReorderIdle: null,
            itemReorderToken: 0,
            categoryReorderFrame: null,
            categoryReorderIdle: null,
            categoryReorderToken: 0,
            isSwitchingList: false,
            showCompletionModal: false,
            hidePacked: false,
            completionPhrase: '',
            communityHintDismissed: !!localStorage.getItem('lpCommunityHintDismissed'),
            guestHintDismissed: !!localStorage.getItem('lpGuestHintDismissed'),
            descriptionMaxLength: MAX_DESCRIPTION_LENGTH,
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        list() {
            return this.$store.getters.activeList;
        },
        categories() {
            return this.list.categoryIds.map((id) => this.library.getCategoryById(id)).filter(Boolean);
        },
        isLocalSaving() {
            return this.$store.state.saveType === 'local';
        },
        isSignedIn() {
            return this.$store.state.loggedIn;
        },
        showCommunityHint() {
            return this.isSignedIn && !this.isListNew && !this.communityHintDismissed;
        },
        showGuestHint() {
            return this.isLocalSaving && !this.isListNew && !this.guestHintDismissed;
        },
        getStartedName() {
            const displayName = this.library.publicProfile && this.library.publicProfile.displayName;
            return displayName || this.$store.state.loggedIn || '';
        },
        getStartedTitle() {
            if (this.getStartedName) return this.$t('list.getStartedTitleNamed', { name: this.getStartedName });
            return this.$t('list.getStartedTitle');
        },
        categoryItemStats() {
            const itemIds = [];
            let hasItems = false;
            let hasContent = false;

            this.categories.forEach((category) => {
                category.categoryItems.forEach((categoryItem) => {
                    hasItems = true;
                    // Optional items (qty 0) are not counted, so they are not packed either.
                    if (parseFloat(categoryItem.qty) > 0) itemIds.push(categoryItem.itemId);
                    const item = this.library.getItemById(categoryItem.itemId);
                    if (item && (item.name || item.weight > 0)) hasContent = true;
                });
            });

            return { hasItems, hasContent, itemIds };
        },
        isListNew() {
            // A blank list holds one unnamed, weightless item: it still counts as a new list.
            return this.list.totalWeight === 0 && !this.categoryItemStats.hasContent;
        },
        allItemIds() {
            // An item placed in two categories is one item to pack.
            return [...new Set(this.categoryItemStats.itemIds)];
        },
        packingProgress() {
            return {
                packed: this.packedItemIds ? this.packedItemIds.size : 0,
                total: this.allItemIds.length,
            };
        },
        // What the list shows once packing mode is closed: started, or ready to go.
        savedPacking() {
            // Storage is not reactive: packedItemIds, replaced on every check and reset, triggers the read.
            const packed = this.packedItemIds && this.readPacked(this.list.id, this.allItemIds).size;
            return { packed, ready: packed > 0 && packed === this.allItemIds.length };
        },
        packButtonLabel() {
            if (this.savedPacking.ready) return this.$t('list.packReview');
            return this.$t(this.savedPacking.packed ? 'list.packResume' : 'list.packThis');
        },
        packingProgressPct() {
            const { packed, total } = this.packingProgress;
            return total > 0 ? Math.round((packed / total) * 100) : 0;
        },
        packBaseWeight() {
            const unit = this.library.totalUnit || 'oz';
            const val = weightUtils.MgToWeight(this.list.totalBaseWeight || 0, unit);
            return `${val} ${unit}`;
        },
        packTotalWeight() {
            const unit = this.library.totalUnit || 'oz';
            const mg = this.list.totalWeight || 0;
            const val = weightUtils.MgToWeight(mg, unit);
            return `${val} ${unit}`;
        },
    },
    watch: {
        'list.id': function (id, oldId) {
            if (!oldId || id === oldId) return;
            // Each list has its own packed items: load those of the list now shown.
            if (this.isPackingMode) this.enterPackingMode();
            this.isSwitchingList = true;
            requestAnimationFrame(() => {
                this.isSwitchingList = false;
            });
        },
        categories() {
            this.scheduleItemReorder();
        },
    },
    mounted() {
        this.scheduleCategoryReorder();
        this.scheduleItemReorder();
        registerShortcut('n', this.$t('shortcuts.newItem'), this.focusAddItem);
    },
    beforeUnmount() {
        unregisterShortcut('n');
        if (this.itemReorderFrame) cancelAnimationFrame(this.itemReorderFrame);
        if (this.categoryReorderFrame) cancelAnimationFrame(this.categoryReorderFrame);
        this.cancelIdle(this.itemReorderIdle);
        this.cancelIdle(this.categoryReorderIdle);
        if (this.itemDrake) {
            this.itemDrake.destroy();
            this.itemDrake = null;
        }
        if (this.categoryDrake) {
            this.categoryDrake.destroy();
            this.categoryDrake = null;
        }
    },
    methods: {
        focusAddItem() {
            const btn = this.$el.querySelector('.lpAddItem');
            if (btn) btn.click();
        },
        newCategory() {
            this.$store.commit('newCategory', this.list);
        },
        dismissCommunityHint() {
            localStorage.setItem('lpCommunityHintDismissed', '1');
            this.communityHintDismissed = true;
        },
        dismissGuestHint() {
            localStorage.setItem('lpGuestHintDismissed', '1');
            this.guestHintDismissed = true;
        },
        updateListDescription() {
            this.$store.commit('updateListDescription', this.list);
        },
        // The description is an optional field: this turns it on and opens it, so the setting need
        // not be found in the list settings first.
        addListDescription() {
            this.$store.commit('toggleOptionalField', 'listDescription');
            this.$nextTick(() => {
                const box = document.getElementById('listDescriptionContainer');
                if (box) box.open = true;
                const field = document.getElementById('listDescription');
                if (field) field.focus();
            });
        },
        enterPackingMode() {
            this.activate(this.list.id, this.allItemIds);
        },
        exitPackingMode() {
            this.showCompletionModal = false;
            this.deactivate();
        },
        onTogglePack(itemId) {
            this.toggleItem(itemId);
            const isPacked = this.packedItemIds.has(itemId);
            const isComplete = this.packingProgress.packed === this.packingProgress.total && this.packingProgress.total > 0;
            // A light tick under the finger, a longer one for the last item. Safari has no vibration.
            if (isPacked && navigator.vibrate) navigator.vibrate(isComplete ? [15, 60, 30] : 10);
            if (!this.showCompletionModal && isComplete) {
                this.showCompletionModal = true;
                this.completionPhrase = this.pickPhrase();
            }
        },
        pickPhrase() {
            const phrases = PACKING_PHRASES[normalizeLocale(this.$i18n.locale)] || phrasesEn;
            return phrases[Math.floor(Math.random() * phrases.length)];
        },
        cancelIdle(id) {
            if (!id) return;
            if (typeof window !== 'undefined' && typeof window.cancelIdleCallback === 'function') {
                window.cancelIdleCallback(id);
            } else {
                clearTimeout(id);
            }
        },
        scheduleItemReorder() {
            if (this.itemReorderFrame || this.itemReorderIdle) return;
            this.itemReorderFrame = requestAnimationFrame(() => {
                this.itemReorderFrame = null;
                const run = () => {
                    this.itemReorderIdle = null;
                    this.handleItemReorder();
                };
                if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
                    this.itemReorderIdle = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
                } else {
                    this.itemReorderIdle = setTimeout(run, 0);
                }
            });
        },
        scheduleCategoryReorder() {
            if (this.categoryReorderFrame || this.categoryReorderIdle) return;
            this.categoryReorderFrame = requestAnimationFrame(() => {
                this.categoryReorderFrame = null;
                const run = () => {
                    this.categoryReorderIdle = null;
                    this.handleCategoryReorder();
                };
                if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
                    this.categoryReorderIdle = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
                } else {
                    this.categoryReorderIdle = setTimeout(run, 0);
                }
            });
        },
        async handleItemReorder() {
            const reorderToken = ++this.itemReorderToken;
            if (this.itemDrake) {
                this.itemDrake.destroy();
                this.itemDrake = null;
            }
            const categoryItems = queryContainers(this.$el, '.lpItems');
            const drake = await createDragDrop(categoryItems, {
                moves($el, $source, $handle) {
                    return $handle.classList.contains('lpItemHandle');
                },
                accepts($el, $target, $source, $sibling) {
                    if (!$sibling || $sibling.classList.contains('lpItemsHeader')) {
                        return false; // header and footer are technically part of this list - exclude them both.
                    }
                    return true;
                },
            });
            if (!this.$el || reorderToken !== this.itemReorderToken) {
                drake.destroy();
                return;
            }
            drake.on('drag', ($el) => {
                this.itemDragId = getDatasetInt($el, 'itemId');
            });
            drake.on('drop', ($el, $target, $source) => {
                const categoryId = getDatasetInt($target, 'categoryId');
                if (this.itemDragId === null || categoryId === null) {
                    drake.cancel(true);
                    return;
                }
                // The row's own category: the same item can sit in two categories of a list.
                const sourceCategoryId = $source ? getDatasetInt($source, 'categoryId') : null;
                this.$store.commit('reorderItem', {
                    list: this.list, itemId: this.itemDragId, categoryId, sourceCategoryId, dropIndex: getElementIndex($el) - 1,
                });
                drake.cancel(true);
            });
            this.itemDrake = drake;
        },
        async handleCategoryReorder() {
            const reorderToken = ++this.categoryReorderToken;
            if (this.categoryDrake) {
                this.categoryDrake.destroy();
                this.categoryDrake = null;
            }

            const drake = await createDragDrop([this.$refs.categories.$el], {
                moves(el, $source, $handle) {
                    return $handle.classList.contains('lpCategoryHandle');
                },
            });
            if (!this.$el || reorderToken !== this.categoryReorderToken) {
                drake.destroy();
                return;
            }
            drake.on('drag', ($el) => {
                this.categoryDragStartIndex = getElementIndex($el);
            });
            drake.on('drop', ($el) => {
                this.$store.commit('reorderCategory', { list: this.list, before: this.categoryDragStartIndex, after: getElementIndex($el) });
                drake.cancel(true);
            });
            this.categoryDrake = drake;
        },
    },
};
</script>

<style lang="scss">
@import "../css/_list";
</style>

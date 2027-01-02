<template>
    <li :id="category.id" class="lpCategory" :class="{ lpCategorySuggestionsOpen: showSuggestions }" :data-category-id="category.id">
        <ul class="lpItems lpDataTable" :data-category-id="category.id" @mousemove="onItemsHover" @mouseleave="hideHighlight">
            <li class="lpHeader lpItemsHeader" :class="{ lpHeaderPacking: isPackingMode }">
                <span class="lpHandleCell">
                    <div v-if="!isPackingMode" class="lpHandle lpCategoryHandle" :title="$t('misc.reorderCategory')" @touchmove.prevent />
                </span>
                <div v-if="isPackingMode" class="lpCategoryName lpPackCategoryName" role="heading" aria-level="3">{{ category.name || $t('misc.categoryName') }}</div>
                <h3 v-else class="lpSrOnly">{{ category.name || $t('misc.categoryName') }}</h3>
                <input v-if="!isPackingMode" v-focus-on-create="category._isNew" type="text" :value="category.name" :placeholder="$t('misc.categoryName')" class="lpCategoryName lpSilent" :aria-label="$t('misc.categoryName')" @input="updateCategoryName">
                <span v-if="!isPackingMode" class="lpMoveCategory">
                    <button type="button" class="lpMoveBtn lpMoveCategoryUp" :disabled="categoryIndex <= 0" :title="$t('misc.moveCategoryUp')" :aria-label="$t('misc.moveCategoryUp')" @click="moveCategory(-1)"><icon name="chevron-up" :size="12" /></button>
                    <button type="button" class="lpMoveBtn lpMoveCategoryDown" :disabled="categoryIndex < 0 || categoryIndex >= categoryCount - 1" :title="$t('misc.moveCategoryDown')" :aria-label="$t('misc.moveCategoryDown')" @click="moveCategory(1)"><icon name="chevron-down" :size="12" /></button>
                </span>
                <span v-if="library.optionalFields['price']" class="lpPriceCell">{{ $t('public.price') }}</span>
                <span class="lpWeightCell">
                    <button v-if="!isPackingMode && itemContainers.length > 1" type="button" class="lpSortWeight" :title="sortByWeightLabel" :aria-label="sortByWeightLabel" @click="sortByWeight">{{ $t('public.weight') }} <span class="lpHeaderUnit">({{ library.itemUnit }})</span><icon name="sort-desc" :size="12" class="lpSortWeightIcon" /></button>
                    <template v-else>{{ $t('public.weight') }} <span class="lpHeaderUnit">({{ library.itemUnit }})</span></template>
                </span>
                <span class="lpQtyCell">{{ $t('public.qty') }}</span>
                <span class="lpRemoveCell"><a v-if="!isPackingMode" class="lpRemove lpRemoveCategory" role="button" tabindex="0" :title="$t('misc.deleteCategory')" @click="removeCategory(category)" @keydown.enter="removeCategory(category)" @keydown.space.prevent="removeCategory(category)"><icon name="x" :size="12" /></a></span>
            </li>
            <item
                v-for="itemContainer in itemContainers"
                :key="itemContainer.item.id"
                :item-container="itemContainer"
                :category="category"
                :is-packing-mode="isPackingMode"
                :packed-item-ids="packedItemIds"
                @toggle-pack="$emit('toggle-pack', $event)"
            />
            <li class="lpFooter lpItemsFooter" :class="{ lpFooterPacking: isPackingMode }">
                <span v-if="!isPackingMode" class="lpAddItemCell">
                    <input
                        v-if="showSuggestions || newItemName || showInput"
                        v-model="newItemName"
                        type="text"
                        class="lpSilent lpAddItemInput"
                        :placeholder="$t('misc.itemNamePlaceholder')"
                        aria-keyshortcuts="Meta+Enter Control+Enter"
                        @input="onNewItemInput"
                        @keydown.enter.exact.prevent="createInlineItem('description')"
                        @keydown.meta.enter.prevent="createAndOpenEditor"
                        @keydown.ctrl.enter.prevent="createAndOpenEditor"
                        @keydown.tab.exact.prevent="createInlineItem('description')"
                        @keydown.escape="dismissSuggestions"
                        @blur="commitNewItemOnBlur"
                    >
                    <span v-else class="lpAddItemActions">
                        <a class="lpAdd lpAddItem" role="button" tabindex="0" @click="showAddInput" @keydown.enter="showAddInput" @keydown.space.prevent="showAddInput"><i class="lpGlyph"><icon name="plus" :size="14" /></i>{{ $t('misc.addItem') }}</a>
                        <a class="lpAdd lpAddItemWithDetails" role="button" tabindex="0" @click="createAndOpenEditor" @keydown.enter="createAndOpenEditor" @keydown.space.prevent="createAndOpenEditor">{{ $t('misc.addItemWithDetails') }}</a>
                    </span>
                    <ul v-if="showSuggestions" class="lpSuggestions">
                        <li
                            v-for="item in suggestions"
                            :key="item.id"
                            class="lpSuggestion"
                            @mousedown.prevent="selectSuggestion(item)"
                        >
                            <span class="lpSuggestionName">{{ item.name }}</span>
                            <span v-if="item.brand" class="lpSuggestionBrand">{{ item.brand }}</span>
                            <span class="lpSuggestionWeight">{{ displayWeight(item.weight, library.itemUnit) }} {{ library.itemUnit }}</span>
                        </li>
                    </ul>
                </span>
                <span v-if="library.optionalFields['price']" class="lpPriceCell lpNumber lpSubtotal" role="group" :aria-label="$t('misc.categoryTotalPrice', { name: categoryLabel })">
                    {{ displayPrice(category.subtotalPrice, library.currencySymbol) }}
                </span>
                <span class="lpWeightCell lpNumber lpSubtotal" role="group" :aria-label="$t('misc.categoryTotalWeight', { name: categoryLabel })">
                    <span class="lpDisplaySubtotal">{{ displayWeight(category.subtotalWeight, displayUnit) }}</span>
                    <span class="lpSubtotalUnit">{{ displayUnit }}</span>
                </span>
                <span class="lpQtyCell lpSubtotal" role="group" :aria-label="$t('misc.categoryTotalQty', { name: categoryLabel })">
                    <span class="lpQtySubtotal">{{ +category.subtotalQty.toFixed(2) }}</span>
                </span>
                <span class="lpRemoveCell" />
            </li>
        </ul>
        <span v-if="!isPackingMode" class="lpFluidHighlight" :class="{ lpFluidHighlightOn: highlight.on, lpFluidHighlightSnap: highlight.snap }" :style="{ height: highlight.height + 'px', transform: 'translateY(' + highlight.top + 'px)' }" aria-hidden="true" />
    </li>
</template>

<script>
import item from './item.vue';
import Icon from './icon.vue';
import { openDialog } from '../services/dialogs';
import { showGlobalAlert } from '../services/user-feedback';
import { useUtils } from '../composables/useUtils';
import { suggestItems } from '../composables/useGearMatcher';
import { createItem } from '../services/library-creation';

const { displayWeight, displayPrice } = useUtils();

export default {
    name: 'Category',
    components: {
        item,
        Icon,
    },
    props: {
        category: { type: Object, required: true },
        isPackingMode: { type: Boolean, default: false },
        packedItemIds: { type: Object, default: null },
    },
    data() {
        return {
            newItemName: '',
            suggestions: [],
            showSuggestions: false,
            showInput: false,
            highlight: { on: false, snap: false, top: 0, height: 0 },
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        // The name a screen reader hears for this category: its own, or the field label when blank.
        categoryLabel() {
            return this.category.name || this.$t('misc.categoryName');
        },
        categoryIds() {
            const list = this.$store.getters.activeList;
            return list ? list.categoryIds : [];
        },
        categoryIndex() {
            return this.categoryIds.indexOf(this.category.id);
        },
        categoryCount() {
            return this.categoryIds.length;
        },
        categoryLabel() {
            return this.category.name || this.$t('gearroom.unnamed');
        },
        sortByWeightLabel() {
            return this.$t('misc.sortByWeight', { name: this.categoryLabel });
        },
        itemContainers() {
            return this.category.categoryItems
                .map((categoryItem) => ({ categoryItem, item: this.library.getItemById(categoryItem.itemId) }))
                .filter((itemContainer) => itemContainer.item);
        },
        displayUnit() {
            if (this.library.totalUnit !== 'oz') {
                return this.library.totalUnit;
            }

            let firstUnit = null;
            for (let i = 0; i < this.itemContainers.length; i++) {
                const { item } = this.itemContainers[i];
                if (item && item.authorUnit) {
                    if (!firstUnit) {
                        firstUnit = item.authorUnit;
                    } else if (firstUnit !== item.authorUnit) {
                        return this.library.totalUnit;
                    }
                }
            }

            return firstUnit || this.library.totalUnit;
        },
    },
    methods: {
        displayWeight,
        displayPrice,
        createInlineItem(focusField = 'name') {
            const name = this.newItemName.trim();

            if (!name) {
                this.dismissSuggestions();
                return;
            }

            const newItem = createItem(this.$store, { category: this.category, name });

            this.newItemName = '';
            this.suggestions = [];
            this.showSuggestions = false;
            this.showInput = false;

            this.$nextTick(() => {
                if (!focusField) return;
                const selector = focusField === 'description' ? '.lpDescription' : '.lpName';
                const field = this.$el.querySelector(`[data-item-id="${newItem.id}"] ${selector}`);
                if (field) {
                    field.focus();
                }
            });
        },
        createAndOpenEditor() {
            const name = this.newItemName.trim();

            const newItem = createItem(this.$store, { category: this.category, name });
            const categoryItem = this.category.getCategoryItemById(newItem.id);

            this.newItemName = '';
            this.suggestions = [];
            this.showSuggestions = false;
            this.showInput = false;

            openDialog('itemDetail', {
                item: newItem,
                categoryItem,
                category: this.category,
                startEditing: true,
                discardOnCancel: true,
                initialFocus: name ? 'description' : 'name',
            });
        },
        onNewItemInput() {
            this.suggestions = suggestItems(
                this.newItemName,
                this.library.items,
                this.category.name,
            );
            this.showSuggestions = this.suggestions.length > 0;
        },
        selectSuggestion(item) {
            this.$store.commit('addItemToCategory', { itemId: item.id, categoryId: this.category.id, dropIndex: this.category.categoryItems.length });
            this.newItemName = '';
            this.suggestions = [];
            this.showSuggestions = false;
            this.showInput = false;
        },
        commitNewItemOnBlur() {
            if (this.newItemName.trim()) {
                this.createInlineItem(null);
                return;
            }

            this.dismissSuggestions();
        },
        dismissSuggestions() {
            setTimeout(() => {
                this.showSuggestions = false;
                this.newItemName = '';
                this.showInput = false;
            }, 150);
        },
        showAddInput() {
            this.showSuggestions = false;
            this.newItemName = '';
            this.showInput = true;
            this.$nextTick(() => {
                const input = this.$el.querySelector('.lpAddItemInput');
                if (input) input.focus();
            });
        },
        // Fluid hover: one highlight per category glides to the item row under the pointer.
        // It sits outside the <ul> so the drag-and-drop row indexes stay untouched.
        onItemsHover(evt) {
            if (this.isPackingMode || document.body.classList.contains('gu-unselectable')) {
                this.hideHighlight();
                return;
            }
            const row = evt.target.closest && evt.target.closest('.lpItem');
            if (!row || !this.$el.contains(row)) {
                this.hideHighlight();
                return;
            }
            const base = this.$el.getBoundingClientRect();
            const box = row.getBoundingClientRect();
            const top = box.top - base.top;
            if (this.highlight.on && this.highlight.top === top && this.highlight.height === box.height) return;
            // From hidden, the highlight appears in place (fade) instead of sliding in.
            this.highlight = { on: true, snap: !this.highlight.on, top, height: box.height };
        },
        hideHighlight() {
            if (this.highlight.on) this.highlight = { ...this.highlight, on: false };
        },
        moveCategory(step) {
            const before = this.categoryIndex;
            const after = before + step;
            if (before < 0 || after < 0 || after >= this.categoryCount) return;
            this.$store.commit('reorderCategory', { list: this.$store.getters.activeList, before, after });
        },
        updateCategoryName(evt) {
            this.$store.commit('updateCategoryName', { id: this.category.id, name: evt.target.value });
        },
        // A one-shot sort, saved like a drag, that the alert can undo.
        sortByWeight() {
            const categoryId = this.category.id;
            const itemIds = this.category.categoryItems.map(({ itemId }) => itemId);
            this.$store.commit('sortCategoryByWeight', { categoryId });
            const sorted = this.category.categoryItems.map(({ itemId }) => itemId);
            const name = this.categoryLabel;
            if (sorted.every((id, index) => id === itemIds[index])) {
                showGlobalAlert(this.$t('misc.categoryAlreadySorted', { name }));
                return;
            }
            showGlobalAlert(this.$t('misc.categorySorted', { name }), {
                action: {
                    label: this.$t('misc.undo'),
                    handler: () => this.$store.commit('restoreCategoryOrder', { categoryId, itemIds }),
                },
            });
        },
        removeCategory(category) {
            const { library } = this.$store.state;
            const list = library.findListWithCategoryById(category.id);
            const index = list.categoryIds.indexOf(category.id);
            this.$store.commit('removeCategory', category);
            // The last category of a list stays, and the store says so.
            if (library.getCategoryById(category.id)) return;
            showGlobalAlert(this.$t('misc.categoryDeleted', { name: category.name || this.$t('gearroom.unnamed') }), {
                action: {
                    label: this.$t('misc.undo'),
                    handler: () => this.$store.commit('restoreCategory', { listId: list.id, category, index }),
                },
            });
        },
    },
};
</script>

<style lang="scss">
@import "../css/_globals";

.lpCategory {
    position: relative;
}

.lpFluidHighlight {
    background: color-mix(in sRGB, $color-accent 5%, transparent);
    border-radius: 0;
    left: 0;
    opacity: 0;
    pointer-events: none;
    position: absolute;
    right: 0;
    top: 0;
    transition: transform $transitionDurationFast ease-out, height $transitionDurationFast ease-out, opacity $transitionDurationFast ease-out;
    z-index: -1;
}

.lpFluidHighlightOn {
    opacity: 1;
}

.lpFluidHighlightSnap {
    transition: opacity $transitionDurationFast ease-out;
}

@media (hover: none), (prefers-reduced-motion: reduce) {
    .lpFluidHighlight {
        transition: none;
    }
}

.lpMoveCategory {
    align-items: center;
    display: flex;
    flex: 0 0 auto;
}

// The weight header sorts the category: it reads as the header it is, and shows it is a button on
// hover and focus.
.lpSortWeight {
    align-items: center;
    background: none;
    border: none;
    border-radius: $radius-md;
    color: inherit;
    cursor: pointer;
    display: inline-flex;
    font: inherit;
    gap: $space-4;
    letter-spacing: inherit;
    padding: 0 $space-4;
    text-transform: inherit;

    // A visible sign that the header sorts, in both themes: the border colour is too close to the
    // dark header to show a hover, the accent text is not.
    .lpSortWeightIcon {
        color: $color-text-muted;
        flex: 0 0 auto;
    }

    &:hover,
    &:focus-visible {
        background: $color-border;
        color: $color-accent-text;

        .lpSortWeightIcon {
            color: inherit;
        }
    }

    &:focus-visible {
        outline: 2px solid $color-accent;
        outline-offset: 1px;
    }
}

.lpMoveBtn {
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    border-radius: $radius-md;
    line-height: 0;
    opacity: 0;
    // 12px icon + 2 x 6px = a 24px target (WCAG 2.5.8).
    padding: $space-6;
    transition: opacity $transitionDurationFast ease-out, background-color $transitionDurationFast ease-out;

    &:hover:not(:disabled) {
        background: $color-border;
        opacity: 1;
    }

    &:active:not(:disabled) {
        transform: scale(0.9);
    }

    &:disabled {
        cursor: default;
        visibility: hidden;
    }

    &:focus-visible {
        opacity: 1;
        outline: 2px solid $color-accent;
        outline-offset: 1px;
    }
}

.lpItemsHeader:hover .lpMoveBtn,
.lpItemsHeader:focus-within .lpMoveBtn {
    opacity: 0.75;
}

@media (hover: none), (pointer: coarse) {
    .lpMoveBtn {
        opacity: 0.75;
        padding: $space-10 $space-8;
    }
}

.lpQtySubtotal {
    padding-right: $space-24;
}

.lpPriceSubtotal {
    padding-right: $space-4;
}

.lpAddItemInput {
    background: transparent;
    border: none;
    border-bottom: 1px solid $color-border;
    border-radius: $radius-md;
    color: $color-text;
    font-size: $fontSize-base;
    max-width: 260px;
    min-height: 42px;
    padding: $space-8 $space-10;
    width: 100%;

    &:focus {
        border-bottom-color: $color-accent;
        outline: none;
    }
}

.lpAddItemCell {
    align-self: stretch;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 56px;
    overflow: visible;
    position: relative;
}

.lpAddItemActions {
    align-items: flex-start;
    display: flex;
    flex-direction: column;
    gap: $space-4;
    margin-left: $space-20;

    .lpAddItem {
        margin-left: 0;
    }
}

.lpAddItemWithDetails {
    align-items: center;
    display: inline-flex;
    font-size: $fontSize-xs;
    min-height: 24px;
    opacity: 0.97;

    &:hover,
    &:focus-visible {
        opacity: 1;
    }
}

.lpSuggestions {
    background: $color-surface;
    border: 1px solid $color-border;
    border-radius: $radius-lg;
    box-shadow: $shadow-raised;
    left: 0;
    list-style: none;
    margin: 0;
    padding: $space-4 0;
    position: absolute;
    top: calc(100% + 6px);
    width: 260px;
    z-index: $dropdown;
}

.lpSuggestion {
    align-items: center;
    cursor: pointer;
    display: flex;
    gap: $space-8;
    padding: $space-6 $space-10;
    &:hover { background: rgba(var(--color-accent-rgb), 0.07); }
}

.lpSuggestionName {
    flex: 1;
    font-size: $fontSize-sm;
}

.lpSuggestionBrand {
    color: $color-text-muted;
    font-size: $fontSize-sm;
}

.lpSuggestionWeight {
    color: $color-text-muted;
    font-size: $fontSize-sm;
    white-space: nowrap;
}
</style>

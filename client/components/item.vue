<template>
    <li :id="item.id" :data-item-id="item.id" :class="itemRowClasses" @click="onRowClick" @dblclick="!isPackingMode && openDetail()" @animationend.self="justPacked = false">
        <span class="lpHandleCell">
            <input
                v-if="isPackingMode && isCountable"
                type="checkbox"
                class="lpPackCheckbox"
                :checked="isPacked"
                :aria-label="itemLabel"
                @click.stop
                @change="onPackCheckbox"
            >
            <div v-else-if="!isPackingMode" class="lpItemHandle lpHandle" :title="$t('item.reorderItemTitle')" @touchmove.prevent />
        </span>
        <span v-if="library.optionalFields['images']" class="lpImageCell">
            <img loading="lazy" v-if="thumbnailImage" class="lpItemImage" :src="thumbnailImage" :alt="itemLabel" @click="viewItemImage()">
        </span>
        <span class="lpNameCell">
            <template v-if="isPackingMode">
                <span class="lpName lpPackText">{{ itemLabel }}</span>
                <span v-if="item.description" class="lpDescription lpPackText">{{ item.description }}</span>
            </template>
            <template v-else>
                <input v-model="editName" v-focus-on-create="categoryItem._isNew" type="text" class="lpName lpSilent" :placeholder="$t('item.namePlaceholder')" :aria-label="$t('item.namePlaceholder')" @change="saveItemText" @blur="saveItemText">
                <input v-model="editDescription" type="text" class="lpDescription lpSilent" :placeholder="$t('item.descriptionPlaceholder')" :aria-label="$t('item.descriptionPlaceholder')" @change="saveItemText" @blur="saveItemText">
            </template>
            <span v-if="categoryItem.qty === 0" class="lpItemOptionalBadge" :title="$t('item.optionalQtyTitle')">{{ $t('item.notCounted') }}</span>
            <span v-if="hasItemMeta" class="lpItemMeta">
                <span v-if="item.brand" class="lpItemBrand">{{ item.brand }}</span>
                <span v-for="tag in itemTags" :key="tag" class="lpItemTag">{{ tag }}</span>
            </span>
        </span>
        <span v-if="!isPackingMode" ref="actions" class="lpActionsCell" role="toolbar" tabindex="0" :aria-label="$t('item.rowActionsLabel')" @focus.self="enterActions" @focusin="onActionsFocusIn" @focusout="onActionsFocusOut" @keydown="onActionsKeydown">
            <button type="button" class="lpActionBtn lpCamera" tabindex="-1" :title="imageLabel" :aria-label="imageLabel" @click="updateItemImage"><icon name="camera" /></button>
            <button type="button" class="lpActionBtn lpLink" tabindex="-1" :class="{lpActive: item.url}" :title="linkLabel" :aria-label="linkLabel" @click="updateItemLink"><icon name="link" /></button>
            <button v-if="library.optionalFields['worn']" type="button" class="lpActionBtn lpWorn" tabindex="-1" :class="{lpActive: categoryItem.worn}" :title="categoryItem.consumable ? $t('item.wornBlocked') : $t('item.wornTitle')" :aria-label="$t('item.wornTitle')" :aria-pressed="!!categoryItem.worn" :aria-disabled="!!categoryItem.consumable" @click="toggleWorn"><icon name="shirt" :filled="!!categoryItem.worn" /></button>
            <button v-if="library.optionalFields['consumable']" type="button" class="lpActionBtn lpConsumable" tabindex="-1" :class="{lpActive: categoryItem.consumable}" :title="categoryItem.worn ? $t('item.consumableBlocked') : $t('item.consumableTitle')" :aria-label="$t('item.consumableTitle')" :aria-pressed="!!categoryItem.consumable" :aria-disabled="!!categoryItem.worn" @click="toggleConsumable"><icon name="utensils" :filled="!!categoryItem.consumable" /></button>
            <button type="button" tabindex="-1" :class="'lpSprite lpActionBtn lpStar lpStar' + categoryItem.star" :title="ratingLabel" :aria-label="ratingLabel" @click="cycleStar" />
            <button type="button" class="lpSprite lpActionBtn lpEdit" tabindex="-1" :title="$t('item.editTitle')" :aria-label="$t('item.editTitle')" @click="openDetailEdit" />
        </span>
        <span v-if="library.optionalFields['price'] && isPackingMode" class="lpPriceCell lpNumber lpPackText">{{ displayPrice || '' }}</span>
        <span v-else-if="library.optionalFields['price']" class="lpPriceCell">
            <input v-model="displayPrice" v-empty-if-zero type="text" :aria-label="$t('item.priceLabel', { name: itemLabel })" :aria-invalid="priceError" :class="{lpPrice: true, lpNumber: true, lpSilent: true, lpSilentError: priceError}" @focus="priceFocused = true" @input="savePrice" @blur="onPriceBlur">
            <span v-if="priceError" class="lpFieldError" role="alert">{{ $t('item.numberError') }}</span>
        </span>
        <span v-if="isPackingMode" class="lpWeightCell lpNumber lpPackText">{{ displayWeight || 0 }} {{ library.itemUnit }}</span>
        <span v-else class="lpWeightCell lpNumber">
            <input v-model="displayWeight" v-empty-if-zero type="text" :aria-label="$t('item.weightLabel', { name: itemLabel })" :aria-invalid="weightError" :class="{lpWeight: true, lpNumber: true, lpSilent: true, lpSilentError: weightError}" @input="saveWeight" @keydown.up="incrementWeight($event)" @keydown.down="decrementWeight($event)">
            <span class="lpUnit">{{ library.itemUnit }}</span>
            <span v-if="weightError" class="lpFieldError" role="alert">{{ $t('item.numberError') }}</span>
        </span>
        <span v-if="isPackingMode" class="lpQtyCell lpNumber lpPackText">{{ categoryItem.qty }}&times;</span>
        <span v-else class="lpQtyCell">
            <input v-model="displayQty" type="text" :aria-label="$t('item.qtyLabel', { name: itemLabel })" :aria-invalid="qtyError" :class="{lpQty: true, lpNumber: true, lpSilent: true, lpSilentError: qtyError}" :title="categoryItem.qty === 0 ? $t('item.optionalQtyTitle') : null" @input="saveQty" @keydown.up="incrementQty($event)" @keydown.down="decrementQty($event)">
            <span v-if="qtyError" class="lpFieldError" role="alert">{{ $t('item.numberError') }}</span>
            <span class="lpArrows" aria-hidden="true">
                <button type="button" class="lpActionBtn lpUp" tabindex="-1" :aria-label="$t('item.qtyUp')" @click="incrementQty($event)"><icon name="chevron-up" :size="12" /></button>
                <button type="button" class="lpActionBtn lpDown" tabindex="-1" :aria-label="$t('item.qtyDown')" @click="decrementQty($event)"><icon name="chevron-down" :size="12" /></button>
            </span>
        </span>
        <span class="lpRemoveCell">
            <a v-if="!isPackingMode" class="lpRemove lpRemoveItem" role="button" tabindex="0" :title="$t('item.removeTitle')" :aria-label="$t('item.removeTitle')" @click="removeItem" @keydown.enter="removeItem" @keydown.space.prevent="removeItem"><icon name="x" :size="12" /></a>
        </span>
    </li>
</template>

<script>
import Icon from './icon.vue';
import breakpoints from '../utils/breakpoints';
import { openDialog } from '../services/dialogs';
import { showGlobalAlert } from '../services/user-feedback';

const weightUtils = require('../utils/weight.js');

export default {
    name: 'Item',
    components: { Icon },
    props: {
        category: { type: Object, required: true },
        itemContainer: { type: Object, required: true },
        isPackingMode: { type: Boolean, default: false },
        packedItemIds: { type: Object, default: null },
    },
    data() {
        return {
            lastAction: null,
            justPacked: false,
            priceFocused: false,
            displayWeight: 0,
            displayPrice: 0,
            displayQty: 0,
            weightError: false,
            priceError: false,
            qtyError: false,
            editName: '',
            editDescription: '',
            numStars: 4,
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        item() {
            return this.itemContainer.item;
        },
        categoryItem() {
            return { ...this.itemContainer.categoryItem };
        },
        thumbnailImage() {
            if (this.item.image) {
                return `https://i.imgur.com/${this.item.image}s.jpg`;
            } if (this.item.imageUrl) {
                return this.item.imageUrl;
            }
            return '';
        },
        fullImage() {
            if (this.item.image) {
                return `https://i.imgur.com/${this.item.image}l.jpg`;
            } if (this.item.imageUrl) {
                return this.item.imageUrl;
            }
            return '';
        },
        itemLabel() {
            return this.item.name || this.$t('gearroom.unnamedItem');
        },
        imageLabel() {
            return this.item.image || this.item.imageUrl ? this.$t('item.imageTitleEdit') : this.$t('item.imageTitle');
        },
        linkLabel() {
            return this.item.url ? this.$t('item.linkTitleEdit') : this.$t('item.linkTitle');
        },
        // "Rate this item", plus the current rating when there is one: the icon is stars, not a colour.
        ratingLabel() {
            const star = this.categoryItem.star || 0;
            return star ? `${this.$t('item.ratingTitle')} (${star}/3)` : this.$t('item.ratingTitle');
        },
        isCountable() {
            return parseFloat(this.categoryItem.qty) > 0;
        },
        isPacked() {
            return this.isPackingMode && this.packedItemIds && this.packedItemIds.has(this.item.id);
        },
        itemTags() {
            return Array.isArray(this.item.tags) ? this.item.tags.filter(Boolean) : [];
        },
        hasItemMeta() {
            return !!(this.item.brand || this.item.category || this.itemTags.length);
        },
        itemRowClasses() {
            return [
                'lpItem',
                this.item.classes || '',
                {
                    lpQtyZero: parseFloat(this.categoryItem.qty) <= 0,
                    lpItemPacked: this.isPacked,
                    lpItemJustPacked: this.isPacked && this.justPacked,
                    lpItemPacking: this.isPackingMode,
                },
            ];
        },
    },
    watch: {
        'item.weight': function () {
            this.setDisplayWeight();
        },
        'item.price': function () {
            this.setDisplayPrice();
        },
        'library.itemUnit': function () {
            this.setDisplayWeight();
        },
        categoryItem() {
            this.setDisplayQty();
        },
        'item.name': function (value) {
            if (value !== this.editName) this.editName = value || '';
        },
        'item.description': function (value) {
            if (value !== this.editDescription) this.editDescription = value || '';
        },
    },
    created() {
        this.editName = this.item.name || '';
        this.editDescription = this.item.description || '';
        this.setDisplayWeight();
        this.setDisplayPrice();
        this.setDisplayQty();
    },
    methods: {
        saveItemText() {
            if (this.editName === this.item.name && this.editDescription === this.item.description) return;
            this.$store.commit('updateItemMetadata', {
                ...this.item,
                name: this.editName,
                description: this.editDescription,
            });
        },
        saveMeasuredItem() {
            this.$store.commit('updateItem', this.item);
        },
        saveCategoryItem() {
            this.$store.commit('updateCategoryItem', { category: this.category, categoryItem: this.categoryItem });
        },
        savePrice() {
            const priceFloat = parseFloat(this.displayPrice, 10);

            if (!Number.isNaN(priceFloat)) {
                this.item.price = Math.round(priceFloat * 100) / 100;
                this.saveMeasuredItem();
                this.priceError = false;
            } else {
                this.priceError = true;
            }
        },
        saveQty() {
            const qtyFloat = parseFloat(this.displayQty, 10);

            if (!Number.isNaN(qtyFloat)) {
                this.categoryItem.qty = qtyFloat;
                this.saveCategoryItem();
                this.qtyError = false;
            } else {
                this.qtyError = true;
            }
        },
        saveWeight() {
            const weightFloat = parseFloat(this.displayWeight, 10);

            if (!Number.isNaN(weightFloat)) {
                // Retyping what is already shown must not replace the exact stored weight with
                // its rounded display (28.349 g shown as 0.028 kg would become 28 g).
                const shown = weightUtils.MgToItemWeight(this.item.weight, this.library.itemUnit);
                if (weightFloat !== shown) {
                    this.item.weight = weightUtils.WeightToMg(weightFloat, this.library.itemUnit);
                    this.saveMeasuredItem();
                }
                this.weightError = false;
            } else {
                this.weightError = true;
            }
        },
        // The field is reformatted (1 becomes 1.00) when it is left, never while it has the focus:
        // rewriting it on every keystroke turned a typed 129 into 1.00.
        onPriceBlur() {
            this.priceFocused = false;
            this.setDisplayPrice();
        },
        setDisplayPrice() {
            if (!this.priceError && !this.priceFocused) {
                this.displayPrice = (this.item.price ?? 0).toFixed(2);
            }
        },
        setDisplayQty() {
            if (!this.qtyError) {
                this.displayQty = this.categoryItem.qty;
            }
        },
        setDisplayWeight() {
            this.displayWeight = weightUtils.MgToItemWeight(this.item.weight, this.library.itemUnit);
        },
        openDetail() {
            this.openItemDetail({
                item: this.item,
                categoryItem: this.categoryItem,
                category: this.category,
            });
        },
        openDetailEdit() {
            this.openItemDetail({
                item: this.item,
                categoryItem: this.categoryItem,
                category: this.category,
                startEditing: true,
            });
        },
        openItemDetail(payload) {
            openDialog('itemDetail', payload).catch(() => {
                showGlobalAlert(this.$t('item.detailOpenError'));
            });
        },
        updateItemLink() {
            openDialog('itemLink', this.item);
        },
        updateItemImage() {
            openDialog('itemImage', this.item);
        },
        viewItemImage() {
            openDialog('itemViewImage', this.fullImage);
        },
        toggleWorn() {
            if (this.categoryItem.consumable) {
                showGlobalAlert(this.$t('item.wornBlocked'));
                return;
            }
            this.categoryItem.worn = !this.categoryItem.worn;
            this.saveCategoryItem();
        },
        toggleConsumable() {
            if (this.categoryItem.worn) {
                showGlobalAlert(this.$t('item.consumableBlocked'));
                return;
            }
            this.categoryItem.consumable = !this.categoryItem.consumable;
            this.saveCategoryItem();
        },
        toggleOptional() {
            this.$store.commit('toggleOptionalItem', { category: this.category, itemId: this.item.id });
        },
        cycleStar() {
            // On a phone the star only shows when the item is rated, so a tap that cycled back to 0
            // would make it vanish under the finger: it opens the edit dialog, where the rating is.
            if (window.matchMedia(`(max-width: ${breakpoints.phone}px)`).matches) {
                this.openDetailEdit();
                return;
            }
            if (!this.categoryItem.star) {
                this.categoryItem.star = 0;
            }
            this.categoryItem.star = (this.categoryItem.star + 1) % this.numStars;
            this.saveCategoryItem();
        },
        incrementQty(evt) {
            evt.stopImmediatePropagation();

            if (this.qtyError) {
                return;
            }

            this.categoryItem.qty += 1;
            this.saveCategoryItem();
        },
        decrementQty(evt) {
            evt.stopImmediatePropagation();

            if (this.qtyError) {
                return;
            }

            this.categoryItem.qty -= 1;

            if (this.categoryItem.qty < 0) {
                this.categoryItem.qty = 0;
            }

            this.saveCategoryItem();
        },
        incrementWeight(evt) {
            evt.stopImmediatePropagation();

            if (this.weightError) {
                return;
            }

            const newWeight = weightUtils.MgToItemWeight(this.item.weight, this.library.itemUnit) + 1;
            this.item.weight = weightUtils.WeightToMg(newWeight, this.library.itemUnit);

            this.saveMeasuredItem();
        },
        decrementWeight(evt) {
            evt.stopImmediatePropagation();

            if (this.weightError) {
                return;
            }

            const newWeight = weightUtils.MgToItemWeight(this.item.weight, this.library.itemUnit) - 1;
            this.item.weight = weightUtils.WeightToMg(newWeight, this.library.itemUnit);

            if (this.item.weight < 0) {
                this.item.weight = 0;
            }

            this.saveMeasuredItem();
        },
        removeItem() {
            const index = this.category.categoryItems.findIndex((ci) => ci.itemId === this.item.id);
            const snapshot = index === -1 ? null : { ...this.category.categoryItems[index] };
            const { category } = this;
            this.$store.commit('removeItemFromCategory', { itemId: this.item.id, category });
            // A blank item is purged with its row: nothing to bring back, so no undo for it.
            if (!snapshot || !this.$store.state.library.getItemById(snapshot.itemId)) return;
            showGlobalAlert(this.$t('item.removedFromList', { name: this.itemLabel }), {
                action: {
                    label: this.$t('misc.undo'),
                    handler: () => this.$store.commit('restoreItemInCategory', { category, categoryItem: snapshot, index }),
                },
            });
        },
        // The row icons are one toolbar and one Tab stop: Tab goes name, description, icons, price,
        // weight, quantity (not six stops through the icons), and the arrows move between icons.
        // The span is the stop; it hands the focus to the icon last used, or the first one shown.
        actionButtons() {
            const bar = this.$refs.actions;
            if (!bar) return [];
            return Array.from(bar.querySelectorAll('button')).filter((b) => getComputedStyle(b).display !== 'none');
        },
        enterActions() {
            const buttons = this.actionButtons();
            const target = buttons.includes(this.lastAction) ? this.lastAction : buttons[0];
            if (target) target.focus();
        },
        onActionsFocusIn(evt) {
            if (evt.target === this.$refs.actions) return;
            this.lastAction = evt.target;
            // While an icon has the focus the span is not a stop, or Shift+Tab would come back to it.
            this.$refs.actions.tabIndex = -1;
        },
        onActionsFocusOut(evt) {
            if (!this.$refs.actions.contains(evt.relatedTarget)) this.$refs.actions.tabIndex = 0;
        },
        onActionsKeydown(evt) {
            const keys = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' };
            if (!(evt.key in keys) || evt.target === this.$refs.actions) return;
            const buttons = this.actionButtons();
            const current = buttons.indexOf(evt.target);
            if (current === -1) return;
            let next = current + keys[evt.key];
            if (keys[evt.key] === 'first') next = 0;
            else if (keys[evt.key] === 'last') next = buttons.length - 1;
            next = Math.max(0, Math.min(buttons.length - 1, next));
            evt.preventDefault();
            buttons[next].focus();
        },
        onPackCheckbox() {
            // Only the gesture animates, not the rows found packed when the mode opens.
            this.justPacked = !this.isPacked;
            this.$emit('toggle-pack', this.item.id);
        },
        onRowClick() {
            if (this.isPackingMode && this.isCountable) this.onPackCheckbox();
        },
    },
};
</script>

<style lang="scss">
@import "../css/_item";
</style>,

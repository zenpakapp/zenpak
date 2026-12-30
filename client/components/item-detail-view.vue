<template>
    <div class="itemDetailView">
        <item-detail-header
            :name="item.name || $t('gearroom.unnamedItem')"
            :brand="item.brand || ''"
            :category="categoryLabel"
            :image-key="item.image || ''"
            :image-url="item.imageUrl || ''"
            :starred="localStarred"
            :show-add-category="true"
            @toggle-star="toggleStar"
            @view-image="viewImage"
            @click-category="$emit('start-edit')"
        />

        <div class="itemDetailStats">
            <div class="itemDetailStat">
                <div class="itemDetailStatLabel">
                    {{ $t('item.viewLabelWeight') }}
                </div>
                <div class="itemDetailStatValue">
                    {{ displayWeight }} {{ itemUnit }}
                </div>
            </div>
            <div class="itemDetailStat">
                <div class="itemDetailStatLabel">
                    {{ $t('item.viewLabelPrice') }}
                </div>
                <div class="itemDetailStatValue">
                    {{ item.price ? item.price.toFixed(2) : '—' }}
                </div>
            </div>
            <div class="itemDetailStat">
                <div class="itemDetailStatLabel">
                    {{ $t('item.viewLabelQty') }}
                </div>
                <div class="itemDetailStatValue">
                    {{ categoryItem ? categoryItem.qty : '-' }}
                </div>
            </div>
            <div class="itemDetailStat">
                <div class="itemDetailStatLabel">
                    {{ $t('item.viewLabelRating') }}
                </div>
                <div class="itemDetailStatValue itemDetailStarRow">
                    <span
                        v-for="n in 3"
                        :key="n"
                        class="itemDetailStarBtn"
                        :class="{ active: categoryItem && localCategoryStar >= n, disabled: !categoryItem }"
                        @click="setCategoryStar(n)"
                    >★</span>
                </div>
            </div>
        </div>

        <div class="itemDetailBody">
            <div class="itemDetailSection">
                <div class="itemDetailSectionLabel">
                    {{ $t('item.viewLabelDescription') }}
                </div>
                <div :class="['itemDetailSectionValue', { muted: !item.description }]">
                    {{ item.description || $t('item.viewNoDescription') }}
                </div>
            </div>

            <hr v-if="safeUrl" class="itemDetailDivider">

            <div v-if="safeUrl" class="itemDetailSection">
                <div class="itemDetailSectionLabel">
                    {{ $t('item.viewLabelLink') }}
                </div>
                <a :href="safeUrl" target="_blank" rel="noopener noreferrer" class="itemDetailLink">
                    {{ $t('item.viewLinkText') }}
                </a>
            </div>

            <hr v-if="item.tags && item.tags.length" class="itemDetailDivider">

            <div v-if="item.tags && item.tags.length" class="itemDetailSection">
                <div class="itemDetailSectionLabel">
                    {{ $t('item.viewLabelTags') }}
                </div>
                <div class="itemDetailTags">
                    <span v-for="tag in item.tags" :key="tag" class="itemDetailTag">{{ tag }}</span>
                </div>
            </div>

            <hr v-if="itemUsedInLists.length" class="itemDetailDivider">

            <div v-if="itemUsedInLists.length" class="itemDetailSection">
                <div class="itemDetailSectionLabel">
                    {{ $t('item.viewLabelUsedIn') }}
                </div>
                <div class="itemDetailUsedInLists">
                    <button
                        v-for="list in itemUsedInLists"
                        :key="list.id"
                        class="itemDetailUsedInBadge"
                        @click="navigateToList(list)"
                    >
                        {{ list.name || $t('gearroom.unnamedList') }}
                    </button>
                </div>
            </div>
        </div>

        <div class="itemDetailFooter">
            <a v-if="category" class="lpButton lpButtonGhost itemDetailRemove" role="button" tabindex="0" @click="removeFromList" @keydown.enter="removeFromList" @keydown.space.prevent="removeFromList">
                {{ $t('item.viewButtonRemoveFromList') }}
            </a>
            <item-add-to-list v-else :item="item" @added="$emit('close')" />
            <a class="lpButton lpButtonGhost itemDetailDelete" role="button" tabindex="0" @click="deleteGear" @keydown.enter="deleteGear" @keydown.space.prevent="deleteGear">
                {{ $t('item.viewButtonDelete') }}
            </a>
            <button class="lpButton lpButtonGhost itemDetailDuplicate" @click="$emit('duplicate')">
                {{ $t('item.viewButtonDuplicate') }}
            </button>
            <button class="lpButton itemDetailEdit" @click="$emit('start-edit')">
                {{ $t('item.viewButtonEdit') }}
            </button>
        </div>
    </div>
</template>

<script>
import { defineAsyncComponent } from 'vue';
import ItemDetailHeader from './item-detail-header.vue';
import { openSpeedbump } from '../services/speedbump';
import { openDialog } from '../services/dialogs';
import { gearCategoryLabel } from '../data/gear-categories';
import { isHttpUrl } from '../utils/linkify';

const weightUtils = require('../utils/weight.js');

const ItemAddToList = defineAsyncComponent(() => import(/* webpackChunkName: "dialog-item-add-to-list" */ './item-add-to-list.vue'));

export default {
    name: 'ItemDetailView',
    components: { ItemDetailHeader, ItemAddToList },
    props: {
        item: { type: Object, required: true },
        categoryItem: { type: Object, default: null },
        category: { type: Object, default: null },
    },
    emits: ['close', 'start-edit', 'duplicate'],
    data() {
        return {
            localStarred: false,
            localCategoryStar: 0,
        };
    },
    computed: {
        // Only an http(s) address is a link, as on the public page: "javascript:" would run code.
        safeUrl() {
            const value = String(this.item.url || '').trim();
            return isHttpUrl(value) ? value : '';
        },
        categoryLabel() { return gearCategoryLabel(this.item && this.item.category); },
        thumbnailImage() {
            if (!this.item) return null;
            if (this.item.image) return `https://i.imgur.com/${this.item.image}l.jpg`;
            return this.item.imageUrl || null;
        },
        displayWeight() {
            if (!this.item) return 0;
            return weightUtils.MgToItemWeight(this.item.weight, this.itemUnit);
        },
        itemUnit() {
            const library = this.$store.state.library;
            return (library && library.itemUnit) || 'g';
        },
        itemUsedInLists() {
            const library = this.$store.state.library;
            if (!library || !this.item) return [];
            return library.lists.filter((list) => list.categoryIds.some((catId) => {
                const cat = library.getCategoryById(catId);
                return cat && cat.categoryItems.some((ci) => ci.itemId === this.item.id);
            }));
        },
    },
    watch: {
        'item.starred': function (val) { this.localStarred = !!val; },
        'categoryItem.star': function (val) { this.localCategoryStar = val || 0; },
    },
    created() {
        this.localStarred = !!this.item?.starred;
        this.localCategoryStar = this.categoryItem?.star || 0;
    },
    methods: {
        toggleStar() {
            const starred = !this.localStarred;
            this.$store.commit('updateItemMetadata', { ...this.item, starred });
            this.localStarred = starred;
        },
        setCategoryStar(n) {
            if (!this.categoryItem || !this.category) return;
            const star = this.localCategoryStar === n ? 0 : n;
            const updated = { ...this.categoryItem, star };
            this.$store.commit('updateCategoryItem', { category: this.category, categoryItem: updated });
            this.localCategoryStar = star;
        },
        viewImage() {
            openDialog('itemViewImage', this.thumbnailImage);
        },
        removeFromList() {
            this.$store.commit('removeItemFromCategory', {
                itemId: this.item.id,
                category: this.category,
            });
            this.$emit('close');
        },
        deleteGear() {
            const callback = () => {
                this.$store.commit('removeItem', this.item);
                this.$emit('close');
            };
            openSpeedbump(callback, {
                body: this.$t('item.deleteConfirm', { name: this.item.name || this.$t('gearroom.unnamedItem') }),
                confirm: this.$t('library.deleteItemConfirmButton'),
                destructive: true,
            });
        },
        navigateToList(list) {
            this.$store.commit('setDefaultList', list);
            this.$store.commit('setGearRoomOpen', false);
            this.$emit('close');
        },
    },
};
</script>

<style lang="scss" scoped>
@import "../css/_item-detail-view";
</style>

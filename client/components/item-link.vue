<template>
    <modal id="itemLinkDialog" :shown="shown" @hide="shown = false">
        <h2>{{ item && item.url ? $t('item.linkDialogTitleEdit') : $t('item.linkDialogTitle') }}</h2>
        <form id="itemLinkForm" @submit.prevent="addLink">
            <div class="lpModalBody">
                <div>
                    <label for="itemLink">{{ $t('item.linkLabelUrl') }}</label>
                    <input id="itemLink" v-model="url" type="text" :placeholder="$t('item.linkPlaceholder')">
                </div>
                <a v-if="openUrl" class="lpHref itemLinkOpen" :href="openUrl" target="_blank" rel="noopener noreferrer">{{ $t('item.viewLinkText') }}<span class="lpSrOnly"> {{ $t('item.linkOpensNewTab') }}</span></a>
            </div>
            <div class="lpModalActions">
                <a class="lpHref close" @click="shown = false">{{ $t('item.linkButtonCancel') }}</a>
                <input type="submit" class="lpButton" :value="$t('item.linkButtonSave')">
            </div>
        </form>
    </modal>
</template>

<script>
import modal from './modal.vue';
import { registerDialogOpener, unregisterDialogOpener } from '../services/dialogs';
import { isHttpUrl } from '../utils/linkify';

export default {
    name: 'ItemLink',
    components: {
        modal,
    },
    data() {
        return {
            url: '',
            item: false,
            shown: false,
        };
    },
    computed: {
        // The address typed in the field, when the public page would show it as a link too.
        openUrl() {
            const value = String(this.url || '').trim();
            return isHttpUrl(value) ? value : '';
        },
    },
    mounted() {
        registerDialogOpener('itemLink', (item) => {
            this.shown = true;
            this.item = item;
            this.url = item.url;
        });
    },
    beforeUnmount() {
        unregisterDialogOpener('itemLink');
    },
    methods: {
        addLink() {
            this.$store.commit('updateItemLink', { url: this.url, item: this.item });
            this.shown = false;
        },
    },
};
</script>

<style lang="scss">
@import "../css/_globals";

#itemLinkForm {
    display: flex;
    flex-direction: column;
    gap: $space-16;
}
</style>

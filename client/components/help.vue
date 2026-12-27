<template>
    <modal id="help" :shown="shown" @hide="shown = false">
        <h2>{{ $t('misc.helpTitle') }}</h2>

        <p>{{ $t('misc.helpGettingStarted') }}</p>
        <ol>
            <li>{{ $t('misc.helpStep1') }}</li>
            <li>{{ $t('misc.helpStep2') }}</li>
            <li>{{ $t('misc.helpStep3') }}</li>
        </ol>
        <hr>
        <strong>{{ $t('misc.helpQtyWornTitle') }}</strong>
        <p>{{ $t('misc.helpQtyWornText') }}</p>
        <hr>
        <strong>{{ $t('misc.helpLinkedItemsTitle') }}</strong>
        <p>{{ $t('misc.helpLinkedItemsText') }}</p>
        <hr>
        <p><a class="lpHref" href="/help" target="_blank">{{ $t('help.link') }}</a></p>
        <p><a class="lpHref" href="mailto:support@zenpak.app">{{ $t('misc.helpEmailCta') }}</a></p>
    </modal>
</template>

<script>
import modal from './modal.vue';
import { registerDialogOpener, unregisterDialogOpener } from '../services/dialogs';

export default {
    name: 'Help',
    components: {
        modal,
    },
    data() {
        return {
            shown: false,
        };
    },
    mounted() {
        registerDialogOpener('help', () => {
            this.shown = true;
        });
    },
    beforeUnmount() {
        unregisterDialogOpener('help');
    },
};
</script>

<style lang="scss">

#help {
    width: min(800px, calc(100vw - 32px));
}

</style>

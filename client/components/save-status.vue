<template>
    <span v-if="status" class="headerItem headerIconItem lpSaveStatus" :class="`lpSaveStatus-${status}`">
        <button v-if="status === 'error'" type="button" class="lpTarget lpSaveStatusRetry" :title="label" :aria-label="label" @click="retry">
            <icon name="cloud-off" :size="18" />
        </button>
        <span v-else class="lpSaveStatusIcon" :title="label">
            <icon :name="status === 'saving' ? 'cloud-upload' : 'cloud-check'" :size="18" />
        </span>
        <!-- Only a failure is announced: "saving" and "saved" alternate on every edit. -->
        <span class="lpSrOnly" role="status">{{ status === 'error' ? label : '' }}</span>
    </span>
</template>

<script>
import icon from './icon.vue';

// Tells a signed-in user whether their edits have reached the server (lighterpack#200).
export default {
    name: 'SaveStatus',
    components: { icon },
    computed: {
        status() {
            const { state } = this.$store;
            if (!state.loggedIn || state.saveType !== 'remote' || !state.library) return null;
            if (state.saveError) return 'error';
            if (state.isSaving || state.hasPendingSave) return 'saving';
            return 'saved';
        },
        label() {
            if (this.status === 'error') return this.$t('dash.saveStatusFailed');
            if (this.status === 'saving') return this.$t('dash.saveStatusSaving');
            return this.$t('dash.saveStatusSaved');
        },
    },
    methods: {
        retry() {
            this.$store.commit('requestSaveRetry');
        },
    },
};
</script>

<style lang="scss">
@import "../css/_globals";

.lpSaveStatus {
    color: $color-text-muted;
}

.lpSaveStatusIcon {
    display: inline-flex;
}

// Only the retry button needs a finger-sized width: on a phone that room goes to the list title.
@media (max-width: $bp-tablet) {
    .lpSaveStatus:not(.lpSaveStatus-error) {
        min-width: 0;
    }
}

.lpSaveStatusRetry {
    align-items: center;
    background: none;
    border: 0;
    color: $color-danger;
    cursor: pointer;
    display: inline-flex;
    justify-content: center;
    padding: 0;

    &:hover {
        color: $color-danger-hover;
    }
}
</style>

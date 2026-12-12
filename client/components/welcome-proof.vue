<template>
    <section class="lpWelcomeProof">
        <div class="lpWelcomeProofHeader">
            <span class="lpWelcomeProofEyebrow">{{ $t('misc.productPreview') }}</span>
            <div class="lpWelcomeProofTabs">
                <button
                    v-for="tab in tabs"
                    :key="tab.id"
                    class="lpWelcomeProofTab"
                    :class="{ lpWelcomeProofTabActive: activeTab === tab.id }"
                    @click="activeTab = tab.id"
                >
                    {{ tab.label }}
                </button>
            </div>
        </div>

        <div class="lpWelcomeScreenshotFrame">
            <div class="lpWelcomeScreenshotChrome">
                <span class="lpWelcomeScreenshotDot" />
                <span class="lpWelcomeScreenshotDot" />
                <span class="lpWelcomeScreenshotDot" />
                <span class="lpWelcomeScreenshotLabel">{{ activeTabData.label }}</span>
            </div>
            <div class="lpWelcomeScreenshotBody">
                <img
                    id="lpWelcomeScreenshot"
                    :src="activeTabData.src"
                    :alt="activeTabData.label"
                >
            </div>
        </div>
    </section>
</template>

<script>
import { DEFAULT_LOCALE, normalizeLocale } from '../../shared/locales';

// One screenshot per language and tab (public/images/screenshot-<tab>-<language>.png);
// test/unit-locale-registry.js fails when a language has no set of its own.
export default {
    name: 'WelcomeProof',
    data() {
        return {
            activeTab: 'gear',
        };
    },
    computed: {
        shotLanguage() {
            return normalizeLocale(this.$i18n.locale) || DEFAULT_LOCALE;
        },
        tabs() {
            const shot = (id) => `/images/screenshot-${id}-${this.shotLanguage}.png`;
            return [
                { id: 'gear', label: this.$t('misc.proofTabGearLibrary'), src: shot('gear') },
                { id: 'list', label: this.$t('misc.proofTabPackList'), src: shot('list') },
                { id: 'community', label: this.$t('misc.proofTabCommunity'), src: shot('community') },
            ];
        },
        activeTabData() {
            return this.tabs.find((t) => t.id === this.activeTab);
        },
    },
};
</script>

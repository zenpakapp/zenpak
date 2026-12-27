<template>
    <div class="lpReading lpHelp">
        <nav class="lpReadingNav">
            <router-link to="/">
                {{ $t('misc.backToZenPak') }}
            </router-link>
        </nav>
        <h1>{{ $t('misc.helpTitle') }}</h1>
        <p>{{ $t('help.deck') }}</p>

        <ul class="lpHelpContents">
            <li v-for="topic in topics" :key="topic.id">
                <router-link :to="{ hash: `#${topic.id}` }">
                    {{ $t(`help.${topic.key}Q`) }}
                </router-link>
            </li>
        </ul>

        <section v-for="topic in topics" :key="topic.id">
            <h2 :id="topic.id">
                {{ $t(`help.${topic.key}Q`) }}
            </h2>
            <p class="lpHelpAnswer" v-text="$t(`help.${topic.key}A`, labels)" />
            <p v-if="topic.link">
                <a class="lpHref" :href="topic.link.href">{{ $t(topic.link.label) }}</a>
            </p>
        </section>

        <p class="lpHelpContact">
            <a class="lpHref" href="mailto:support@zenpak.app">{{ $t('misc.helpEmailCta') }}</a>
        </p>
        <blackout-footer />
    </div>
</template>

<script>
import blackoutFooter from '../components/blackout-footer.vue';
import { HELP_LABELS, HELP_TOPICS } from '../data/help-topics';

export default {
    name: 'HelpView',
    components: { blackoutFooter },
    computed: {
        topics() {
            return HELP_TOPICS;
        },
        labels() {
            return Object.fromEntries(Object.entries(HELP_LABELS).map(([name, key]) => [name, this.$t(key)]));
        },
    },
    mounted() {
        document.title = `${this.$t('misc.helpTitle')} — ZenPak`;
        // On a first load the router scrolls before the page exists; later clicks go through its scrollBehavior.
        const target = document.getElementById(this.$route.hash.slice(1));
        if (target) target.scrollIntoView();
    },
};
</script>

<style lang="scss">
@import "../css/_reading";

.lpHelp {
    .lpHelpContents {
        border-bottom: 1px solid $color-border;
        list-style: none;
        margin: $space-20 0 0;
        padding: 0 0 $space-20;

        a {
            color: $color-accent-text;
            display: inline-block;
            font-size: $fontSize-md;
            padding: $space-6 0;
            text-decoration: none;

            &:hover { text-decoration: underline; }
        }
    }

    // One line of the text is one paragraph.
    .lpHelpAnswer {
        white-space: pre-line;
    }

    .lpHelpContact {
        margin-top: $space-40;
    }
}
</style>

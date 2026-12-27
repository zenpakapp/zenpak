<template>
    <div class="lpReading">
        <nav class="lpReadingNav">
            <router-link to="/">
                {{ $t('misc.backToZenPak') }}
            </router-link>
        </nav>
        <h1>{{ $t('news.title') }}</h1>
        <p>{{ $t('news.deck') }}</p>

        <article v-for="entry in entries" :id="entry.date" :key="entry.date" class="lpNewsEntry">
            <time :datetime="entry.date">{{ formatDate(entry.date) }}</time>
            <h2>{{ entry.title }}</h2>
            <ul>
                <li v-for="item in entry.items" :key="item">
                    {{ item }}
                </li>
            </ul>
        </article>

        <p class="lpNewsAll">
            <a class="lpHref" href="https://github.com/zenpakapp/zenpak/commits/main" target="_blank" rel="noopener">{{ $t('news.allChanges') }}</a>
        </p>
        <blackout-footer />
    </div>
</template>

<script>
import blackoutFooter from '../components/blackout-footer.vue';
import { useNews } from '../composables/useNews';
import changelog from '../data/changelog';

export default {
    name: 'ChangelogView',
    components: { blackoutFooter },
    setup() {
        const { markNewsSeen } = useNews();
        return { markNewsSeen };
    },
    computed: {
        entries() {
            return changelog[this.$i18n.locale] || changelog.en;
        },
    },
    mounted() {
        document.title = `${this.$t('news.title')} — ZenPak`;
        this.markNewsSeen();
    },
    methods: {
        formatDate(date) {
            return new Intl.DateTimeFormat(this.$i18n.locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
        },
    },
};
</script>

<style lang="scss">
@import "../css/_reading";

.lpReading .lpNewsEntry {
    border-top: 1px solid $color-border;
    margin-top: $space-32;
    padding-top: $space-24;

    time {
        color: $color-text-muted;
        font-size: $fontSize-ui;
    }

    h2 {
        margin-top: $space-4;
    }

    ul {
        padding-left: $space-18;
    }

    li {
        color: $color-text-muted;
        font-size: $fontSize-md;
        line-height: 1.6;
        margin-bottom: $space-8;
        max-width: 58ch;
        text-wrap: pretty;
    }
}

.lpReading .lpNewsAll {
    margin-top: $space-40;
}
</style>

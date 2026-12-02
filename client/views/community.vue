<style lang="scss">
@import "../css/_community";
</style>

<template>
    <main class="lpCommunity">
        <nav class="lpCommunityNav">
            <router-link to="/">
                {{ $t('public.backToZenPak') }}
            </router-link>
        </nav>

        <div class="lpCommunityHeader">
            <h1>{{ $t('dash.community') }}</h1>
        </div>

        <div class="lpCommunityTabs">
            <button
                class="lpCommunityTab"
                :class="{ active: activeTab === 'discover' }"
                @click="setTab('discover')"
            >
                {{ $t('community.tabDiscover') }}
            </button>
            <button
                class="lpCommunityTab"
                :class="{ active: activeTab === 'feed' }"
                :aria-disabled="!canSeeFeed || undefined"
                data-tab="feed"
                @click="canSeeFeed ? setTab('feed') : (showFeedHint = !showFeedHint)"
            >
                {{ $t('community.tabFeed') }}
            </button>
            <button
                class="lpCommunityTab"
                :class="{ active: activeTab === 'people' }"
                @click="setTab('people')"
            >
                {{ $t('community.tabPeople') }}
            </button>
            <button
                v-if="isModerator"
                class="lpCommunityTab"
                :class="{ active: activeTab === 'moderation' }"
                @click="setTab('moderation')"
            >
                {{ $t('community.tabModeration') }}
            </button>
        </div>
        <p v-if="showFeedHint && !canSeeFeed" class="lpCommunityFeedHint" role="status">
            {{ $t('community.feedSignInHint') }}
            <router-link to="/welcome">
                {{ $t('community.feedSignInLink') }}
            </router-link>
        </p>

        <!-- Discover tab -->
        <div v-if="activeTab === 'discover'">
            <div class="lpCommunitySort">
                <button
                    class="lpCommunitySortBtn"
                    :class="{ active: discoverSort === 'recent' }"
                    data-sort="recent"
                    @click="changeDiscoverSort('recent')"
                >
                    {{ $t('community.sortRecent') }}
                </button>
                <button
                    class="lpCommunitySortBtn"
                    :class="{ active: discoverSort === 'popular' }"
                    data-sort="popular"
                    @click="changeDiscoverSort('popular')"
                >
                    {{ $t('community.sortPopular') }}
                </button>
            </div>

            <div class="lpCommunitySearch lpCommunityDiscoverSearch">
                <input
                    v-model="searchQuery"
                    type="search"
                    class="lpCommunitySearchInput"
                    :aria-label="$t('community.searchListsPlaceholder')"
                    :placeholder="$t('community.searchListsPlaceholder')"
                    @input="onSearchInput"
                >
                <button
                    ref="discoverFiltersToggle"
                    type="button"
                    class="lpCommunityFilterToggle"
                    :aria-expanded="showDiscoverFilters"
                    aria-controls="discover-filters"
                    @click="showDiscoverFilters = !showDiscoverFilters"
                >
                    {{ $t('community.filters') }}
                    <span v-if="activeFilterCount" class="lpCommunityFilterCount">{{ activeFilterCount }}</span>
                    <icon :name="showDiscoverFilters ? 'chevron-up' : 'chevron-down'" :size="14" />
                </button>
                <div id="discover-filters" class="lpCommunityMoreFilters" :class="{ lpFiltersOpen: showDiscoverFilters }">
                <input
                    ref="discoverDestination"
                    v-model="filterDestination"
                    type="text"
                    :maxlength="limits.destination"
                    class="lpCommunityFilterInput lpCommunityFilterDestination"
                    :aria-label="$t('list.destination')"
                    :placeholder="$t('list.destination')"
                    @input="onFilterInput"
                >
                <input
                    v-model="filterMinWeight"
                    type="number"
                    min="0"
                    step="0.1"
                    class="lpCommunityFilterInput"
                    :placeholder="$t('community.filterMinKgPlaceholder')"
                    :aria-label="$t('community.ariaMinWeight')"
                    :title="$t('community.ariaMinWeight')"
                    @input="onFilterInput"
                >
                <input
                    v-model="filterMaxWeight"
                    type="number"
                    min="0"
                    step="0.1"
                    class="lpCommunityFilterInput"
                    :placeholder="$t('community.filterMaxKgPlaceholder')"
                    :aria-label="$t('community.ariaMaxWeight')"
                    :title="$t('community.ariaMaxWeight')"
                    @input="onFilterInput"
                >
                </div>
            </div>

            <div class="lpFilterChips lpCommunityChips" :class="{ lpFiltersOpen: showDiscoverFilters }">
                <div v-for="group in filterChipGroups" :key="group.id" class="lpFilterChipGroup">
                    <button
                        v-for="chip in group.chips"
                        :key="chip.field + chip.value"
                        type="button"
                        class="lpFilterChip"
                        :class="{ lpFilterChipOn: chip.on }"
                        :aria-pressed="chip.on"
                        @click="toggleFilterChip(chip)"
                    >
                        {{ chip.label }}
                    </button>
                </div>
                <button v-if="activeFilterCount" type="button" class="lpFilterReset" @click="resetDiscoverFilters">
                    {{ $t('community.filterReset') }}
                </button>
            </div>

            <p v-if="discoverLoading && discoverLists.length === 0" class="lpCommunityEmpty">
                {{ $t('community.loading') }}
            </p>
            <p v-else-if="discoverError" class="lpCommunityEmpty">
                {{ $t('community.discoverLoadError') }}
            </p>
            <p v-else-if="discoverLists.length === 0" class="lpCommunityEmpty">
                {{ $t(activeFilterCount || searchQuery.trim() ? 'community.emptyDiscoverFiltered' : 'community.emptyDiscoverNone') }}
            </p>
            <template v-else>
                <div class="lpCommunityDiscoverLayout" :class="{ lpCommunityDiscoverWithPopular: showPopularPacks }">
                    <section class="lpCommunityResults">
                        <div v-for="group in discoverGroups" :key="group.featured" :class="{ lpCommunityFeatured: group.featured }">
                            <div v-if="group.featured" class="lpCommunityFeaturedLabel">
                                {{ $t('community.featuredLabel') }}
                            </div>
                            <div
                                v-for="list in group.lists"
                                :key="list.externalId"
                                class="lpCommunityCard"
                                :class="{ lpCommunityCardFeatured: group.featured }"
                                role="link"
                                tabindex="0"
                                @click="$router.push(communityListTo(list))"
                                @keydown.enter.self="$router.push(communityListTo(list))"
                            >
                                <div class="lpCommunityCardIdentity">
                                    <div class="lpCommunityCardName">
                                        {{ list.name }}
                                    </div>
                                    <div class="lpCommunityCardAuthor">
                                        <span class="lpInvisible">{{ $t('public.byAuthor') }}</span> <PersonAvatar :avatar-url="list.authorAvatarUrl" :display-name="list.authorDisplayName" :username="list.author" /> <router-link :to="communityProfileTo(list.author)" @click.stop>
                                            {{ listAuthorName(list) }}
                                        </router-link>
                                        <span v-if="list.authorTier === 'guide'" class="lpCommunityBadge">{{ tierLabel('guide') }}</span>
                                        <span v-else-if="list.authorTier === 'trail'" class="lpCommunityBadge">{{ tierLabel('trail') }}</span>
                                    </div>
                                    <div v-if="listSourceName(list)" class="lpCommunityCardSource">
                                        {{ $t('dash.source') }} <router-link :to="communityProfileTo(list.sourceOwnerUsername)" @click.stop>
                                            {{ listSourceName(list) }}
                                        </router-link>
                                    </div>
                                </div>
                                <div class="lpCommunityCardMetrics">
                                    <strong
                                        v-if="list.totalBaseWeight > 0"
                                        class="lpCommunityWeight lpCommunityCardWeight"
                                        :title="$t('community.metaBase', { weight: formatWeight(list.totalBaseWeight) })"
                                    >
                                        <icon name="scale" class="lpIconCompact" />
                                        <span class="lpInvisible">{{ $t('public.baseWeight') }} :</span>
                                        <span>{{ formatWeight(list.totalBaseWeight) }}</span>
                                    </strong>
                                    <div class="lpCommunityCardMeta">
                                        <span v-if="list.totalQty" class="lpCommunityCardMetaItem">{{ $tc('community.metaItems', list.totalQty) }}</span>
                                        <span v-if="list.viewCount" class="lpCommunityCardMetaItem">{{ $tc('community.metaViews', list.viewCount) }}</span>
                                        <span v-if="list.copyCount" class="lpCommunityCardMetaItem">{{ $tc('community.metaCopies', list.copyCount) }}</span>
                                        <time v-if="Date.parse(list.updatedAt) > 0" class="lpCommunityCardMetaItem" :datetime="list.updatedAt">{{ timeAgo(list.updatedAt) }}</time>
                                    </div>
                                </div>
                                <list-card-tags :list="list" class="lpCommunityTags">
                                    <template #destination>
                                        <button
                                            type="button"
                                            class="lpListCardTag lpCommunityDestinationTag"
                                            :aria-label="$t('community.filterByDestination', { destination: list.destination })"
                                            @click.stop="filterByDestination(list.destination)"
                                        >
                                            <icon name="map-pin" class="lpIconCompact" />
                                            <span>{{ list.destination }}</span>
                                        </button>
                                    </template>
                                </list-card-tags>
                            </div>
                        </div>
                        <button v-if="discoverHasMore" class="lpCommunityLoadMore" :disabled="discoverLoading" @click="discoverLoadMore">
                            {{ discoverLoading ? $t('community.loading') : $t('community.feedLoadMore') }}
                        </button>
                    </section>
                    <aside v-if="showPopularPacks" class="lpCommunityPopular" :aria-label="$t('community.ariaPopularPacks')">
                        <div class="lpCommunityPopularTitle">
                            {{ $t('community.popularPacksTitle') }}
                        </div>
                        <p v-if="popularLoading" class="lpCommunityPopularEmpty">
                            {{ $t('community.loading') }}
                        </p>
                        <div
                            v-for="list in popularLists"
                            :key="'popular-' + list.externalId"
                            class="lpCommunityPopularItem"
                            role="link"
                            tabindex="0"
                            @click="$router.push(communityListTo(list))"
                            @keydown.enter="$router.push(communityListTo(list))"
                        >
                            <span class="lpCommunityPopularName">{{ list.name }}</span>
                            <router-link class="lpCommunityPopularAuthor" :to="communityProfileTo(list.author)" @click.stop>
                                {{ listAuthorName(list) }}
                            </router-link>
                            <span v-if="listSourceName(list)" class="lpCommunityPopularSource">
                                {{ $t('dash.source') }} <router-link :to="communityProfileTo(list.sourceOwnerUsername)" @click.stop>{{ listSourceName(list) }}</router-link>
                            </span>
                            <div class="lpCommunityPopularMeta">
                                <span>{{ $tc('community.metaViews', list.viewCount || 0) }}</span>
                                <span
                                    v-if="list.totalBaseWeight > 0"
                                    class="lpCommunityWeight"
                                    :title="$t('community.metaBase', { weight: formatWeight(list.totalBaseWeight) })"
                                >
                                    <icon name="scale" class="lpIconCompact" />
                                    <span class="lpInvisible">{{ $t('public.baseWeight') }} :</span>
                                    <span>{{ formatWeight(list.totalBaseWeight) }}</span>
                                </span>
                            </div>
                        </div>
                    </aside>
                </div>
            </template>
        </div>

        <!-- People tab -->
        <community-people v-if="activeTab === 'people'" />

        <!-- My Feed tab -->
        <div v-if="activeTab === 'feed'">
            <p v-if="feedLoading && feedEvents.length === 0" class="lpCommunityEmpty">
                {{ $t('community.loading') }}
            </p>
            <p v-else-if="feedError" class="lpCommunityEmpty">
                {{ $t('community.feedLoadError') }}
            </p>
            <p v-else-if="feedEvents.length === 0" class="lpCommunityEmpty">
                {{ $t('community.emptyFeedNone') }}
            </p>
            <template v-else>
                <article v-for="event in feedEvents" :key="String(event._id)" class="lpCommunityEvent">
                    <router-link :to="communityProfileTo(event.author)" class="lpCommunityEventAvatar" :aria-label="event.author">
                        <img loading="lazy" v-if="event.avatarUrl" :src="event.avatarUrl" alt="">
                        <span v-else>{{ event.author.charAt(0).toUpperCase() }}</span>
                    </router-link>
                    <div class="lpCommunityEventBody">
                        <div class="lpCommunityEventLine">
                            <router-link :to="communityProfileTo(event.author)">
                                {{ event.author }}
                            </router-link>
                            <span v-if="event.authorTier === 'guide'" class="lpCommunityBadge">{{ tierLabel('guide') }}</span>
                            <span v-else-if="event.authorTier === 'trail'" class="lpCommunityBadge">{{ tierLabel('trail') }}</span>
                            <span> {{ eventLabel(event.type) }}</span>
                        </div>
                        <router-link
                            v-if="event.listName && event.listExternalId"
                            :to="communityListTo({ externalId: event.listExternalId })"
                            class="lpCommunityEventList lpCommunityEventListLink"
                        >
                            {{ event.listName }}
                        </router-link>
                        <div v-else-if="event.listName" class="lpCommunityEventList">
                            {{ event.listName }}
                        </div>
                        <div v-else-if="event.listDeleted" class="lpCommunityEventList lpCommunityEventListDeleted">
                            {{ $t('community.listNoLongerAvailable') }}
                        </div>
                        <div class="lpCommunityEventTime">
                            {{ timeAgo(event.createdAt) }}
                        </div>
                    </div>
                </article>
                <button v-if="feedHasMore" class="lpCommunityLoadMore" :disabled="feedLoading" @click="feedLoadMore">
                    {{ feedLoading ? $t('community.loading') : $t('community.feedLoadMore') }}
                </button>
            </template>
        </div>

        <!-- Moderation tab -->
        <p v-if="moderationError" class="lpCommunityEmpty">
            {{ $t(moderationError) }}
        </p>
        <community-moderation
            v-if="activeTab === 'moderation' && isModerator"
            @feature-list="featureList"
        />
    </main>
</template>

<script>
import { defineAsyncComponent } from 'vue';
import { DEBOUNCE_MS } from '../services/timings';
import { useDiscover } from '../composables/useDiscover';
import { useFeed } from '../composables/useFeed';
import { useTheme } from '../composables/useTheme';
import { FIELD_LIMITS } from '../services/field-limits';
import { fetchJson } from '../utils/utils';
import { formatRelativeTime } from '../utils/relative-time';
import { tierLabel } from '../services/tier-labels';
import Icon from '../components/icon.vue';
import PersonAvatar from '../components/person-avatar.vue';
import ListCardTags from '../components/list-card-tags.vue';
import {
    LIST_TYPE_VALUES, DURATION_VALUES, SEASON_VALUES, toI18nOptions, valuesInGroup,
} from '../data/list-type-options';

const CommunityModeration = defineAsyncComponent(() => import(/* webpackChunkName: "community-moderation" */ '../components/community-moderation.vue'));
const CommunityPeople = defineAsyncComponent(() => import(/* webpackChunkName: "community-people" */ '../components/community-people.vue'));

export default {
    name: 'CommunityView',
    components: {
        CommunityModeration, CommunityPeople, Icon, ListCardTags, PersonAvatar,
    },
    setup() {
        useTheme();
        const {
            lists: discoverLists,
            loading: discoverLoading,
            error: discoverError,
            hasMore: discoverHasMore,
            sort: discoverSort,
            setSort: setDiscoverSort,
            setQuery: setDiscoverQuery,
            setFilters: setDiscoverFilters,
            load: discoverLoad,
            loadMore: discoverLoadMore,
        } = useDiscover();

        const {
            lists: popularLists,
            loading: popularLoading,
            load: popularLoad,
        } = useDiscover({ sort: 'popular', limit: 5 });

        const {
            events: feedEvents,
            loading: feedLoading,
            error: feedError,
            hasMore: feedHasMore,
            load: feedLoad,
            loadMore: feedLoadMore,
        } = useFeed();

        discoverLoad();
        popularLoad();

        return {
            discoverLists,
            discoverLoading,
            discoverError,
            discoverHasMore,
            discoverSort,
            setDiscoverSort,
            setDiscoverQuery,
            setDiscoverFilters,
            discoverLoadMore,
            popularLists,
            popularLoading,
            feedEvents,
            feedLoading,
            feedError,
            feedHasMore,
            feedLoad,
            feedLoadMore,
        };
    },
    data() {
        return {
            activeTab: this.tabFromPath(this.$route.path),
            searchQuery: '',
            searchTimeout: null,
            filterTimeout: null,
            limits: FIELD_LIMITS,
            filterSeason: '',
            filterType: '',
            filterDuration: '',
            // Phone only: the filters fold away so the first list shows without a long scroll.
            showDiscoverFilters: false,
            filterDestination: '',
            filterMinWeight: '',
            filterMaxWeight: '',
            isModerator: false,
            moderationError: null,
            showFeedHint: false,
        };
    },
    computed: {
        // One chip per season, duration and list type. Each group takes one value at a time (the
        // server filters on one), and a second click on the active chip clears it.
        // The gear level (3 or 4 seasons) and the seasons share one filter value but are two
        // groups on screen, so "3 seasons" is not read as one more season.
        filterChipGroups() {
            const groups = [
                { id: 'gearLevel', field: 'season', current: this.filterSeason, values: valuesInGroup(SEASON_VALUES, 'gearLevel') },
                { id: 'season', field: 'season', current: this.filterSeason, values: valuesInGroup(SEASON_VALUES, 'season') },
                { id: 'duration', field: 'duration', current: this.filterDuration, values: DURATION_VALUES },
                { id: 'type', field: 'type', current: this.filterType, values: LIST_TYPE_VALUES },
            ];
            return groups.map(({
                id, field, current, values,
            }) => ({
                id,
                chips: toI18nOptions(values, (key) => this.$t(key)).map(({ value, label }) => ({
                    field, value, label, on: current === value,
                })),
            }));
        },
        canSeeFeed() {
            return Boolean(this.$store.state.loggedIn);
        },
        showPopularPacks() {
            return this.discoverSort === 'recent' && (this.popularLoading || this.popularLists.length > 0);
        },
        discoverGroups() {
            return [true, false].map((featured) => ({
                featured,
                lists: this.discoverLists.filter((list) => Boolean(list.featured) === featured),
            })).filter((group) => group.lists.length);
        },
        activeFilterCount() {
            return [this.filterSeason, this.filterType, this.filterDuration, this.filterDestination.trim(),
                this.filterMinWeight !== '' || this.filterMaxWeight !== ''].filter(Boolean).length;
        },
    },
    created() {
        if (this.canSeeFeed && this.activeTab === 'feed') this.feedLoad();
        if (this.canSeeFeed) this.fetchModeratorFlag();
    },
    methods: {
        tierLabel,
        tabFromPath(path) {
            if (path.endsWith('/feed')) return 'feed';
            if (path.endsWith('/people')) return 'people';
            return 'discover';
        },
        setTab(tab) {
            this.activeTab = tab;
            const path = { feed: '/community/feed', people: '/community/people' }[tab] || '/community';
            if (this.$route.path !== path) this.$router.replace(path);
            if (tab === 'feed' && this.feedEvents.length === 0) this.feedLoad();
        },
        onSearchInput() {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => {
                this.setDiscoverQuery(this.searchQuery);
            }, 300);
        },
        onFilterInput() {
            clearTimeout(this.filterTimeout);
            this.filterTimeout = setTimeout(this.applyDiscoverFilters, DEBOUNCE_MS);
        },
        toggleFilterChip({ field, value, on }) {
            const next = on ? '' : value;
            if (field === 'season') this.filterSeason = next;
            else if (field === 'duration') this.filterDuration = next;
            else this.filterType = next;
            this.applyDiscoverFilters();
        },
        applyDiscoverFilters() {
            this.setDiscoverFilters({
                season: this.filterSeason,
                type: this.filterType,
                duration: this.filterDuration,
                destination: this.filterDestination,
                minWeightKg: this.filterMinWeight,
                maxWeightKg: this.filterMaxWeight,
            });
        },
        filterByDestination(destination) {
            clearTimeout(this.filterTimeout);
            this.filterDestination = destination;
            this.showDiscoverFilters = true;
            this.$nextTick(() => this.$refs.discoverDestination.focus());
            this.applyDiscoverFilters();
        },
        resetDiscoverFilters() {
            clearTimeout(this.filterTimeout);
            this.filterSeason = '';
            this.filterType = '';
            this.filterDuration = '';
            this.filterDestination = '';
            this.filterMinWeight = '';
            this.filterMaxWeight = '';
            this.applyDiscoverFilters();
        },
        changeDiscoverSort(value) {
            this.searchQuery = '';
            this.setDiscoverSort(value);
        },
        eventLabel(type) {
            if (type === 'list.published') return this.$t('community.eventPublished');
            if (type === 'list.made-public') return this.$t('community.eventMadePublic');
            if (type === 'list.updated') return this.$t('community.eventUpdated');
            return this.$t('community.eventGearUpdated');
        },
        communityListTo(list) {
            return { path: `/p/${list.externalId}`, query: { from: 'community' } };
        },
        communityProfileTo(username) {
            return { path: `/u/${username}`, query: { from: 'community' } };
        },
        listAuthorName(list) {
            return list.authorDisplayName || list.author;
        },
        listSourceName(list) {
            if (!list.sourceOwnerUsername || list.sourceOwnerUsername === list.author) return '';
            return list.sourceOwnerName || list.sourceOwnerUsername;
        },
        formatWeight(mg) {
            const kg = mg / 1000000;
            return kg >= 1 ? `${kg.toFixed(1)} kg` : `${Math.round(mg / 1000)} g`;
        },
        timeAgo(dateStr) {
            return formatRelativeTime(dateStr, this.$i18n.locale, (...args) => this.$t(...args));
        },
        async featureList(externalId) {
            this.moderationError = null;
            try {
                const data = await fetchJson(`/api/reports/feature/${externalId}`, { method: 'POST' });
                const list = this.discoverLists.find((l) => l.externalId === externalId);
                if (list) list.featured = data.featured;
            } catch {
                this.moderationError = 'community.moderationFeatureError';
            }
        },
        async fetchModeratorFlag() {
            try {
                const data = await fetchJson('/api/auth/me');
                this.isModerator = Boolean(data.isModerator);
            } catch {
                this.isModerator = false;
            }
        },
    },
};
</script>

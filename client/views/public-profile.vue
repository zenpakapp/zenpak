<template>
    <HreflangLinks :href="canonicalBase + $route.path" />
    <main class="lpPublicProfile">
        <meta v-if="profile && !profile.allowSearchIndexing" name="robots" content="noindex">

        <nav v-if="!error" class="lpPublicNav">
            <span class="lpPublicProfileNavLeft">
                <router-link :to="backTo">{{ $t(backLabelKey) }}</router-link>
            </span>
            <span class="lpPublicProfileNavRight">
                <router-link v-if="backTo !== '/community'" to="/community">{{ $t('public.backToCommunity') }}</router-link>
                <router-link v-if="showAppLink" :to="$store.state.loggedIn ? '/' : '/welcome'">
                    {{ $store.state.loggedIn ? $t('public.openApp') : $t('public.joinZenPak') }}
                </router-link>
                <ThemeToggle v-if="!$store.state.loggedIn" show-label />
            </span>
        </nav>

        <public-skeleton v-if="isLoading" variant="profile" />
        <div v-else-if="error" class="lpPublicError">
            <div class="lpPublicErrorIcon">
                ×
            </div>
            <h2 v-if="error === 'Profile not found.'">
                {{ $t('public.profileNotFoundTitle') }}
            </h2>
            <p v-if="error === 'Profile not found.'" class="lpPublicErrorSub">
                {{ $t('public.profileNotFoundSub') }}
            </p>
            <h2 v-else>
                {{ $t('public.unableToLoadProfile') }}
            </h2>
            <router-link :to="$store.state.loggedIn ? '/' : '/welcome'" class="lpPublicErrorBack">
                {{ $store.state.loggedIn ? $t('public.backToZenPak') : $t('public.joinZenPak') }}
            </router-link>
        </div>
        <template v-else-if="profile">
            <!-- Hero -->
            <div class="lpPublicHero">
                <div class="lpPublicHeroInner">
                    <div class="lpPublicAvatar" :class="{ lpPublicAvatarImage: profile.avatarUrl }">
                        <img v-if="profile.avatarUrl" :src="profile.avatarUrl" :alt="profile.displayName">
                        <span v-else :style="{ background: avatarBgColor, color: '#fff' }">{{ avatarLetter }}</span>
                    </div>
                    <div class="lpPublicHeroMeta">
                        <div class="lpPublicNameRow">
                            <h1 class="lpPublicName">
                                {{ profile.displayName }}
                            </h1>
                            <span v-if="isCreator" class="lpPublicBadge">{{ tierLabel('guide') }}</span>
                            <span v-else-if="isSupporter" class="lpPublicBadge">{{ tierLabel('trail') }}</span>
                        </div>
                        <p v-if="profile.bio" class="lpPublicBio">
                            {{ profile.bio }}
                        </p>
                        <div class="lpPublicStats">
                            <span><strong>{{ lists.length }}</strong> {{ $tc('public.statListCount', lists.length) }}</span>
                            <span><strong>{{ followerCount }}</strong> {{ $tc('public.statFollowers', followerCount) }}</span>
                            <span><strong>{{ followingCount }}</strong> {{ $tc('public.statFollowing', followingCount) }}</span>
                        </div>
                        <ul v-if="safeLinks.length" class="lpPublicLinks">
                            <li v-for="link in safeLinks" :key="link.url">
                                <a :href="link.url" target="_blank" :rel="ugcRel">{{ link.label || link.url }}</a>
                            </li>
                        </ul>
                        <div v-if="profile.gearPhilosophy && profile.gearPhilosophy.length" class="lpPublicTags">
                            <span v-for="tag in profile.gearPhilosophy" :key="tag" class="lpPublicTag">{{ tag }}</span>
                        </div>
                    </div>
                    <div v-if="isLoggedIn && !isOwnProfile" class="lpPublicHeroActions">
                        <button
                            class="lpFollowBtn"
                            :class="{ lpFollowBtnActive: following }"
                            :disabled="followLoading"
                            @click="toggleFollow"
                        >
                            {{ following ? $t('public.following') : $t('public.follow') }}
                        </button>
                        <report-button
                            target-type="user"
                            :target-id="$route.params.username"
                        />
                    </div>
                </div>
            </div>

            <!-- Listes -->
            <section v-if="lists && lists.length" aria-labelledby="public-lists-heading">
                <h2 id="public-lists-heading" class="lpPublicListsHeader">
                    {{ $t('public.publicLists') }}
                </h2>
                <input
                    v-if="lists.length > filterMinLists"
                    v-model="listFilter"
                    type="search"
                    class="lpPublicListSearch"
                    :aria-label="$t('public.filterLists')"
                    :placeholder="$t('public.filterLists')"
                >
                <div v-if="lists.length > filterMinLists && availableTags.length" class="lpFilterChips">
                    <div v-for="group in availableTagGroups" :key="group.id" class="lpFilterChipGroup">
                        <button
                            v-for="tag in group.tags"
                            :key="tag.key"
                            type="button"
                            class="lpFilterChip"
                            :class="{ lpFilterChipOn: activeTags.includes(tag.key) }"
                            :aria-pressed="activeTags.includes(tag.key)"
                            @click="toggleTag(tag.key)"
                        >
                            {{ tag.label }}
                        </button>
                    </div>
                    <button v-if="activeTags.length || listFilter.trim()" type="button" class="lpFilterReset" @click="resetListFilters">
                        {{ $t('community.filterReset') }}
                    </button>
                </div>
                <p v-if="!filteredLists.length" class="lpPublicNoMatch">
                    {{ $t('public.noListMatch') }}
                </p>
                <article
                    v-for="list in filteredLists"
                    :key="list.externalId"
                    class="lpPublicListCard"
                >
                    <div class="lpPublicListCardTop">
                        <h3 class="lpPublicListName">
                            <router-link :to="listTo(list.externalId)" class="lpPublicListLink">
                                {{ list.name }}
                            </router-link>
                        </h3>
                        <div class="lpPublicListMeta">
                            <span v-if="list.totalBaseWeight" class="lpPublicListMetric">
                                <icon name="scale" class="lpIconCompact" />
                                <span class="lpInvisible">{{ $t('public.baseWeight') }} :</span>
                                {{ formatWeight(list.totalBaseWeight) }}
                            </span>
                            <span v-if="list.totalQty" class="lpPublicListMetric">
                                <icon name="package" class="lpIconCompact" />
                                <span aria-hidden="true">{{ list.totalQty }}</span>
                                <span class="lpInvisible">{{ $tc('community.metaItems', list.totalQty) }}</span>
                            </span>
                            <span v-if="list.viewCount">{{ $tc('community.metaViews', list.viewCount) }}</span>
                            <span v-if="list.copyCount">{{ $tc('community.metaCopies', list.copyCount) }}</span>
                            <time v-if="Date.parse(list.updatedAt) > 0" :datetime="list.updatedAt">{{ timeAgo(list.updatedAt) }}</time>
                        </div>
                    </div>
                    <div v-if="list.description" class="lpPublicListDesc">
                        {{ list.description }}
                    </div>
                    <list-card-tags :list="list" class="lpPublicListTags" />
                </article>
            </section>
            <p v-else style="color: var(--color-text-muted); font-size: 14px;">
                {{ $t('public.noPublicLists') }}
            </p>

            <aside v-if="affiliateDisclosure || creatorCodes.length" class="lpPublicDisclosure">
                <p v-if="affiliateDisclosure">
                    {{ affiliateDisclosure }}
                </p>
                <div v-if="creatorCodes.length" class="lpPublicCreatorCodes">
                    <strong>{{ $t('public.creatorCodes') }}</strong>
                    <ul>
                        <li v-for="cc in creatorCodes" :key="cc.code">
                            <a v-if="cc.url" :href="cc.url" target="_blank" :rel="sponsoredRel"><span v-if="cc.name">{{ cc.name }}: </span><strong>{{ cc.code }}</strong><span v-if="cc.label"> — {{ cc.label }}</span></a>
                            <span v-else><span v-if="cc.name">{{ cc.name }}: </span><strong>{{ cc.code }}</strong><span v-if="cc.label"> — {{ cc.label }}</span></span>
                        </li>
                    </ul>
                </div>
            </aside>
        </template>
    </main>
</template>

<script>
import { useRoute } from 'vue-router';
import { fetchJson } from '../utils/utils';
import { formatRelativeTime } from '../utils/relative-time';
import { useFollow } from '../composables/useFollow';
import { useTheme } from '../composables/useTheme';
import { tierLabel } from '../services/tier-labels';
import { useBackNav } from '../composables/useBackNav';
import { avatarColor, avatarInitial } from '../utils/avatar';
import ReportButton from '../components/report-button.vue';
import PublicSkeleton from '../components/public-skeleton.vue';
import HreflangLinks from '../components/hreflang-links.vue';
import Icon from '../components/icon.vue';
import ListCardTags from '../components/list-card-tags.vue';
import ThemeToggle from '../components/theme-toggle.vue';
import { SPONSORED_REL, USER_LINK_REL } from '../utils/linkify';
import {
    SEASON_VALUES, DURATION_VALUES, LIST_TYPE_VALUES, LEGACY_LIST_TYPE_VALUES,
} from '../data/list-type-options';

// Same tag fields the cards show: the filter matches the translated label a visitor reads.
const TAG_FIELDS = [
    { field: 'seasons', options: SEASON_VALUES },
    { field: 'durations', options: DURATION_VALUES },
    { field: 'listTypes', options: [...LIST_TYPE_VALUES, ...LEGACY_LIST_TYPE_VALUES] },
];

export default {
    name: 'PublicProfile',
    components: {
        HreflangLinks, Icon, ListCardTags, PublicSkeleton, ReportButton, ThemeToggle,
    },
    setup() {
        useTheme();
        const route = useRoute();
        const { backTo, backLabelKey } = useBackNav();
        const username = route.params.username;
        const {
            following,
            mode,
            loading: followLoading,
            follow: followUser,
            unfollow: unfollowUser,
        } = useFollow(username);
        return {
            following,
            mode,
            followLoading,
            followUser,
            unfollowUser,
            backTo,
            backLabelKey,
            sponsoredRel: SPONSORED_REL,
            ugcRel: USER_LINK_REL,
        };
    },
    data() {
        return {
            isLoading: true,
            error: null,
            profile: null,
            profileUsername: '',
            entitlements: null,
            lists: [],
            listFilter: '',
            activeTags: [],
            // Below this many lists a filter field is noise, so the field stays hidden.
            filterMinLists: 4,
            affiliateDisclosure: null,
            creatorCodes: [],
            followerCount: 0,
            followingCount: 0,
            isLoggedIn: false,
        };
    },
    computed: {
        canonicalBase() {
            return window.location.origin;
        },
        filteredLists() {
            const query = this.listFilter.trim().toLowerCase();
            return this.lists.filter((list) => (!query || this.searchText(list).includes(query))
                && this.activeTags.every((key) => this.hasTag(list, key)));
        },
        // Tags that at least one list carries, so every chip leads to a result.
        availableTags() {
            return TAG_FIELDS.flatMap(({ field, options }) => options
                .filter((option) => this.lists.some((list) => this.hasTag(list, `${field}:${option.value}`)))
                .map((option) => ({
                    key: `${field}:${option.value}`,
                    // The gear level (3 or 4 seasons) is its own group, apart from the seasons.
                    group: option.group === 'gearLevel' ? 'gearLevel' : field,
                    label: this.$t(option.shortI18nKey || option.i18nKey),
                })));
        },
        availableTagGroups() {
            const groups = [];
            this.availableTags.forEach((tag) => {
                let group = groups.find((entry) => entry.id === tag.group);
                if (!group) {
                    group = { id: tag.group, tags: [] };
                    groups.push(group);
                }
                group.tags.push(tag);
            });
            return groups;
        },
        safeLinks() {
            if (!this.profile || !Array.isArray(this.profile.links)) return [];
            return this.profile.links.filter((link) => {
                if (!link || !link.url) return false;
                try {
                    const parsed = new URL(link.url);
                    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
                } catch (err) {
                    return false;
                }
            });
        },
        isSupporter() {
            return this.entitlements && (this.entitlements.plan === 'supporter' || this.entitlements.plan === 'creator');
        },
        isCreator() {
            return this.entitlements && this.entitlements.plan === 'creator';
        },
        isOwnProfile() {
            return this.$store.state.loggedIn === this.$route.params.username;
        },
        avatarBgColor() {
            return avatarColor(this.$route.params.username);
        },
        avatarLetter() {
            return avatarInitial(this.profile && this.profile.displayName, this.$route.params.username);
        },
        showAppLink() {
            const appPath = this.$store.state.loggedIn ? '/' : '/welcome';
            return this.backTo !== appPath;
        },
    },
    created() {
        const username = this.$route.params.username;
        fetchJson(`/api/public/profile/${username}`)
            .then((payload) => {
                this.profile = payload.profile;
                this.profileUsername = payload.username || username;
                this.entitlements = payload.entitlements;
                this.lists = payload.lists || [];
                this.affiliateDisclosure = payload.affiliateDisclosure;
                this.creatorCodes = payload.creatorCodes || [];
                this.followerCount = payload.followerCount || 0;
                this.followingCount = payload.followingCount || 0;
                this.updateDocumentMeta();
            })
            .catch((err) => {
                this.error = err && err.status === 404 ? 'Profile not found.' : 'Unable to load this profile.';
            })
            .finally(() => {
                this.isLoading = false;
            });

        fetchJson(`/api/community/follow-status/${username}`)
            .then((data) => {
                this.isLoggedIn = true;
                this.following = data.following;
            })
            .catch((err) => {
                if (err && !(err.isUnauthorized || err.status === 404)) {
                    this.isLoggedIn = true;
                    this.following = false;
                }
            });
    },
    methods: {
        hasTag(list, key) {
            const [field, value] = key.split(':');
            return Array.isArray(list[field]) && list[field].includes(value);
        },
        resetListFilters() {
            this.listFilter = '';
            this.activeTags = [];
        },
        toggleTag(key) {
            this.activeTags = this.activeTags.includes(key)
                ? this.activeTags.filter((entry) => entry !== key)
                : [...this.activeTags, key];
        },
        searchText(list) {
            const tagLabels = TAG_FIELDS.flatMap(({ field, options }) => (Array.isArray(list[field]) ? list[field] : []).map((value) => {
                const option = options.find((entry) => entry.value === value);
                return option ? `${this.$t(option.i18nKey)} ${this.$t(option.shortI18nKey || option.i18nKey)}` : value;
            }));
            return [list.name, list.description, list.destination, ...tagLabels].filter(Boolean).join(' ').toLowerCase();
        },
        tierLabel,
        timeAgo(date) {
            return formatRelativeTime(date, this.$i18n.locale, (...args) => this.$t(...args));
        },
        updateDocumentMeta() {
            if (!this.profile) return;
            document.title = `${this.profile.displayName || 'Public profile'} - ZenPak`;
            let robots = document.querySelector('meta[name="robots"]');
            if (!this.profile.allowSearchIndexing) {
                if (!robots) {
                    robots = document.createElement('meta');
                    robots.setAttribute('name', 'robots');
                    document.head.appendChild(robots);
                }
                robots.setAttribute('content', 'noindex');
            } else if (robots) {
                robots.remove();
            }
        },
        formatWeight(mg) {
            if (!mg) return '';
            const kg = mg / 1000000;
            return kg >= 1 ? `${kg.toFixed(1)} kg` : `${Math.round(mg / 1000)} g`;
        },
        listTo(externalId) {
            const profileUsername = this.profileUsername || this.$route.params.username;
            return this.$route.query.from === 'community'
                ? { path: `/p/${externalId}`, query: { from: 'community', profile: profileUsername } }
                : `/p/${externalId}`;
        },
        async toggleFollow() {
            if (!this.isLoggedIn) return;
            if (this.following) {
                await this.unfollowUser();
                this.followerCount = Math.max(0, this.followerCount - 1);
            } else {
                const currentMode = this.mode || 'all';
                await this.followUser(currentMode);
                this.followerCount += 1;
            }
        },
    },
};
</script>

<style lang="scss">
@import "../css/_public-profile";
</style>

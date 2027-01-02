import { computed, ref } from 'vue';

// Date of the newest entry of client/data/changelog. Kept apart so the menu does not load the texts.
export const LATEST_NEWS = '2027-01-02';

const STORAGE_KEY = 'zp-news-seen';
const seen = ref(localStorage.getItem(STORAGE_KEY) || '');
const hasUnreadNews = computed(() => seen.value < LATEST_NEWS);

function markNewsSeen() {
    seen.value = LATEST_NEWS;
    localStorage.setItem(STORAGE_KEY, LATEST_NEWS);
}

export function useNews() {
    return { hasUnreadNews, markNewsSeen };
}

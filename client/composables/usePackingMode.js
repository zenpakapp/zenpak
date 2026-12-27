import { ref } from 'vue';

// Singleton module-level state: all consumers share the same packing session.
// Client-only — not SSR-safe.

let currentListId = null;

const isPackingMode = ref(false);
const packedItemIds = ref(new Set());

function storageKey(listId) {
    return `lp_packing_${listId}`;
}

function persist() {
    if (!currentListId) return;
    localStorage.setItem(storageKey(currentListId), JSON.stringify([...packedItemIds.value]));
}

// What is packed in a list according to this device, limited to the items the list still counts.
function readPacked(listId, allItemIds) {
    const raw = localStorage.getItem(storageKey(listId));
    let saved = [];
    try {
        saved = raw ? JSON.parse(raw) : [];
    } catch {
        saved = [];
        localStorage.removeItem(storageKey(listId));
    }
    const validSet = new Set(allItemIds);
    return new Set(saved.filter((id) => validSet.has(id)));
}

function activate(listId, allItemIds) {
    currentListId = listId;
    packedItemIds.value = readPacked(listId, allItemIds);
    isPackingMode.value = true;
}

function deactivate() {
    isPackingMode.value = false;
    // state preserved in localStorage — not cleared
}

function toggleItem(itemId) {
    const next = new Set(packedItemIds.value);
    if (next.has(itemId)) {
        next.delete(itemId);
    } else {
        next.add(itemId);
    }
    packedItemIds.value = next;
    persist();
}

function reset(listId = currentListId) {
    // Clears packed state but stays in packing mode — user starts over without exiting.
    if (listId) {
        localStorage.removeItem(storageKey(listId));
    }
    packedItemIds.value = new Set();
}

export function usePackingMode() {
    return {
        isPackingMode, packedItemIds, readPacked, activate, deactivate, toggleItem, reset,
    };
}

// A plan chosen on the pricing page (/?upgrade=trail or /?upgrade=guide). The visitor may have to sign in
// or sign up first, Google included, so the choice is kept for this tab until the editor opens.
const KEY = 'zenpak.pendingUpgrade';
const TIERS = ['trail', 'guide'];

export function rememberUpgradeFromUrl(search, storage = window.sessionStorage) {
    try {
        const tier = new URLSearchParams(search).get('upgrade');
        if (TIERS.includes(tier)) storage.setItem(KEY, tier);
    } catch (err) {
        // no storage: the visitor picks the plan again from the account
    }
}

export function takePendingUpgrade(storage = window.sessionStorage) {
    try {
        const tier = storage.getItem(KEY);
        storage.removeItem(KEY);
        return TIERS.includes(tier) ? tier : null;
    } catch (err) {
        return null;
    }
}

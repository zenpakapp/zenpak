const { clearCookie } = require('../services/browser-storage');
const dataTypes = require('../dataTypes.js');

const Library = dataTypes.Library;

function alertKey(alert) {
    if (!alert) return '';
    if (alert.key) return `key:${alert.key}:${JSON.stringify(alert.params || {})}`;
    const message = alert.message && alert.message.message ? alert.message.message : alert.message;
    return message ? `message:${message}` : '';
}

function pushGlobalAlert(state, alert) {
    const key = alertKey(alert);
    if (!key) return;

    // An alert with an action (undo) never replaces another one: each acts on its own removal.
    const existingIndex = alert.action ? -1 : state.globalAlerts.findIndex((existing) => alertKey(existing) === key);
    const nextAlert = {
        id: existingIndex >= 0 ? state.globalAlerts[existingIndex].id : `${Date.now()}-${Math.random()}`,
        ...(typeof alert === 'string' ? { message: alert } : alert),
    };

    if (existingIndex >= 0) state.globalAlerts.splice(existingIndex, 1, nextAlert);
    else state.globalAlerts.push(nextAlert);
}

module.exports = {
    pushGlobalAlert(state, alert) {
        pushGlobalAlert(state, alert);
    },
    removeGlobalAlert(state, alertId) {
        state.globalAlerts = state.globalAlerts.filter((alert) => alert.id !== alertId);
    },
    setSaveType(state, saveType) { state.saveType = saveType; },
    setSyncToken(state, syncToken) { state.syncToken = syncToken; },
    setLastSaveData(state, lastSaveData) { state.lastSaveData = lastSaveData; },
    setIsSaving(state, isSaving) { state.isSaving = isSaving; },
    setSaveError(state, message) { state.saveError = message || null; },
    // Asks the save plugin (store.js) to try a failed save again now.
    requestSaveRetry() {},
    markPendingSave(state) {
        state.pendingChangeSeq += 1;
        state.hasPendingSave = true;
    },
    // Only clear when no newer edit landed while the save was in flight.
    clearPendingSave(state, seq) {
        if (state.pendingChangeSeq === seq) state.hasPendingSave = false;
    },
    signout(state) {
        clearCookie('lp');
        if (navigator.sendBeacon) {
            navigator.sendBeacon('/api/auth/signout');
        } else {
            fetch('/api/auth/signout', { method: 'POST', credentials: 'same-origin', keepalive: true }).catch(() => {});
        }
        state.library = false;
        state.loggedIn = false;
        state.saveError = null;
    },
    setLoggedIn(state, loggedIn) { state.loggedIn = loggedIn; },
    setEmailVerified(state, emailVerified) { state.emailVerified = emailVerified; },
    loadLibraryData(state, libraryData) {
        const library = new Library();
        try {
            libraryData = JSON.parse(libraryData);
            library.load(libraryData);
        } catch (err) {
            pushGlobalAlert(state, {
                message: 'An error occurred while loading your data.',
            });
        }
        state.library = library;
        state.lastSaveData = JSON.stringify(library.save());
    },
    clearLibraryData(state) { state.library = false; },
    toggleSidebar(state) { state.library.showSidebar = !state.library.showSidebar; },
    setSidebarOpen(state, open) { state.library.showSidebar = open; },
    setGearRoomOpen(state, open) { state.gearRoomOpen = open; },
    setBilling(state, billing) { state.billing = billing; },
    setStripeConfigured(state, val) { state.stripeConfigured = val; },
    setInitializationStatus(state, status) { state.initializationStatus = status; },
};

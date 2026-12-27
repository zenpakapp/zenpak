<template>
    <modal id="accountSettings" :shown="shown" @hide="shown = false">
        <h2 class="accountSettingsTitle">
            {{ $t('acct.accountSettings') }}
        </h2>

        <section class="accountSection">
            <form id="accountForm" @submit.prevent="updateAccount()">
                <div class="accountFieldGroup">
                    <div class="accountField">
                        <span class="accountFieldLabel">{{ $t('acct.username') }}</span>
                        <input type="text" name="username" class="accountFieldInput" disabled :value="username">
                    </div>
                    <email-verification />
                    <div class="accountField">
                        <span class="accountFieldLabel">{{ $t('acct.currentPassword') }}</span>
                        <input v-model="currentPassword" type="password" class="accountFieldInput" :placeholder="$t('acct.requiredToMakeChanges')" name="currentPassword">
                    </div>

                    <hr class="accountFieldGroupDivider">

                    <div class="accountField">
                        <span class="accountFieldLabel">{{ $t('acct.newEmail') }}</span>
                        <input v-model="newEmail" type="email" class="accountFieldInput" :placeholder="$t('acct.leaveBlankEmail')" name="newEmail">
                    </div>

                    <hr class="accountFieldGroupDivider">

                    <div class="accountField">
                        <span class="accountFieldLabel">{{ $t('acct.newPassword') }}</span>
                        <input v-model="newPassword" type="password" class="accountFieldInput" :placeholder="$t('acct.leaveBlankPassword')" name="newPassword">
                    </div>
                    <div class="accountField">
                        <span class="accountFieldLabel">{{ $t('acct.confirmNewPassword') }}</span>
                        <input v-model="confirmNewPassword" type="password" class="accountFieldInput" :placeholder="$t('acct.repeatNewPassword')" name="confirmNewPassword">
                    </div>
                </div>

                <errors :errors="errors" />

                <div class="accountActions">
                    <button class="lpButton">
                        {{ $t('acct.saveChanges') }}
                        <spinner v-if="saving" />
                    </button>
                    <div class="accountActionsRight">
                        <a class="accountCancelLink" role="button" tabindex="0" @click="shown = false" @keydown.enter="shown = false" @keydown.space.prevent="shown = false">{{ $t('acct.cancel') }}</a>
                        <a class="accountDangerLink" role="button" tabindex="0" @click="showDeleteAccount" @keydown.enter="showDeleteAccount" @keydown.space.prevent="showDeleteAccount">{{ $t('acct.deleteAccount') }}</a>
                    </div>
                </div>
            </form>
        </section>

        <section class="accountSection">
            <h3 class="accountSectionTitle">
                {{ $t('acct.libraryBackup') }}
            </h3>
            <template v-if="hasBackup">
                <p class="accountSectionText">
                    {{ $t('acct.libraryBackupDesc') }}
                </p>
                <div class="accountBackupActions">
                    <button class="lpButton" :disabled="backupLoading" @click="downloadBackup">
                        {{ backupLoading ? $t('acct.preparing') : $t('acct.downloadBackup') }}
                    </button>
                    <button class="lpButton lpButtonSecondary" :disabled="restoreLoading" @click="triggerRestoreFile">
                        {{ restoreLoading ? $t('acct.restoring') : $t('acct.restoreFromBackup') }}
                    </button>
                </div>
                <div v-if="restoreConfirm" class="accountRestoreConfirm">
                    <p class="accountRestoreConfirmText">
                        {{ $t('acct.restoreWarning') }}
                    </p>
                    <div class="accountRestoreConfirmActions">
                        <button class="lpButton lpButtonDanger" @click="confirmRestore">
                            {{ $t('acct.yesRestore') }}
                        </button>
                        <a class="accountCancelLink" role="button" tabindex="0" @click="restoreConfirm = false; restoreFile = null" @keydown.enter="restoreConfirm = false; restoreFile = null" @keydown.space.prevent="restoreConfirm = false; restoreFile = null">{{ $t('acct.cancel') }}</a>
                    </div>
                </div>
                <input ref="restoreInput" type="file" accept=".json" style="display: none;" @change="onRestoreFile">
            </template>
        </section>

        <section class="accountSection">
            <h3 class="accountSectionTitle">
                {{ $t('acct.yourData') }}
            </h3>
            <p class="accountSectionText">
                {{ $t('acct.yourDataDesc') }}
            </p>
            <div class="accountBackupActions">
                <a class="lpButton lpButtonSecondary" href="/api/account/export" download>{{ $t('acct.downloadMyData') }}</a>
            </div>
        </section>

        <section v-if="billing && billing.stripeEnabled" class="accountSection">
            <h3 class="accountSectionTitle">
                {{ $t('acct.subscription') }}
            </h3>

            <div v-if="billing.status === 'past_due'" class="accountBillingAlert">
                {{ $t('acct.paymentFailed') }}
                <div class="accountActions">
                    <button class="lpButton lpButtonDanger" @click="openPortal()">
                        {{ $t('acct.updatePayment') }}
                    </button>
                </div>
            </div>

            <div v-if="billingError" class="accountBillingError">
                {{ billingError }}
            </div>

            <div v-if="billing.plan === 'free'" class="accountBillingUpgrade">
                <p class="accountSectionText">
                    {{ $t('acct.upgradePrompt') }}
                </p>
                <div class="accountBillingActions">
                    <div class="accountBillingOption">
                        <p class="accountSectionText">
                            <strong>{{ tierLabel('trail') }}</strong> — {{ $t('acct.kinPrice') }}
                        </p>
                        <button class="lpButton accountBillingKinBtn" @click="openCheckout('trail')">
                            {{ $t('acct.upgradeToKin') }}
                        </button>
                    </div>
                    <div class="accountBillingOption">
                        <p class="accountSectionText">
                            <strong>{{ tierLabel('guide') }}</strong>
                        </p>
                        <div class="accountIntervalToggle">
                            <button
                                :class="['lpButton', selectedGuideInterval === 'month' ? 'lpButtonPrimary' : 'lpButtonSecondary']"
                                @click="selectedGuideInterval = 'month'"
                            >
                                {{ $t('acct.wayfarerMonthPrice') }}
                            </button>
                            <button
                                :class="['lpButton', selectedGuideInterval === 'year' ? 'lpButtonPrimary' : 'lpButtonSecondary']"
                                @click="selectedGuideInterval = 'year'"
                            >
                                {{ $t('acct.wayfarerYearPrice') }}
                            </button>
                        </div>
                        <button
                            class="lpButton lpButtonPrimary"
                            @click="openCheckout('guide', selectedGuideInterval)"
                        >
                            {{ $t('acct.upgradeToWayfarer') }}
                        </button>
                    </div>
                </div>
            </div>

            <div v-if="billing.provider === 'comp' && billing.plan !== 'free'" class="accountBillingOffer">
                <p class="accountSectionText">
                    {{ $t('acct.currentPlan') }}<strong>{{ planLabel }}</strong>
                    {{ $t('acct.planOffered', { date: formatDate(billing.currentPeriodEnd) }) }}
                </p>
            </div>

            <div v-if="billing.plan === 'supporter' && billing.provider !== 'comp'" class="accountBillingManage">
                <p class="accountSectionText">
                    {{ $t('acct.currentPlan') }}<strong>{{ planLabel }}</strong>
                    <span v-if="billing.cancelAtPeriodEnd">{{ $t('acct.cancels') }}{{ formatDate(billing.currentPeriodEnd) }}</span>
                </p>
                <div class="accountActions">
                    <button class="lpButton lpButtonPrimary" @click="openPortal(billing.subscriptionId)">
                        {{ $t('acct.upgradeToWayfarer') }}
                    </button>
                    <button class="lpButton lpButtonSecondary" @click="openPortal()">
                        {{ $t('acct.manageSubscription') }}
                    </button>
                </div>
            </div>

            <div v-if="billing.plan === 'creator' && billing.provider !== 'comp'" class="accountBillingManage">
                <p class="accountSectionText">
                    {{ $t('acct.currentPlan') }}<strong>{{ planLabel }}</strong>
                    <span v-if="billing.cancelAtPeriodEnd">{{ $t('acct.cancels') }}{{ formatDate(billing.currentPeriodEnd) }}</span>
                </p>
                <div class="accountActions">
                    <button class="lpButton lpButtonSecondary" @click="openPortal()">
                        {{ $t('acct.manageSubscription') }}
                    </button>
                </div>
            </div>
        </section>

        <section v-if="productUpdates !== null" class="accountSection">
            <h3 class="accountSectionTitle">
                {{ $t('acct.productUpdatesTitle') }}
            </h3>
            <product-updates-checkbox :model-value="productUpdates" :disabled="productUpdatesSaving" @update:model-value="saveProductUpdates" />
            <div v-if="productUpdatesError" class="lpError" role="alert">
                {{ $t('misc.genericError') }}
            </div>
        </section>

        <section class="accountSection">
            <h3 class="accountSectionTitle">
                {{ $t('acct.language') }}
            </h3>
            <div class="accountField">
                <lp-select :value="selectedLocale" :options="localeOptions" @change="selectLocale" />
            </div>
        </section>

        <profileSettings :focus-field="focusField" />
        <creatorLinks />
    </modal>
</template>

<script>
import { defineAsyncComponent } from 'vue';
import emailVerification from './email-verification.vue';
import errors from './errors.vue';
import modal from './modal.vue';
import productUpdatesCheckbox from './product-updates-checkbox.vue';
import spinner from './spinner.vue';
import LpSelect from './lp-select.vue';
import { openDialog, registerDialogOpener, unregisterDialogOpener } from '../services/dialogs';
import { fetchJson } from '../utils/utils';
import { planLabel as planTierLabel, tierLabel } from '../services/tier-labels';
import { i18n, setLocale } from '../i18n';
import { LOCALES } from '../../shared/locales';

const profileSettings = defineAsyncComponent(() => import(/* webpackChunkName: "dialog-account-profile" */ './profile-settings.vue'));
const creatorLinks = defineAsyncComponent(() => import(/* webpackChunkName: "dialog-account-creator" */ './creator-links.vue'));

export default {
    name: 'Account',
    components: {
        emailVerification,
        errors,
        modal,
        productUpdatesCheckbox,
        spinner,
        profileSettings,
        creatorLinks,
        LpSelect,
    },
    data() {
        return {
            saving: false,
            errors: [],
            currentPassword: '',
            newEmail: '',
            newPassword: '',
            confirmNewPassword: '',
            shown: false,
            // A part of the profile settings to bring into view when the dialog opens.
            focusField: '',
            backupLoading: false,
            restoreLoading: false,
            restoreConfirm: false,
            restoreFile: null,
            billingError: null,
            selectedGuideInterval: 'month',
            // null until the server says what the account chose: the box is not shown before.
            productUpdates: null,
            productUpdatesSaving: false,
            productUpdatesError: false,
            selectedLocale: localStorage.getItem('zp-locale') || 'auto',
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        username() {
            return this.$store.state.loggedIn;
        },
        hasBackup() {
            return !!this.library;
        },
        billing() {
            return this.$store.state.billing;
        },
        planLabel() {
            return planTierLabel(this.billing && this.billing.plan);
        },
        localeOptions() {
            return [
                { value: 'auto', label: this.$t('acct.languageAuto') },
                ...LOCALES.map((locale) => ({ value: locale.code, label: locale.name })),
            ];
        },
    },
    mounted() {
        registerDialogOpener('account', (focusField) => {
            this.focusField = typeof focusField === 'string' ? focusField : '';
            this.shown = true;
            fetch('/api/billing/me', { credentials: 'include' })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => { if (data) this.$store.commit('setBilling', data); })
                .catch(() => {});
            this.productUpdates = null;
            this.productUpdatesError = false;
            fetchJson('/api/auth/me', { credentials: 'same-origin' })
                .then((me) => { this.productUpdates = me.productUpdates; })
                .catch(() => {});
        });
    },
    beforeUnmount() {
        unregisterDialogOpener('account');
    },
    methods: {
        tierLabel,
        selectLocale(val) {
            this.selectedLocale = val;
            this.changeLocale();
        },
        async changeLocale() {
            await setLocale(this.selectedLocale, true);
        },
        async saveProductUpdates(accepted) {
            const previous = this.productUpdates;
            this.productUpdates = accepted;
            this.productUpdatesSaving = true;
            this.productUpdatesError = false;
            try {
                await fetchJson('/api/account/product-updates', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'same-origin',
                    body: JSON.stringify({ accepted, language: i18n.global.locale }),
                });
            } catch {
                this.productUpdates = previous;
                this.productUpdatesError = true;
            }
            this.productUpdatesSaving = false;
        },
        async downloadBackup() {
            this.backupLoading = true;
            try {
                const res = await fetch('/api/backup', { credentials: 'same-origin' });
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                const cd = res.headers.get('Content-Disposition') || '';
                const match = cd.match(/filename="([^"]+)"/);
                a.href = url;
                a.download = match ? match[1] : 'zenpak-backup.json';
                a.click();
                URL.revokeObjectURL(url);
            } catch {
                // silent — user sees nothing happened
            }
            this.backupLoading = false;
        },
        triggerRestoreFile() {
            this.$refs.restoreInput.value = '';
            this.$refs.restoreInput.click();
        },
        onRestoreFile(event) {
            const file = event.target.files[0];
            if (!file) return;
            this.restoreFile = file;
            this.restoreConfirm = true;
        },
        async confirmRestore() {
            if (!this.restoreFile) return;
            this.restoreConfirm = false;
            this.restoreLoading = true;
            try {
                const text = await this.restoreFile.text();
                const data = JSON.parse(text);
                if (!data.library) throw new Error('Invalid backup file');
                await this.$store.dispatch('restoreFromBackup', data.library);
            } catch {
                // silent on parse/network errors
            }
            this.restoreFile = null;
            this.restoreLoading = false;
        },
        updateAccount() {
            this.errors = [];

            if (!this.currentPassword) {
                this.errors.push({ field: 'currentPassword', message: this.$t('acct.errorCurrentPassword') });
            }

            if (this.newPassword && this.newPassword !== this.confirmNewPassword) {
                this.errors.push({ field: 'newPassword', message: this.$t('acct.errorPasswordsNoMatch') });
            }

            if (this.newPassword && (this.newPassword.length < 5 || this.newPassword.length > 60)) {
                this.errors.push({ field: 'newPassword', message: this.$t('acct.errorPasswordLength') });
            }

            if (this.errors.length) {
                return;
            }

            const data = { username: this.username, currentPassword: this.currentPassword };

            let dirty = false;

            if (this.newPassword) {
                dirty = true;
                data.newPassword = this.newPassword;
            }
            if (this.newEmail) {
                dirty = true;
                data.newEmail = this.newEmail;
            }

            if (!dirty) return;

            this.currentPassword = '';
            this.saving = true;

            fetchJson('/account', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify(data),
            })
                .then(() => {
                    this.saving = false;
                    this.shown = false;
                })
                .catch((err) => {
                    this.errors = err;
                    this.saving = false;
                });
        },
        showDeleteAccount() {
            this.shown = false;
            openDialog('deleteAccount');
        },
        async openCheckout(plan, interval) {
            this.billingError = null;
            const body = interval ? { plan, interval } : { plan };
            try {
                const res = await fetch('/api/billing/checkout-session', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });
                const data = await res.json();
                if (data.url) window.location.href = data.url;
                else this.billingError = 'Something went wrong — give it another try.';
            } catch (_) {
                this.billingError = 'Looks like we lost the connection. Try again in a moment.';
            }
        },
        async openPortal(subscriptionId) {
            this.billingError = null;
            try {
                const body = subscriptionId ? { subscriptionId } : {};
                const res = await fetch('/api/billing/portal-session', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });
                const data = await res.json();
                if (data.url) window.location.href = data.url;
                else this.billingError = data.message || 'Something went wrong — give it another try.';
            } catch (_) {
                this.billingError = 'Looks like we lost the connection. Try again in a moment.';
            }
        },
        formatDate(iso) {
            if (!iso) return '';
            return new Date(iso).toLocaleDateString();
        },
    },
};
</script>

<style lang="scss">
@import "../css/_account";
</style>

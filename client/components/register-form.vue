<template>
    <div>
        <template-picker
            v-if="showTemplatePicker"
            :request-display-name="requestDisplayName"
            @select="submitWithTemplate"
            @dismiss="submitWithTemplate(null, $event)"
        />
        <form class="lpRegister lpFields" @submit.prevent="submit">
            <div class="lpFields">
                <input v-model="username" v-focus-on-create type="text" :placeholder="$t('auth.username')" name="username">
                <input v-model="email" type="email" :placeholder="$t('auth.email')" name="email">
                <input v-model="password" type="password" :placeholder="$t('auth.password')" name="password">
                <input v-model="passwordConfirm" type="password" :placeholder="$t('auth.confirmPassword')" name="passwordConfirm">
            </div>
            <product-updates-checkbox v-model="productUpdates" />
            <errors :errors="errors" />
            <div class="lpButtons">
                <button class="lpButton">
                    {{ $t('auth.register') }}
                    <spinner v-if="saving" />
                </button>
                <a href="" class="lpHref lpGetStarted" @click.prevent="loadLocal">{{ $t('auth.skipForNow') }}</a>
            </div>
        </form>
    </div>
</template>

<script>
import { defineAsyncComponent } from 'vue';
import errors from './errors.vue';
import productUpdatesCheckbox from './product-updates-checkbox.vue';
import spinner from './spinner.vue';
import { push } from '../services/navigation';
import { getLocalLibrary, hasLocalLibrary, moveLocalLibraryToRegistered } from '../services/browser-storage';
import { applyQuickSetup } from '../utils/quick-setup';
import { fetchJson } from '../utils/utils';
import { trackEvent } from '../utils/analytics';
import { i18n } from '../i18n';

const dataTypes = require('../dataTypes.js');
const {
    canonicalUsername,
    isReservedUsername,
    USERNAME_FORMAT_REGEX,
    USERNAME_MAX_LENGTH,
    USERNAME_MIN_LENGTH,
} = require('../../server/username-policy.js');

const Library = dataTypes.Library;
const templatePicker = defineAsyncComponent(() => import(/* webpackChunkName: "template-picker" */ './template-picker.vue'));

export default {
    name: 'RegisterForm',
    components: {
        errors,
        productUpdatesCheckbox,
        spinner,
        templatePicker,
    },
    data() {
        return {
            username: '',
            email: '',
            password: '',
            passwordConfirm: '',
            productUpdates: false,
            saving: false,
            errors: [],
            showTemplatePicker: false,
            pendingRegisterData: null,
        };
    },
    computed: {
        isLocalSaving() {
            return this.$store.state.saveType === 'local';
        },
        requestDisplayName() {
            return !!(this.pendingRegisterData && !this.pendingRegisterData.localMode);
        },
    },
    methods: {
        loadLocal() {
            if (this.isLocalSaving) {
                push('/');
                return;
            }
            this.pendingRegisterData = { localMode: true };
            this.showTemplatePicker = true;
        },
        loadLocalWithTemplate(templateData, setup) {
            this.showTemplatePicker = false;
            this.pendingRegisterData = null;
            const library = new Library();
            const libraryData = applyQuickSetup(templateData || library.save(), setup);
            this.$store.commit('loadLibraryData', JSON.stringify(libraryData));
            this.$store.commit('setSaveType', 'local');
            this.$store.commit('setLoggedIn', false);
            push('/');
        },
        submit() {
            this.errors = [];

            if (!this.username) {
                this.errors.push({ field: 'username', message: this.$t('auth.usernameRequired') });
            }

            if (this.username && (this.username.length < USERNAME_MIN_LENGTH || this.username.length > USERNAME_MAX_LENGTH)) {
                this.errors.push({ field: 'username', message: this.$t('auth.usernameLengthError') });
            }

            if (this.username && !USERNAME_FORMAT_REGEX.test(canonicalUsername(this.username))) {
                this.errors.push({ field: 'username', message: this.$t('auth.usernameFormatError') });
            }

            if (this.username && isReservedUsername(this.username)) {
                this.errors.push({ field: 'username', message: this.$t('auth.usernameReserved') });
            }

            if (!this.email) {
                this.errors.push({ field: 'email', message: this.$t('auth.emailRequired') });
            }

            if (!this.password) {
                this.errors.push({ field: 'password', message: this.$t('auth.passwordRequired') });
            }

            if (!this.passwordConfirm) {
                this.errors.push({ field: 'passwordConfirm', message: this.$t('auth.passwordConfirmRequired') });
            }

            if (this.password && this.passwordConfirm && this.password !== this.passwordConfirm) {
                this.errors.push({ field: 'password', message: this.$t('auth.passwordsDoNotMatch') });
            }

            if (this.password && (this.password.length < 5 || this.password.length > 60)) {
                this.errors.push({ field: 'password', message: this.$t('auth.passwordLengthError') });
            }

            if (this.errors.length) {
                return;
            }

            const registerData = {
                username: canonicalUsername(this.username),
                email: this.email.trim().toLowerCase(),
                password: this.password,
                language: i18n.global.locale,
                productUpdates: this.productUpdates,
            };

            if (hasLocalLibrary()) {
                registerData.library = getLocalLibrary();
            }

            this.pendingRegisterData = registerData;
            this.showTemplatePicker = true;
        },
        submitWithTemplate(templateData, setup) {
            if (this.pendingRegisterData && this.pendingRegisterData.localMode) {
                this.loadLocalWithTemplate(templateData, setup);
                return;
            }

            this.showTemplatePicker = false;
            const registerData = this.pendingRegisterData;
            this.pendingRegisterData = null;

            const existingLibraryData = registerData.library ? JSON.parse(registerData.library) : new Library().save();
            const libraryData = templateData !== null ? templateData : existingLibraryData;
            registerData.library = JSON.stringify(applyQuickSetup(libraryData, setup));

            this.saving = true;
            return fetchJson('/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify(registerData),
            })
                .then((response) => {
                    this.$store.commit('setSyncToken', response.syncToken);
                    this.$store.commit('loadLibraryData', response.library);
                    this.$store.commit('setSaveType', 'remote');
                    this.$store.commit('setLoggedIn', response.username);
                    this.$store.commit('setEmailVerified', response.emailVerified ?? false);

                    if (registerData.library) {
                        moveLocalLibraryToRegistered();
                    }
                    this.saving = false;
                    trackEvent('signup');
                    try { sessionStorage.setItem('verifyEmailJustSent', '1'); } catch (e) { /* the banner falls back to its default text */ }
                    this.$store.commit('pushGlobalAlert', { message: this.$t('auth.welcomeCheckEmail') });
                    const redirect = this.$route.query.redirect;
                    push(redirect && redirect.startsWith('/') ? redirect : '/');
                })
                .catch((err) => {
                    this.saving = false;
                    this.errors = err;
                });
        },
    },
};
</script>

<style lang="scss">

</style>

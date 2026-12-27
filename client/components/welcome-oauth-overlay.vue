<template>
    <div v-if="showUsernameSetup" class="lpOAuthSetup">
        <div class="lpOAuthSetupCard">
            <h2 class="lpOAuthSetupTitle">
                {{ $t('misc.oauthSetupTitle') }}
            </h2>
            <p class="lpOAuthSetupText">
                {{ $t('misc.oauthSetupText') }}
            </p>
            <div v-if="setupError" class="lpError">
                {{ setupError }}
            </div>
            <input
                v-model="setupUsername"
                class="lpOAuthSetupInput"
                type="text"
                :placeholder="$t('misc.oauthSetupPlaceholder')"
                :maxlength="limits.oauthUsername"
                @keyup.enter="submit"
            >
            <product-updates-checkbox v-model="productUpdates" />
            <div class="lpButtons" style="margin-top: 16px;">
                <button
                    class="lpButton lpButtonPrimary"
                    :disabled="loading"
                    @click="submit"
                >
                    {{ loading ? $t('misc.oauthSetupSaving') : $t('misc.oauthSetupButton') }}
                </button>
            </div>
        </div>
    </div>
</template>

<script>
import productUpdatesCheckbox from './product-updates-checkbox.vue';
import { FIELD_LIMITS } from '../services/field-limits';
import { i18n } from '../i18n';

export default {
    name: 'WelcomeOauthOverlay',
    components: {
        productUpdatesCheckbox,
    },
    data() {
        return {
            limits: FIELD_LIMITS,
            showUsernameSetup: false,
            setupUsername: '',
            setupToken: '',
            productUpdates: false,
            setupError: '',
            loading: false,
        };
    },
    mounted() {
        const getCookie = (name) => {
            const c = document.cookie.split('; ').find((r) => r.startsWith(`${name}=`));
            return c ? decodeURIComponent(c.split('=')[1]) : '';
        };
        const token = getCookie('oauth_setup_token');
        if (token) {
            this.setupToken = token;
            this.setupUsername = getCookie('oauth_setup_suggested') || '';
            this.showUsernameSetup = true;
            document.cookie = 'oauth_setup_token=; path=/; max-age=0';
            document.cookie = 'oauth_setup_suggested=; path=/; max-age=0';
        }
    },
    methods: {
        localizeError(message) {
            if (message === 'This username is reserved.') return this.$t('auth.usernameReserved');
            if (message === 'Username already taken.') return this.$t('auth.usernameTaken');
            if (message && message.startsWith('Username must be')) return this.$t('auth.usernameOauthFormat');
            return message;
        },
        async submit() {
            this.loading = true;
            this.setupError = '';
            try {
                const res = await fetch('/api/auth/google/set-username', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'same-origin',
                    body: JSON.stringify({
                        username: this.setupUsername,
                        setupToken: this.setupToken,
                        productUpdates: this.productUpdates,
                        language: i18n.global.locale,
                    }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(this.localizeError(data.message || 'Error'));
                document.cookie = 'oauth_setup_token=; path=/; max-age=0';
                document.cookie = 'oauth_setup_suggested=; path=/; max-age=0';
                window.location.replace('/welcome?onboarding=1');
            } catch (e) {
                this.setupError = e.message;
            } finally {
                this.loading = false;
            }
        },
    },
};
</script>

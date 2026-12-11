<style lang="scss">
@import "../css/_globals";

.profileSettings {
    border-top: 1px solid $color-border;
    padding-top: $space-28;
}

.profileSettingsSectionTitle {
    font-size: $fontSize-lg;
    font-weight: $fontWeight-bold;
    margin: 0 0 $space-16;
}

.profileSettingsGrid {
    display: grid;
    gap: $space-12;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-bottom: $space-28;
}

.profileSettingsField {
    display: flex;
    flex-direction: column;
    gap: $space-4;
    margin-bottom: $space-12;
}

.profileSettingsLabel {
    color: $color-text-muted;
    font-size: $fontSize-xs;
    font-weight: $fontWeight-bold;
    letter-spacing: $letterSpacing-caps;
    text-transform: uppercase;
}

.profileSettingsInput,
.profileSettingsTextarea {
    appearance: none;
    background: $color-bg;
    border: 1px solid $color-border;
    border-radius: $radius-md;
    box-sizing: border-box;
    color: $color-text;
    font-family: $font-family-base;
    font-size: $fontSize-base;
    min-height: 40px;
    padding: 0 $space-12;
    width: 100%;

    &:focus {
        border-color: $color-accent;
        box-shadow: $shadow-focus-ring;
        outline: none;
    }
}

/* The modal styles every input and paragraph with more weight than a single class. */
.profileSettings .profileSettingsInput.profileSettingsInputInvalid {
    border-color: $color-danger;
}

.profileSettingsTextarea {
    min-height: 80px;
    padding: $space-10 $space-12;
    resize: vertical;
}

.profileSettingsHint {
    color: $color-text-muted;
    font-size: $fontSize-xs;
    margin: $space-4 0 0;
}

.profileSettingsAvatar {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: $space-14;
}

.profileSettingsAvatarPreview {
    align-items: center;
    background: $color-control-muted;
    border: 1px solid $color-border;
    border-radius: $radius-round;
    color: $color-text-muted;
    display: flex;
    flex-shrink: 0;
    font-size: $fontSize-xl;
    font-weight: $fontWeight-bold;
    height: 56px;
    justify-content: center;
    overflow: hidden;
    width: 56px;

    img {
        height: 100%;
        object-fit: cover;
        width: 100%;
    }

    span {
        align-items: center;
        display: flex;
        height: 100%;
        justify-content: center;
        width: 100%;
    }
}

.profileSettingsAvatarPreviewImage {
    background: $paper;

    img {
        background: $paper;
    }
}

.profileSettingsAvatarActions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-8;
}

.profileSettingsAvatarBtn {
    cursor: pointer;
}

.profileSettings .profileSettingsAvatarError {
    color: $color-danger;
    font-size: $fontSize-xs;
    margin: $space-4 0 0;
    width: 100%;
}

.profileSettingsActions {
    margin-bottom: $space-20;
}

.profileSettings .profileSettingsActionError {
    color: $color-danger;
    font-size: $fontSize-sm;
    margin: $space-8 0 0;
}

.profileSettingsCheckbox {
    align-items: center;
    color: $color-text;
    cursor: pointer;
    display: flex;
    font-size: $fontSize-sm;
    gap: $space-8;
    margin-bottom: $space-28;

    input[type="checkbox"] {
        cursor: pointer;
        flex-shrink: 0;
        height: 15px;
        width: 15px;
    }
}

@media (max-width: $bp-tablet-s) {
    .profileSettingsGrid {
        grid-template-columns: 1fr;
    }
}

</style>

<template>
    <section class="profileSettings">
        <h3 class="profileSettingsSectionTitle">
            {{ $t('acct.defaultUnits') }}
        </h3>
        <div class="profileSettingsGrid">
            <div class="profileSettingsField">
                <span class="profileSettingsLabel">{{ $t('acct.itemWeight') }}</span>
                <lp-select :value="library.itemUnit" :options="unitOptions" @change="updateDefaultUnit('itemUnit', $event)" />
            </div>
            <div class="profileSettingsField">
                <span class="profileSettingsLabel">{{ $t('acct.listTotals') }}</span>
                <lp-select :value="library.totalUnit" :options="unitOptions" @change="updateDefaultUnit('totalUnit', $event)" />
            </div>
            <div class="profileSettingsField">
                <span class="profileSettingsLabel">{{ $t('acct.defaultCurrency') }}</span>
                <lp-select :value="library.currencySymbol" :options="currencyOptions" @change="updateCurrencySymbol($event)" />
            </div>
        </div>

        <h3 class="profileSettingsSectionTitle">
            {{ $t('acct.publicProfile') }}
        </h3>

        <div class="profileSettingsField">
            <span class="profileSettingsLabel">{{ $t('acct.avatar') }}</span>
            <div class="profileSettingsAvatar">
                <div class="profileSettingsAvatarPreview" :class="{ profileSettingsAvatarPreviewImage: storeProfile.avatarUrl }">
                    <img v-if="storeProfile.avatarUrl" :src="storeProfile.avatarUrl" :alt="$t('misc.avatarAlt')">
                    <span v-else :style="{ background: avatarBgColor, color: '#fff' }">{{ avatarLetter }}</span>
                </div>
                <template v-if="hasProfileCustomization">
                    <div class="profileSettingsAvatarActions">
                        <label class="lpButton lpSmall profileSettingsAvatarBtn">
                            {{ avatarUploading ? $t('acct.uploading') : $t('acct.uploadPhoto') }}
                            <input type="file" accept="image/*" style="display: none;" :disabled="avatarUploading" @change="uploadAvatar">
                        </label>
                        <button v-if="storeProfile.avatarUrl" class="lpButton lpSmall lpButtonGhost" @click="removeAvatar">
                            {{ $t('acct.remove') }}
                        </button>
                    </div>
                    <p v-if="avatarError" class="profileSettingsAvatarError">
                        {{ avatarError }}
                    </p>
                </template>
            </div>
        </div>

        <div class="profileSettingsField">
            <span class="profileSettingsLabel">{{ $t('acct.displayName') }}</span>
            <input
                type="text"
                class="profileSettingsInput"
                :class="{ profileSettingsInputInvalid: displayNameReserved }"
                :aria-invalid="displayNameReserved ? 'true' : null"
                :value="draftProfile.displayName"
                @input="update('displayName', $event.target.value)"
            >
        </div>

        <template v-if="hasProfileCustomization">
            <div class="profileSettingsField">
                <span class="profileSettingsLabel">{{ $t('acct.trailName') }}</span>
                <input type="text" class="profileSettingsInput" :value="draftProfile.trailName" @input="update('trailName', $event.target.value)">
            </div>
            <div class="profileSettingsField">
                <span class="profileSettingsLabel">{{ $t('acct.bio') }}</span>
                <textarea class="profileSettingsTextarea" :value="draftProfile.bio" @input="update('bio', $event.target.value)" />
            </div>
        </template>

        <div ref="visibilityField" class="profileSettingsField">
            <span class="profileSettingsLabel">{{ $t('acct.visibility') }}</span>
            <lp-select :value="draftProfile.visibility" :options="visibilityOptions" @change="update('visibility', $event)" />
            <p v-if="visibilityHint" class="profileSettingsHint">
                {{ visibilityHint }}
            </p>
        </div>
        <div class="profileSettingsActions">
            <button class="lpButton" :disabled="profileSaving" @click="saveProfile">
                {{ profileSaved ? $t('acct.saved') : $t('acct.saveProfile') }}
            </button>
            <p v-if="profileError" class="profileSettingsActionError" role="alert">
                {{ profileError }}
            </p>
        </div>
    </section>
</template>

<script>
import { FEEDBACK_MS } from '../services/timings';
import { fetchJson } from '../utils/utils';
import { hasFeature, FEATURES } from '../services/entitlements';
import { avatarColor, avatarInitial } from '../utils/avatar';
import { isReservedDisplayName } from '../utils/reserved-names';
import { AVATAR_MAX_BYTES, checkImageFile, uploadErrorMessage } from '../utils/upload-errors';
import LpSelect from './lp-select.vue';

export default {
    name: 'ProfileSettings',
    components: { LpSelect },
    props: {
        // 'visibility': scroll the visibility setting into view on open.
        focusField: { type: String, default: '' },
    },
    data() {
        return {
            units: ['oz', 'lb', 'g', 'kg'],
            avatarUploading: false,
            avatarError: null,
            profileSaving: false,
            profileSaved: false,
            profileError: null,
            displayNameReserved: false,
            draftProfile: {
                displayName: '',
                trailName: '',
                bio: '',
                visibility: 'private',
                allowSearchIndexing: false,
            },
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        storeProfile() {
            return this.$store.state.library.publicProfile;
        },
        username() {
            return this.$store.state.loggedIn;
        },
        hasProfileCustomization() {
            return hasFeature(this.library && this.library.entitlements, FEATURES.PROFILE_CUSTOMIZATION);
        },
        avatarBgColor() {
            return avatarColor(this.username);
        },
        avatarLetter() {
            return avatarInitial(this.draftProfile && this.draftProfile.displayName, this.username);
        },
        unitOptions() {
            return this.units.map((u) => ({ value: u, label: u }));
        },
        currencyOptions() {
            return [
                { value: '$', label: '$ — Dollar' },
                { value: '€', label: '€ — Euro' },
            ];
        },
        visibilityOptions() {
            return [
                { value: 'private', label: this.$t('acct.visibilityPrivate') },
                { value: 'shareable', label: this.$t('acct.visibilityShareable') },
                { value: 'discoverable', label: this.$t('acct.visibilityDiscoverable') },
                { value: 'indexable', label: this.$t('acct.visibilityIndexable') },
            ];
        },
        visibilityHint() {
            const map = {
                private: this.$t('acct.visibilityHintPrivate'),
                shareable: this.$t('acct.visibilityHintShareable'),
                discoverable: this.$t('acct.visibilityHintDiscoverable'),
                indexable: this.$t('acct.visibilityHintIndexable'),
            };
            return map[this.draftProfile && this.draftProfile.visibility] || '';
        },
        storeProfileDraftSnapshot() {
            const profile = this.storeProfile || {};
            return JSON.stringify({
                displayName: profile.displayName || '',
                trailName: profile.trailName || '',
                bio: profile.bio || '',
                visibility: profile.visibility || 'private',
                allowSearchIndexing: !!profile.allowSearchIndexing,
            });
        },
    },
    created() {
        this.draftProfile = this.profileDraftFromStore();
    },
    watch: {
        storeProfileDraftSnapshot() {
            if (this.profileSaving) return;
            this.draftProfile = this.profileDraftFromStore();
        },
    },
    mounted() {
        if (this.focusField !== 'visibility') return;
        this.$nextTick(() => {
            const field = this.$refs.visibilityField;
            if (field && field.scrollIntoView) field.scrollIntoView({ block: 'center' });
        });
    },
    methods: {
        profileDraftFromStore() {
            const profile = this.$store.state.library.publicProfile || {};
            return {
                displayName: profile.displayName || '',
                trailName: profile.trailName || '',
                bio: profile.bio || '',
                visibility: profile.visibility || 'private',
                allowSearchIndexing: !!profile.allowSearchIndexing,
            };
        },
        update(field, value) {
            this.draftProfile = { ...this.draftProfile, [field]: value };
            this.profileSaved = false;
            this.profileError = null;
            this.displayNameReserved = false;
        },
        updateDefaultUnit(field, value) {
            this.$store.commit('setDefaultUnits', {
                itemUnit: field === 'itemUnit' ? value : this.library.itemUnit,
                totalUnit: field === 'itemUnit' || field === 'totalUnit' ? value : this.library.totalUnit,
            });
        },
        updateCurrencySymbol(value) {
            this.$store.commit('updateCurrencySymbol', value);
        },
        async uploadAvatar(event) {
            const file = event.target.files[0];
            if (!file) return;
            const translate = (key, params) => this.$t(key, params);
            this.avatarError = null;
            const problem = checkImageFile(file, AVATAR_MAX_BYTES);
            if (problem) {
                this.avatarError = uploadErrorMessage(translate, problem);
                event.target.value = '';
                return;
            }
            this.avatarUploading = true;
            try {
                const formData = new FormData();
                formData.append('image', file);
                const res = await fetch('/api/profile/avatar', { method: 'POST', body: formData });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('Upload refused'), data);
                this.$store.commit('updatePublicProfile', { avatarUrl: data.avatarUrl });
            } catch (e) {
                this.avatarError = uploadErrorMessage(translate, e);
            } finally {
                this.avatarUploading = false;
                event.target.value = '';
            }
        },
        async saveProfile() {
            this.profileSaving = true;
            this.profileSaved = false;
            this.profileError = null;
            this.displayNameReserved = false;
            const savedName = (this.storeProfile && this.storeProfile.displayName) || '';
            if (this.draftProfile.displayName !== savedName && isReservedDisplayName(this.draftProfile.displayName)) {
                this.profileSaving = false;
                this.displayNameReserved = true;
                this.profileError = this.$t('auth.displayNameReserved');
                return;
            }
            try {
                await fetchJson('/api/profile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        displayName: this.draftProfile.displayName || '',
                        trailName: this.draftProfile.trailName || '',
                        bio: this.draftProfile.bio || '',
                        visibility: this.draftProfile.visibility || 'private',
                        allowSearchIndexing: !!this.draftProfile.allowSearchIndexing,
                    }),
                });
                this.$store.commit('updatePublicProfile', this.draftProfile);
                this.profileSaved = true;
                setTimeout(() => { this.profileSaved = false; }, FEEDBACK_MS);
            } catch (error) {
                this.profileError = error && error.message ? error.message : this.$t('misc.profileSaveFailed');
            } finally {
                this.profileSaving = false;
            }
        },
        async removeAvatar() {
            this.avatarError = null;
            try {
                await fetchJson('/api/profile/avatar', { method: 'DELETE' });
                this.$store.commit('updatePublicProfile', { avatarUrl: '' });
            } catch {
                this.avatarError = this.$t('acct.removePhotoFailed');
            }
        },
    },
};
</script>

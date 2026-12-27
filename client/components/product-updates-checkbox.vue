<template>
    <label class="lpUpdatesCheckbox">
        <span class="lpUpdatesBox">
            <input
                type="checkbox"
                name="productUpdates"
                :checked="modelValue"
                :disabled="disabled"
                @change="$emit('update:modelValue', $event.target.checked)"
            >
            <icon name="check" :size="14" />
        </span>
        <span class="lpUpdatesText">
            {{ $t('misc.productUpdatesLabel') }}
            <span class="lpUpdatesHint">{{ $t('misc.productUpdatesHint') }}</span>
        </span>
    </label>
</template>

<script>
import Icon from './icon.vue';

export default {
    name: 'ProductUpdatesCheckbox',
    components: {
        Icon,
    },
    props: {
        modelValue: {
            type: Boolean,
            default: false,
        },
        disabled: {
            type: Boolean,
            default: false,
        },
    },
    emits: ['update:modelValue'],
};
</script>

<style lang="scss">
@import "../css/_globals";

// The class is doubled to win over `.lpModal label`, which turns every label of a dialog into a
// small capital heading above its field.
.lpUpdatesCheckbox.lpUpdatesCheckbox {
    align-items: flex-start;
    cursor: pointer;
    display: flex;
    font-weight: $fontWeight-normal;
    gap: $space-12;
    letter-spacing: normal;
    margin: 0;
    text-align: left;
    text-transform: none;

    .lpRegister & {
        margin: $space-4 0 $space-24;
    }

    .lpOAuthSetupCard & {
        margin-top: $space-16;
    }

    // Drawn here because the native box looks foreign in dark mode. Its edge is stronger than the one of
    // the text fields: this small, $color-border would not be seen.
    input[type="checkbox"] {
        appearance: none;
        background: transparent;
        border: 1.5px solid color-mix(in sRGB, $color-text-muted 70%, transparent);
        border-radius: $radius-sm;
        box-sizing: border-box;
        cursor: inherit;
        display: block;
        height: 20px;
        margin: 0;
        transition: background $transitionDurationFast ease, border-color $transitionDurationFast ease;
        width: 20px;

        &:checked {
            background: $color-accent-solid;
            border-color: $color-accent-solid;
        }

        &:focus-visible {
            border-color: $color-accent;
            box-shadow: $shadow-focus-ring;
            outline: none;
        }
    }

    &:hover input[type="checkbox"] {
        border-color: $color-accent;
    }
}

.lpUpdatesBox {
    flex-shrink: 0;
    position: relative;

    .lpIcon {
        color: $color-on-solid;
        left: 3px;
        opacity: 0;
        pointer-events: none;
        position: absolute;
        top: 3px;
        transition: opacity $transitionDurationFast ease;
    }

    input:checked + .lpIcon {
        opacity: 1;
    }
}

.lpUpdatesText {
    color: $color-text;
    font-size: $fontSize-base;
    line-height: 20px;
}

.lpUpdatesHint {
    color: $color-text-muted;
    display: block;
    font-size: $fontSize-sm;
}
</style>

<style lang="scss">
@import "../css/_globals";

// The dialog's scrollbar stays clear of the rounded corners: its track is inset 20px top and bottom,
// so the thumb is shorter and never runs under the header. Chromium and Safari draw it through the
// webkit pseudo-elements (the standard properties would switch them off); Firefox shows its own bar.
.lpModal {
    scrollbar-color: auto;
    scrollbar-width: auto;

    &::-webkit-scrollbar {
        width: 12px;
    }

    &::-webkit-scrollbar-track-piece {
        background: transparent;
        margin: $space-20 0;
    }

    &::-webkit-scrollbar-thumb {
        background: color-mix(in sRGB, $color-text 28%, transparent);
        background-clip: padding-box;
        border: 4px solid transparent;
        border-radius: $radius-pill;
    }
}

.lpModal {
    background: $color-surface-elevated;
    border: 1px solid $color-border;
    border-radius: $radius-lg;
    box-shadow: $shadow-modal;
    left: 50%;
    max-height: calc(100dvh - 48px);
    overflow-y: auto;
    padding: $space-24;
    position: fixed;
    text-align: left;
    top: 50%;
    transform: translateX(-50%) translateY(-50%);
    transition:
        opacity $transitionDuration ease,
        transform $transitionDuration ease;
    width: min(560px, calc(100vw - 32px));
    z-index: $dialog;

    .lpHalf {
        padding: 0 $space-14;

        &:first-child {
            padding-left: 0;
        }

        &:last-child {
            padding-right: 0;
        }
    }

    h2 {
        font-size: $fontSize-xl;
        font-weight: $fontWeight-bold;
        letter-spacing: 0;
        line-height: 1.2;
        margin: 0 0 $space-18;
        max-width: none;
    }

    h3 {
        font-size: $fontSize-md;
        font-weight: $fontWeight-heavy;
        letter-spacing: $letterSpacing-tight;
        margin: 0 0 $space-10;
    }

    p {
        color: $color-text-muted;
        margin: 0 0 $space-14;
    }

    ul {
        padding-left: $space-16;
    }

    label {
        color: $color-text-muted;
        display: block;
        font-size: $fontSize-sm;
        font-weight: $fontWeight-heavy;
        letter-spacing: $letterSpacing-loose;
        margin-bottom: $space-8;
        text-transform: uppercase;
    }

    input[type=text],
    input[type=email],
    input[type=password],
    select,
    textarea {
        background: $color-control;
        border: 1px solid $color-border;
        border-radius: $radius-md;
        color: $color-text;
        min-height: $control-height-lg;
        padding: $space-10 $space-12;
        transition:
            border-color $transitionDurationFast ease,
            box-shadow $transitionDurationFast ease,
            background-color $transitionDurationFast ease;
        width: 100%;

        &:focus {
            background: $color-surface;
            border-color: $color-accent;
            box-shadow: $shadow-focus-ring;
            outline: none;
        }
    }

    select {
        padding-right: $space-40;
    }

    textarea {
        min-height: 120px;
        resize: vertical;
    }

    form {
        margin: 0;
    }

    .lpModalBody {
        display: flex;
        flex-direction: column;
        gap: $space-16;
    }

    .lpModalSplit {
        display: grid;
        gap: $space-18;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }

    .lpModalPanel {
        background: $color-surface;
        border: 1px solid $color-border;
        border-radius: $radius-md;
        padding: $space-18;
    }

    .lpModalActions {
        align-items: center;
        display: flex;
        flex-wrap: wrap;
        gap: $space-10;
        justify-content: flex-end;
        margin-top: $space-20;
    }

    .lpButton.close,
    .lpButton.lpButtonSecondary {
        background: $color-control;
        border: 1px solid $color-border;
        box-shadow: none;
        color: $color-text;

        &:hover:not(:disabled),
        &:active {
            background: rgba(var(--color-accent-rgb), 0.08);
            box-shadow: none;
            color: $color-accent-text;
        }
    }

    .lpHref.close {
        color: $color-text-muted;
        font-weight: $fontWeight-bold;
        margin-left: 0;
        padding: $space-10 $space-4;

        &:hover {
            color: $color-text;
            text-decoration: none;
        }
    }

    .lpWarning {
        background: rgba(var(--color-warning-rgb), 0.12);
        border: 1px solid rgba(var(--color-warning-rgb), 0.32);
        border-radius: $radius-md;
        color: $color-text;
        margin: 0;
        padding: $space-14 $space-16;
    }

    .lpContent {
        max-height: 400px;
        overflow-y: scroll;
    }

    .lpModalClose {
        align-items: center;
        background: transparent;
        border: none;
        border-radius: $radius-md;
        color: $color-text-muted;
        cursor: pointer;
        display: inline-flex;
        font-size: $fontSize-xl;
        height: 32px;
        justify-content: center;
        line-height: 1;
        padding: 0;
        position: absolute;
        right: 14px;
        top: 14px;
        transition:
            background-color $transitionDurationFast ease,
            color $transitionDurationFast ease;
        width: 32px;
        z-index: 1;

        @include icon-hover-neutral;
    }
}

.lpModalHeader {
    align-items: baseline;
    display: flex;
    justify-content: space-between;
}

.lpModalOverlay {
    backdrop-filter: blur(6px);
    background: $color-overlay;
    height: 100%;
    left: 0;
    position: fixed;
    top: 0;
    transition: opacity $transitionDuration, background-color $transitionDuration;
    width: 100%;
    z-index: $belowDialog;

    &.lpBlackout {
        animation: none;
        background:
            linear-gradient(135deg, rgba($brand-forest, 0.88), rgba($brand-green, 0.72)),
            url("/images/lp_bg2.jpg") 50% 30% / cover no-repeat;
        opacity: 1;
    }

    &.lpTransparent {
        background: rgba(var(--color-shadow-rgb), 0.01);
    }
}

.lpModal-enter,
.lpModal-leave-active {
    opacity: 0;

    &.lpModal {
        transform: translateX(-50%) translateY(-48%) scale(0.97);
    }
}

@media (max-width: $bp-tablet-s) {
    .lpModal {
        .lpModalActions {
            justify-content: stretch;

            > * {
                flex: 1 1 auto;
                text-align: center;
            }
        }
    }
}

// Reduced motion: the dialog fades in place, it does not drift or shrink.
@media (prefers-reduced-motion: reduce) {
    .lpModal-enter,
    .lpModal-leave-active {
        &.lpModal {
            transform: translateX(-50%) translateY(-50%);
        }
    }
}

</style>

<template>
    <div class="lpModalContainer">
        <transition name="lpModal">
            <div
                v-if="shown"
                :id="id"
                ref="modalEl"
                class="lpModal"
                role="dialog"
                aria-modal="true"
                :aria-labelledby="id ? `${id}Label` : undefined"
            >
                <button
                    type="button"
                    class="lpModalClose"
                    :aria-label="$t('misc.close')"
                    :title="$t('misc.close')"
                    @click="hide"
                >
                    ×
                </button>
                <slot />
            </div>
        </transition>
        <transition name="lpModal">
            <div v-if="shown" :class="{'lpModalOverlay': true, 'lpBlackout': blackout, 'lpTransparent': transparentOverlay}" @click="hide" />
        </transition>
    </div>
</template>

<script>
import { addWindowListener, removeWindowListener } from '../services/window-events';

export default {
    name: 'Modal',
    props: {
        id: {
            type: String,
            required: false,
        },
        shown: {
            type: Boolean,
            required: true,
        },
        blackout: {
            type: Boolean,
            required: false,
            default: false,
        },
        transparentOverlay: {
            type: Boolean,
            required: false,
            default: false,
        },
    },
    watch: {
        shown(val) {
            if (val) {
                this._returnFocus = document.activeElement;
                this.$nextTick(() => {
                    const modalEl = this.$refs.modalEl;
                    // A dialog that already focused one of its own controls (the speedbump's
                    // "Yes") keeps it, so Enter confirms instead of hitting the close button.
                    if (!modalEl || modalEl.contains(document.activeElement)) return;
                    const first = modalEl.querySelector(
                        'button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])',
                    );
                    if (first) first.focus();
                });
                addWindowListener('keydown', this.trapFocus);
            } else {
                removeWindowListener('keydown', this.trapFocus);
                if (this._returnFocus) {
                    this._returnFocus.focus();
                    this._returnFocus = null;
                }
            }
        },
    },
    mounted() {
        this.bindEscape();
    },
    beforeUnmount() {
        this.unbindEscape();
        removeWindowListener('keydown', this.trapFocus);
    },
    methods: {
        hide() {
            this.$emit('hide');
        },
        bindEscape() {
            addWindowListener('keyup', this.closeOnEscape);
        },
        unbindEscape() {
            removeWindowListener('keyup', this.closeOnEscape);
        },
        closeOnEscape(evt) {
            if (this.shown && evt.key === 'Escape') {
                this.hide();
            }
        },
        trapFocus(e) {
            if (!this.shown || e.key !== 'Tab') return;
            const focusable = this.$refs.modalEl?.querySelectorAll(
                'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])',
            );
            if (!focusable || focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        },
    },
};
</script>

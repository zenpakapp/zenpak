<template>
    <div class="lpSkeleton" role="status">
        <span class="lpInvisible">{{ $t('public.loading') }}</span>
        <div v-if="variant === 'profile'" aria-hidden="true">
            <div class="lpSkeletonHero">
                <span class="lpSkeletonBone lpSkeletonAvatar" />
                <div class="lpSkeletonHeroMeta">
                    <span class="lpSkeletonBone lpSkeletonName" />
                    <span class="lpSkeletonBone lpSkeletonMeta" />
                </div>
            </div>
            <div v-for="index in 3" :key="index" class="lpSkeletonCard">
                <span class="lpSkeletonBone lpSkeletonName" />
                <span class="lpSkeletonBone lpSkeletonMeta" />
            </div>
        </div>
        <div v-else aria-hidden="true">
            <span class="lpSkeletonBone lpSkeletonTitle" />
            <span class="lpSkeletonBone lpSkeletonMeta" />
            <div class="lpSkeletonSummary">
                <span class="lpSkeletonBone lpSkeletonChart" />
                <div class="lpSkeletonTotals">
                    <div v-for="index in 5" :key="index" class="lpSkeletonRow">
                        <span class="lpSkeletonBone" />
                        <span class="lpSkeletonBone" />
                    </div>
                </div>
            </div>
            <div v-for="index in 6" :key="index" class="lpSkeletonRow">
                <span class="lpSkeletonBone" />
                <span class="lpSkeletonBone" />
            </div>
        </div>
    </div>
</template>

<script>
export default {
    name: 'PublicSkeleton',
    props: {
        variant: {
            type: String,
            default: 'list',
        },
    },
};
</script>

<style lang="scss">
@import "../css/_globals";

@keyframes lpSkeletonReveal {
    from { opacity: 0; }
}

@keyframes lpSkeletonSweep {
    from { background-position: 100% 0; }
    to { background-position: -100% 0; }
}

// Hidden for the first moments, so a fast answer never flashes the placeholder.
.lpSkeleton {
    animation: lpSkeletonReveal $transitionDuration ease-out $skeletonDelay backwards;
}

// Same look as the editor loading shell in _dashboard.scss, which ships only with the editor.
.lpSkeletonBone {
    animation: lpSkeletonSweep $loopDurationSweep ease-in-out infinite;
    background: linear-gradient(90deg, color-mix(in sRGB, $color-text 8%, transparent) 20%, color-mix(in sRGB, $color-text 15%, transparent) 45%, color-mix(in sRGB, $color-text 8%, transparent) 70%);
    background-size: 240% 100%;
    border-radius: $radius-sm;
    display: block;
    height: 10px;
}

.lpSkeletonTitle {
    height: 28px;
    margin-bottom: $space-12;
    width: 60%;
}

.lpSkeletonName {
    height: 16px;
    width: 45%;
}

.lpSkeletonMeta {
    width: 30%;
}

.lpSkeletonSummary {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: $space-24;
    margin: $space-32 0;
}

.lpSkeletonChart {
    border-radius: $radius-round;
    height: 200px;
    width: 200px;
}

.lpSkeletonTotals {
    flex: 1 1 240px;
}

.lpSkeletonRow {
    align-items: center;
    border-bottom: 1px solid $color-border;
    display: flex;
    justify-content: space-between;
    min-height: 40px;

    span:first-child {
        width: 50%;
    }

    span:last-child {
        width: 48px;
    }
}

.lpSkeletonHero,
.lpSkeletonCard {
    background: $color-surface;
    border: 1px solid $color-border;
    border-radius: $radius-lg;
}

.lpSkeletonHero {
    display: flex;
    gap: $space-14;
    margin-bottom: $space-24;
    padding: $space-20;
}

.lpSkeletonAvatar {
    border-radius: $radius-round;
    flex-shrink: 0;
    height: 56px;
    width: 56px;
}

.lpSkeletonHeroMeta {
    display: grid;
    flex: 1;
    gap: $space-12;
}

.lpSkeletonCard {
    display: grid;
    gap: $space-12;
    margin-bottom: $space-8;
    padding: $space-16;
}

@media (prefers-reduced-motion: reduce) {
    .lpSkeletonBone {
        animation: none;
    }
}
</style>

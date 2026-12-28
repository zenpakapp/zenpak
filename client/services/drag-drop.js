let dragulaPromise = null;

async function loadDragula() {
    if (!dragulaPromise) {
        dragulaPromise = import(/* webpackChunkName: "vendor-dragula" */ 'dragula')
            .then((module) => module.default || module);
    }
    return dragulaPromise;
}

const EDGE_PX = 60;
const MAX_SPEED_PX = 20;
const REDUCED_SPEED_PX = 8;

function isScrollable(el) {
    const { overflowY } = getComputedStyle(el);
    return (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight;
}

// The scrollable element under the pointer (the dragged mirror left out), or null for the window.
function scrollerAt(x, y) {
    const hit = document.elementsFromPoint(x, y).find((el) => !el.closest('.gu-mirror'));
    for (let el = hit; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
        if (isScrollable(el)) return el;
    }
    return null;
}

// Pixels to scroll this frame: negative near the top edge, positive near the bottom one.
function scrollStep(y, top, bottom, reduced) {
    const fromTop = y - top;
    const fromBottom = bottom - y;
    const step = (dist) => (reduced ? REDUCED_SPEED_PX : Math.ceil(MAX_SPEED_PX * (1 - dist / EDGE_PX)));
    if (fromTop < EDGE_PX) return -step(Math.max(fromTop, 0));
    if (fromBottom < EDGE_PX) return step(Math.max(fromBottom, 0));
    return 0;
}

// Dragula does not scroll while dragging (lighterpack#147): near the top or bottom edge of the window,
// or of a scrolled panel such as the gear library, scroll it until the drag ends.
function autoScroll(drake) {
    let pointer = null;
    let frame = null;

    const track = (e) => {
        const p = e.touches && e.touches.length ? e.touches[0] : e;
        pointer = { x: p.clientX, y: p.clientY };
    };

    const tick = () => {
        frame = requestAnimationFrame(tick);
        if (!pointer) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const scroller = scrollerAt(pointer.x, pointer.y);
        const rect = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
        const dy = scrollStep(pointer.y, Math.max(rect.top, 0), Math.min(rect.bottom, window.innerHeight), reduced);
        if (!dy) return;
        const target = scroller || document.scrollingElement;
        const before = target.scrollTop;
        target.scrollTop += dy;
        if (target.scrollTop === before) return;
        // The pointer did not move, so tell dragula, which places the row on mousemove only.
        document.documentElement.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, clientX: pointer.x, clientY: pointer.y,
        }));
    };

    const stop = () => {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        pointer = null;
        document.removeEventListener('mousemove', track);
        document.removeEventListener('touchmove', track);
    };

    drake.on('drag', () => {
        stop();
        document.addEventListener('mousemove', track, { passive: true });
        document.addEventListener('touchmove', track, { passive: true });
        frame = requestAnimationFrame(tick);
    });
    drake.on('dragend', stop);
    const destroy = drake.destroy.bind(drake);
    drake.destroy = () => {
        stop();
        destroy();
    };
}

export async function createDragDrop(containers, options) {
    const dragula = await loadDragula();
    const drake = dragula(containers.filter(Boolean), options);
    autoScroll(drake);
    return drake;
}

export function queryContainers(root, selector) {
    if (!root) {
        return [];
    }

    return Array.from(root.querySelectorAll(selector));
}

export function getDatasetInt(element, key) {
    if (!element || !element.dataset || typeof element.dataset[key] === 'undefined') {
        return null;
    }

    const value = parseInt(element.dataset[key], 10);
    return Number.isNaN(value) ? null : value;
}

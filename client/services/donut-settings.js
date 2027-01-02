'use strict';

function donutDatasetStyle() {
    const style = getComputedStyle(document.documentElement);
    return {
        borderColor: style.getPropertyValue('--color-bg').trim() || 'rgb(245,245,245)',
        borderWidth: 3,
        hoverBorderColor: 'rgb(50,50,50)',
        hoverBorderWidth: 2,
        hoverOffset: 0,
    };
}

function donutOptions() {
    return {
        cutout: '60%',
        animation: { duration: 400 },
    };
}

// Chart.js reads the pointer in the size the donut was drawn at. When the page shows the canvas
// smaller (phones), the position is brought back to that size, or the wrong slice answers.
const scaledPointer = {
    id: 'scaledPointer',
    beforeEvent(chart, args) {
        const { event, replay } = args;
        const shownWidth = chart.canvas.clientWidth;
        // A replayed event was already converted the first time.
        if (replay || !shownWidth || shownWidth === chart.width || event.x === null) return;
        const scale = chart.width / shownWidth;
        event.x *= scale;
        event.y *= scale;
        args.inChartArea = chart.isPointInArea(event);
    },
};

module.exports = { donutDatasetStyle, donutOptions, scaledPointer };

const colorUtils = require('../utils/color.js');
const weightUtils = require('../utils/weight.js');
const breakpoints = require('../utils/breakpoints.js');
const { donutDatasetStyle, donutOptions, scaledPointer } = require('./donut-settings');

let chartModulePromise = null;

async function loadChart() {
    if (!chartModulePromise) {
        chartModulePromise = import(/* webpackChunkName: "vendor-chart" */ 'chart.js')
            .then(({
                Chart, DoughnutController, ArcElement, Tooltip,
            }) => {
                Chart.register(DoughnutController, ArcElement, Tooltip);
                return Chart;
            });
    }
    return chartModulePromise;
}

function extractCategories(processedData) {
    return Object.values(processedData.points);
}

function luma({ r, g, b }) {
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

// On a dark page the deep slices (navy, plum, olive) melt into the background: lift them toward
// white until they stand out, and leave the light theme untouched.
function liftOnDark(rgb) {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim();
    const hex = bg.replace(/^#([\da-f])([\da-f])([\da-f])$/i, '#$1$1$2$2$3$3');
    const bgRgb = colorUtils.hexToRgb(hex);
    if (!bgRgb || luma(bgRgb) > 0.3) return rgb;
    const MIN_LUMA = 0.3;
    const current = luma(rgb);
    if (current >= MIN_LUMA) return rgb;
    const t = (MIN_LUMA - current) / (1 - current);
    return {
        r: Math.round(rgb.r + (255 - rgb.r) * t),
        g: Math.round(rgb.g + (255 - rgb.g) * t),
        b: Math.round(rgb.b + (255 - rgb.b) * t),
    };
}

function buildDataset(categories) {
    return {
        data: categories.map((c) => c.total),
        backgroundColor: categories.map((c, i) => colorUtils.rgbToString(liftOnDark(c.color || colorUtils.getColor(i)))),
        ...donutDatasetStyle(),
    };
}

export default async function renderListChart({
    chart, canvas, processedData, hoverCallback, clickCallback, unit,
}) {
    if (!canvas || !processedData) return chart;

    const Chart = await loadChart();
    const categories = extractCategories(processedData);

    if (chart) {
        chart.lpCategories = categories;
        chart.lpUnit = unit;
        chart.data.labels = categories.map((c) => c.name);
        const ds = buildDataset(categories);
        chart.data.datasets[0].data = ds.data;
        chart.data.datasets[0].backgroundColor = ds.backgroundColor;
        chart.data.datasets[0].borderColor = ds.borderColor;
        chart.update();
        return chart;
    }

    const newChart = new Chart(canvas, {
        type: 'doughnut',
        plugins: [scaledPointer],
        data: {
            labels: categories.map((c) => c.name),
            datasets: [buildDataset(categories)],
        },
        options: {
            responsive: false,
            ...donutOptions(),
            plugins: {
                legend: { display: false },
                tooltip: {
                    // Phones show the touched slice in a text line under the donut instead.
                    filter: () => !(typeof window !== 'undefined' && window.matchMedia(`(max-width: ${breakpoints.phone}px)`).matches),
                    caretSize: 0,
                    displayColors: false,
                    callbacks: {
                        label: (context) => {
                            const cat = context.chart.lpCategories?.[context.dataIndex];
                            if (!cat) return null;
                            const chartUnit = context.chart.lpUnit;
                            return `${weightUtils.MgToWeight(cat.total, chartUnit)} ${chartUnit} (${Math.round((cat.basePercent || 0) * 100)}%)`;
                        },
                    },
                },
            },
            // Phones and touch screens: a tap already names the slice, it must not scroll the page away.
            onClick(event, elements, c) {
                if (!clickCallback || !elements.length || window.matchMedia(`(hover: none), (max-width: ${breakpoints.phone}px)`).matches) return;
                const cat = c.lpCategories?.[elements[0].index];
                if (cat) clickCallback(cat);
            },
            onHover(event, elements, c) {
                const cat = elements.length > 0 ? (c.lpCategories?.[elements[0].index] ?? null) : null;
                if (hoverCallback) hoverCallback(cat);
                if (event.native) {
                    event.native.target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
                }
            },
        },
    });

    newChart.lpCategories = categories;
    newChart.lpUnit = unit;
    return newChart;
}

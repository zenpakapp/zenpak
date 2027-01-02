import {
    Chart, DoughnutController, ArcElement, Tooltip,
} from 'chart.js';
import colorUtils from '../../client/utils/color';
import { donutDatasetStyle, donutOptions } from '../../client/services/donut-settings';

Chart.register(DoughnutController, ArcElement, Tooltip);

// The donut of a list embedded in another site, called by templates/embed.jmustache. Chart.js is a
// static import: a lazy chunk would be requested from the site that hosts the embed.
window.zenpakDrawDonut = function (canvas, chartData, onHover) {
    const categories = Object.values(chartData.points);

    return new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels: categories.map((c) => c.name),
            datasets: [{
                data: categories.map((c) => c.total),
                backgroundColor: categories.map((c, i) => colorUtils.rgbToString(c.color || colorUtils.getColor(i))),
                ...donutDatasetStyle(),
                // The embed is a white card, whatever colours the host page defines.
                borderColor: '#fff',
            }],
        },
        options: {
            responsive: false,
            ...donutOptions(),
            plugins: {
                legend: { display: false },
                tooltip: {
                    caretSize: 0,
                    displayColors: false,
                    callbacks: { label: () => null },
                },
            },
            onHover(event, elements) {
                onHover(elements.length > 0 ? categories[elements[0].index] : null);
            },
        },
    });
};

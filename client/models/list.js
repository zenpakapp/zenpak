const assignIn = require('../utils/assign-in.js');

const colorUtils = require('../utils/color.js');
const weightUtils = require('../utils/weight.js');
const { VISIBILITY_PRIVATE } = require('../services/public-visibility.js');

const List = function ({ id, library }) {
    this.library = library;
    this.id = id;
    this.name = '';
    this.categoryIds = [];
    this.chart = null;
    this.description = '';
    this.destination = '';
    this.summary = '';
    this.seasons = [];
    this.listTypes = [];
    this.durations = [];
    this.visibility = VISIBILITY_PRIVATE;
    this.allowSearchIndexing = false;
    this.externalId = '';
    this.forkedFrom = null;
    this.copyable = false;
    this.sourceListInfoHidden = false;
    this.sourceListInfoActionDismissed = false;

    this.totalWeight = 0;
    this.totalWornWeight = 0;
    this.totalConsumableWeight = 0;
    this.totalBaseWeight = 0;
    this.totalPackWeight = 0;
    this.totalPrice = 0;
    this.totalConsumablePrice = 0;
    this.totalQty = 0;

    return this;
};

List.prototype.addCategory = function (categoryId) {
    this.categoryIds.push(categoryId);
};

List.prototype.removeCategory = function (categoryId) {
    categoryId = parseInt(categoryId);
    let index = this.categoryIds.indexOf(categoryId);
    if (index == -1) {
        index = this.categoryIds.indexOf(`${categoryId}`);
        if (index == -1) {
            console.warn(`Unable to delete category, it does not exist in this list:${categoryId}`);
            return false;
        }
    }

    this.categoryIds.splice(index, 1);
    return true;
};

// The weight each chart type slices a Category by: a field the Category already computed.
const CHART_WEIGHT_FIELD = { consumable: 'subtotalConsumableWeight', worn: 'subtotalWornWeight', base: 'subtotalBaseWeight' };

List.prototype.renderChart = function (type, linkParent) {
    const weightField = CHART_WEIGHT_FIELD[type] || 'subtotalWeight'; // anything else: total weight
    const chartData = { points: {} };
    let total = 0;
    let totalBase = 0;

    if (typeof linkParent === 'undefined') linkParent = true;

    Object.values(this.categoryIds).forEach((categoryId) => {
        const category = this.library.getCategoryById(categoryId);
        if (category) {
            totalBase += category.subtotalBaseWeight;
            total += category[weightField];
        }
    });

    if (!total) return false;

    const getTooltipText = function (name, valueMg, unit) {
        return `${name}: ${weightUtils.MgToWeight(valueMg, unit)} ${unit}`;
    };

    Object.entries(this.categoryIds).forEach(([i, categoryId]) => {
        const category = this.library.getCategoryById(categoryId);
        if (category) {
            const points = {};

            const categoryTotal = category[weightField];

            const tempColor = category.color || colorUtils.getColor(i);
            category.displayColor = colorUtils.rgbToString(tempColor);
            const tempCategory = {};

            Object.keys(category.categoryItems).forEach((j) => {
                const item = category.getExtendedItemByIndex(j);
                let value = item.weight * item.qty;
                if (!value) value = 0;
                let name = getTooltipText(item.name, value, item.authorUnit);
                const color = colorUtils.getColor(j, tempColor);
                if (item.qty > 1) name += ` x ${item.qty}`;
                const itemPercent = value / categoryTotal;
                const tempItem = {
                    value, id: item.id, name, color, percent: itemPercent,
                };
                if (linkParent) tempItem.parent = tempCategory;
                points[j] = tempItem;
            });
            const percent = categoryTotal / total;
            const basePercent = totalBase ? category.subtotalBaseWeight / totalBase : 0;
            const tempCategoryData = {
                points, color: category.color, id: category.id, name: category.name, total: categoryTotal, percent, basePercent, visiblePoints: false,
            };
            if (linkParent) tempCategoryData.parent = chartData;
            assignIn(tempCategory, tempCategoryData);
            chartData.points[i] = tempCategory;
        }
    });
    chartData.total = total;

    return chartData;
};

List.prototype.calculateTotals = function () {
    let totalWeight = 0;
    let totalPrice = 0;
    let totalWornWeight = 0;
    let totalConsumableWeight = 0;
    let totalConsumablePrice = 0;
    let totalBaseWeight = 0;
    let totalPackWeight = 0;
    let totalQty = 0;
    const out = { categories: [] };

    Object.values(this.categoryIds).forEach((categoryId) => {
        const category = this.library.getCategoryById(categoryId);

        if (category) {
            category.calculateSubtotal();

            totalWeight += category.subtotalWeight;
            totalWornWeight += category.subtotalWornWeight;
            totalConsumableWeight += category.subtotalConsumableWeight;
            totalBaseWeight += category.subtotalBaseWeight;
            totalPackWeight += category.subtotalPackWeight;

            totalPrice += category.subtotalPrice;
            totalConsumablePrice += category.subtotalConsumablePrice;

            totalQty += category.subtotalQty;

            out.categories.push(category);
        }
    });

    this.totalWeight = totalWeight;
    this.totalWornWeight = totalWornWeight;
    this.totalConsumableWeight = totalConsumableWeight;

    this.totalBaseWeight = totalBaseWeight;
    this.totalPackWeight = totalPackWeight;

    this.totalPrice = totalPrice;
    this.totalConsumablePrice = totalConsumablePrice;

    this.totalQty = totalQty;
};

List.prototype.save = function () {
    const out = assignIn({}, this);
    delete out.library;
    delete out.chart;
    return out;
};

List.prototype.load = function (input) {
    assignIn(this, input);
    this.calculateTotals();
};

module.exports = { List };

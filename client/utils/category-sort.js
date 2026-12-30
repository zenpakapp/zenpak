// The rows of a category, heaviest first, to see where grams can be cut (lighterpack#11).
// A row weighs weight x qty: what it really adds to the pack, so an optional row (qty 0) weighs
// nothing and goes last. Worn and consumable rows sort like the others. Rows of the same weight
// keep their order (Array.prototype.sort is stable).
function rowWeight(categoryItem, item) {
    const weight = item && !isNaN(item.weight) ? Number(item.weight) : 0;
    const qty = isNaN(categoryItem.qty) ? 0 : Number(categoryItem.qty);
    return weight * qty;
}

function sortCategoryItemsByWeight(categoryItems, getItem) {
    return categoryItems
        .map((categoryItem) => ({ categoryItem, weight: rowWeight(categoryItem, getItem(categoryItem.itemId)) }))
        .sort((a, b) => b.weight - a.weight)
        .map(({ categoryItem }) => categoryItem);
}

// The rows in the order of itemIds, for the undo of a sort. A row added since goes last; a row
// removed since stays removed.
function orderCategoryItems(categoryItems, itemIds) {
    const position = new Map(itemIds.map((id, index) => [id, index]));
    const rank = (categoryItem) => (position.has(categoryItem.itemId) ? position.get(categoryItem.itemId) : Infinity);
    return [...categoryItems].sort((a, b) => rank(a) - rank(b));
}

module.exports = { sortCategoryItemsByWeight, orderCategoryItems };

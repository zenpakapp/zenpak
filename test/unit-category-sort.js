/**
 * Unit test: sorting a category by weight (lighterpack#11) and its undo.
 * Run with: node test/unit-category-sort.js
 */

'use strict';

const assert = require('assert');
const { sortCategoryItemsByWeight, orderCategoryItems } = require('../client/utils/category-sort.js');

const items = {
    1: { weight: 100 },
    2: { weight: 500 },
    3: { weight: 300 },
    4: { weight: 300 },
    5: { weight: 900 },
    6: { weight: 'abc' },
};
const getItem = (id) => items[id];
const row = (itemId, qty = 1, extra = {}) => ({ itemId, qty, ...extra });
const ids = (rows) => rows.map(({ itemId }) => itemId);

// Heaviest first, by weight x qty: 2 x 300 g beats one 500 g item.
assert.deepStrictEqual(ids(sortCategoryItemsByWeight([row(1), row(2), row(3, 2)], getItem)), [3, 2, 1]);

// Same weight: the rows keep their order.
assert.deepStrictEqual(ids(sortCategoryItemsByWeight([row(4), row(3), row(1)], getItem)), [4, 3, 1]);
assert.deepStrictEqual(ids(sortCategoryItemsByWeight([row(3), row(4), row(1)], getItem)), [3, 4, 1]);

// An optional row (qty 0) weighs nothing and goes last, even a heavy one.
assert.deepStrictEqual(ids(sortCategoryItemsByWeight([row(5, 0), row(1), row(2)], getItem)), [2, 1, 5]);

// Worn and consumable rows sort like the others.
assert.deepStrictEqual(
    ids(sortCategoryItemsByWeight([row(1), row(5, 1, { worn: 1 }), row(2, 1, { consumable: true })], getItem)),
    [5, 2, 1],
);

// A weight that is not a number, or a missing item, counts as 0.
assert.deepStrictEqual(ids(sortCategoryItemsByWeight([row(6), row(99), row(1)], getItem)), [1, 6, 99]);

// The rows themselves are kept (qty, worn...), and the input is not changed.
const input = [row(1, 3, { worn: 1 }), row(2)];
const sorted = sortCategoryItemsByWeight(input, getItem);
assert.strictEqual(sorted[1], input[0]);
assert.deepStrictEqual(ids(input), [1, 2]);

// Undo: back to the saved order; a row added since goes last, a row removed since stays removed.
assert.deepStrictEqual(ids(orderCategoryItems([row(2), row(3), row(1)], [1, 2, 3])), [1, 2, 3]);
assert.deepStrictEqual(ids(orderCategoryItems([row(2), row(7), row(1)], [1, 2, 3])), [1, 2, 7]);

console.log('unit-category-sort: OK');

import { test, expect } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// The list summary saves height on wide screens: two columns of categories and the totals beside
// them. With less room (sidebar) the categories share one column; narrower, all is stacked.
async function openEditor(page, { width, sidebar = false, price = false, count = 17 }) {
  await page.setViewportSize({ width, height: 900 });
  const library: any = createEditorLibrary(count, count);
  const [model] = library.categories;
  library.categories = library.items.map((item, index) => ({
    ...model,
    id: 1000 + index,
    name: `Protection part ${index + 1}`,
    categoryItems: [{ ...model.categoryItems[index], worn: index === 0 ? 1 : 0, consumable: index === 1 }],
  }));
  library.lists[0].categoryIds = library.categories.map((category) => category.id);
  library.sequence = 2000;
  library.showSidebar = sidebar;
  library.optionalFields = { ...library.optionalFields, price };
  await mockSuccessfulEditorInitialization(page, library);
  await page.goto(testRoot);
  await expect(page.locator(".lpBaseWeight")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".lpTotalCategory")).toHaveCount(count);

  const box = async (locator) => (await locator.boundingBox())!;
  return {
    first: await box(page.locator(".lpTotalCategory").first()),
    last: await box(page.locator(".lpTotalCategory").last()),
    total: await box(page.locator(".lpTotals .lpTotal")),
    base: await box(page.locator(".lpBaseWeight")),
    button: await box(page.locator(".lpTotalsContainer .lpPackBtn")),
    summary: await box(page.locator(".lpListSummary")),
    chart: await box(page.locator(".lpChart")),
    tops: await page
      .locator(".lpTotalsGroup")
      .evaluateAll((groups) => groups.map((group) => group.getBoundingClientRect().top)),
    headers: await page.locator(".lpTotals .lpHeader:visible").count(),
  };
}

const right = (box) => box.x + box.width;

for (const [name, options] of Object.entries({
  "1240px, sidebar closed": { width: 1240 },
  "1440px, sidebar open": { width: 1440, sidebar: true },
  "1240px, prices shown": { width: 1240, price: true },
  "1440px, sidebar open and prices shown": { width: 1440, sidebar: true, price: true },
})) {
  test(`three columns at ${name}`, async ({ page }) => {
    const b = await openEditor(page, options);
    expect(b.headers).toBe(2);
    expect(b.tops).toHaveLength(3);
    expect(Math.max(...b.tops) - Math.min(...b.tops)).toBeLessThanOrEqual(1);
    expect(b.first.x).toBeGreaterThanOrEqual(right(b.chart));
    expect(b.last.x).toBeGreaterThanOrEqual(right(b.first));
    expect(b.total.x).toBeGreaterThanOrEqual(right(b.last));
    expect(right(b.total)).toBeLessThanOrEqual(right(b.summary) + 1);
    expect(b.button.x).toBeGreaterThanOrEqual(right(b.last));
    expect(b.button.y).toBeGreaterThanOrEqual(b.base.y + b.base.height);
    expect(b.summary.height).toBeLessThan(320);
    await expect(page.locator(".lpTotalsPrice:visible")).toHaveCount(0);
    await expect(page.locator(".lpTotalsPriceRow:visible")).toHaveCount("price" in options ? 1 : 0);
  });
}

for (const [name, options] of Object.entries({
  "the sidebar open at 1240px": { width: 1240, sidebar: true },
  "the sidebar open and prices shown": { width: 1240, sidebar: true, price: true },
  "a short list": { width: 1240, count: 4 },
})) {
  test(`one column of categories, totals beside them, with ${name}`, async ({ page }) => {
    const b = await openEditor(page, options);
    expect(b.headers).toBe(1);
    expect(b.last.x).toBeCloseTo(b.first.x, 0);
    expect(b.total.x).toBeGreaterThanOrEqual(right(b.last));
    expect(right(b.total)).toBeLessThanOrEqual(right(b.summary) + 1);
    expect(b.button.y).toBeGreaterThanOrEqual(b.base.y + b.base.height);
  });
}

test("prices keep their column, lined up with its header, outside the three columns", async ({ page }) => {
  await openEditor(page, { width: 1239, price: true });
  await expect(page.locator(".lpTotalsPriceRow")).toBeHidden();
  const rights = await page
    .locator(".lpHeader:visible .lpTotalsPrice, .lpTotalCategory .lpTotalsPrice, .lpTotal .lpTotalsPrice")
    .evaluateAll((cells) => cells.map((cell) => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      return range.getBoundingClientRect().right;
    }));
  expect(rights).toHaveLength(19);
  expect(Math.max(...rights) - Math.min(...rights)).toBeLessThanOrEqual(1);
});

test("the weight header is written like its neighbours", async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 900 });
  await mockSuccessfulEditorInitialization(page, createEditorLibrary(4, 4));
  await page.goto(testRoot);
  const look = (selector) => page.locator(selector).first().evaluate((el) => {
    const { textTransform, letterSpacing, fontSize } = getComputedStyle(el);
    return [textTransform, letterSpacing, fontSize];
  });
  await expect(page.locator(".lpSortWeight").first()).toBeVisible();
  expect(await look(".lpSortWeight")).toEqual(await look(".lpItemsHeader .lpQtyCell"));
});

test("one stacked table under 1240px", async ({ page }) => {
  const b = await openEditor(page, { width: 1239 });
  expect(b.headers).toBe(1);
  expect(b.last.x).toBeCloseTo(b.first.x, 0);
  expect(b.total.x).toBeCloseTo(b.first.x, 0);
  expect(b.total.y).toBeGreaterThanOrEqual(b.last.y + b.last.height - 1);
});

import { test, expect } from "@playwright/test";

import { createEditorLibrary, mockSuccessfulEditorInitialization } from "./editor-fixture";
import { testRoot } from "./utils";

test.use({ locale: "fr-FR" });

const NAMES = [
  "Documents et divers",
  "Protection mécanique",
  "Abri",
  "Couchage",
  "Cuisine et hydratation",
  "Électronique",
];

// The summary of a public list saves height on wide screens: two columns of categories and the totals
// beside them. A short list keeps one column of categories; narrower, all is stacked.
async function openList(page, { width, count = 17, price = false, breakdown = true, items = 0 }) {
  // Firefox hangs when a page that emulates a phone is resized before it has loaded.
  if (page.viewportSize().width !== width) await page.setViewportSize({ width, height: 900 });
  const categories = Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: NAMES[i % NAMES.length],
    subtotalWeight: 12345000,
    subtotalPrice: 1234.5,
    subtotalQty: 1,
    items: Array.from({ length: items }, (_, n) => ({ id: i * 100 + n, name: `Article ${n}`, weight: 1000, qty: 1 })),
  }));
  await page.route("**/api/public/list/*", (route) =>
    route.fulfill({
      json: {
        username: "someone",
        authorDisplayName: "Someone",
        authorTier: "free",
        list: {
          id: 1,
          externalId: "abc123",
          name: "Columns",
          summary: "",
          description: "",
          visibility: "shareable",
          copyable: false,
          totalWeight: 12345000 * count,
          totalWornWeight: breakdown ? 1000000 : 0,
          totalConsumableWeight: breakdown ? 2000000 : 0,
          totalBaseWeight: 12345000 * count - 3000000,
          totalPackWeight: 12345000 * count - 1000000,
          totalPrice: 1234.5 * count,
          totalConsumablePrice: 12,
          totalQty: count,
          seasons: [],
          durations: [],
          listTypes: [],
        },
        forkedFrom: null,
        totalUnit: "kg",
        itemUnit: "g",
        currencySymbol: "€",
        publicFields: { price, links: false, images: false, downloadable: false },
        categories,
        hasAffiliateLinks: false,
        creatorCodes: [],
      },
    }),
  );
  await page.goto(`${testRoot}p/abc123`);
  await expect(page.locator(".lpPublicChartTable tfoot tr")).toHaveCount((breakdown ? 5 : 1) + (price ? 1 : 0));
  const table = page.locator(".lpPublicChartTable");
  const m = await table.evaluate((el) => {
    const box = (node) => {
      const { left, right, top, bottom, height } = node.getBoundingClientRect();
      return { left, right, top, bottom, height };
    };
    const rows = [...el.querySelectorAll("tbody tr")].filter((tr) => tr.querySelector("td"));
    return {
      chart: box(document.querySelector(".lpPublicChartCanvas")!),
      area: box(document.querySelector(".lpPublicChart")!),
      groups: [...el.querySelectorAll("tbody, tfoot")].map(box),
      rows: rows.map(box),
      total: box(el.querySelector("tfoot")!),
      headers: [...el.querySelectorAll("tbody th:first-child")].filter((th) => th.getClientRects().length).length,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  expect(m.rows).toHaveLength(count);
  expect(m.scrollW).toBeLessThanOrEqual(width);
  expect(m.total.right).toBeLessThanOrEqual(m.area.right + 1);
  return { ...m, first: m.rows[0], last: m.rows[count - 1] };
}

const sameTop = (groups) => Math.max(...groups.map((g) => g.top)) - Math.min(...groups.map((g) => g.top));

for (const width of [980, 1240, 1440]) {
  for (const price of [false, true]) {
    test(`three columns at ${width}px${price ? " with prices" : ""}`, async ({ page }) => {
      const m = await openList(page, { width, price });
      expect(m.headers).toBe(2);
      expect(m.groups).toHaveLength(3);
      expect(sameTop(m.groups)).toBeLessThanOrEqual(1);
      expect(m.first.left).toBeGreaterThanOrEqual(m.chart.right + 23);
      expect(m.last.left).toBeGreaterThanOrEqual(m.first.right + 31);
      expect(m.total.left).toBeGreaterThanOrEqual(m.last.right + 31);
      expect(m.area.height).toBeLessThan(430);
      // Even the longest name keeps to one line once the page has its full width.
      if (width >= 1240) expect(Math.max(...m.rows.map((r) => r.height))).toBeLessThan(40);
      // No room for price columns: the total price has its own row instead.
      await expect(page.locator(".lpPublicChartPrice:visible")).toHaveCount(0);
      await expect(page.locator(".lpPublicChartPriceRow:visible")).toHaveCount(price ? 1 : 0);
    });
  }
}

for (const price of [false, true]) {
  test(`a short list has one column of categories and the totals beside them${price ? ", with prices" : ""}`, async ({ page }) => {
    const m = await openList(page, { width: 980, count: 5, price });
    expect(m.headers).toBe(1);
    expect(m.groups).toHaveLength(2);
    expect(sameTop(m.groups)).toBeLessThanOrEqual(1);
    expect(m.total.left).toBeGreaterThanOrEqual(m.last.right + 31);
    expect(Math.max(...m.rows.map((r) => r.height))).toBeLessThan(40);
    await expect(page.locator("tbody .lpPublicChartPrice:visible")).toHaveCount(price ? 6 : 0);
    await expect(page.locator(".lpPublicChartPriceRow")).toBeHidden();
  });

  test(`one stacked table under 980px${price ? ", with prices" : ""}`, async ({ page }) => {
    const m = await openList(page, { width: 979, price });
    expect(m.headers).toBe(1);
    expect(m.last.left).toBeCloseTo(m.first.left, 0);
    expect(m.total.left).toBeCloseTo(m.first.left, 0);
    expect(m.total.top).toBeGreaterThanOrEqual(m.last.bottom - 1);
    await expect(page.locator("tbody .lpPublicChartPrice:visible")).toHaveCount(price ? 18 : 0);
    await expect(page.locator(".lpPublicChartPriceRow:visible")).toHaveCount(0);
  });
}

test("a list with nothing worn or consumable shows only its total beside the categories", async ({ page }) => {
  const m = await openList(page, { width: 1240, breakdown: false });
  expect(sameTop(m.groups)).toBeLessThanOrEqual(1);
  expect(m.total.height).toBeLessThan(40);
});

test("six categories are enough for two columns", async ({ page }) => {
  const m = await openList(page, { width: 1240, count: 6 });
  expect(m.groups).toHaveLength(3);
});

test("the columns still read as one table", async ({ page }) => {
  await openList(page, { width: 1240, count: 6 });
  const table = page.getByRole("table");
  await expect(table).toHaveCount(1);
  await expect(table.getByRole("rowgroup")).toHaveCount(3);
  await expect(table.getByRole("row")).toHaveCount(2 + 6 + 5);
  await expect(table.getByRole("columnheader")).toHaveText(["Catégorie", "Poids", "Catégorie", "Poids"]);
  await expect(table.getByRole("row").nth(1).getByRole("cell")).toHaveText(["Documents et divers", /kg/]);
});

test("a phone folds both halves of the categories and keeps the totals", async ({ page }) => {
  await openList(page, { width: 375, price: true });
  const halves = page.locator(".lpPublicChartTable tbody:visible");
  const toggle = page.getByRole("button", { name: "Catégories (17)" });
  await expect(halves).toHaveCount(0);
  await expect(page.locator(".lpPublicBaseWeight")).toBeVisible();
  await toggle.click();
  await expect(halves).toHaveCount(2);
  await expect(page.locator(".lpPublicChartHeader:visible")).toHaveCount(1);
});

// The summary doubles as a table of contents, through the anchors of the categories.
const LINKED = { width: 1280, count: 6, items: 20 };
const cooking = (page) => page.locator("#cuisine-et-hydratation h2");

// The middle of the ring for the fifth of six equal slices, clockwise from the top.
async function cookingSlice(page) {
  // The donut opens over 400ms; until then its slices are not where they will be.
  await page.waitForTimeout(800);
  const box = (await page.locator(".lpPublicChartCanvas").boundingBox())!;
  const angle = (4.5 / 6) * 2 * Math.PI;
  const radius = box.width * 0.4;
  return [box.x + box.width / 2 + radius * Math.sin(angle), box.y + box.height / 2 - radius * Math.cos(angle)] as const;
}

test("a category name goes to its category, again after scrolling back, and Back returns", async ({ page }) => {
  await openList(page, LINKED);
  const link = page.getByRole("table").getByRole("link", { name: "Cuisine et hydratation" });
  await expect(cooking(page)).not.toBeInViewport();
  await link.click();
  await expect(cooking(page)).toBeInViewport();
  await expect(page).toHaveURL(/\/p\/abc123#cuisine-et-hydratation$/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await link.click();
  await expect(cooking(page)).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/\/p\/abc123$/);
  await expect(page.locator(".lpPublicListCategory")).toHaveCount(6);
});

test("a slice of the donut goes to its category", async ({ page }) => {
  await openList(page, LINKED);
  await page.mouse.click(...(await cookingSlice(page)));
  await expect(cooking(page)).toBeInViewport();
});

test("following a category keeps the way back to Discover", async ({ page }) => {
  await mockSuccessfulEditorInitialization(page, createEditorLibrary(4, 4));
  await openList(page, LINKED);
  const push = (path) => page.evaluate((to) => window.LighterPack.$router.push(to), path);
  await page.goto(testRoot);
  await expect(page.locator("#header")).toBeVisible();
  await push("/community");
  await push("/p/abc123");
  const back = page.locator(".lpPublicNavLeft a[href='/community']");
  await expect(back).toBeVisible();
  await page.getByRole("table").getByRole("link", { name: "Cuisine et hydratation" }).click();
  await expect(page).toHaveURL(/#cuisine-et-hydratation$/);
  await expect(back).toHaveCount(1);
});

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 375, height: 900 }, hasTouch: true, isMobile: true });

  test("a slice names itself without scrolling, a name goes to its category", async ({ page }) => {
    await openList(page, { ...LINKED, width: 375 });
    await page.touchscreen.tap(...(await cookingSlice(page)));
    await expect(page.locator(".lpPublicChartRowActive")).toContainText("Cuisine et hydratation");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole("button", { name: "Catégories (6)" }).tap();
    await page.getByRole("table").getByRole("link", { name: "Cuisine et hydratation" }).tap();
    await expect(cooking(page)).toBeInViewport();
  });
});

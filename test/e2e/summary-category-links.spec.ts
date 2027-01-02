import { test, expect } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// The summary doubles as a table of contents: a category name, or its slice of the donut, scrolls
// to the category in the list. On a touch screen the slice only names itself.
const COUNT = 8;

async function openEditor(page, { reducedMotion = "reduce", count = COUNT, perCategory = 6 }: any = {}) {
  await page.emulateMedia({ reducedMotion });
  const library: any = createEditorLibrary(count * perCategory, count * perCategory);
  const [model] = library.categories;
  library.categories = Array.from({ length: count }, (_, index) => ({
    ...model,
    id: 1000 + index,
    name: `Part ${index + 1}`,
    categoryItems: model.categoryItems.slice(index * perCategory, (index + 1) * perCategory),
  }));
  // Every category weighs the same, so the slices are equal.
  library.items.forEach((item) => {
    item.weight = 100000;
  });
  library.lists[0].categoryIds = library.categories.map((category) => category.id);
  library.sequence = 2000;
  await mockSuccessfulEditorInitialization(page, library);
  await page.goto(testRoot);
  await expect(page.locator(".lpTotalCategory")).toHaveCount(count);
  await expect(page.locator(".lpChart")).toHaveAttribute("data-shares", /\d/);
  // The donut opens over 400ms; until then its slices are not where they will be.
  await page.waitForTimeout(600);
}

const category = (page, id) => page.locator(`.lpCategory[data-category-id="${id}"]`);
const scrollY = (page) => page.evaluate(() => window.scrollY);

// In view is not enough: the page header sticks to the top and would cover it.
async function expectJustUnderHeader(page, id) {
  await expect(async () => {
    const header = (await page.locator("#header").boundingBox())!;
    const target = (await category(page, id).boundingBox())!;
    const gap = target.y - (header.y + header.height);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(40);
  }).toPass({ timeout: 5000 });
}

// The middle of the ring for the slice at this index, clockwise from the top.
async function slicePoint(page, index, count = COUNT) {
  const box = (await page.locator(".lpChart").boundingBox())!;
  const angle = ((index + 0.5) / count) * 2 * Math.PI;
  const radius = box.width * 0.4;
  return [
    box.x + box.width / 2 + radius * Math.sin(angle),
    box.y + box.height / 2 - radius * Math.cos(angle),
  ] as const;
}

test.describe("with a mouse", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("a category name scrolls to its category", async ({ page }) => {
    await openEditor(page);
    const url = page.url();
    await expect(category(page, 1005)).not.toBeInViewport();
    await page.locator(".lpCategoryLink", { hasText: "Part 6" }).click();
    await expectJustUnderHeader(page, 1005);
    await expect(category(page, 1005)).toBeFocused();
    expect(page.url()).toBe(url);
  });

  // Long categories off the screen have a guessed height until they are shown once: the very first
  // click must land right, with the glide that lets them appear on the way.
  for (const way of ["name", "slice"]) {
    test(`the first click on a ${way} lands on its category in a long list`, async ({ page }) => {
      await openEditor(page, { reducedMotion: "no-preference", count: 17, perCategory: 9 });
      if (way === "name") await page.locator(".lpCategoryLink", { hasText: "Part 14" }).click();
      else await page.mouse.click(...(await slicePoint(page, 13, 17)));
      await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
      let last = -1;
      await expect
        .poll(async () => {
          const before = last;
          last = await scrollY(page);
          return last === before;
        }, { intervals: [300] })
        .toBe(true);
      await expectJustUnderHeader(page, 1013);
    });
  }

  test("the keyboard follows a category name", async ({ page }) => {
    await openEditor(page);
    await page.locator(".lpCategoryLink", { hasText: "Part 6" }).focus();
    await page.keyboard.press("Enter");
    await expect(category(page, 1005)).toBeFocused();
    await page.keyboard.press("Tab");
    expect(
      await category(page, 1005).evaluate((el) => el.contains(document.activeElement)),
    ).toBe(true);
  });

  test("a slice scrolls to its category", async ({ page }) => {
    await openEditor(page);
    await page.mouse.click(...(await slicePoint(page, 5)));
    await expectJustUnderHeader(page, 1005);
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("a slice names itself without scrolling, its text and a name scroll", async ({ page }) => {
    await openEditor(page);
    // The donut is drawn at 260px and shown at 120px: each tap must still name its own slice.
    for (let index = 0; index < COUNT; index += 1) {
      await page.touchscreen.tap(...(await slicePoint(page, index)));
      await expect(page.locator(".lpChartReadout")).toContainText(`Part ${index + 1} `);
    }
    expect(await scrollY(page)).toBe(0);
    await page.locator(".lpChartReadoutLink").tap();
    await expectJustUnderHeader(page, 1000 + COUNT - 1);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator(".lpCategoriesToggle").tap();
    await page.locator(".lpCategoryLink", { hasText: "Part 6" }).tap();
    await expectJustUnderHeader(page, 1005);
  });
});

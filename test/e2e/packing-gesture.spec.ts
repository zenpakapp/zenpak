import { test, expect, type Page } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// Packing an item answers the finger: a short vibration, a row that lights up then steps back, and
// a clear end once everything is in the bag.
test.use({ locale: "en-US", viewport: { width: 375, height: 812 } });

async function openPacking(page: Page) {
  await page.addInitScript(() => {
    (window as any).__vibrations = [];
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: (pattern: unknown) => (window as any).__vibrations.push(pattern),
    });
  });
  await mockSuccessfulEditorInitialization(page, createEditorLibrary(3, 3));
  await page.goto(testRoot);
  await page.locator(".lpTotalsContainer .lpPackBtn").click();
  await expect(page.locator(".lpPackingBar")).toBeVisible();
}
const vibrations = (page: Page) =>
  page.evaluate(() => (window as any).__vibrations);

test("packing vibrates, dims the row and ends on a check", async ({ page }) => {
  await openPacking(page);
  const rows = page.locator(".lpItem[data-item-id]");
  await expect(rows).toHaveCount(3);

  await rows.nth(0).click();
  await expect(rows.nth(0)).toHaveClass(/lpItemPacked/);
  expect(await vibrations(page)).toEqual([10]);
  // The highlight is over quickly, and the packed row stays quieter than the rest.
  await expect(rows.nth(0)).not.toHaveClass(/lpItemJustPacked/);
  await expect(rows.nth(0)).toHaveCSS("opacity", "0.4");
  await expect(rows.nth(1)).toHaveCSS("opacity", "1");

  // Taking an item back out is silent.
  await rows.nth(0).click();
  await expect(rows.nth(0)).not.toHaveClass(/lpItemPacked/);
  expect(await vibrations(page)).toEqual([10]);

  for (const index of [0, 1, 2]) await rows.nth(index).click();
  await expect(page.locator(".lpPackModalCheck")).toBeVisible();
  expect(await vibrations(page)).toEqual([10, 10, 10, [15, 60, 30]]);

  // Reviewing the bag stays in packing mode.
  await page.locator(".lpPackModalBtnReview").click();
  await expect(page.locator(".lpPackModal")).toHaveCount(0);
  await expect(page.locator(".lpPackingBar")).toBeVisible();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`a packed row leaves when packed rows are hidden (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await openPacking(page);
    await page.locator(".lpHidePackedBtn").click();
    const row = page.locator(".lpItem[data-item-id]").first();
    await row.click();
    await expect(row).toBeHidden();

    // Shown again, it is back as a packed row and does not replay the gesture.
    await page.locator(".lpHidePackedBtn").click();
    await expect(row).toBeVisible();
    await expect(row).toHaveCSS("opacity", "0.4");
    await expect(row).not.toHaveClass(/lpItemJustPacked/);
  });
}

test("the list remembers how far the bag is, until it is reset", async ({
  page,
}) => {
  await openPacking(page);
  const rows = page.locator(".lpItem[data-item-id]");
  const pack = page.locator(".lpTotalsContainer .lpPackBtn");
  const status = page.locator(".lpPackStatus");

  await rows.nth(0).click();
  await page.locator(".lpPackBtnExit").click();
  await expect(pack).toHaveText("Resume packing");
  await expect(status).toHaveCount(0);

  await pack.click();
  await rows.nth(1).click();
  await rows.nth(2).click();
  await page.locator(".lpPackModalBtnClose").click();
  await expect(page.locator(".lpPackingBar")).toHaveCount(0);
  await expect(status).toHaveText("Bag ready");
  await expect(pack).toHaveText("Review the bag");

  // Still ready after a reload.
  await page.reload();
  await expect(status).toHaveText("Bag ready");

  // Reset starts over for the next trip, and stays reset.
  await page.locator(".lpPackReset").click();
  await expect(status).toHaveCount(0);
  await expect(pack).toHaveText("Pack this list");
  await page.reload();
  await expect(pack).toHaveText("Pack this list");
});

test("an item placed in two categories counts once", async ({ page }) => {
  const library = createEditorLibrary(3, 3);
  const second = JSON.parse(JSON.stringify(library.categories[0]));
  second.id = 100;
  second.categoryItems = [second.categoryItems[0]];
  library.categories.push(second);
  library.lists[0].categoryIds.push(100);
  await mockSuccessfulEditorInitialization(page, library);
  await page.goto(testRoot);
  await page.locator(".lpTotalsContainer .lpPackBtn").click();
  await expect(page.locator(".lpPackingProgress")).toContainText("0 / 3");
});

test("a click beside the end message goes back to the list", async ({
  page,
}) => {
  await openPacking(page);
  const rows = page.locator(".lpItem[data-item-id]");
  for (const index of [0, 1, 2]) await rows.nth(index).click();
  await page.locator(".lpPackModal").click({ position: { x: 5, y: 5 } });
  await expect(page.locator(".lpPackModal")).toHaveCount(0);
  await expect(page.locator(".lpPackingBar")).toHaveCount(0);
  await expect(page.locator(".lpPackStatus")).toHaveText("Bag ready");
});

test("each list keeps its own packed items when switching in packing mode", async ({
  page,
}) => {
  // Both lists hold the same items, so a check that leaks from one to the other shows.
  const library = createEditorLibrary(3, 3);
  const category = JSON.parse(JSON.stringify(library.categories[0]));
  category.id = 100;
  library.categories.push(category);
  const list = JSON.parse(JSON.stringify(library.lists[0]));
  list.id = 101;
  list.name = "Second list";
  list.categoryIds = [100];
  library.lists.push(list);
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockSuccessfulEditorInitialization(page, library);
  await page.goto(testRoot);
  await page.locator(".lpTotalsContainer .lpPackBtn").click();
  const rows = page.locator(".lpItem[data-item-id]");
  const progress = page.locator(".lpPackingProgress");
  await rows.nth(0).click();
  await expect(progress).toContainText("1 / 3");

  const lists = page.locator("#lists .lpLibraryList");
  await lists
    .filter({ hasText: "Second list" })
    .locator(".lpLibraryListSwitch")
    .click();
  await expect(
    page.locator("#lists .lpLibraryList.lpActive"),
  ).toContainText("Second list");
  await expect(progress).toContainText("0 / 3");
  await rows.nth(1).click();
  await rows.nth(2).click();
  await expect(progress).toContainText("2 / 3");

  // Back on the first list: its own check is there, and nothing from the other one.
  await lists
    .filter({ hasNotText: "Second list" })
    .locator(".lpLibraryListSwitch")
    .click();
  await expect(progress).toContainText("1 / 3");
  await expect(rows.nth(0)).toHaveClass(/lpItemPacked/);
});

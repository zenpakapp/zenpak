import { test, expect, type Page } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// The weight header of a category sorts its rows, heaviest first (lighterpack#11). The new order
// is saved like a drag, and the alert can undo it.
test.use({ locale: "en-US", viewport: { width: 1280, height: 900 } });

// Items 3..6 weigh 1, 2, 3 and 4 kg, in that order.
async function openEditor(page: Page) {
  await mockSuccessfulEditorInitialization(page, createEditorLibrary(8, 4));
  await page.goto(testRoot);
  const rows = page.locator(".lpCategory .lpItem[data-item-id]");
  await expect(rows).toHaveCount(4);
  return rows;
}

const order = (rows) =>
  rows.evaluateAll((els) => els.map((el) => Number(el.dataset.itemId)));

test("sorting by weight puts the heaviest first, saves it, and Undo restores it", async ({
  page,
}) => {
  const rows = await openEditor(page);
  expect(await order(rows)).toEqual([3, 4, 5, 6]);

  const sort = page.getByRole("button", {
    name: 'Sort "Active gear" by weight, heaviest first',
  });
  const saved = page.waitForRequest("**/saveLibrary/**");
  await sort.click();
  await expect.poll(() => order(rows)).toEqual([6, 5, 4, 3]);

  const library = JSON.parse(JSON.parse((await saved).postData() || "{}").data);
  const savedIds = library.categories[0].categoryItems.map((ci) => ci.itemId);
  expect(savedIds).toEqual([6, 5, 4, 3]);

  const toast = page
    .locator(".lpGlobalAlert")
    .filter({ hasText: 'Category "Active gear" sorted by weight.' });
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => order(rows)).toEqual([3, 4, 5, 6]);
});

test("a category already sorted says so, with no Undo", async ({ page }) => {
  const rows = await openEditor(page);
  const sort = page.getByRole("button", {
    name: 'Sort "Active gear" by weight, heaviest first',
  });
  await sort.click();
  await expect.poll(() => order(rows)).toEqual([6, 5, 4, 3]);
  await sort.click();
  const toast = page
    .locator(".lpGlobalAlert")
    .filter({ hasText: 'Category "Active gear" is already sorted by weight.' });
  await expect(toast).toBeVisible();
  await expect(toast.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

test("the sort is reached with the keyboard", async ({ page }) => {
  const rows = await openEditor(page);
  const sort = page.getByRole("button", {
    name: 'Sort "Active gear" by weight, heaviest first',
  });
  await sort.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => order(rows)).toEqual([6, 5, 4, 3]);
});

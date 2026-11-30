import { test, expect } from "@playwright/test";

import { registerUser } from "./auth-utils";

// The up/down buttons in a category header move that category one place; the first has no
// "up" and the last no "down".
test.use({ locale: "en-US", viewport: { width: 1280, height: 900 } });

test("category up/down buttons reorder categories", async ({ page }) => {
  test.setTimeout(90000);
  const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
  await registerUser(page, `cm${now}`, "testtest", `cm+${now}@lighterpack.com`);
  await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });

  await page.locator(".addCategory").click();
  const names = page.locator(".lpCategoryName");
  await expect(names).toHaveCount(2);
  await names.nth(0).fill("Alpha");
  await names.nth(0).blur();
  await names.nth(1).fill("Beta");
  await names.nth(1).blur();

  const categories = page.locator(".lpCategory");
  await expect(categories.nth(0).locator(".lpCategoryName")).toHaveValue(
    "Alpha",
  );

  // Edges: no "up" on the first, no "down" on the last (hidden, disabled).
  await expect(categories.nth(0).locator(".lpMoveCategoryUp")).toBeDisabled();
  await expect(categories.nth(1).locator(".lpMoveCategoryDown")).toBeDisabled();

  // Move Alpha down: Beta comes first.
  await categories.nth(0).locator(".lpItemsHeader").hover();
  await categories.nth(0).locator(".lpMoveCategoryDown").click();
  await expect(categories.nth(0).locator(".lpCategoryName")).toHaveValue(
    "Beta",
  );
  await expect(categories.nth(1).locator(".lpCategoryName")).toHaveValue(
    "Alpha",
  );

  // And back up.
  await categories.nth(1).locator(".lpItemsHeader").hover();
  await categories.nth(1).locator(".lpMoveCategoryUp").click();
  await expect(categories.nth(0).locator(".lpCategoryName")).toHaveValue(
    "Alpha",
  );
});

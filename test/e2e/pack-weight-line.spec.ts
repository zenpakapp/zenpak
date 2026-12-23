import { test, expect } from "@playwright/test";

import { registerUser } from "./auth-utils";

// The totals read as a cascade: Total, minus worn = Loaded Pack, minus consumables = Base Weight.
// Loaded Pack shows only with both worn and consumable items: otherwise it equals Total or Base Weight.
test.use({ locale: "en-US", viewport: { width: 1280, height: 900 } });

async function addItem(page, name: string, grams: string) {
  const rows = page.locator(".lpCategory").first().locator(".lpItem[data-item-id]");
  const before = await rows.count();
  await expect(page.locator(".lpSaveStatus-saved")).toBeVisible({ timeout: 15000 });
  await page.locator(".lpAddItem").first().click();
  await page.locator(".lpAddItemInput").first().fill(name);
  await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(before + 1, { timeout: 15000 });
  const row = rows.nth(before);
  await row.locator(".lpWeight").fill(grams);
  await row.locator(".lpWeight").blur();
  return row;
}

test("the totals cascade from Total to Base Weight through Loaded Pack", async ({
  page,
}) => {
  test.setTimeout(90000);
  const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
  await registerUser(page, `pw${now}`, "testtest", `pw+${now}@lighterpack.com`);
  await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });

  await addItem(page, "Tent", "1000");
  const jacket = await addItem(page, "Jacket", "300");
  await jacket.hover();
  await jacket.locator(".lpWorn").click();
  await expect(page.locator(".lpBaseWeight")).toHaveCount(1);
  await expect(page.locator(".lpPackWeight")).toHaveCount(0);

  const food = await addItem(page, "Food", "500");
  await food.hover();
  await food.locator(".lpConsumable").click();

  const pack = page.locator(".lpPackWeight");
  await expect(pack).toHaveCount(1);
  await expect(pack).toContainText("Loaded Pack");
  const mg = async (selector: string) =>
    Number(await page.locator(`${selector} .lpDisplaySubtotal`).getAttribute("mg"));
  const consumable = await mg(".lpConsumableWeight");
  const base = await mg(".lpBaseWeight");
  expect(consumable).toBeGreaterThan(0);
  expect(base).toBeGreaterThan(0);
  expect(await mg(".lpPackWeight")).toBe(base + consumable);
  expect(
    await page
      .locator(".lpTotals [data-weight-type]")
      .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-weight-type"))),
  ).toEqual(["worn", "pack", "consumable", "base"]);

  await jacket.hover();
  await jacket.locator(".lpWorn").click();
  await expect(page.locator(".lpWornWeight")).toHaveCount(0);
  await expect(pack).toHaveCount(0);
  await expect(page.locator(".lpBaseWeight [title]")).toHaveCount(0);
});

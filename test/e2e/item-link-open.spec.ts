import { test, expect } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// The owner can open an item's link from the editor (lighterpack#144): the link dialog shows a
// link to the typed address, in a new tab, when it is an http(s) address. The item detail view
// follows the same rule, so a "javascript:" address is never a link.
test.use({ locale: "en-US", viewport: { width: 1280, height: 900 } });

async function openEditor(page, url) {
  const library = createEditorLibrary(4, 2);
  library.items[0].url = url;
  await mockSuccessfulEditorInitialization(page, library);
  await page.goto(testRoot);
  const row = page.locator('li.lpItem[data-item-id="3"]');
  await row.waitFor();
  return row;
}

test("the link dialog opens the typed address in a new tab", async ({
  page,
}) => {
  const row = await openEditor(page, "https://example.com/tent");
  await row.locator(".lpLink").click();
  const dialog = page.locator("#itemLinkDialog");
  const open = dialog.locator("a.itemLinkOpen");

  await expect(open).toHaveAttribute("href", "https://example.com/tent");
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(open).toHaveAttribute("rel", "noopener noreferrer");
  await expect(open).toHaveAccessibleName(
    /View product page.*opens in a new tab/,
  );

  // Reached with Tab from the field.
  await dialog.locator("#itemLink").focus();
  await page.keyboard.press("Tab");
  await expect(open).toBeFocused();

  // It follows the field, before the address is saved.
  await dialog.locator("#itemLink").fill("  https://example.org/stove  ");
  await expect(open).toHaveAttribute("href", "https://example.org/stove");
  await dialog.locator("#itemLink").fill("javascript:alert(1)");
  await expect(open).toHaveCount(0);
  await dialog.locator("#itemLink").fill("");
  await expect(open).toHaveCount(0);
});

test("the detail view links only to an http(s) address", async ({ page }) => {
  const row = await openEditor(page, "javascript:alert(1)");
  await row.locator(".lpHandleCell").dblclick();
  await expect(page.locator(".itemDetailSectionLabel").first()).toBeVisible();
  await expect(page.locator("a.itemDetailLink")).toHaveCount(0);
});

test("the detail view link opens in a new tab without referrer", async ({
  page,
}) => {
  const row = await openEditor(page, "https://example.com/tent");
  await row.locator(".lpHandleCell").dblclick();
  const link = page.locator("a.itemDetailLink");
  await expect(link).toHaveAttribute("href", "https://example.com/tent");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("the link button and dialog say whether the item has a link", async ({
  page,
}) => {
  const row = await openEditor(page, "https://example.com/tent");
  const withLink = row.locator(".lpLink");
  await expect(withLink).toHaveAttribute("title", "Edit or open the link");
  await expect(withLink).toHaveAccessibleName("Edit or open the link");
  await withLink.click();
  await expect(page.locator("#itemLinkDialog h2")).toHaveText(
    "Edit this item's link",
  );
  await page.locator("#itemLinkDialog .close").click();

  const withoutLink = page.locator('li.lpItem[data-item-id="4"] .lpLink');
  await expect(withoutLink).toHaveAttribute("title", "Add a link");
  await withoutLink.click();
  await expect(page.locator("#itemLinkDialog h2")).toHaveText(
    "Add a link for this item",
  );
});

test("the photo button says whether the item has a photo", async ({ page }) => {
  const library = createEditorLibrary(4, 2);
  library.items[0].imageUrl = "https://example.com/tent.jpg";
  await mockSuccessfulEditorInitialization(page, library);
  await page.goto(testRoot);
  const withPhoto = page.locator('li.lpItem[data-item-id="3"] .lpCamera');
  await expect(withPhoto).toHaveAttribute("title", "Change or remove the photo");
  await expect(withPhoto).toHaveAccessibleName("Change or remove the photo");
  await expect(
    page.locator('li.lpItem[data-item-id="4"] .lpCamera'),
  ).toHaveAttribute("title", "Upload a photo or use a photo from the web");
});

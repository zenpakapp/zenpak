import { test, expect, type Page } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// The editor header says whether edits reached the server (lighterpack#200). A failed save is not
// taken for saved, is tried again, and closing the page with it pending asks first.
test.use({ locale: "en-US", viewport: { width: 1280, height: 900 } });

const store = <T>(page: Page, code: string): Promise<T> =>
  page.evaluate((source) => {
    const app = (document.querySelector("#app") ||
      document.body.firstElementChild) as any;
    const s = app.__vue_app__.config.globalProperties.$store;
    return new Function("store", "library", source)(s, s.state.library);
  }, code);

async function openEditorFailingFirstSave(page: Page) {
  await mockSuccessfulEditorInitialization(page, createEditorLibrary(12, 4));
  // Only the first save after the test's edit fails: loading may save once on its own.
  const calls = { saves: 0, failNext: false };
  await page.route("**/saveLibrary/**", (route) => {
    calls.saves += 1;
    if (calls.failNext) {
      calls.failNext = false;
      return route.abort("failed");
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ syncToken: 2 }),
    });
  });
  await page.goto(testRoot);
  await expect(page.locator(".lpSaveStatus-saved")).toBeVisible();
  await expect(page.locator("#lpListName")).not.toHaveValue("");
  calls.saves = 0;
  calls.failNext = true;
  return calls;
}

test("a failed save alerts with a retry button, and the header shows it", async ({
  page,
}) => {
  const calls = await openEditorFailingFirstSave(page);

  await page.locator("#lpListName").fill("Renamed list");

  await expect(page.locator(".lpSaveStatusRetry")).toBeVisible({ timeout: 15000 });
  // The edit is still waiting, not taken for saved.
  expect(
    await store<boolean>(
      page,
      `return store.state.hasPendingSave && store.state.lastSaveData !== JSON.stringify(library.save())`,
    ),
  ).toBe(true);

  await page.locator(".lpGlobalAlertAction", { hasText: "Try again" }).click();

  await expect(page.locator(".lpSaveStatus-saved")).toBeVisible();
  expect(calls.saves).toBe(2);
});

test("the header retry button saves, and the failure alert goes away", async ({
  page,
}) => {
  const calls = await openEditorFailingFirstSave(page);

  await page.locator("#lpListName").fill("Renamed list");
  await expect(page.locator(".lpSaveStatusRetry")).toBeVisible({ timeout: 15000 });
  await page.locator(".lpGlobalAlertDismiss").click();

  await page.locator(".lpSaveStatusRetry").click();

  await expect(page.locator(".lpSaveStatus-saved")).toBeVisible();
  expect(calls.saves).toBe(2);
});

test("a failed save is tried again when the browser is back online", async ({
  page,
}) => {
  const calls = await openEditorFailingFirstSave(page);

  await page.locator("#lpListName").fill("Renamed list");
  await expect(page.locator(".lpSaveStatusRetry")).toBeVisible({ timeout: 15000 });

  await page.evaluate(() => window.dispatchEvent(new Event("online")));

  await expect(page.locator(".lpSaveStatus-saved")).toBeVisible();
  expect(calls.saves).toBe(2);
  // Saved after all: the failure alert is gone without a click.
  await expect(page.locator(".lpGlobalAlerts")).toHaveCount(0);
});

test("leaving with a failed save asks first", async ({ page }) => {
  await openEditorFailingFirstSave(page);

  await page.locator("#lpListName").fill("Renamed list");
  await expect(page.locator(".lpSaveStatusRetry")).toBeVisible({ timeout: 15000 });

  const dialog = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const shown = await dialog;
  expect(shown.type()).toBe("beforeunload");
  await shown.dismiss();
});

import path from "path";

import { test, expect } from "@playwright/test";

import { registerUser, verifyUserEmail, importCsvFile } from "./auth-utils";

// A list embedded in another site: the code of the share dialog, pasted in a page that has no jQuery
// of its own, shows the list, its totals and its donut.
test.use({ locale: "en-US", viewport: { width: 1280, height: 900 } });

test("a list embedded in another site shows its items, totals and donut", async ({ page, context, baseURL, browserName }) => {
  test.setTimeout(90000);
  const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
  await registerUser(page, `em${now}`, "testtest", `em+${now}@lighterpack.com`);
  await verifyUserEmail(`em${now}`);
  await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });
  const imported = page.waitForResponse((r) => r.url().includes("/saveLibrary") && r.ok());
  await importCsvFile(page, path.join(process.cwd(), "test/fixtures/csv/roundtrip-rich.csv"));
  await page.locator("#importConfirm").click();
  await expect(page.locator(".lpTotalCategory")).toHaveCount(4, { timeout: 15000 });
  await imported;

  await page.locator(".headerItem", { hasText: "Share" }).first().click();
  const shareUrl = page.locator("#shareUrl");
  await expect(shareUrl).toHaveValue(/\/p\//, { timeout: 35000 });
  const saved = page.waitForResponse((r) => r.url().includes("/saveLibrary") && r.ok());
  await page.locator("#listVisibility").selectOption("discoverable");
  await saved;
  const id = (await shareUrl.inputValue()).match(/\/p\/([^/?]+)/)![1];

  // Chromium asks before another site may reach a server on this machine; Firefox has no such permission.
  if (browserName === "chromium") await context.grantPermissions(["local-network-access"]);
  const blog = await context.newPage();
  const errors: string[] = [];
  blog.on("pageerror", (error) => errors.push(error.message));
  blog.on("requestfailed", (request) => errors.push(`${request.failure()?.errorText} ${request.url()}`));
  blog.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  const host = "http://blog.localhost/";
  await blog.route(`${host}**`, (route) => (route.request().url() === host
    ? route.fulfill({
      contentType: "text/html",
      body: `<!DOCTYPE html><h1>My blog</h1><script src="${baseURL}/e/${id}"></script><div id="${id}"></div>`,
    })
    : route.fulfill({ status: 404, body: "" })));
  await blog.goto(host);

  await expect(blog.locator(".lpTotalCategory"), errors.join("\n")).toHaveCount(4);
  await expect(blog.locator(".lpItem").first()).toBeVisible();
  const canvas = blog.locator("canvas.lpChart");
  await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) =>
    c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.some((value) => value)), { message: "the donut is drawn" }).toBe(true);

  // The first category weighs the most and starts at the top: its slice is on the right.
  const box = (await canvas.boundingBox())!;
  await expect(async () => {
    await blog.mouse.move(box.x + box.width * 0.88, box.y + box.height * 0.5);
    await blog.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5);
    await expect(blog.locator(".lpTotalCategory").first()).toHaveClass(/hover/, { timeout: 500 });
  }).toPass({ timeout: 6000 });

  // The styles of the list stay in the list: a dark system must not darken the blog around it.
  await blog.emulateMedia({ colorScheme: "dark" });
  expect(await blog.locator("body > h1").evaluate((h1) => getComputedStyle(h1).color)).toBe("rgb(0, 0, 0)");

  // On a phone the name of an item keeps a readable width and nothing overflows.
  await blog.setViewportSize({ width: 390, height: 844 });
  expect((await blog.locator(".lpItem .lpName").first().boundingBox())!.width).toBeGreaterThan(150);
  expect(await blog.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

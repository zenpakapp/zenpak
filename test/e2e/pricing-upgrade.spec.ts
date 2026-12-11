import { test, expect } from "@playwright/test";

import { grantPlan, registerUser } from "./auth-utils";
import { testRoot } from "./utils";

// These tests sign users up and read their first screen: run in order, they stay stable under load.
test.describe.configure({ mode: "serial" });

// The paid plan buttons of the pricing page lead to the plan's upgrade window in the editor. A visitor
// who is not signed in signs up or in first, and the window opens when the editor does.

test("the pricing page links the paid plans to their upgrade window", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("link", { name: "Become Kin" })).toHaveAttribute("href", "/?upgrade=trail");
  await expect(page.getByRole("link", { name: "Become Wayfarer" })).toHaveAttribute("href", "/?upgrade=guide");
  await expect(page.getByRole("link", { name: "Get started free" })).toHaveAttribute("href", "/welcome");
});

test("a visitor who picks Kin on the pricing page gets the Kin window after signing up", async ({ page }) => {
  await page.goto("/pricing");
  await page.getByRole("link", { name: "Become Kin" }).click();
  await expect(page).toHaveURL(/\/welcome/);

  const stamp = Date.now();
  await registerUser(page, `upg${stamp}`, "testtest", `upg${stamp}@lighterpack.com`);

  await expect(page.locator(".lpUpgradeModal")).toBeVisible();
  await expect(page.locator(".lpUpgradeTier")).toHaveText(/Kin/);
});

test("a signed-in free account opens the Wayfarer window from the pricing page", async ({ page }) => {
  const stamp = Date.now();
  await registerUser(page, `upg${stamp}`, "testtest", `upg${stamp}@lighterpack.com`);
  await page.waitForURL((url) => url.pathname === "/");
  await expect(page.locator(".lpUpgradeModal")).toHaveCount(0);

  await page.goto("/pricing");
  await page.getByRole("link", { name: "Become Wayfarer" }).click();
  await expect(page.locator(".lpUpgradeModal")).toBeVisible();
  await expect(page.locator(".lpUpgradeTier")).toHaveText(/Wayfarer/);
});

test("an account that already has the plan gets a note instead of the window", async ({ page }) => {
  const stamp = Date.now();
  const username = `upg${stamp}`;
  await registerUser(page, username, "testtest", `${username}@lighterpack.com`);
  await page.waitForURL((url) => url.pathname === "/");
  await grantPlan(username, "creator");

  await page.goto("/pricing");
  await page.getByRole("link", { name: "Become Kin" }).click();
  await expect(page.locator(".lpGlobalAlerts")).toContainText("You're already Wayfarer.");
  await expect(page.locator(".lpUpgradeModal")).toHaveCount(0);
});

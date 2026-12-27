import { test, expect } from "@playwright/test";

import { testRoot } from "./utils";

// Public pages show a placeholder in the shape of the page while their data loads. It stays
// invisible for a moment, so a fast answer never flashes it.
for (const { name, path, api, shape } of [
  {
    name: "list",
    path: "p/skeleton-list",
    api: "**/api/public/list/**",
    shape: ".lpSkeletonChart",
  },
  {
    name: "profile",
    path: "u/skeleton-user",
    api: "**/api/public/profile/**",
    shape: ".lpSkeletonAvatar",
  },
]) {
  test(`a slow public ${name} shows its placeholder, then leaves it`, async ({
    page,
  }) => {
    let release = () => {};
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(api, async (route) => {
      await blocked;
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ message: "Not found." }),
      });
    });

    await page.goto(new URL(path, testRoot).href);
    const skeleton = page.locator(".lpSkeleton");
    await expect(skeleton).toHaveAttribute("role", "status");
    await expect(page.locator(shape)).toBeVisible();
    await expect(skeleton).toHaveCSS("animation-delay", "0.2s");
    await expect(skeleton).toHaveCSS("opacity", "1");

    release();
    await expect(skeleton).toHaveCount(0);
  });
}

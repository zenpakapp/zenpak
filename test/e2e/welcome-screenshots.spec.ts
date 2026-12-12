import { test, expect } from "@playwright/test";

import { testRoot } from "./utils";

// The welcome page shows the screenshots made in the visitor's language, and every tab loads.
for (const [locale, code] of [
  ["en-US", "en"],
  ["fr-FR", "fr"],
  ["de-DE", "de"],
  ["es-ES", "es"],
] as const) {
  test.describe(`a ${code} visitor`, () => {
    test.use({ locale });

    test("sees their own screenshots on every tab", async ({ page }) => {
      await page.goto(testRoot);
      const image = page.locator("#lpWelcomeScreenshot");
      for (const tab of ["gear", "list", "community"]) {
        await page.locator(".lpWelcomeProofTab").nth(["gear", "list", "community"].indexOf(tab)).click();
        await expect(image).toHaveAttribute("src", `/images/screenshot-${tab}-${code}.png`);
        await expect
          .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
          .toBeGreaterThan(0);
      }
    });
  });
}

test.describe("a visitor in another language", () => {
  test.use({ locale: "it-IT" });

  test("sees the English screenshots", async ({ page }) => {
    await page.goto(testRoot);
    await expect(page.locator("#lpWelcomeScreenshot")).toHaveAttribute(
      "src",
      "/images/screenshot-gear-en.png",
    );
  });
});

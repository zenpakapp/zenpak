import { test, expect } from "@playwright/test";

// The pages the server renders come in French: asked with ?lang=fr or by a French browser. A link on each
// page goes back to English, and the footer keeps the same destinations in both languages.
const PAGES = [
  { path: "/pricing", english: "Plans", french: "Tarifs" },
  { path: "/privacy", english: "Privacy Policy", french: "Politique de confidentialité" },
  { path: "/terms", english: "Terms of Service", french: "Conditions d'utilisation" },
  { path: "/legal", english: "Legal Notice", french: "Mentions légales" },
];
const FOOTER_HREFS = [
  "/about",
  "https://github.com/zenpakapp/zenpak",
  "/pricing",
  "/privacy",
  "/terms",
  "/legal",
  "mailto:support@zenpak.app",
];

for (const { path, english, french } of PAGES) {
  test(`${path} is in French with ?lang=fr and goes back to English`, async ({ page }) => {
    await page.goto(`${path}?lang=fr`);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.locator("h1")).toHaveText(french);
    const links = page.locator("footer a");
    await expect(links).toHaveCount(FOOTER_HREFS.length);
    for (const [index, href] of FOOTER_HREFS.entries()) {
      await expect(links.nth(index)).toHaveAttribute("href", href);
    }

    await page.locator("a.langSwitch").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toHaveText(english);
  });
}

test("an English browser gets English, with a link to French", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("a.langSwitch")).toHaveAttribute("href", "?lang=fr");
});

test.describe("a French browser", () => {
  test.use({ locale: "fr-FR" });

  test("gets the French page without asking", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("link", { name: "Devenir Kin" })).toHaveAttribute("href", "/?upgrade=trail");
    await expect(page.getByRole("link", { name: "Devenir Wayfarer" })).toHaveAttribute("href", "/?upgrade=guide");
  });

  test("can still ask for English", async ({ page }) => {
    await page.goto("/pricing?lang=en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

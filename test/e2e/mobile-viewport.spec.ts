import { test, expect } from "@playwright/test";
import { registerUser } from "./auth-utils";
import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

test.use({
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
  // French copy is the longest: the stats row only overflowed with it.
  locale: "fr-FR",
});

// Without the viewport meta a mobile browser lays the SPA out at 980px wide.
test("SPA shell declares a device-width viewport", async ({ page }) => {
  await page.goto(`${testRoot}welcome`);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /width=device-width/,
  );
  expect(await page.evaluate(() => window.innerWidth)).toBe(375);
});

// The hero stats row (3 flex items) used to be wider than a phone and widened the
// whole page, which shrank it and pushed the sign-up modals off-centre.
test("welcome page does not scroll horizontally on a phone", async ({
  page,
}) => {
  await page.goto(`${testRoot}welcome`);
  await page.locator(".lpWelcomeStats").waitFor();
  const { inner, scrollW } = await page.evaluate(() => ({
    inner: window.innerWidth,
    scrollW: document.documentElement.scrollWidth,
  }));
  expect(inner).toBe(375);
  expect(scrollW).toBeLessThanOrEqual(375);
});

// Signed in, the header also holds the bell and the Community link. The Community link
// was meant to be hidden on phones but a later, more specific rule showed it again, so
// the header was wider than the screen and its items overlapped.
test.describe("signed in", () => {
  // registerUser clicks the English "Register" button.
  test.use({ locale: "en-US" });

  test("editor header fits a phone", async ({ page }) => {
    const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    await registerUser(
      page,
      `mh${now}`,
      "testtest",
      `mh${now}@lighterpack.com`,
    );
    await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });
    // The theme toggle lives in the account menu once signed in, not in the header.
    await expect(page.locator("#header .lpThemeItem")).toHaveCount(0);
    // Share and list settings use line icons too, not the old black sprite images.
    await expect(page.locator("#header svg.lpHeaderIcon")).toHaveCount(3);
    // Worst case header: the Wayfarer link and the "unpublished changes" badge.
    await page.evaluate(() => {
      const { state } = window.LighterPack.$store;
      state.library.entitlements = { plan: "creator" };
      state.hasPendingSave = true;
      for (const l of Object.values(state.library.lists || {})) {
        l.visibility = "shareable";
        l.externalId = "abc123";
      }
    });
    await expect(page.locator(".sharePublishState")).toBeVisible();
    await expect(page.getByRole("link", { name: "Wayfarer" })).toBeVisible();
    await expect(page.locator(".headerGuideIcon")).toBeVisible();
    await expect(page.locator(".headerGuideLabel")).toBeHidden();
    // The publish dot must not run into the list settings icon next to Share.
    const dot = await page.locator(".sharePublishState").boundingBox();
    const icons = page.locator("#header svg.lpHeaderIcon");
    const shareIcon = await icons.nth((await icons.count()) - 2).boundingBox();
    const gear = await icons.last().boundingBox();
    // Header items must not shrink into each other: icons keep their own space.
    expect(shareIcon.x + shareIcon.width).toBeLessThanOrEqual(gear.x);
    expect(dot.x + dot.width).toBeLessThanOrEqual(gear.x);
    const title = await page.locator("#lpListName").boundingBox();
    expect(title.width).toBeGreaterThanOrEqual(48);
    const { scrollW, headerW } = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      headerW: document.getElementById("header").scrollWidth,
    }));
    expect(scrollW).toBeLessThanOrEqual(375);
    expect(headerW).toBeLessThanOrEqual(375);
  });

  // Firefox hangs when the editor is resized while it emulates a phone; the widths are enough here.
  test.describe("without phone emulation", () => {
    test.use({ isMobile: false });

    // Community is an icon-only link on phones (the label does not fit) and text on desktop.
    test("community link is an icon on a phone and text on desktop", async ({
      page,
    }) => {
      const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
      await registerUser(
        page,
        `mc${now}`,
        "testtest",
        `mc${now}@lighterpack.com`,
      );
      await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });
      const link = page.locator("#header a[href='/community']");
      await expect(link.locator(".headerCommunityIcon")).toBeVisible();
      await expect(link.locator(".headerCommunityLabel")).toBeHidden();
      await expect(link).toHaveAttribute("aria-label", /\S/);
      await page.setViewportSize({ width: 1280, height: 800 });
      await expect(link.locator(".headerCommunityLabel")).toBeVisible();
      await expect(link.locator(".headerCommunityIcon")).toBeHidden();
    });
  });

  // The dropdown is 300px wide and anchored to the bell, which sits mid-header on a phone,
  // so it ran off the left edge of the screen.
  test("notifications dropdown stays on screen", async ({ page }) => {
    const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    await registerUser(
      page,
      `mn${now}`,
      "testtest",
      `mn${now}@lighterpack.com`,
    );
    await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });
    await page.locator(".lpNotifBell").click();
    const dropdown = page.locator(".lpNotifDropdown");
    await expect(dropdown).toBeVisible();
    const box = await dropdown.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
  });
  // iOS Safari zooms the page when a field under 16px gets focus, which shifts the whole
  // layout (and made the notifications dropdown look cut off).
  test("editor fields are 16px so iOS does not zoom on focus", async ({
    page,
  }) => {
    const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    await registerUser(
      page,
      `mz${now}`,
      "testtest",
      `mz${now}@lighterpack.com`,
    );
    await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });
    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll("#main input.lpSilent, #lpListName")].map(
        (el) => parseFloat(getComputedStyle(el).fontSize),
      ),
    );
    expect(sizes.length).toBeGreaterThan(1);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
  });
});

test("forgot password dialog fits a phone with stacked forms", async ({
  page,
}) => {
  await page.goto(`${testRoot}forgot-password`);
  const dialog = page.locator("#forgotPassword");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  const halves = page.locator("#forgotPassword .lpHalf");
  const first = await halves.nth(0).boundingBox();
  const second = await halves.nth(1).boundingBox();
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
});

// The page's modal emits "hide" on the close button and the overlay, but nothing listened,
// so the only way off the page was the small "back to sign in" link.
test("forgot password page can be closed", async ({ page }) => {
  await page.goto(`${testRoot}forgot-password`);
  await page.locator(".lpModalClose").click();
  await expect(page).toHaveURL(/\/welcome$/);

  await page.goto(`${testRoot}forgot-password`);
  await page.locator("#forgotPassword a[href='/signin']").click();
  await expect(page).toHaveURL(/\/welcome$/);
});

// A field under 16px zooms the page when tapped on iOS. The editor opens without a page
// reload, so a zoom triggered on the welcome form stayed after signing in.
test("welcome form fields are 16px so iOS does not zoom", async ({ page }) => {
  await page.goto(`${testRoot}welcome`);
  await page.locator("input[name='username']").first().waitFor();
  const sizes = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=submit]), select, textarea",
      ),
    ]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => parseFloat(getComputedStyle(el).fontSize)),
  );
  expect(sizes.length).toBeGreaterThan(3);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
});

// Every text field a user can tap must be 16px on a phone, or iOS zooms the page. This opens
// the dialogs and popovers (not just the main screens) and checks the fields they show.
const visibleFieldSizes = (page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=submit]):not([type=button]):not([type=file]):not([type=color]), select, textarea",
      ),
    ]
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return (
          b.width > 0 &&
          b.height > 0 &&
          getComputedStyle(el).visibility !== "hidden"
        );
      })
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}=${parseFloat(getComputedStyle(el).fontSize)}`,
      ),
  );

const tooSmall = (sizes) =>
  sizes.filter((s) => parseFloat(s.split("=")[1]) < 16);

test.describe("dialogs and popovers keep fields at 16px", () => {
  test.use({ locale: "en-US" });

  test("item dialogs", async ({ page }) => {
    await mockSuccessfulEditorInitialization(page, createEditorLibrary(12, 4));
    await page.goto(testRoot);
    await page.locator(".lpAddItemWithDetails").click();
    await expect(page.locator("#itemDetailDialog")).toBeVisible();
    const sizes = await visibleFieldSizes(page);
    expect(sizes.length).toBeGreaterThan(3);
    expect(tooSmall(sizes)).toEqual([]);
  });

  test("share and account settings", async ({ page }) => {
    const now = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    await registerUser(
      page,
      `mf${now}`,
      "testtest",
      `mf${now}@lighterpack.com`,
    );
    await expect(page.locator("#header")).toBeVisible({ timeout: 35000 });

    await page.locator("#header [title='Share']").first().click();
    await expect(page.locator(".sharePopover")).toBeVisible();
    const share = await visibleFieldSizes(page);
    expect(share.length).toBeGreaterThan(1);
    expect(tooSmall(share)).toEqual([]);
    await page.mouse.click(5, 400);

    await page.locator(".accountDropdownTarget").click();
    await page
      .getByText("Account Settings", { exact: true })
      .dispatchEvent("click");
    await expect(page.locator("#accountSettings")).toBeVisible();
    const account = await visibleFieldSizes(page);
    expect(account.length).toBeGreaterThan(1);
    expect(tooSmall(account)).toEqual([]);
  });
});

const longItem = (id, name, brand, description, weight) => ({
  id,
  name,
  brand,
  description,
  weight,
  authorUnit: "g",
  price: 0,
  image: "",
  imageUrl: "",
  shop: "",
  tags: [],
  publicUrl: "",
  promoCode: "",
  promoLabel: "",
  hasAffiliateLink: false,
  qty: 1,
  worn: 0,
  consumable: false,
  star: 0,
});

// On a phone the public list squeezed the chart and its table side by side and let long
// "brand · description" text run under the weight column and off the screen.
test("public list fits a phone", async ({ page }) => {
  await page.addInitScript(() => {
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    const labels = new Set<string>();
    Reflect.set(window, "publicChartLabels", labels);
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.classList.contains("lpPublicChartCanvas")) labels.add(args[0]);
      return fillText.apply(this, args);
    };
  });
  await page.route("**/api/public/list/*", (route) =>
    route.fulfill({
      json: {
        username: "someone",
        authorDisplayName: "Someone",
        authorTier: "free",
        list: {
          id: 1,
          externalId: "abc123",
          name: "Long list",
          summary: "",
          description: "",
          destination: "GR5",
          visibility: "shareable",
          copyable: false,
          totalWeight: 1300,
          totalWornWeight: 100,
          totalConsumableWeight: 0,
          totalBaseWeight: 1200,
          totalPackWeight: 1200,
          totalPrice: 0,
          totalConsumablePrice: 0,
          totalQty: 3,
          seasons: ["3-season", "fall", "summer", "spring"],
          durations: ["long"],
          listTypes: ["hiking"],
        },
        forkedFrom: null,
        totalUnit: "kg",
        itemUnit: "g",
        currencySymbol: "€",
        publicFields: {
          price: false,
          links: false,
          images: false,
          downloadable: false,
        },
        categories: [
          {
            id: 1,
            name: "Shelter",
            subtotalWeight: 1200,
            subtotalBaseWeight: 1200,
            subtotalWornWeight: 0,
            subtotalConsumableWeight: 0,
            subtotalPrice: 0,
            subtotalConsumablePrice: 0,
            subtotalQty: 3,
            items: [
              longItem(
                1,
                "Moustiquaire",
                "Sea to Summit",
                "Nano Mosquito Pyramid NetTent ultralight",
                82,
              ),
              longItem(
                2,
                "Matelas",
                "Cumulus",
                "Therm-a-Rest NeoAir X-Lite NXT - R-value 4,5",
                330,
              ),
              longItem(
                3,
                "Sac étanche",
                "Sea to Summit",
                "Ultra-Sil Dry Bag 3L (électroniques)",
                30,
              ),
            ],
          },
          {
            id: 2,
            name: "Sleep",
            subtotalWeight: 100,
            subtotalBaseWeight: 0,
            subtotalWornWeight: 100,
            subtotalConsumableWeight: 0,
            subtotalPrice: 0,
            subtotalConsumablePrice: 0,
            subtotalQty: 1,
            items: [longItem(4, "Duvet", "Cumulus", "X-Lite 200", 100)],
          },
        ],
        hasAffiliateLinks: false,
        creatorCodes: [],
      },
    }),
  );
  await page.goto(`${testRoot}p/abc123?from=community`);
  await expect(page.locator(".lpPublicListItem").first()).toBeVisible();
  const tripInfo = page.locator(".lpPublicListTripTags");
  await expect(tripInfo.locator(".lpListCardTag")).toHaveText([
    /GR5/,
    "3 saisons, Automne, Été, Printemps",
    "Plus de 10 jours",
    "Randonnée",
  ]);
  await expect(tripInfo.locator('svg[aria-hidden="true"]')).toHaveCount(4);
  const baseWeight = page.locator(".lpPublicBaseWeight");
  const chartCanvas = page.locator(".lpPublicChartCanvas");
  await expect(baseWeight.locator("td").first()).toHaveText("Poids de base");
  await expect(baseWeight.locator("strong")).toHaveText("0.0012");
  await expect(chartCanvas).toHaveCSS("width", "136px");
  const toggle = page.getByRole("button", { name: "Catégories (2)" });
  const chartRows = page.locator("#public-chart-categories-1");
  const totals = page.locator(".lpPublicChartTable tfoot");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(chartRows).toBeHidden();
  await expect(totals.getByText("Total", { exact: true })).toBeVisible();
  await expect(totals.getByText("Porté", { exact: true })).toBeVisible();
  const totalColor = await totals.getByText("Total", { exact: true }).evaluate((el) => getComputedStyle(el).color);
  const wornColor = await page.locator(".lpPublicList").evaluate((el) => getComputedStyle(el).color);
  await expect(baseWeight.locator("strong")).toHaveCSS("color", totalColor);
  await expect(totals.getByText("Porté", { exact: true })).toHaveCSS("color", wornColor);
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(chartRows).toBeVisible();
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(chartRows).toBeHidden();
  // Folded categories keep the totals, base weight included, in view.
  await expect(baseWeight).toBeVisible();

  const m = await page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect();
    const items = [...document.querySelectorAll(".lpPublicListItem")].map(
      (row) => {
        const body = box(row.querySelector(".lpPublicListItemBody"));
        const weight = box(row.querySelector(".lpPublicListItemWeight"));
        const meta = row.querySelector(".lpPublicListItemMeta");
        return {
          overlap: body.right > weight.left + 0.5,
          metaRight: meta ? box(meta).right : 0,
        };
      },
    );
    const canvas = box(document.querySelector(".lpPublicChartCanvas"));
    const table = box(document.querySelector(".lpPublicChartTable"));
    return {
      scrollW: document.documentElement.scrollWidth,
      items,
      stacked: table.top >= canvas.bottom - 1,
    };
  });
  expect(m.scrollW).toBeLessThanOrEqual(375);
  expect(m.items.filter((i) => i.overlap)).toEqual([]);
  expect(m.items.every((i) => i.metaRight <= 375)).toBe(true);
  expect(m.stacked).toBe(true);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(chartCanvas).toHaveCSS("width", "200px");
  await expect(toggle).toBeHidden();
  await expect(chartRows).toBeVisible();
  const chart = (await page.locator(".lpPublicChart").boundingBox())!;
  const canvas = (await chartCanvas.boundingBox())!;
  const table = (await page.locator(".lpPublicChartTable").boundingBox())!;
  expect(table.width).toBeLessThanOrEqual(420);
  expect((canvas.x + table.x + table.width) / 2).toBeCloseTo(chart.x + chart.width / 2, 0);
  await page.getByRole("combobox", { name: "Unité de poids des totaux" }).selectOption("g");
  await expect(baseWeight.locator("td").last()).toHaveText("1 g");
  await chartCanvas.hover({ position: { x: 180, y: 100 } });
  await expect.poll(() => page.evaluate(() => [...Reflect.get(window, "publicChartLabels")])).toContain("1 g (92%)");
});

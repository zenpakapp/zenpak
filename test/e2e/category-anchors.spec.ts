import { test, expect } from "@playwright/test";

import { testRoot } from "./utils";

// Each category of a public list has an anchor made from its name (lighterpack#201): a link with
// it opens on the category, and a button copies that link.
test.use({ locale: "en-US", viewport: { width: 1280, height: 600 } });

const category = (id: number, name: string) => ({
  id,
  name,
  subtotalWeight: 0,
  subtotalPrice: 0,
  subtotalQty: 30,
  items: Array.from({ length: 30 }, (_, i) => ({
    id: id * 100 + i,
    name: `${name} item ${i}`,
    brand: "",
    description: "",
    weight: 1000,
    authorUnit: "g",
    price: 0,
    imageUrl: "",
    publicUrl: "",
    qty: 1,
    worn: 0,
    consumable: false,
  })),
});

async function openList(page, hash = "") {
  await page.route("**/api/public/list/*", (route) =>
    route.fulfill({
      json: {
        username: "someone",
        authorDisplayName: "Someone",
        list: {
          id: 1,
          externalId: "abc123",
          name: "Anchored list",
          description: "",
          visibility: "shareable",
          copyable: false,
          totalWeight: 0,
          totalQty: 90,
          seasons: [],
          listTypes: [],
        },
        totalUnit: "g",
        itemUnit: "g",
        publicFields: { price: false, links: false, images: false },
        categories: [
          category(1, "Shelter"),
          category(2, "Vêtements"),
          category(3, "Vêtements"),
        ],
        creatorCodes: [],
      },
    }),
  );
  await page.goto(`${testRoot}p/abc123${hash}`);
  await expect(page.locator(".lpPublicListCategory")).toHaveCount(3);
}

test("a link with an anchor opens on its category", async ({ page }) => {
  await openList(page, "#vetements-2");
  await expect(page.locator("#vetements-2 h2")).toBeInViewport();
  await expect(page.locator("#shelter h2")).not.toBeInViewport();
});

test("a hash typed as the name works too", async ({ page }) => {
  await openList(page, "#V%C3%AAtements");
  await expect(page.locator("#vetements h2")).toBeInViewport();
  await expect(page.locator("#shelter h2")).not.toBeInViewport();
});

test("the link icon is centred on the category name", async ({ page }) => {
  await openList(page);
  const middle = async (selector: string) => {
    const box = await page.locator(selector).boundingBox();
    return box!.y + box!.height / 2;
  };
  const title = await middle("#shelter h2");
  const icon = await middle("#shelter .lpPublicListAnchor svg");
  expect(Math.abs(title - icon)).toBeLessThanOrEqual(1);
});

test("the button copies the link to the category", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openList(page);
  await page
    .getByRole("button", { name: 'Copy the link to "Shelter"' })
    .click();
  await expect(page.getByRole("status").filter({ hasText: "Link copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/\/p\/abc123#shelter$/);
});

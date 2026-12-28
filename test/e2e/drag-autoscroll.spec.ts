import { test, expect, type Page } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// Dragging a row towards the bottom or top edge of the window scrolls the page, so a row can be
// dropped far down a long list (lighterpack#147).
test.use({ locale: "en-US", viewport: { width: 1280, height: 600 } });

async function openLongList(page: Page) {
  await mockSuccessfulEditorInitialization(page, createEditorLibrary(80, 60));
  await page.goto(testRoot);
  await page.locator(".lpItem[data-item-id]").first().waitFor();
}

// Every scroll offset of the page: the window and any scrolled element.
const scrollOffsets = (page: Page) =>
  page.evaluate(() => {
    let total = window.scrollY;
    document.querySelectorAll("*").forEach((el) => {
      total += (el as HTMLElement).scrollTop;
    });
    return total;
  });

async function holdNear(page: Page, x: number, y: number, ms: number) {
  const end = Date.now() + ms;
  let dx = 0;
  while (Date.now() < end) {
    dx = dx ? 0 : 1;
    await page.mouse.move(x + dx, y);
    await page.waitForTimeout(50);
  }
}

test("dragging a row to the bottom edge scrolls down, then up at the top edge", async ({
  page,
}) => {
  await openLongList(page);
  const handle = page.locator(".lpItem[data-item-id] .lpItemHandle").first();
  await handle.locator("..").hover();
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height / 2 + 20, { steps: 5 });

  const before = await scrollOffsets(page);
  await holdNear(page, x, 595, 1200);
  const down = await scrollOffsets(page);
  expect(down).toBeGreaterThan(before + 200);

  await holdNear(page, x, 5, 1200);
  expect(await scrollOffsets(page)).toBeLessThan(down - 200);

  await page.mouse.up();
});

test("no scroll once the row is dropped", async ({ page }) => {
  await openLongList(page);
  const handle = page.locator(".lpItem[data-item-id] .lpItemHandle").first();
  await handle.locator("..").hover();
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height / 2 + 20, { steps: 5 });
  await holdNear(page, x, 595, 300);
  await page.mouse.up();

  const after = await scrollOffsets(page);
  await page.mouse.move(x, 598);
  await page.waitForTimeout(500);
  expect(await scrollOffsets(page)).toBe(after);
});

const run = <T>(page: Page, code: string): Promise<T> =>
  page.evaluate((source) => {
    const app = (document.querySelector("#app") ||
      document.body.firstElementChild) as any;
    const s = app.__vue_app__.config.globalProperties.$store;
    return new Function("store", "library", source)(s, s.state.library);
  }, code);

const categoryItemIds = (page: Page) =>
  run<number[]>(
    page,
    `const list = store.getters.activeList;
     return library.getCategoryById(list.categoryIds[0]).categoryItems.map((ci) => ci.itemId);`,
  );

async function grab(page: Page, handle: ReturnType<Page["locator"]>) {
  await handle.locator("..").hover();
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height / 2 + 20, { steps: 5 });
  return x;
}

test("a row held at the bottom edge is dropped where the scroll took it", async ({
  page,
}) => {
  await openLongList(page);
  const [first] = await categoryItemIds(page);
  const x = await grab(
    page,
    page.locator(`.lpItems [data-item-id="${first}"] .lpItemHandle`),
  );
  await holdNear(page, x, 560, 1500);
  await page.mouse.up();

  await expect
    .poll(async () => (await categoryItemIds(page)).indexOf(first))
    .toBeGreaterThan(10);
});

test("a gear library item held at the bottom edge scrolls the page", async ({
  page,
}) => {
  await openLongList(page);
  await grab(page, page.locator(".library .lpLibraryItemHandle").first());
  const before = await page.evaluate(() => window.scrollY);
  // Over the list, away from the sidebar, at the bottom edge of the window.
  await holdNear(page, 900, 595, 1200);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(
    before + 200,
  );
  await page.mouse.up();
});

test("the gear library scrolls when a row is held at its bottom edge", async ({
  page,
}) => {
  await openLongList(page);
  const handle = page.locator(".library .lpLibraryItemHandle").first();
  const x = await grab(page, handle);
  const library = page.locator("ul.library");
  const box = (await library.boundingBox())!;
  const bottom = Math.min(box.y + box.height, 600) - 10;
  const before = await library.evaluate((el) => el.scrollTop);
  await holdNear(page, x, bottom, 1000);
  expect(await library.evaluate((el) => el.scrollTop)).toBeGreaterThan(
    before + 100,
  );
  await page.mouse.up();
});

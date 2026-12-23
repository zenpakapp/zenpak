import { test, expect, type Page, type Locator } from "@playwright/test";

import {
  createEditorLibrary,
  mockSuccessfulEditorInitialization,
} from "./editor-fixture";
import { testRoot } from "./utils";

// The same item can sit in two categories of a list (worn clothes and their spares, lighterpack#244).
// Dragging one of its rows moves that row, never the other one, and never puts the item twice in
// one category.
test.use({ locale: "en-US", viewport: { width: 1280, height: 900 } });

const run = <T>(page: Page, code: string): Promise<T> =>
  page.evaluate((source) => {
    const app = (document.querySelector("#app") ||
      document.body.firstElementChild) as any;
    const s = app.__vue_app__.config.globalProperties.$store;
    return new Function("store", "library", source)(s, s.state.library);
  }, code);

// Where the item is: for each category of the list, its rows of that item as "qty/worn".
const placements = (page: Page, itemId: number) =>
  run<string[][]>(
    page,
    `const list = store.getters.activeList;
     return list.categoryIds.map((id) => library.getCategoryById(id).categoryItems
       .filter((ci) => ci.itemId === ${itemId}).map((ci) => ci.qty + '/' + (ci.worn ? 'worn' : '-')));`,
  );

async function mouseDrag(page: Page, handle: Locator, target: Locator) {
  const from = (await handle.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  const steps = 15;
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(
      from.x +
        from.width / 2 +
        ((to.x + to.width / 2 - from.x - from.width / 2) * i) / steps,
      from.y +
        from.height / 2 +
        ((to.y + to.height / 2 - from.y - from.height / 2) * i) / steps,
    );
  }
  await page.mouse.up();
}

// The item of the first row of category 1 is also put in category 2, as a worn row with qty 2;
// the row in category 1 stays qty 1, not worn.
async function openWithItemInTwoCategories(page: Page) {
  await mockSuccessfulEditorInitialization(page, createEditorLibrary(12, 4));
  await page.route("**/saveLibrary/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ syncToken: 2 }),
    }),
  );
  await page.goto(testRoot);
  await expect(page.locator("#lpListName")).not.toHaveValue("");
  const ids = await run<{ itemId: number; categories: number[] }>(
    page,
    `const list = store.getters.activeList;
     while (list.categoryIds.length < 3) store.commit('newCategory', list);
     const [a, b] = list.categoryIds.map((id) => library.getCategoryById(id));
     const itemId = a.categoryItems[0].itemId;
     store.commit('addItemToCategory', { itemId, categoryId: b.id, dropIndex: 0 });
     const placed = b.getCategoryItemById(itemId);
     store.commit('updateCategoryItem', { category: b, categoryItem: { ...placed, qty: 2, worn: 1 } });
     return { itemId, categories: list.categoryIds.slice() };`,
  );
  await expect(page.locator(".lpCategory")).toHaveCount(3);
  return ids;
}

const rowIn = (page: Page, categoryId: number, itemId: number) =>
  page.locator(
    `.lpItems[data-category-id="${categoryId}"] [data-item-id="${itemId}"]`,
  );

test("dragging a row of an item that is in two categories moves that row", async ({
  page,
}) => {
  const { itemId, categories } = await openWithItemInTwoCategories(page);
  expect(await placements(page, itemId)).toEqual([["1/-"], ["2/worn"], []]);

  // Drag the worn row of category 2 into category 3.
  await rowIn(page, categories[1], itemId).hover();
  await mouseDrag(
    page,
    rowIn(page, categories[1], itemId).locator(".lpItemHandle"),
    page.locator(
      `.lpItems[data-category-id="${categories[2]}"] .lpItemsFooter`,
    ),
  );

  await expect
    .poll(() => placements(page, itemId))
    .toEqual([["1/-"], [], ["2/worn"]]);
});

test("a row is not dropped into a category that already holds its item", async ({
  page,
}) => {
  const { itemId, categories } = await openWithItemInTwoCategories(page);

  await rowIn(page, categories[0], itemId).hover();
  await mouseDrag(
    page,
    rowIn(page, categories[0], itemId).locator(".lpItemHandle"),
    page.locator(
      `.lpItems[data-category-id="${categories[1]}"] .lpItemsFooter`,
    ),
  );

  // Nothing moved, and the item is still once in each category.
  await page.waitForTimeout(500);
  expect(await placements(page, itemId)).toEqual([["1/-"], ["2/worn"], []]);
  await expect(rowIn(page, categories[1], itemId)).toHaveCount(1);
});

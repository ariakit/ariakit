import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { getControl, getHoverBoxOpacity } from "./test-helpers.ts";

// The hover box is presentation with aria-hidden, so it has no accessible name.
// This probe reads it from the DOM and compares it with the box of the hovered
// item. It returns null while the hover box is hidden.
function getHoverBoxOffset(item: Locator) {
  return item.evaluate((element) => {
    const control = element.closest(".ui-control");
    const group = control?.closest(".ui-glider-group");
    const box = group?.querySelector(".ui-glider-box.ui-hovered");
    if (!control || !box) return Number.POSITIVE_INFINITY;
    if (box.closest(".ui-glider-track[data-hidden]")) return null;
    const itemRect = control.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    return Math.max(
      Math.abs(itemRect.left - boxRect.left),
      Math.abs(itemRect.top - boxRect.top),
      Math.abs(itemRect.width - boxRect.width),
      Math.abs(itemRect.height - boxRect.height),
    );
  });
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  // WebKit can send a mousemove after a scroll under a resting pointer, so this
  // hover test runs in Chrome and Firefox only.
  test("moves the hover box to the hovered item", async ({ page, q }) => {
    const box = query(q.article("Hover glider"));
    const grid = box.radio("Grid");
    const board = box.radio("Board");
    await grid.scrollIntoViewIfNeeded();
    await grid.hover();
    await test.expect.poll(() => getHoverBoxOffset(grid)).toBeLessThan(0.5);
    await board.hover();
    await test.expect.poll(() => getHoverBoxOffset(board)).toBeLessThan(0.5);
    await page.mouse.move(0, 0);
    await test.expect.poll(() => getHoverBoxOffset(board)).toBeNull();
  });

  // The hover box paints the hover surface of the items, so the content of an
  // item, such as a badge, waits for the box and changes state at its edge.
  test("shows the hovered item in the idle state until the hover box reaches it", async ({
    q,
  }) => {
    // The slow travel time keeps the box away from the item long enough to
    // observe the masked state.
    await q.combobox(/^Travel time/).selectOption({ label: "Slow (800ms)" });
    const box = query(q.article("Icons and a badge"));
    // The text of a card covers its radio, so the pointer goes to the card.
    const grid = getControl(box.radio("Grid"));
    const board = getControl(box.radio(/^Board/));
    // The group scrolls to show Board, which would move the items under the
    // pointer between the two hovers.
    await board.scrollIntoViewIfNeeded();
    await grid.hover();
    await test.expect.poll(() => getHoverBoxOffset(grid)).toBeLessThan(0.5);
    // A box that fades in shows the items behind it, so the items change their
    // own content at once until the box is fully shown.
    await test.expect.poll(() => getHoverBoxOpacity(grid)).toBe("1");
    await board.hover();
    await test.expect(board).toHaveAttribute("data-glider-masked");
    await test.expect(board).not.toHaveAttribute("data-glider-masked");
    await test.expect.poll(() => getHoverBoxOffset(board)).toBeLessThan(0.5);
  });

  test("keeps the content of the item under the selected box while the hover box leaves it", async ({
    q,
  }) => {
    await q.combobox(/^Travel time/).selectOption({ label: "Slow (800ms)" });
    const box = query(q.article("Hover glider"));
    await test.expect(box.radio("List")).toBeChecked();
    // The text of a card covers its radio, so the pointer goes to the card.
    const list = getControl(box.radio("List"));
    const grid = getControl(box.radio("Grid"));
    await list.scrollIntoViewIfNeeded();
    await list.hover();
    await test.expect.poll(() => getHoverBoxOffset(list)).toBeLessThan(0.5);
    await test.expect.poll(() => getHoverBoxOpacity(list)).toBe("1");
    await grid.hover();
    await test.expect(grid).toHaveAttribute("data-glider-masked");
    // The selected box paints over the hover box and its copies, so a mask
    // would hide the content of List under it. The travel masks both items at
    // once, and a wrong mask would go with the travel, so this read doesn't
    // retry.
    test.expect(await list.getAttribute("data-glider-masked")).toBeNull();
  });

  // A focused tab that isn't selected paints its own surface: a flat tab on
  // itself, and a folder tab on a pseudo-element.
  for (const [name, steps] of [
    ["Flat", 2],
    ["Folder two", 4],
  ] as const) {
    test(`keeps the content of the focused ${name} tab while the hover box leaves it`, async ({
      page,
      q,
    }) => {
      await q.combobox(/^Travel time/).selectOption({ label: "Slow (800ms)" });
      const tabList = query(q.tablist("Focus without selection"));
      // The arrow keys move the focus without selecting a tab.
      await tabList.tab("Folder").focus();
      for (let step = 0; step < steps; step++) {
        await page.keyboard.press("ArrowRight");
      }
      const focusedTab = tabList.tab(name);
      await test.expect(focusedTab).toBeFocused();
      await test.expect(focusedTab).toHaveAttribute("aria-selected", "false");
      const brandTab = tabList.tab("Brand");
      // A scroll to show a tab would move the tabs under the pointer between
      // the two hovers.
      await brandTab.scrollIntoViewIfNeeded();
      await focusedTab.scrollIntoViewIfNeeded();
      await focusedTab.hover();
      await test.expect
        .poll(() => getHoverBoxOffset(focusedTab))
        .toBeLessThan(0.5);
      await test.expect.poll(() => getHoverBoxOpacity(focusedTab)).toBe("1");
      await brandTab.hover();
      await test.expect(brandTab).toHaveAttribute("data-glider-masked");
      // The surface of the focused tab would cover its copies, which sit behind
      // it. The travel masks both tabs at once, so this read doesn't retry.
      test
        .expect(await focusedTab.getAttribute("data-glider-masked"))
        .toBeNull();
    });
  }

  test("starts the hover box on the item under the pointer", async ({
    page,
    q,
  }) => {
    const hydrated = q.checkbox(/^Hydrated/);
    await hydrated.uncheck();
    const box = query(q.article("Hover glider"));
    const grid = box.radio("Grid");
    await grid.scrollIntoViewIfNeeded();
    await grid.hover();
    // The keyboard turns the glider on, so the pointer stays over Grid and
    // sends no new pointerover event.
    await hydrated.focus();
    await page.keyboard.press("Space");
    await test.expect(hydrated).toBeChecked();
    await test.expect.poll(() => getHoverBoxOffset(grid)).toBeLessThan(0.5);
  });

  // Chrome and Firefox show the travel of the box at the time of the last
  // frame, so the glider moves its travels to the time since they started.
  test("keeps the box in its window when the item that it travels to grows", async ({
    q,
  }) => {
    await q.combobox(/^Travel time/).selectOption({ label: "Slow (800ms)" });
    // The box and its window are presentation, so this probe reads them from
    // the DOM. A card shows the badge on Board while the box travels there, so
    // Board grows in its place, and the box gets a new size but no new travel.
    const gaps = await q
      .article("A count that changes")
      .evaluate(async (node) => {
        const board = node.querySelector<HTMLInputElement>(
          'input[value="Board"]',
        );
        const addCard = Array.from(node.querySelectorAll("button")).find(
          (button) => button.textContent === "Add a card",
        );
        const box = node.querySelector('.ui-glider-box[data-selected="true"]');
        const boxWindow = node.querySelector(".ui-glider-window");
        if (!board || !addCard || !box || !boxWindow) return [];
        const afterPaint = () =>
          new Promise((resolve) => {
            requestAnimationFrame(() => setTimeout(resolve));
          });
        board.click();
        for (let frame = 0; frame < 2; frame++) {
          await afterPaint();
        }
        addCard.click();
        const gaps: number[] = [];
        for (let frame = 0; frame < 5; frame++) {
          await afterPaint();
          const boxLeft = box.getBoundingClientRect().left;
          gaps.push(Math.abs(boxLeft - boxWindow.getBoundingClientRect().left));
        }
        return gaps;
      });
    test.expect(gaps).toHaveLength(5);
    test.expect(Math.max(...gaps)).toBeLessThan(1);
  });
});

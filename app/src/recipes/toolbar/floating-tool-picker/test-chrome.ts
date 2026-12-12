import type { Locator } from "@playwright/test";
import {
  forEachColorScheme,
  getCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

const getBackground = (element: Locator) =>
  element.evaluate((node) => getComputedStyle(node).backgroundColor);

withCaptures(import.meta.dirname, async ({ id, test }) => {
  test("picks a tool with its letter shortcut in the canvas", async ({
    page,
    q,
  }) => {
    // A click on the canvas focuses it, so its shortcuts work.
    await q.group("Canvas").click({ position: { x: 40, y: 80 } });
    await page.keyboard.press("p");
    await test.expect(q.radio("Pen")).toHaveAttribute("aria-checked", "true");
    await test.expect(q.status()).toContainText("Pen: Click to add points.");
    await test.expect(q.group("Canvas")).toHaveCSS("cursor", "crosshair");
  });

  // The shortcut checks a tool that the toolbar hasn't focused, and the toolbar
  // keeps its one Tab stop on its own active item.
  test("keeps the Tab stop after a shortcut picks another tool", async ({
    page,
    q,
  }) => {
    await q.group("Canvas").click({ position: { x: 40, y: 80 } });
    await page.keyboard.press("p");
    await test.expect(q.radio("Pen")).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Tab");
    await test.expect(q.radio("Move")).toBeFocused();
    await page.keyboard.press("Tab");
    await test.expect(q.toolbar("Tools").locator(":focus")).toHaveCount(0);
  });

  test("paints the on items with the brand color", async ({ page, q }) => {
    const move = q.radio("Move");
    const hand = q.radio("Hand");
    const comments = q.button("Show comments");
    await test.expect(move).toHaveAttribute("aria-checked", "true");
    const checked = await getBackground(move);
    test.expect(checked).not.toBe(await getBackground(hand));
    await comments.click();
    // The pointer would keep the hover state on the item.
    await page.mouse.move(0, 0);
    await test.expect(comments).toHaveAttribute("aria-pressed", "true");
    await test.expect.poll(() => getBackground(comments)).toBe(checked);
  });

  // $selectedLayer="brand" replaces the inverted look of the on items.
  test("tools @visual", async ({ page, q, visual }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await test
        .expect(q.radio("Move"))
        .toHaveAttribute("aria-checked", "true");
      await visual(getCapture(q.toolbar("Tools"), colorScheme, { item: id }));
    });
  });
});

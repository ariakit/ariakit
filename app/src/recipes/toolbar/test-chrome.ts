import type { Locator } from "@playwright/test";
import {
  expectMedia,
  forEachColorScheme,
  getCapture,
  hoverOver,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

const getScale = (element: Locator) =>
  element.evaluate((node) => getComputedStyle(node).scale);

// Each mark has its own element around the text, so the decoration lines come
// from the text element and its ancestors.
const getDecorationLines = (element: Locator) =>
  element.evaluate((node) => {
    const lines: string[] = [];
    let current: Element | null = node;
    while (current) {
      const line = getComputedStyle(current).textDecorationLine;
      if (line !== "none") lines.push(line);
      current = current.parentElement;
    }
    return lines.sort().join(" ");
  });

withCaptures(import.meta.dirname, async ({ id, test }) => {
  test("moves through every item with the arrow keys", async ({ page, q }) => {
    await page.keyboard.press("Tab");
    await test.expect(q.button("Undo")).toBeFocused();
    // The disabled Redo item keeps its place in the arrow key order.
    await page.keyboard.press("ArrowRight");
    await test.expect(q.button("Redo")).toBeFocused();
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press("ArrowRight");
    }
    await test.expect(q.radio("Align center")).toBeFocused();
    // The arrow keys move through the radios without checking them.
    await test
      .expect(q.radio("Align center"))
      .toHaveAttribute("aria-checked", "false");
    await page.keyboard.press("Space");
    await test
      .expect(q.radio("Align center"))
      .toHaveAttribute("aria-checked", "true");
    await test
      .expect(q.text(/The beta opens/))
      .toHaveCSS("text-align", "center");
  });

  test("enters the toolbar on the last focused item with Tab", async ({
    page,
    q,
  }) => {
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await test.expect(q.button("Block type: Paragraph")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await test.expect(q.button("Block type: Paragraph")).not.toBeFocused();
    await page.keyboard.press("Tab");
    await test.expect(q.button("Block type: Paragraph")).toBeFocused();
  });

  test("draws the underline and the line-through together", async ({ q }) => {
    await q.button("Underline").click();
    await q.button("Strikethrough").click();
    await test
      .expect(q.button("Strikethrough"))
      .toHaveAttribute("aria-pressed", "true");
    await test.expect
      .poll(() => getDecorationLines(q.text("Launch notes.")))
      .toBe("line-through underline");
  });

  test("scales a pressed toggle but not a checked radio while pressed", async ({
    page,
    q,
  }) => {
    const bold = q.button("Bold");
    await test.expect(bold).toHaveAttribute("aria-pressed", "true");
    await hoverOver(bold);
    await page.mouse.down();
    // A press turns a toggle off, so it scales like any button.
    await test.expect.poll(() => getScale(bold)).not.toBe("none");
    await page.mouse.up();
    await test.expect(bold).toHaveAttribute("aria-pressed", "false");
    const alignLeft = q.radio("Align left");
    await test.expect(alignLeft).toHaveAttribute("aria-checked", "true");
    await hoverOver(alignLeft);
    await page.mouse.down();
    // A checked radio stays checked, so a press doesn't scale it.
    await test.expect.poll(() => getScale(alignLeft)).toBe("none");
    await page.mouse.up();
  });

  test("toolbar @visual", async ({ page, q, visual }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      // A pressed toggle and a checked radio show the inverted surface.
      await test
        .expect(q.button("Bold"))
        .toHaveAttribute("aria-pressed", "true");
      await visual(
        getCapture(q.toolbar("Formatting"), colorScheme, { item: id }),
      );
    });
  });

  test("toolbar in high contrast @visual", async ({ page, q, visual }) => {
    await page.emulateMedia({ contrast: "more" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(prefers-contrast: more)");
      await test
        .expect(q.button("Bold"))
        .toHaveAttribute("aria-pressed", "true");
      await visual(
        getCapture(q.toolbar("Formatting"), colorScheme, {
          item: id,
        }),
      );
    });
  });

  // Forced colors replace the inverted surface with the canvas color, so the
  // system highlight colors paint a pressed toggle and a checked radio.
  test("paints the on items with the highlight colors in forced colors @visual", async ({
    page,
    q,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      await test
        .expect(q.button("Bold"))
        .toHaveAttribute("aria-pressed", "true");
      await visual(
        getCapture(q.toolbar("Formatting"), colorScheme, {
          item: id,
        }),
      );
    });
  });
});

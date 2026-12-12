import type { Locator, Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const getBox = async (element: Locator) => {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element has no box");
  return box;
};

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

// The editor frame resizes from its bottom end corner, as people drag it.
async function dragCorner(page: Page, frame: Locator, distance: number) {
  const box = await getBox(frame);
  const x = box.x + box.width - 5;
  const y = box.y + box.height - 5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + distance, y, { steps: 8 });
  await page.mouse.up();
}

withFramework(import.meta.dirname, async ({ test, query }) => {
  test("moves the items that don't fit into the More menu", async ({
    page,
    q,
  }) => {
    const toolbar = q.toolbar("Formatting");
    const more = q.button("More formatting");
    await test.expect(more).toBeVisible();
    await test.expect(query(toolbar).radio("Justify")).toHaveCount(0);
    // The items in the toolbar and the More item fit in the toolbar.
    const toolbarBox = await getBox(toolbar);
    const moreBox = await getBox(more);
    test
      .expect(moreBox.x + moreBox.width)
      .toBeLessThanOrEqual(toolbarBox.x + toolbarBox.width);
    await more.click();
    // A radio item of the toolbar is a radio item of the menu, with its state.
    await test
      .expect(q.menuitemradio("Justify"))
      .toHaveAttribute("aria-checked", "false");
    await q.menuitemradio("Justify").click();
    await test
      .expect(q.menuitemradio("Justify"))
      .toHaveAttribute("aria-checked", "true");
    await test
      .expect(q.text(/The beta opens/))
      .toHaveCSS("text-align", "justify");
    await page.keyboard.press("Escape");
    await test.expect(q.menu()).toHaveCount(0);
    // A wider frame shows all the items, and the radio keeps its state.
    const frame = toolbar.locator("xpath=..");
    await dragCorner(page, frame, 320);
    await test.expect(more).toHaveCount(0);
    await test
      .expect(query(toolbar).radio("Justify"))
      .toHaveAttribute("aria-checked", "true");
  });

  test("keeps the state of a toggle in the More menu", async ({ page, q }) => {
    const toolbar = q.toolbar("Formatting");
    const code = query(toolbar).button("Code");
    await code.click();
    await test.expect(code).toHaveAttribute("aria-pressed", "true");
    const frame = toolbar.locator("xpath=..");
    await dragCorner(page, frame, -200);
    await test.expect(code).toHaveCount(0);
    await q.button("More formatting").click();
    // A toggle of the toolbar is a checkbox item of the menu, with its state.
    await test
      .expect(q.menuitemcheckbox("Code"))
      .toHaveAttribute("aria-checked", "true");
    await q.menuitemcheckbox("Strikethrough").click();
    await test
      .expect(q.menuitemcheckbox("Strikethrough"))
      .toHaveAttribute("aria-checked", "true");
    await test.expect
      .poll(() => getDecorationLines(q.text("Launch notes.")))
      .toBe("line-through");
    await page.keyboard.press("Escape");
    await test.expect(q.menu()).toHaveCount(0);
    // The marks of the toolbar and the menu show together.
    await query(toolbar).button("Underline").click();
    await test.expect
      .poll(() => getDecorationLines(q.text("Launch notes.")))
      .toBe("line-through underline");
  });

  test("keeps the focus in the toolbar when the focused item leaves it", async ({
    page,
    q,
  }) => {
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("The page has no viewport size");
    const toolbar = q.toolbar("Formatting");
    const bold = query(toolbar).button("Bold");
    const code = query(toolbar).button("Code");
    const more = q.button("More formatting");
    await dragCorner(page, toolbar.locator("xpath=.."), 320);
    await test.expect(more).toHaveCount(0);
    await page.keyboard.press("Tab");
    await test.expect(bold).toBeFocused();
    // A narrow window makes the frame narrower than its own width. An item that
    // stays in the toolbar keeps the focus.
    await page.setViewportSize({ width: 260, height: viewport.height });
    await test.expect(code).toHaveCount(0);
    await test.expect(bold).toBeFocused();
    await page.setViewportSize(viewport);
    await test.expect(more).toHaveCount(0);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("ArrowRight");
    }
    await test.expect(code).toBeFocused();
    await page.setViewportSize({ width: 260, height: viewport.height });
    await test.expect(code).toHaveCount(0);
    await test.expect(more).toBeFocused();
    // When all the items fit again, More goes away, so the last item, where
    // More was, takes the focus.
    await page.setViewportSize(viewport);
    await test.expect(more).toHaveCount(0);
    await test.expect(q.button("Clear formatting")).toBeFocused();
  });

  test("closes the More menu when all the items fit", async ({ page, q }) => {
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("The page has no viewport size");
    const toolbar = q.toolbar("Formatting");
    const more = q.button("More formatting");
    await dragCorner(page, toolbar.locator("xpath=.."), 320);
    await test.expect(more).toHaveCount(0);
    // A narrow window makes the frame narrower than its own width.
    await page.setViewportSize({ width: 360, height: viewport.height });
    await more.focus();
    await page.keyboard.press("Enter");
    await test.expect(q.menu()).toBeVisible();
    await page.setViewportSize(viewport);
    await test.expect(more).toHaveCount(0);
    await test.expect(q.menu()).toHaveCount(0);
    // The focus moves from the closed menu to the last item, where More was.
    await test.expect(q.button("Clear formatting")).toBeFocused();
    // The menu stays closed when More comes back.
    await page.setViewportSize({ width: 360, height: viewport.height });
    await test.expect(more).toBeVisible();
    await test.expect(q.menu()).toHaveCount(0);
  });
});

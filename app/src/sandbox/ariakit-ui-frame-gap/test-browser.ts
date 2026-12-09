import type { Locator } from "@playwright/test";
import {
  capturePage,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

async function getBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("The element has no box");
  }
  return box;
}

withCaptures(import.meta.dirname, async ({ query, test }) => {
  test("gives the pointer in the gap to the button after it", async ({
    page,
    q,
  }) => {
    const group = query(q.group("Wide gap"));
    const bold = await getBox(group.button("Bold"));
    const italic = await getBox(group.button("Italic"));
    const gap = italic.x - (bold.x + bold.width);
    test.expect(gap).toBeGreaterThan(8);
    await page.mouse.click(
      bold.x + bold.width + gap / 2,
      italic.y + italic.height / 2,
    );
    await test
      .expect(group.button("Italic"))
      .toHaveAttribute("aria-pressed", "true");
    await test
      .expect(group.button("Bold"))
      .toHaveAttribute("aria-pressed", "false");
  });

  // Firefox resolved the em of a named step against the text around the group,
  // so the hit area of Italic reached into Bold.
  // https://github.com/ariakit/ariakit/issues/8637
  test("keeps the pointer of a small group on its own button", async ({
    page,
    q,
  }) => {
    const group = query(q.group("Small text"));
    const bold = await getBox(group.button("Bold"));
    await page.mouse.click(bold.x + bold.width - 2, bold.y + bold.height / 2);
    await test
      .expect(group.button("Bold"))
      .toHaveAttribute("aria-pressed", "true");
    await test
      .expect(group.button("Italic"))
      .toHaveAttribute("aria-pressed", "false");
  });

  test("keeps the pointer of a group without a gap on its own button", async ({
    page,
    q,
  }) => {
    const group = query(q.group("Unset gap"));
    const bold = await getBox(group.button("Bold"));
    const italic = await getBox(group.button("Italic"));
    // The frame around the group has a 24px gap. A point on Bold that close to
    // Italic must stay on Bold.
    await page.mouse.click(
      Math.min(bold.x + bold.width, italic.x) - 4,
      bold.y + bold.height / 2,
    );
    await test
      .expect(group.button("Bold"))
      .toHaveAttribute("aria-pressed", "true");
    await test
      .expect(group.button("Italic"))
      .toHaveAttribute("aria-pressed", "false");
  });

  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-frame-gap/page",
      }),
    );
  });
});

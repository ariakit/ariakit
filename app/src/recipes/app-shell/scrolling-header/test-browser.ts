import type { Locator, Page } from "@playwright/test";
import {
  forEachColorScheme,
  getViewportCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { withFramework } from "#app/test-utils/preview.ts";

async function getBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("The element has no box");
  }
  return box;
}

// The wheel scrolls what is under the pointer, so the pointer goes over the
// table in main first, not over the sticky sidebar.
async function scrollWithWheel(page: Page, table: Locator, deltaY: number) {
  await table.hover();
  await page.mouse.wheel(0, deltaY);
}

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("scrolls the header away and keeps the billing links at the top of the page", async ({
    page,
    q,
  }) => {
    const header = q.banner();
    // The header in main has no role of its own, so the test finds it by its
    // element.
    const mainHeader = q.main().locator("header");
    await test.expect(q.navigation("Billing")).toBeVisible();
    const headerBox = await getBox(header);
    // At rest, the main header starts where the header ends.
    test
      .expect((await getBox(mainHeader)).y)
      .toBeCloseTo(headerBox.y + headerBox.height, 0);
    await scrollWithWheel(page, q.table("Billable usage"), 600);
    await test.expect(header).not.toBeInViewport();
    // The main header sticks at the top of the page, not below the room of a
    // header that is no longer there.
    await test.expect
      .poll(async () => (await getBox(mainHeader)).y)
      .toBeCloseTo(0, 0);
  });

  test("scrolls the header back into view when it gets focus", async ({
    page,
    q,
  }) => {
    const header = q.banner();
    const mainHeader = q.main().locator("header");
    await scrollWithWheel(page, q.table("Billable usage"), 600);
    await test.expect(header).not.toBeInViewport();
    // The sidebar is sticky, so its last link is still in view, and the header
    // is next in the tab order.
    await q.link("Settings").focus();
    await page.keyboard.press("Tab");
    // Safari skips links on Tab by default, so the focus lands on the
    // breadcrumb link or on the first button, depending on the engine.
    const focused = header.locator(":focus");
    await test.expect(focused).toBeInViewport({ ratio: 1 });
    // The sticky main header is below the focused control, not over it.
    await test.expect
      .poll(async () => {
        const [control, bar] = await Promise.all([
          getBox(focused),
          getBox(mainHeader),
        ]);
        return bar.y - (control.y + control.height);
      })
      .toBeGreaterThanOrEqual(0);
  });

  test("shows a fragment target right below the main header", async ({
    page,
    q,
  }) => {
    const mainHeader = q.main().locator("header");
    const headerBox = await getBox(q.banner());
    await q.link("compute").click();
    await test.expect(page).toHaveURL(/#usage-compute$/);
    await test.expect(q.banner()).not.toBeInViewport();
    const target = q.rowheader("Compute");
    // The target clears the main header, and no room is left for the header
    // that scrolled away.
    await test.expect
      .poll(async () => {
        const [cell, bar] = await Promise.all([
          getBox(target),
          getBox(mainHeader),
        ]);
        return cell.y - (bar.y + bar.height);
      })
      .toBeGreaterThanOrEqual(0);
    const [cell, bar] = await Promise.all([getBox(target), getBox(mainHeader)]);
    test.expect(cell.y - (bar.y + bar.height)).toBeLessThan(headerBox.height);
  });
});

withCaptures(import.meta.dirname, async ({ id, test }) => {
  test("shows the main header at the top after a scroll @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      // A fixed offset, rather than the wheel, scrolls each engine to the same
      // place.
      await page.evaluate(() => window.scrollTo(0, 400));
      await test.expect(q.banner()).not.toBeInViewport();
      await visual(getViewportCapture(page, colorScheme, `${id}/scrolled`));
    });
  });
});

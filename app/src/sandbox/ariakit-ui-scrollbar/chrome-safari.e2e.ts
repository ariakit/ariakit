import type { Locator, Page } from "@playwright/test";
import {
  captureInView,
  capturePage,
  forEachColorScheme,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { test as base } from "#app/test-utils/fixtures.ts";

// Headless Chrome hides every scrollbar without this.
base.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

// The width that the design gives the scrollbar: a pill of 6px with a gap of
// 2px on each side.
const BAR = 10;

function getArea(page: Page, name: string) {
  return page.getByRole("group", { name, exact: true });
}

/** Measures the scrollbar, and the space from the rows to the area's end. */
async function measure(area: Locator) {
  return area.evaluate((element) => {
    const row = element.querySelector("a");
    if (!row) throw new Error("The area has no row");
    if (!(element instanceof HTMLElement)) throw new Error("Not an element");
    const box = element.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const isRtl = getComputedStyle(element).direction === "rtl";
    return {
      bar: element.offsetWidth - element.clientWidth,
      end: isRtl ? rowBox.left - box.left : box.right - rowBox.right,
      overflow: element.scrollWidth - element.clientWidth,
    };
  });
}

withCaptures(import.meta.dirname, async ({ test }) => {
  test("keeps the rows in place when the padding has room for the scrollbar", async ({
    page,
  }) => {
    const fits = await measure(getArea(page, "Fits"));
    test.expect(fits.bar).toBe(0);
    for (const name of ["Always", "Hover", "Scrolls"]) {
      await test.expect
        .poll(() => measure(getArea(page, name)))
        .toEqual({ bar: BAR, end: fits.end, overflow: 0 });
    }
  });

  test("grows a small padding only to the width of the scrollbar", async ({
    page,
  }) => {
    await test.expect
      .poll(() => measure(getArea(page, "Tight cover")))
      .toEqual({ bar: BAR, end: BAR, overflow: 0 });
  });

  test("ends covering content at the scrollbar", async ({ page }) => {
    for (const name of ["Cover", "Right to left"]) {
      // The rows keep the 12px padding of the list.
      await test.expect
        .poll(() => measure(getArea(page, name)))
        .toEqual({ bar: BAR, end: 12, overflow: 0 });
    }
    const table = getArea(page, "Hours");
    await test.expect
      .poll(() => table.evaluate((node) => node.scrollWidth - node.clientWidth))
      .toBe(0);
  });

  test("ends an area at the scrollbar of the area around it", async ({
    page,
  }) => {
    const outer = getArea(page, "Team");
    // The rows keep the 16px padding of the frame beside the inner scrollbar.
    await test.expect
      .poll(() => measure(getArea(page, "Team projects")))
      .toEqual({ bar: BAR, end: 16, overflow: 0 });
    await test.expect
      .poll(() => outer.evaluate((node) => node.scrollWidth - node.clientWidth))
      .toBe(0);
  });

  test("keeps areas side by side in an area apart", async ({ page }) => {
    const from = await getArea(page, "From").boundingBox();
    const to = await getArea(page, "To").boundingBox();
    if (!from || !to) throw new Error("The areas are not visible");
    test.expect(from.x + from.width).toBeCloseTo(to.x, 0);
    await test.expect
      .poll(() =>
        getArea(page, "Move projects").evaluate(
          (node) => node.scrollWidth - node.clientWidth,
        ),
      )
      .toBe(0);
  });

  test("follows the scrollbar setting of the system", async ({ page }) => {
    // Scrollbars take room on Linux and Windows, and on macOS only when the
    // system always shows them.
    const takesRoom = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.cssText = "position: fixed; width: 50px; overflow: scroll";
      document.body.append(probe);
      const width = probe.offsetWidth - probe.clientWidth;
      probe.remove();
      return width > 0;
    });
    const fits = await measure(getArea(page, "Fits"));
    await test.expect
      .poll(() => measure(getArea(page, "Auto")))
      .toEqual({ bar: takesRoom ? BAR : 0, end: fits.end, overflow: 0 });
  });

  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-scrollbar/page",
      }),
    );
  });

  test("shows the scrollbar while the pointer is in the area @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Values"], async (colorScheme) => {
      await getArea(page, "Hover").hover();
      await captureInView({
        visual,
        box: page.getByRole("article", { name: "Values" }),
        colorScheme,
        item: "ariakit-ui-scrollbar/hover",
      });
    });
  });
});

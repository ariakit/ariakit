import type { Locator, Page } from "@playwright/test";
import { slugify } from "#app/lib/string.ts";
import {
  captureInView,
  forEachColorScheme,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { test as base } from "#app/test-utils/fixtures.ts";
import { flushFrames } from "#app/test-utils/preview.ts";
import { scrollbarsTakeRoom } from "#app/test-utils/style.ts";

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

  for (const [dir, other] of [
    ["ltr", "rtl"],
    ["rtl", "ltr"],
  ]) {
    test(`ends covering ${other} content at the scrollbar of an ${dir} area`, async ({
      page,
    }) => {
      const area = getArea(page, "Cover");
      const nav = area.getByRole("navigation");
      await area.evaluate(
        (node, value) => node.setAttribute("dir", value),
        dir,
      );
      await nav.evaluate(
        (node, value) => node.setAttribute("dir", value),
        other,
      );
      // The width without the scrollbar.
      const width = await area.evaluate((node) => node.clientWidth);
      await test.expect
        .poll(() => nav.evaluate((node) => node.getBoundingClientRect().width))
        .toBe(width);
      const scrollWidth = await area.evaluate((node) => node.scrollWidth);
      test.expect(scrollWidth).toBe(width);
    });
  }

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

  // https://github.com/ariakit/ariakit/pull/9190#discussion_r5059669682
  test("ends the list of a popup that scrolls at the scrollbar of the popup", async ({
    page,
  }) => {
    const popup = page.getByRole("dialog", { name: "Move to project" });
    await test.expect
      .poll(() =>
        popup.evaluate((node) => {
          const list = node.querySelector("[role=listbox]");
          if (!list) return null;
          const { right } = node.getBoundingClientRect();
          // In dark mode, the popup has a border.
          const border = node.clientLeft;
          return {
            overflow: node.scrollWidth - node.clientWidth,
            end: right - border - list.getBoundingClientRect().right,
          };
        }),
      )
      .toEqual({ overflow: 0, end: BAR });
  });

  test("takes a press at the end of a row without a sideways scroll", async ({
    page,
  }) => {
    const area = getArea(page, "Tight cover");
    const link = area.getByRole("link", { name: "Mobile app" });
    const box = await link.boundingBox();
    if (!box) throw new Error("The row is not visible");
    // The pressed row shrinks away from this point.
    await link.hover({ position: { x: box.width - 0.4, y: box.height / 2 } });
    // The row shrinks over a few frames.
    const overflow = area.evaluate(async (node) => {
      let overflow = 0;
      for (let i = 0; i < 20; i++) {
        await new Promise(requestAnimationFrame);
        overflow = Math.max(overflow, node.scrollWidth - node.clientWidth);
      }
      return overflow;
    });
    await page.mouse.down();
    test.expect(await overflow).toBe(0);
    await page.mouse.up();
    await test.expect(link).toHaveAttribute("aria-current", "page");
  });

  test("passes the scroll of an area at its end to the area around it", async ({
    page,
  }) => {
    const outer = getArea(page, "Team");
    const inner = getArea(page, "Team projects");
    await inner.hover();
    await inner.evaluate((node) => node.scrollTo(0, node.scrollHeight));
    const start = await outer.evaluate((node) => node.scrollTop);
    await test.expect
      .poll(async () => {
        await page.mouse.wheel(0, 40);
        return outer.evaluate((node) => node.scrollTop);
      })
      .toBeGreaterThan(start);
  });

  test("keeps the page in place at the end of a popup", async ({ page }) => {
    const popup = page.getByRole("dialog", { name: "Move to project" });
    const list = popup.getByRole("listbox", { name: "Projects" });
    await list.hover();
    const pageStart = await page.evaluate(() => window.scrollY);
    // The list passes the scroll to the popup, which keeps it.
    await list.evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await test.expect
      .poll(async () => {
        await page.mouse.wheel(0, 40);
        return popup.evaluate(
          (node) => node.scrollHeight - node.clientHeight - node.scrollTop,
        );
      })
      .toBeLessThan(1);
    await page.mouse.wheel(0, 200);
    await page.mouse.wheel(0, 200);
    // A scroll of the page would show on one of the next frames.
    await flushFrames(page, 10);
    test.expect(await page.evaluate(() => window.scrollY)).toBe(pageStart);
  });

  test("keeps the page in place at the end of a list in a popup that fits", async ({
    page,
  }) => {
    const popup = page.getByRole("dialog", { name: "Move to project" });
    const list = popup.getByRole("listbox", { name: "Projects" });
    // The list shrinks to the height of the popup, so only the list scrolls.
    await list.evaluate((node) => {
      node.style.minHeight = "0px";
    });
    await test.expect
      .poll(() =>
        popup.evaluate((node) => node.scrollHeight - node.clientHeight),
      )
      .toBe(0);
    await list.hover();
    const pageStart = await page.evaluate(() => window.scrollY);
    await list.evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await page.mouse.wheel(0, 200);
    await page.mouse.wheel(0, 200);
    // A scroll of the page would show on one of the next frames.
    await flushFrames(page, 10);
    test.expect(await page.evaluate(() => window.scrollY)).toBe(pageStart);
  });

  test("follows the scrollbar setting of the system", async ({ page }) => {
    const takesRoom = await scrollbarsTakeRoom(page);
    const fits = await measure(getArea(page, "Fits"));
    await test.expect
      .poll(() => measure(getArea(page, "Auto")))
      .toEqual({ bar: takesRoom ? BAR : 0, end: fits.end, overflow: 0 });
  });

  test("keeps no room for a scrollbar that never shows", async ({ page }) => {
    const fits = await measure(getArea(page, "Fits"));
    const none = getArea(page, "None");
    await test.expect(none).toHaveCSS("scrollbar-width", "none");
    // The style recipe finds the scrollbars of the system some frames after the
    // first paint. Nothing shows it on this area, so the wait is for another.
    const bar = (await scrollbarsTakeRoom(page)) ? BAR : 0;
    await test.expect
      .poll(() => measure(getArea(page, "Auto")))
      .toEqual({ bar, end: fits.end, overflow: 0 });
    await flushFrames(page);
    const { scrollHeight, clientHeight } = await none.evaluate((node) => ({
      scrollHeight: node.scrollHeight,
      clientHeight: node.clientHeight,
    }));
    test.expect(scrollHeight).toBeGreaterThan(clientHeight);
    test
      .expect(await measure(none))
      .toEqual({ bar: 0, end: fits.end, overflow: 0 });
  });

  test("keeps no room for a scrollbar over the content", async ({ page }) => {
    const area = getArea(page, "Overlay");
    await test.expect(area).toHaveCSS("scrollbar-width", "none");
    const width = await area.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return { outer: box.width, inner: node.clientWidth };
    });
    test.expect(width.inner).toBe(width.outer);
  });

  // Not a capture of the whole page: in Chrome, a capture of more than the
  // viewport removes every scrollbar for good, so the page gets shorter.
  test("cards @visual @visual-safari", async ({ page, visual }) => {
    test.setTimeout(test.info().timeout * 2);
    await forEachColorScheme(page, async (colorScheme) => {
      const boxes = page.getByRole("main").locator(":scope > article");
      await test.expect(boxes.first()).toBeVisible();
      for (const box of await boxes.all()) {
        const title = await box.getByRole("heading", { level: 2 }).innerText();
        await captureInView({
          visual,
          box,
          colorScheme,
          item: `ariakit-ui-scrollbar/page/${slugify(title)}`,
        });
      }
    });
  });

  test("shows the scrollbar while the pointer is in the area @visual @visual-safari", async ({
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

  test("shows the scrollbar over the content while the pointer is on it @visual @visual-safari", async ({
    page,
    visual,
  }) => {
    const title = "Over the content";
    await forEachColorSchemeOf(page, [title], async (colorScheme) => {
      const area = getArea(page, "Overlay");
      await area.hover();
      const box = await area.boundingBox();
      if (!box) throw new Error("The area is not visible");
      // On the scrollbar, which gets stronger.
      await page.mouse.move(box.x + box.width - 5, box.y + 20);
      await captureInView({
        visual,
        box: page.getByRole("article", { name: title }),
        colorScheme,
        item: "ariakit-ui-scrollbar/overlay",
      });
    });
  });
});

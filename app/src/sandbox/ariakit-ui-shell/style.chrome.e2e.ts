import type { Locator, Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { largestStyleRecalculation } from "#app/test-utils/style.ts";
import { getPanel, getSidebar } from "./shell.e2e-helper.ts";

interface ArrivalOptions {
  /** The first element that is missing, the part or an earlier sibling. */
  firstMissing?: Locator;
  /** Runs while the part is missing, after the browser resolves styles. */
  whileMissing?: () => Promise<void>;
}

/** Returns the custom properties that the element of a locator computes. */
function readCustomProperties(locator: Locator) {
  return locator.evaluate((element) => {
    const entries: Array<[string, string]> = [];
    for (const [property, values] of element.computedStyleMap()) {
      if (!property.startsWith("--")) continue;
      entries.push([property, Array.from(values, String).join(" ")]);
    }
    return Object.fromEntries(entries);
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  // Some page loads before Chromium 160 restyled the whole content on every
  // toggle, because of a Chromium bug with custom properties. The test also
  // checks that the cache holds on every toggle of one page load.
  // https://github.com/ariakit/ariakit/issues/8026
  // https://github.com/ariakit/ariakit/issues/8350
  // https://issues.chromium.org/issues/577199085
  test("keeps main content styles cached when a sidebar closes and opens many times", async ({
    page,
  }) => {
    const toggle = page.getByRole("button", {
      name: "Toggle sidebar",
      exact: true,
    });
    const sidebar = page.getByRole("navigation", {
      name: "Documentation",
      exact: true,
    });
    const limit = await page.getByRole("main").locator("*").count();
    const countAnimations = () =>
      page.evaluate(() => document.getAnimations().length);
    for (let i = 1; i <= 20; i++) {
      const closing = await largestStyleRecalculation(page, () =>
        toggle.click(),
      );
      await test.expect(sidebar).toBeHidden();
      const opening = await largestStyleRecalculation(page, () =>
        toggle.click(),
      );
      await test.expect(sidebar).toBeVisible();
      // The sidebar shows as soon as it starts to open, and a close during the
      // fold reverses it. Each close starts from an open sidebar at rest.
      await test.expect.poll(countAnimations).toBe(0);
      test.expect(closing, `closing ${i}`).toBeLessThan(limit);
      test.expect(opening, `opening ${i}`).toBeLessThan(limit);
    }
  });

  test("keeps content area styles cached when a sidebar closes and opens", async ({
    page,
  }) => {
    const toggle = page.getByRole("checkbox", {
      name: "Start sidebar",
      exact: true,
    });
    const sidebar = page.getByRole("navigation", {
      name: "Start sidebar",
      exact: true,
    });
    const readAreaValues = (name: string) =>
      readCustomProperties(
        page.getByRole("group", { name, exact: true }).locator("> div"),
      );
    await page
      .getByRole("combobox", { name: "Scenario", exact: true })
      .selectOption("areas");
    // Below either area's count. The trace can miss a value that only inherits
    // into a bar, so the checks below compare the values themselves.
    const limit = Math.min(
      await page.locator('[aria-label="Header area"] *').count(),
      await page.locator('[aria-label="Main header area"] *').count(),
    );
    const headerValues = await readAreaValues("Header area");
    const mainHeaderValues = await readAreaValues("Main header area");
    const closing = await largestStyleRecalculation(page, () =>
      toggle.uncheck(),
    );
    await test.expect(sidebar).toBeHidden();
    test.expect(await readAreaValues("Header area")).toEqual(headerValues);
    test
      .expect(await readAreaValues("Main header area"))
      .toEqual(mainHeaderValues);
    const opening = await largestStyleRecalculation(page, () => toggle.check());
    await test.expect(sidebar).toBeVisible();
    test.expect(closing).toBeLessThan(limit);
    test.expect(opening).toBeLessThan(limit);
  });

  for (const direct of [false, true]) {
    const place = direct ? "directly inside the outer shell" : "in a panel";
    test(`keeps the chat styles cached when a window sidebar closes and opens with the chat ${place}`, async ({
      page,
    }) => {
      await page
        .getByRole("combobox", { name: "Scenario", exact: true })
        .selectOption("center");
      if (direct) {
        await page
          .getByRole("checkbox", { name: "Directly inside", exact: true })
          .check();
      }
      const toggle = page.getByRole("checkbox", {
        name: "Start sidebar",
        exact: true,
      });
      const sidebar = page.getByRole("navigation", {
        name: "Start sidebar",
        exact: true,
      });
      // The chat follows the window sidebars, so its shell and parts restyle,
      // but not the messages.
      const limit = await page
        .getByRole("group", { name: "Conversation", exact: true })
        .locator("*")
        .count();
      const closing = await largestStyleRecalculation(page, () =>
        toggle.uncheck(),
      );
      await test.expect(sidebar).toBeHidden();
      const opening = await largestStyleRecalculation(page, () =>
        toggle.check(),
      );
      await test.expect(sidebar).toBeVisible();
      test.expect(closing).toBeLessThan(limit);
      test.expect(opening).toBeLessThan(limit);
    });
  }

  test("keeps the note styles cached when a window sidebar closes and opens with the body in a panel", async ({
    page,
  }) => {
    await page
      .getByRole("combobox", { name: "Scenario", exact: true })
      .selectOption("reveal");
    // The end sidebar has few links, so its own restyles stay below the limit.
    const toggle = page.getByRole("checkbox", {
      name: "End sidebar",
      exact: true,
    });
    const sidebar = page.getByRole("complementary", {
      name: "End sidebar",
      exact: true,
    });
    // The body follows the window sidebars, so it restyles, but not the note.
    const limit = await page
      .getByRole("group", { name: "Note", exact: true })
      .locator("*")
      .count();
    const closing = await largestStyleRecalculation(page, () =>
      toggle.uncheck(),
    );
    await test.expect(sidebar).toBeHidden();
    const opening = await largestStyleRecalculation(page, () => toggle.check());
    await test.expect(sidebar).toBeVisible();
    test.expect(closing).toBeLessThan(limit);
    test.expect(opening).toBeLessThan(limit);
  });

  test("keeps the sidebar link styles cached when a sidebar closes", async ({
    page,
  }) => {
    const toggle = page.getByRole("button", {
      name: "Toggle sidebar",
      exact: true,
    });
    const panel = page.getByRole("navigation", {
      name: "Documentation",
      exact: true,
      includeHidden: true,
    });
    // The panel stays in place while its column folds, and hides when the fold
    // ends. Neither restyles its links.
    const limit = await panel.locator("*").count();
    // The action waits for the end of the fold, so the trace has every frame of
    // it.
    const closing = await largestStyleRecalculation(page, async () => {
      await toggle.click();
      await test.expect(panel).toBeHidden();
    });
    test.expect(closing).toBeLessThan(limit);
  });

  test("keeps the sidebar link styles cached while a zoom sidebar opens and closes", async ({
    page,
  }) => {
    await page
      .getByRole("combobox", { name: "Scenario", exact: true })
      .selectOption("reveal");
    const toggle = page.getByRole("checkbox", {
      name: "Start sidebar",
      exact: true,
    });
    const panel = page.getByRole("navigation", {
      name: "Start sidebar",
      exact: true,
      includeHidden: true,
    });
    const getOpacity = () =>
      panel.evaluate((element) => getComputedStyle(element).opacity);
    // The panel fades on each frame of the fold, but the links don't restyle.
    const limit = await panel.locator("*").count();
    // Each action waits for the end of the fold, so the trace has every frame
    // of it.
    const opening = await largestStyleRecalculation(page, async () => {
      await toggle.check();
      await test.expect.poll(getOpacity).toBe("1");
    });
    const closing = await largestStyleRecalculation(page, async () => {
      await toggle.uncheck();
      await test.expect(panel).toBeHidden();
    });
    test.expect(closing).toBeLessThan(limit);
    test.expect(opening).toBeLessThan(limit);
  });

  test("keeps the header area styles cached when a sidebar in the page box closes and opens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const toggle = page.getByRole("checkbox", {
      name: "Start sidebar",
      exact: true,
    });
    const sidebar = page.getByRole("navigation", {
      name: "Start sidebar",
      exact: true,
    });
    const readCenterValues = () =>
      readCustomProperties(
        page.getByRole("group", { name: "Area center", exact: true }),
      );
    await page
      .getByRole("combobox", { name: "Scenario", exact: true })
      .selectOption("page");
    const limit = await page
      .getByRole("group", { name: "Header area", exact: true })
      .locator("*")
      .count();
    const values = await readCenterValues();
    const closing = await largestStyleRecalculation(page, () =>
      toggle.uncheck(),
    );
    await test.expect(sidebar).toBeHidden();
    test.expect(await readCenterValues()).toEqual(values);
    const opening = await largestStyleRecalculation(page, () => toggle.check());
    await test.expect(sidebar).toBeVisible();
    test.expect(closing).toBeLessThan(limit);
    test.expect(opening).toBeLessThan(limit);
  });

  test("keeps main content styles cached when an outer sidebar narrows a shell past a breakpoint", async ({
    page,
  }) => {
    // At 900px, the app sidebar of the outer shell takes the nested shell below
    // 48rem, where the default `$show` folds its sidebars.
    await page.setViewportSize({ width: 900, height: 900 });
    await page
      .getByRole("combobox", { name: "Scenario", exact: true })
      .selectOption("page");
    const sidebar = page.getByRole("navigation", {
      name: "Start sidebar",
      exact: true,
    });
    const readBodyValues = () =>
      readCustomProperties(
        page.getByRole("group", { name: "Body column", exact: true }),
      );
    await test.expect(sidebar).toBeVisible();
    const values = await readBodyValues();
    await page
      .getByRole("checkbox", { name: "App sidebar", exact: true })
      .check();
    await test.expect(sidebar).toBeHidden();
    // Chrome restyles for a container query inside layout, where the trace
    // doesn't count elements. A value that changes in the content restyles all
    // of it, so the test compares the values.
    test.expect(await readBodyValues()).toEqual(values);
  });

  // While HTML streams in, the browser can resolve styles before the parser
  // adds a part. This removes the part and the elements after it, resolves
  // styles, and adds the part back last, as the parser does. The first missing
  // element can come before the part when the part comes later in the source.
  const measureArrival = async (
    page: Page,
    part: Locator,
    { firstMissing = part, whileMissing }: ArrivalOptions = {},
  ) => {
    await using arriving = await part.elementHandle();
    await using missing = await firstMissing.elementHandle();
    await using parent = await missing.evaluateHandle(
      (element) => element.parentElement,
    );
    await missing.evaluate((element) => {
      while (element.nextSibling) {
        element.nextSibling.remove();
      }
      element.remove();
    });
    // Resolving styles keeps the removal out of the trace.
    await parent.evaluate(
      (element) => element && getComputedStyle(element).width,
    );
    await test.expect(part).toHaveCount(0);
    await whileMissing?.();
    const restyles = await largestStyleRecalculation(page, () =>
      parent.evaluate((element, child) => element?.append(child), arriving),
    );
    await test.expect(part).toHaveCount(1);
    return restyles;
  };

  test("keeps main content styles cached when the footer arrives after the content", async ({
    page,
  }) => {
    const limit = await page.getByRole("main").locator("*").count();
    const arriving = await measureArrival(page, page.getByRole("contentinfo"));
    await test.expect(page.getByRole("contentinfo")).toBeVisible();
    test.expect(arriving).toBeLessThan(limit);
  });

  const sidebarArrivals = [
    { name: "Documentation", kind: "a start sidebar", width: 1280 },
    // Below its show range, the sidebar publishes that it doesn't fit.
    {
      name: "Documentation",
      kind: "a start sidebar off its range",
      width: 600,
    },
    // Like the table of contents of the site, which comes before main. In the
    // sandbox, it comes after main, so main and the later parts are missing
    // when it arrives.
    {
      name: "On this page",
      kind: "an end sidebar",
      width: 1280,
      afterMain: true,
    },
  ];

  for (const { name, kind, width, afterMain } of sidebarArrivals) {
    test(`keeps the header styles cached when ${kind} arrives before main at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const limit = await page.getByRole("banner").locator("*").count();
      const firstMissing = afterMain ? page.getByRole("main") : undefined;
      const arriving = await measureArrival(page, getSidebar(page, name), {
        firstMissing,
      });
      test.expect(arriving).toBeLessThan(limit);
    });
  }

  // `5xl` and `max-5xl` set each end of the show range, and `never` hides the
  // header at every width.
  const mainHeaderVisibilities = [
    { visibility: "5xl", kind: "that shows from 5xl" },
    { visibility: "max-5xl", kind: "that shows below 5xl" },
    { visibility: "never", kind: "that never shows" },
  ];

  for (const { visibility, kind } of mainHeaderVisibilities) {
    test(`keeps the sidebar styles cached when a static main header ${kind} arrives`, async ({
      page,
    }) => {
      await page
        .getByRole("combobox", { name: "Scenario", exact: true })
        .selectOption("parts");
      await page
        .getByRole("checkbox", { name: "Sticky main header", exact: true })
        .uncheck();
      // Sets `$p` on the main header. The fixture always sets `$border`.
      await page
        .getByRole("checkbox", { name: "Compact local headers", exact: true })
        .check();
      await page
        .getByRole("combobox", { name: "Main header visibility", exact: true })
        .selectOption(visibility);
      const panel = getPanel(page, "Part navigation");
      const header = page
        .getByRole("main")
        .locator(":scope > .ui-shell-main-header");
      const limit = await panel.locator("*").count();
      let values: Record<string, string> = {};
      const arriving = await measureArrival(page, header, {
        whileMissing: async () => {
          values = await readCustomProperties(panel);
        },
      });
      // A static main header publishes nothing on the shell, so an earlier part
      // keeps its values. The values also cover elements that the browser
      // doesn't style, which the trace misses.
      test.expect(await readCustomProperties(panel)).toEqual(values);
      test.expect(arriving).toBeLessThan(limit);
    });
  }
});

import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import type { Query } from "./test-helpers.ts";
import { getBox, getSidebar, selectScenario } from "./test-helpers.ts";

// Main's gutter is 1rem, or 2rem from a 64rem shell. Fragment targets in the
// body keep it below the sticky headers.
function getScrollGap(shellWidth: number) {
  return shellWidth < 1024 ? 16 : 32;
}

const mainHeaderSelector = ":scope > .ui-shell-main > .ui-shell-main-header";

/**
 * Narrows the page to 600px, where the end sidebar of the parts shell no longer
 * fits. Its column folds with a width transition that moves the controls and
 * the footer, so this waits for the column to reach zero width before the test
 * clicks or measures them.
 */
async function narrowPartsShell(page: Page, q: Query) {
  await page.setViewportSize({ width: 600, height: 900 });
  await expect(getSidebar(q, "Part details")).toHaveCSS("width", "0px");
}

/**
 * Closes a sidebar column and reports what paints at its center, in line with a
 * bar of the same shell, halfway through the fold. The transitions of the
 * column pause when the fold starts so CI load cannot skip the frames in which
 * they overlap. Its visibility and the display of its panel change when their
 * own transitions end, one fold later, so they pause with its width. Otherwise,
 * a slow runner can hide the column before the hit test.
 */
async function getFoldPaint(
  column: Locator,
  barSelector: string,
  close: () => Promise<unknown>,
) {
  await using folding = await column.evaluateHandle((node) => {
    const started = new Promise<{
      width: Animation;
      transitions: Animation[];
    }>((resolve, reject) => {
      node.addEventListener("transitionrun", function onTransition(event) {
        if (event.target !== node) return;
        if (!("propertyName" in event)) return;
        if (event.propertyName !== "width") return;
        node.removeEventListener("transitionrun", onTransition);
        const transitions = node
          .getAnimations()
          .filter((animation) => "transitionProperty" in animation);
        const width = transitions.find(
          (animation) =>
            "transitionProperty" in animation &&
            animation.transitionProperty === "width",
        );
        if (!width) {
          reject(new Error("Missing width transition"));
          return;
        }
        for (const transition of transitions) {
          transition.pause();
        }
        resolve({ width, transitions });
      });
    });
    return { started };
  });
  await close();
  await using fold = await folding.evaluateHandle(({ started }) => started);
  return await column.evaluate(
    (node, { fold: { width, transitions }, barSelector }) => {
      const bar = node.parentElement?.querySelector(barSelector);
      if (!bar) throw new Error("Missing bar");
      const duration = Number(width.effect?.getTiming().duration);
      if (!duration) throw new Error("Missing fold duration");
      try {
        width.currentTime = duration / 2;
        // The column reaches the sticky bars only once the page scrolls.
        window.scrollTo({ top: 300, behavior: "instant" });
        const columnBox = node.getBoundingClientRect();
        const barBox = bar.getBoundingClientRect();
        const top = document.elementFromPoint(
          columnBox.left + columnBox.width / 2,
          barBox.top + barBox.height / 2,
        );
        const getOnTop = () => {
          if (node.contains(top)) return "column";
          if (bar.contains(top)) return "bar";
          return "other";
        };
        return {
          columnWidth: columnBox.width,
          barEnd: barBox.right,
          columnEnd: columnBox.right,
          onTop: getOnTop(),
        };
      } finally {
        for (const transition of transitions) {
          transition.finish();
        }
      }
    },
    { fold, barSelector },
  );
}

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ q }) => {
    await selectScenario(q, "parts");
  });

  test("fits sticky sidebar panels to a size container around the shell", async ({
    q,
  }) => {
    const panel = q.navigation("Part navigation");
    await expect(panel).toHaveCSS("max-height", "835px");
    // The 40rem pane minus the 65px sticky header, instead of the viewport.
    await q.checkbox("Size container pane").check();
    await expect(panel).toHaveCSS("max-height", "575px");
    await q.checkbox("Size container pane").uncheck();
    await expect(panel).toHaveCSS("max-height", "835px");
  });

  test("lets a lone side part take the whole bar before its text wraps", async ({
    page,
    q,
  }) => {
    // The note is wider than half of this bar and narrower than all of it.
    await narrowPartsShell(page, q);
    await q.checkbox("Sticky footer").check();
    await q.checkbox("Long footer note").check();
    const footer = q.contentinfo("Part footer");
    const start = footer.locator(":scope > .ui-shell-start");
    await expect(start).toHaveText(/wider than half of the bar/);
    const lineHeight = await start.evaluate((node) =>
      Number.parseFloat(getComputedStyle(node).lineHeight),
    );
    const footerBox = await getBox(footer);
    const startBox = await getBox(start);
    expect(startBox.width).toBeGreaterThan(footerBox.width / 2);
    expect(startBox.height).toBeCloseTo(lineHeight, 0);
  });

  // https://github.com/ariakit/ariakit/issues/8474
  test("lets a side part take the room that the other side part leaves before its text wraps", async ({
    page,
    q,
  }) => {
    // The actions are wider than half of this bar and fit beside the note.
    await narrowPartsShell(page, q);
    await q.checkbox("Sticky footer").check();
    await q.checkbox("Footer actions").check();
    const footer = q.contentinfo("Part footer");
    const start = footer.locator(":scope > .ui-shell-start");
    const end = footer.locator(":scope > .ui-shell-end");
    await expect(end).toHaveText(/Discard or save/);
    const lineHeight = await end.evaluate((node) =>
      Number.parseFloat(getComputedStyle(node).lineHeight),
    );
    const footerBox = await getBox(footer);
    const startBox = await getBox(start);
    const endBox = await getBox(end);
    expect(endBox.width).toBeGreaterThan(footerBox.width / 2);
    expect(endBox.height).toBeCloseTo(lineHeight, 0);
    // The parts stay at the edges of the bar and apart.
    expect(startBox.x).toBeCloseTo(12, 0);
    expect(endBox.x + endBox.width).toBeCloseTo(footerBox.width - 12, 0);
    expect(startBox.x + startBox.width).toBeLessThan(endBox.x);
  });

  // https://github.com/ariakit/ariakit/issues/8474
  test("keeps the room of a side part while its popover is open", async ({
    page,
    q,
  }) => {
    // The popover is in a portal, so it adds an anchor after its disclosure,
    // which is the end part.
    await narrowPartsShell(page, q);
    await q.checkbox("Sticky footer").check();
    await q.checkbox("Footer actions").check();
    const footer = q.contentinfo("Part footer");
    const end = footer.locator(":scope > .ui-shell-end");
    const lineHeight = await end.evaluate((node) =>
      Number.parseFloat(getComputedStyle(node).lineHeight),
    );
    await q.button(/Discard or save/).click();
    await expect(q.dialog("Footer actions")).toBeVisible();
    const footerBox = await getBox(footer);
    const endBox = await getBox(end);
    expect(endBox.width).toBeGreaterThan(footerBox.width / 2);
    expect(endBox.height).toBeCloseTo(lineHeight, 0);
  });

  test("sets the space above and below the parts with $py on main", async ({
    q,
    page,
  }) => {
    await q.combobox("Main header visibility").selectOption("never");
    // A set space resolves at main, so the larger text of the intro doesn't
    // change it.
    await q.combobox("Local text size").selectOption("text-lg");
    const intro = page.locator(".ui-shell-main-intro");
    const body = q.main().locator(":scope > .ui-shell-main-body");
    const nestedBody = page.locator(
      "#nested-parts-shell > .ui-shell-main > .ui-shell-main-body",
    );
    // At main's 16px: the 2rem page gutter, none, 10 steps, and 2em. The
    // default intro doesn't take the gutter from main, so its fluid 14 bar
    // steps apply at this shell width. The body ends with the space above the
    // intro.
    for (const [option, space, edgeSpace] of [
      ["Gutter", 32, 56],
      ["None", 0, 0],
      ["10 steps", 40, 40],
      ["2em", 32, 32],
    ] as const) {
      await q.combobox("Main block padding").selectOption(option);
      await expect(intro).toHaveCSS("padding-block-start", `${edgeSpace}px`);
      await expect(body).toHaveCSS("padding-block-end", `${edgeSpace}px`);
      // The space below the intro stays fluid, whatever main sets. The body
      // keeps three bar steps above it, so the intro ends that much earlier.
      await expect(intro).toHaveCSS("padding-block-end", "44px");
      await expect(body).toHaveCSS("padding-block-start", "12px");
      await expect(q.region("Main content")).toHaveCSS(
        "scroll-margin-block-start",
        `${65 + Math.max(16, space)}px`,
      );
      // The nested main keeps its own 1rem gutter.
      await expect(nestedBody).toHaveCSS("padding-block-start", "16px");
    }
  });

  test("grows the intro space with the shell width and sets it with $py", async ({
    q,
    page,
  }) => {
    await q.combobox("Main header visibility").selectOption("never");
    const intro = page.locator(".ui-shell-main-intro");
    const title = q.heading("Explicit shell parts");
    const body = q.main().locator(":scope > .ui-shell-main-body");
    const getIntroSpace = () =>
      intro.evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).paddingBlockStart),
      );
    // 5% of the width in whole pixels, between 5 and 14 bar steps.
    const getAutoSpace = (width: number) =>
      Math.round(Math.min(56, Math.max(20, width * 0.05)));
    const getSpaceError = async () => {
      const expected = getAutoSpace((await getBox(intro)).width);
      const end = await intro.evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).paddingBlockEnd),
      );
      // The body starts three bar steps lower, so the intro ends that much
      // earlier and the space up to the body is the space above the intro.
      return Math.max(
        Math.abs((await getIntroSpace()) - expected),
        Math.abs(end + 12 - expected),
      );
    };
    // After an intro, the body ends with the space above the intro.
    const getBodyEndError = async () => {
      const end = await body.evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).paddingBlockEnd),
      );
      return Math.abs(end - (await getIntroSpace()));
    };
    for (const width of [375, 900, 1440, 2000]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(getSpaceError).toBeLessThan(0.1);
      await expect.poll(getBodyEndError).toBeLessThan(0.1);
      // A target can't read the percentage, so it clears the largest space at
      // every width, and a table of contents marks it current at the top.
      await expect(title).toHaveCSS("scroll-margin-block-start", "121px");
    }
    // A sidebar beside the intro reduces the space. The end sidebar that starts
    // at the body doesn't, so the space returns when it stops being beside it.
    await page.setViewportSize({ width: 1200, height: 800 });
    await q.combobox("End sidebar starts at").selectOption("intro");
    await expect.poll(getSpaceError).toBeLessThan(0.1);
    const besideSpace = await getIntroSpace();
    await q.combobox("End sidebar starts at").selectOption("body");
    await expect.poll(getIntroSpace).toBeGreaterThan(besideSpace);
    await expect.poll(getSpaceError).toBeLessThan(0.1);
    // The intro spans this sidebar and the body doesn't, but the body still
    // ends with the space above the intro.
    await expect.poll(getBodyEndError).toBeLessThan(0.1);
    await q.combobox("End sidebar starts at").selectOption("intro");
    await expect.poll(getIntroSpace).toBe(besideSpace);
    await q.checkbox("Second start sidebar").check();
    await expect.poll(getIntroSpace).toBeLessThan(besideSpace);
    await expect.poll(getSpaceError).toBeLessThan(0.1);
    await q.checkbox("Second start sidebar").uncheck();
    await page.setViewportSize({ width: 1440, height: 800 });
    await q.checkbox("More targets in the intro").check();
    // A nested main doesn't take the space of an intro around it: the 65px page
    // header and the minimum 16px, not the 56px of the intro.
    await expect(q.text("Nested shell target")).toHaveCSS(
      "scroll-margin-block-start",
      "81px",
    );
    // This target has a larger font and sits in a query container, and the
    // space still resolves at the intro.
    const queryTarget = q.text("Query container target");
    for (const [option, space] of [
      ["Auto", 56],
      ["Gutter", 32],
      ["None", 0],
      ["10 steps", 40],
    ] as const) {
      await q.combobox("Intro block padding").selectOption(option);
      await expect(intro).toHaveCSS("padding-block-start", `${space}px`);
      // The intro ends three bar steps early for the body below it. A space
      // smaller than those steps keeps them.
      await expect(intro).toHaveCSS(
        "padding-block-end",
        `${Math.max(0, space - 12)}px`,
      );
      await expect(body).toHaveCSS("padding-block-start", "12px");
      // The body can't read a value set on the intro, so it keeps the 2rem page
      // gutter at its end. With `auto`, it ends with the intro's space.
      await expect(body).toHaveCSS(
        "padding-block-end",
        `${option === "Auto" ? space : 32}px`,
      );
      // A target in the intro stops where it starts, so a table of contents
      // marks it current at the top of the page.
      const margin = `${65 + Math.max(16, space)}px`;
      await expect(title).toHaveCSS("scroll-margin-block-start", margin);
      await expect(queryTarget).toHaveCSS("scroll-margin-block-start", margin);
    }
    // At this root font size, the largest space is 52.5px and the padding
    // rounds up to 53px, so the scroll margin must round too.
    await q.combobox("Intro block padding").selectOption("Auto");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "15px";
    });
    await expect
      .poll(() =>
        title.evaluate((node) => {
          const { top } = node.getBoundingClientRect();
          const { scrollMarginBlockStart } = getComputedStyle(node);
          return Number.parseFloat(scrollMarginBlockStart) - top - scrollY;
        }),
      )
      .toBeGreaterThanOrEqual(0);
    await page.evaluate(() => {
      document.documentElement.style.removeProperty("font-size");
    });
    // A value on the intro replaces the space that main sets above it.
    await q.combobox("Intro block padding").selectOption("10 steps");
    await q.combobox("Main block padding").selectOption("2em");
    await expect(intro).toHaveCSS("padding-block-start", "40px");
    await expect(title).toHaveCSS("scroll-margin-block-start", "105px");
    // After an intro that sets `$py`, `$py` on main sets the body's end.
    await q.combobox("Main block padding").selectOption("None");
    await expect(body).toHaveCSS("padding-block-end", "0px");
    await q.combobox("Main block padding").selectOption("2em");
    await q.combobox("Intro block padding").selectOption("Auto");
    await expect(intro).toHaveCSS("padding-block-start", "32px");
    await expect(intro).toHaveCSS("padding-block-end", "44px");
    await expect(title).toHaveCSS("scroll-margin-block-start", "97px");
  });

  test("keeps the intro space at the end of an intro without a body", async ({
    q,
    page,
  }) => {
    await q.checkbox("Intro without a body").check();
    const intro = page.locator("#intro-only-shell .ui-shell-main-intro");
    await expect(intro).toBeVisible();
    const start = await intro.evaluate(
      (node) => getComputedStyle(node).paddingBlockStart,
    );
    // Any space detects an early end, which would be three bar steps less.
    expect(Number.parseFloat(start)).toBeGreaterThan(0);
    // Only an intro before a body ends three bar steps early.
    await expect(intro).toHaveCSS("padding-block-end", start);
  });

  for (const [trigger, control, checkedWhenClosed] of [
    ["its toggle", "Open end sidebar", false],
    ["a narrower shell", "Narrow shell", true],
  ] as const) {
    test(`folds an end sidebar that starts at main above the main header through ${trigger}`, async ({
      q,
      page,
    }) => {
      await q.combobox("End sidebar starts at").selectOption("main");
      await q.combobox("End sidebar visibility").selectOption("5xl");
      const column = getSidebar(q, "Part details");
      const header = page.locator(".ui-shell-main-header");
      await expect(column).toHaveCSS("width", "160px");
      const fold = await getFoldPaint(column, mainHeaderSelector, () =>
        q.checkbox(control).setChecked(checkedWhenClosed),
      );
      expect(fold.columnWidth).toBeGreaterThan(0);
      expect(fold.columnWidth).toBeLessThan(160);
      // The header spans the column at once, which the column must fold over.
      expect(fold.barEnd).toBeCloseTo(fold.columnEnd, 0);
      expect(fold.onTop).toBe("column");
      await expect(column).toHaveCSS("width", "0px");
      await q.checkbox(control).setChecked(!checkedWhenClosed);
      await expect(column).toHaveCSS("width", "160px");
      // An open column stays below the main header and its popovers.
      const [columnLevel, headerLevel] = await Promise.all(
        [column, header].map((locator) =>
          locator.evaluate((node) => Number(getComputedStyle(node).zIndex)),
        ),
      );
      expect(columnLevel).toBeLessThan(Number(headerLevel));
    });
  }

  test("folds a second end sidebar that starts at main above the main header", async ({
    q,
  }) => {
    // The first column leaves the main header's row free, so the header reaches
    // the second column, and the first column's state doesn't raise the second.
    await q.combobox("End sidebar starts at").selectOption("body");
    await q.checkbox("Second end sidebar").check();
    await q.combobox("Second end sidebar starts at").selectOption("main");
    const secondColumn = getSidebar(q, "More details");
    await expect(secondColumn).toHaveCSS("width", "160px");
    const fold = await getFoldPaint(secondColumn, mainHeaderSelector, () =>
      q.checkbox("Open second end sidebar").uncheck(),
    );
    expect(fold.barEnd).toBeCloseTo(fold.columnEnd, 0);
    expect(fold.onTop).toBe("column");
  });

  for (const [bar, selector] of [
    ["shell header", ":scope > .ui-shell-header"],
    ["sticky footer", ":scope > .ui-shell-footer"],
  ] as const) {
    test(`keeps the ${bar} above a folding end sidebar that isn't sticky`, async ({
      q,
    }) => {
      await q.combobox("End sidebar starts at").selectOption("main");
      await q.checkbox("Sticky end sidebar").uncheck();
      await q.checkbox("Sticky footer").check();
      const column = getSidebar(q, "Part details");
      await expect(column).toHaveCSS("width", "160px");
      const fold = await getFoldPaint(column, selector, () =>
        q.checkbox("Open end sidebar").uncheck(),
      );
      expect(fold.barEnd).toBeCloseTo(fold.columnEnd, 0);
      expect(fold.onTop).toBe("bar");
    });
  }

  for (const from of ["intro", "body"]) {
    test(`shows the main header above its breakpoint and releases sticky ${from} sidebars below it`, async ({
      q,
      page,
    }) => {
      await q.combobox("End sidebar starts at").selectOption(from);
      await q.checkbox("Second end sidebar").check();
      await q.combobox("Main header visibility").selectOption("5xl");
      const header = page.locator(".ui-shell-main-header");
      const nestedHeader = page.locator(
        "#nested-parts-shell > .ui-shell-header",
      );
      await expect(header).toBeVisible();
      await q.checkbox("Narrow shell").check();
      await expect(header).toBeHidden();
      for (const name of ["Part details", "More details"]) {
        await expect(q.complementary(name)).toBeVisible();
        await expect(q.complementary(name)).toHaveCSS("top", "65px");
        await expect(q.complementary(name)).toHaveCSS("max-height", "835px");
      }
      await expect(nestedHeader).toHaveCSS("top", "65px");
      await expect(q.region("Main content")).toHaveCSS(
        "scroll-margin-block-start",
        "81px",
      );
      // Playwright can scroll the page to click "Narrow shell", such as when it
      // retries the click while the columns still move.
      // https://github.com/ariakit/ariakit/issues/7595
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(
        (await getBox(page.locator(".ui-shell-main-intro"))).y,
      ).toBeCloseTo(65, 0);
      await page.evaluate(() => window.scrollTo(0, 700));
      await expect
        .poll(async () => (await getBox(q.complementary("Part details"))).y)
        .toBeCloseTo(65, 0);
      await q.checkbox("Narrow shell").uncheck();
      await expect(header).toBeVisible();
      await expect(q.complementary("Part details")).toHaveCSS("top", "130px");
      await expect(nestedHeader).toHaveCSS("top", "130px");
      await q.checkbox("Sticky main header").uncheck();
      await expect(q.complementary("Part details")).toHaveCSS("top", "65px");
      await q.combobox("Main header visibility").selectOption("always");
      await q.checkbox("Narrow shell").check();
      await expect(header).toBeVisible();
    });

    test(`shows the main header below its breakpoint and releases sticky ${from} sidebars above it`, async ({
      q,
      page,
    }) => {
      await q.combobox("End sidebar starts at").selectOption(from);
      await q.checkbox("Second end sidebar").check();
      await q.combobox("Main header visibility").selectOption("max-5xl");
      const header = page.locator(".ui-shell-main-header");
      const nestedHeader = page.locator(
        "#nested-parts-shell > .ui-shell-header",
      );
      await expect(header).toBeHidden();
      for (const width of [1023, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const visible = width < 1024;
        await expect(header).toBeVisible({ visible });
        for (const name of ["Part details", "More details"]) {
          await expect(q.complementary(name)).toHaveCSS(
            "top",
            visible ? "130px" : "65px",
          );
          await expect(q.complementary(name)).toHaveCSS(
            "max-height",
            visible ? "770px" : "835px",
          );
        }
        await expect(nestedHeader).toHaveCSS("top", visible ? "130px" : "65px");
        await expect(q.region("Main content")).toHaveCSS(
          "scroll-margin-block-start",
          `${(visible ? 130 : 65) + getScrollGap(width)}px`,
        );
      }
      await q.checkbox("Narrow shell").check();
      await expect(header).toBeVisible();
      await expect(q.complementary("Part details")).toHaveCSS("top", "130px");
      await page.evaluate(() => window.scrollTo(0, 700));
      await expect
        .poll(async () => (await getBox(q.complementary("Part details"))).y)
        .toBeCloseTo(130, 0);
      await q.checkbox("Narrow shell").uncheck();
      await expect(header).toBeHidden();
      await page.evaluate(() => window.scrollTo(0, 700));
      await expect
        .poll(async () => (await getBox(q.complementary("Part details"))).y)
        .toBeCloseTo(65, 0);
    });

    test(`hides the main header at every width and releases sticky ${from} sidebars`, async ({
      q,
      page,
    }) => {
      await q.combobox("End sidebar starts at").selectOption(from);
      await q.checkbox("Second end sidebar").check();
      const header = page.locator(".ui-shell-main-header");
      const nestedHeader = page.locator(
        "#nested-parts-shell > .ui-shell-header",
      );
      for (const width of [1440, 1000]) {
        await page.setViewportSize({ width, height: 900 });
        await q.combobox("Main header visibility").selectOption("never");
        await expect(header).toBeHidden();
        for (const name of ["Part details", "More details"]) {
          await expect(q.complementary(name)).toBeVisible();
          await expect(q.complementary(name)).toHaveCSS("top", "65px");
          await expect(q.complementary(name)).toHaveCSS("max-height", "835px");
        }
        await expect(nestedHeader).toHaveCSS("top", "65px");
        await expect(nestedHeader).toBeVisible();
        await expect(q.region("Main content")).toHaveCSS(
          "scroll-margin-block-start",
          `${65 + getScrollGap(width)}px`,
        );
        await page.evaluate(() => window.scrollTo(0, 0));
        expect(
          (await getBox(page.locator(".ui-shell-main-intro"))).y,
        ).toBeCloseTo(65, 0);
        await page.evaluate(() => window.scrollTo(0, 700));
        await expect
          .poll(async () => (await getBox(q.complementary("Part details"))).y)
          .toBeCloseTo(65, 0);
        for (const visibility of ["always", "default"]) {
          await q.combobox("Main header visibility").selectOption(visibility);
          await expect(header).toBeVisible();
          await expect(q.complementary("Part details")).toHaveCSS(
            "top",
            "130px",
          );
          await expect(nestedHeader).toHaveCSS("top", "130px");
        }
      }
    });
  }

  const sidebarNames = [
    "Part navigation",
    "More navigation",
    "Part details",
    "More details",
  ];

  // Each visibility gets its own test. In one test, these widths took up to the
  // whole 30s budget on the Safari CI runner.
  const visibilityCases = [
    ["never", [1440, false], [700, false]],
    ["always", [700, true]],
    ["default", [767, false], [768, true]],
    ["5xl", [1023, false], [1024, true]],
    ["max-5xl", [1023, true], [1024, false]],
  ] as const;

  for (const [visibility, ...widths] of visibilityCases) {
    test(`applies ${visibility} sidebar visibility to all four columns`, async ({
      q,
      page,
    }) => {
      await q.checkbox("Second start sidebar").check();
      await q.checkbox("Second end sidebar").check();
      // Change the visibility at the first width, so the change itself can show
      // or hide the sidebars.
      const [[firstWidth]] = widths;
      await page.setViewportSize({ width: firstWidth, height: 900 });
      await q.combobox("Start sidebar visibility").selectOption(visibility);
      await q.combobox("End sidebar visibility").selectOption(visibility);
      for (const [width, visible] of widths) {
        await page.setViewportSize({ width, height: 900 });
        for (const name of sidebarNames) {
          await expect(getSidebar(q, name)).toHaveCSS(
            "width",
            visible ? "160px" : "0px",
          );
          await expect(getSidebar(q, name).locator(":scope > *")).toBeVisible({
            visible,
          });
        }
        expect(
          (await getBox(q.main().locator(":scope > .ui-shell-main-body")))
            .width,
        ).toBeCloseTo(width - (visible ? 640 : 0), 0);
      }
    });
  }

  test("preserves the closed state of a sidebar that the shell width hides", async ({
    q,
  }) => {
    await q.checkbox("Second start sidebar").check();
    await q.checkbox("Second end sidebar").check();
    await q.combobox("Start sidebar visibility").selectOption("max-5xl");
    await q.combobox("End sidebar visibility").selectOption("max-5xl");
    for (const name of sidebarNames) {
      await expect(getSidebar(q, name)).toHaveCSS("width", "0px");
    }
    await q.checkbox("Narrow shell").check();
    for (const name of sidebarNames) {
      await expect(getSidebar(q, name)).toHaveCSS("width", "160px");
    }
    await q.checkbox("Open end sidebar").uncheck();
    await expect(getSidebar(q, "Part details")).toHaveCSS("width", "0px");
    await q.checkbox("Narrow shell").uncheck();
    for (const name of sidebarNames) {
      await expect(getSidebar(q, name)).toHaveCSS("width", "0px");
    }
    await q.checkbox("Narrow shell").check();
    await expect(getSidebar(q, "More details")).toHaveCSS("width", "160px");
    await expect(getSidebar(q, "Part details")).toHaveCSS("width", "0px");
    await expect(q.checkbox("Open end sidebar")).not.toBeChecked();
    await q.checkbox("Open end sidebar").check();
    await expect(getSidebar(q, "Part details")).toHaveCSS("width", "160px");
  });

  test("inherits the height of the shell header and adds local borders", async ({
    q,
    page,
  }) => {
    const mainHeader = page.locator(".ui-shell-main-header");
    const sidebarHeader = page.locator(".ui-shell-sidebar-header");
    const nestedHeader = page.locator("#nested-parts-shell > .ui-shell-header");
    // The 64px of the shell header without its border, plus the local border:
    // 1px on the main header and 5px on the sidebar header.
    await expect(mainHeader).toHaveCSS("height", "65px");
    await expect(mainHeader).toHaveCSS("border-bottom-width", "1px");
    await expect(sidebarHeader).toHaveCSS("height", "69px");
    await expect(sidebarHeader).toHaveCSS("border-bottom-width", "5px");
    const headerBox = await getBox(mainHeader);
    const actionsBox = await getBox(
      page.locator('[aria-label="Main actions"]'),
    );
    expect(actionsBox.y + actionsBox.height / 2).toBeCloseTo(
      headerBox.y + (headerBox.height - 1) / 2,
      0,
    );
    await expect(nestedHeader).toHaveCSS("top", "130px");
    await expect(q.complementary("Part details")).toHaveCSS("top", "130px");
    await expect(q.navigation("Part navigation")).toHaveCSS("top", "65px");
    await q.checkbox("No global border").check();
    await expect(q.banner()).toHaveCSS("border-bottom-width", "0px");
    // The border adds to the shell header only.
    await expect(q.banner()).toHaveCSS("height", "64px");
    await expect(mainHeader).toHaveCSS("height", "65px");
    await expect(sidebarHeader).toHaveCSS("height", "69px");
    await q.checkbox("Compact local headers").check();
    await expect(mainHeader).toHaveCSS("height", "57px");
    await expect(sidebarHeader).toHaveCSS("height", "61px");
    await expect(nestedHeader).toHaveCSS("top", "121px");
    await page.evaluate(() => window.scrollTo(0, 700));
    await expect
      .poll(async () => (await getBox(mainHeader)).y)
      .toBeCloseTo(64, 0);
    await q.checkbox("Sticky main header").uncheck();
    await expect(nestedHeader).toHaveCSS("top", "64px");
    await expect(q.complementary("Part details")).toHaveCSS("top", "64px");
    await q.checkbox("Global header").uncheck();
    await expect(mainHeader).toHaveCSS("height", "57px");
    await q.checkbox("Compact local headers").uncheck();
    await expect(mainHeader).toHaveCSS("height", "65px");
    await expect(nestedHeader).toHaveCSS("top", "0px");
  });

  test("includes nested main headers in the three-level sticky chain", async ({
    q,
    page,
  }) => {
    await q.checkbox("Nested main headers").check();
    const middle = page.locator("#nested-parts-shell");
    const inner = page.locator("#inner-parts-shell");
    const middleHeader = middle.locator(
      ":scope > .ui-shell-main > .ui-shell-main-header",
    );
    const innerHeader = inner.locator(":scope > .ui-shell-header");
    const innerMainHeader = inner.locator(
      ":scope > .ui-shell-main > .ui-shell-main-header",
    );
    await expect(middle.locator(":scope > .ui-shell-header")).toHaveCSS(
      "top",
      "130px",
    );
    await expect(middleHeader).toHaveCSS("top", "195px");
    await expect(middleHeader).toHaveCSS("height", "57px");
    await expect(innerHeader).toHaveCSS("top", "252px");
    await expect(innerMainHeader).toHaveCSS("top", "317px");
    await expect(innerMainHeader).toHaveCSS("height", "73px");
    await q.checkbox("Taller nested main header").check();
    await expect(middleHeader).toHaveCSS("height", "73px");
    await expect(middleHeader).toHaveCSS("top", "195px");
    await expect(innerHeader).toHaveCSS("top", "268px");
    await expect(innerMainHeader).toHaveCSS("top", "333px");
    await page.evaluate(() => window.scrollTo(0, 1400));
    await expect
      .poll(async () => (await getBox(innerHeader)).y)
      .toBeCloseTo(268, 0);
    await expect
      .poll(async () => (await getBox(innerMainHeader)).y)
      .toBeCloseTo(333, 0);
  });

  for (const unbounded of [false, true]) {
    test(`keeps shared geometry in ${unbounded ? "unbounded" : "bounded"} parts when text sizes differ`, async ({
      q,
      page,
    }) => {
      await q.checkbox("Use spacing gutter").check();
      await q.checkbox("Unbounded content").setChecked(unbounded);
      const mainHeader = page.locator(".ui-shell-main-header");
      const sidebarHeader = page.locator(".ui-shell-sidebar-header");
      const actions = page.locator('[aria-label="Main actions"]');
      const content = q.region("Main content");
      const nestedHeader = page.locator(
        "#nested-parts-shell > .ui-shell-header",
      );
      for (const size of ["text-sm", "text-lg"]) {
        await q.combobox("Local text size").selectOption(size);
        await expect(mainHeader).toHaveCSS("height", "65px");
        await expect(sidebarHeader).toHaveCSS("height", "69px");
        const contentBox = await getBox(content);
        if (!unbounded) {
          expect(contentBox.width).toBeCloseTo(480, 0);
        } else {
          expect(contentBox.x - (await getBox(q.main())).x).toBeCloseTo(12, 0);
        }
        for (const part of [actions, q.heading("Explicit shell parts")]) {
          expect((await getBox(part)).x).toBeCloseTo(contentBox.x, 0);
          expect((await getBox(part)).width).toBeCloseTo(contentBox.width, 0);
        }
        await expect(nestedHeader).toHaveCSS("top", "130px");
        await q.checkbox("Compact local headers").check();
        await expect(mainHeader).toHaveCSS("height", "57px");
        await expect(sidebarHeader).toHaveCSS("height", "61px");
        await expect(nestedHeader).toHaveCSS("top", "122px");
        await page.evaluate(() => window.scrollTo(0, 900));
        const headerBox = await getBox(mainHeader);
        expect((await getBox(q.complementary("Part details"))).y).toBeCloseTo(
          headerBox.y + headerBox.height,
          0,
        );
        await q.checkbox("Compact local headers").uncheck();
      }
    });
  }

  for (const rtl of [false, true]) {
    test(`spans only adjacent free end columns and aligns content in ${rtl ? "RTL" : "LTR"}`, async ({
      q,
      page,
    }) => {
      await q.checkbox("Right to left").setChecked(rtl);
      await q.checkbox("Second end sidebar").check();
      const body = q.main().locator(":scope > .ui-shell-main-body");
      const header = page.locator(".ui-shell-main-header");
      const intro = page.locator(".ui-shell-main-intro");
      const bodyContent = q.region("Main content");
      const headerContent = page.locator('[aria-label="Main actions"]');
      const introContent = q.heading("Explicit shell parts");
      for (const from of ["main", "intro", "body"]) {
        await q.combobox("End sidebar starts at").selectOption(from);
        const width = (await getBox(body)).width;
        expect((await getBox(header)).width).toBeCloseTo(
          width + (from === "main" ? 0 : 320),
          0,
        );
        expect((await getBox(intro)).width).toBeCloseTo(
          width + (from === "body" ? 320 : 0),
          0,
        );
        await expect(q.complementary("Part details")).toHaveCSS(
          "top",
          from === "main" ? "65px" : "130px",
        );
        await expect(q.complementary("More details")).toHaveCSS(
          "top",
          from === "main" ? "65px" : "130px",
        );
        for (const unbounded of [false, true]) {
          await q.checkbox("Unbounded content").setChecked(unbounded);
          const content = await getBox(bodyContent);
          for (const part of [headerContent, introContent]) {
            await expect
              .poll(async () => {
                const [box, contentBox] = await Promise.all([
                  getBox(part),
                  getBox(bodyContent),
                ]);
                return box.x - contentBox.x;
              })
              .toBeCloseTo(0, 0);
            expect((await getBox(part)).width).toBeCloseTo(content.width, 0);
          }
        }
      }
      await q.combobox("End sidebar starts at").selectOption("main");
      await q.checkbox("Open end sidebar").uncheck();
      await expect(getSidebar(q, "Part details")).toHaveCSS("width", "0px");
      expect(
        (await getBox(header)).width - (await getBox(body)).width,
      ).toBeCloseTo(160, 0);
      await expect(q.complementary("More details")).toHaveCSS("top", "130px");
      await q.checkbox("Open end sidebar").check();
      await page.setViewportSize({ width: 700, height: 900 });
      await expect(getSidebar(q, "Part details")).toHaveCSS("width", "0px");
      await expect(getSidebar(q, "More details")).toHaveCSS("width", "0px");
      expect((await getBox(header)).width).toBeCloseTo(
        (await getBox(body)).width,
        0,
      );
    });
  }

  test("starts main sidebars at the first present main part without empty rows", async ({
    q,
    page,
  }) => {
    await q.combobox("End sidebar starts at").selectOption("main");
    const sidebar = getSidebar(q, "Part details");
    const header = page.locator(".ui-shell-main-header");
    expect((await getBox(sidebar)).y).toBeCloseTo((await getBox(header)).y, 0);
    await q.checkbox("Main header").uncheck();
    expect((await getBox(sidebar)).y).toBeCloseTo(
      (await getBox(page.locator(".ui-shell-main-intro"))).y,
      0,
    );
    await q.checkbox("Main intro").uncheck();
    expect((await getBox(sidebar)).y).toBeCloseTo(
      (await getBox(q.main().locator(":scope > .ui-shell-main-body"))).y,
      0,
    );
    await expect(q.main()).toHaveCSS("top", "auto");
    // Playwright can scroll the page when it retries a click on a checkbox that
    // moves after the shell rows change, and main scrolls with the page.
    // https://github.com/ariakit/ariakit/issues/8059
    await page.evaluate(() => window.scrollTo(0, 0));
    expect((await getBox(q.main())).y).toBeCloseTo(65, 0);
  });

  test("keeps sidebar header and footer fixed while its body scrolls", async ({
    q,
    page,
  }) => {
    const panel = q.navigation("Part navigation");
    const header = panel.locator(".ui-shell-sidebar-header");
    const footer = panel.locator(".ui-shell-sidebar-footer");
    const body = panel.locator(".ui-shell-sidebar-body");
    const headerBefore = await getBox(header);
    const footerBefore = await getBox(footer);
    await body.evaluate((node) => node.scrollTo(0, 500));
    await expect.poll(() => body.evaluate((node) => node.scrollTop)).toBe(500);
    expect((await getBox(header)).y).toBeCloseTo(headerBefore.y, 0);
    expect((await getBox(footer)).y).toBeCloseTo(footerBefore.y, 0);
    const panelBox = await getBox(panel);
    expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(900);
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(async () => (await getBox(header)).y).toBeCloseTo(65, 0);
  });

  test("selects shared padding from the nearest shell width and supports local overrides", async ({
    q,
    page,
  }) => {
    await q.checkbox("Unbounded content").check();
    const header = page.locator('[aria-label="Main actions"]');
    const intro = q.heading("Explicit shell parts");
    const body = q.region("Main content");
    const mainBox = await getBox(q.main());
    for (const part of [header, intro, body]) {
      expect((await getBox(part)).x - mainBox.x).toBeCloseTo(32, 0);
    }
    await q.checkbox("Open end sidebar").uncheck();
    await expect(getSidebar(q, "Part details")).toHaveCSS("width", "0px");
    expect((await getBox(body)).x - mainBox.x).toBeCloseTo(32, 0);
    const nested = page.locator("#nested-parts-shell");
    const nestedBox = await getBox(nested);
    expect((await getBox(nested.locator("p"))).x - nestedBox.x).toBeCloseTo(
      16,
      0,
    );
    await q.checkbox("Local intro padding").check();
    expect((await getBox(intro)).x - mainBox.x).toBeCloseTo(8, 0);
    expect((await getBox(header)).x - mainBox.x).toBeCloseTo(32, 0);
    await q.checkbox("Narrow shell").check();
    expect((await getBox(body)).x - mainBox.x).toBeCloseTo(16, 0);
    expect((await getBox(header)).x - mainBox.x).toBeCloseTo(16, 0);
  });
  test("aligns main parts throughout an interrupted end-sidebar fold", async ({
    q,
  }) => {
    await q.combobox("End sidebar starts at").selectOption("main");
    const sidebar = getSidebar(q, "Part details");
    await expect(sidebar).toHaveCSS("width", "160px");
    const toggle = q.checkbox("Open end sidebar");
    await using input = await toggle.elementHandle();
    // Reverse inside the frame recorder. A test-process round trip can miss the
    // entire fold on a busy runner.
    await using recording = await sidebar.evaluateHandle((column, input) => {
      if (!(input instanceof HTMLInputElement)) {
        throw new Error("Missing toggle");
      }
      const header = document.querySelector('[aria-label="Main actions"]');
      const intro = document.querySelector(".ui-shell-main-intro > h1");
      const body = document.querySelector('[aria-label="Main content"]');
      const panel = column.firstElementChild;
      if (!header || !intro || !body || !panel) {
        throw new Error("Missing main parts");
      }
      const parts = [header, intro];
      const contentElement = body;
      const panelElement = panel;
      const toggleElement = input;
      const initialWidth = column.getBoundingClientRect().width;
      const initialTop = panel.getBoundingClientRect().top;
      const finished = new Promise<{
        alignment: number;
        panelShift: number;
        reversed: boolean;
      }>((resolve) => {
        let alignment = 0;
        let panelShift = 0;
        let reversed = false;
        function sample() {
          const width = column.getBoundingClientRect().width;
          const content = contentElement.getBoundingClientRect();
          for (const part of parts) {
            const box = part.getBoundingClientRect();
            alignment = Math.max(
              alignment,
              Math.abs(box.x - content.x),
              Math.abs(box.width - content.width),
            );
          }
          if (panelElement.getClientRects().length) {
            panelShift = Math.max(
              panelShift,
              Math.abs(panelElement.getBoundingClientRect().top - initialTop),
            );
          }
          if (
            !reversed &&
            !toggleElement.checked &&
            width > 0 &&
            width < initialWidth
          ) {
            reversed = true;
            toggleElement.click();
          }
          if (
            (!reversed && !toggleElement.checked && width === 0) ||
            (reversed && width === initialWidth)
          ) {
            resolve({ alignment, panelShift, reversed });
          } else {
            requestAnimationFrame(sample);
          }
        }
        sample();
      });
      return { finished };
    }, input);
    // check/uncheck verify the final state, which the recorder reverses.
    await toggle.click();
    const result = await recording.evaluate(({ finished }) => finished);
    expect(result.reversed).toBe(true);
    expect(result.alignment).toBeLessThan(2);
    expect(result.panelShift).toBeLessThan(2);
    await expect(toggle).toBeChecked();
    await expect(sidebar).toHaveCSS("width", "160px");
  });
});

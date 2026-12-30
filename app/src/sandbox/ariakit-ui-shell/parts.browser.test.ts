import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { getSidebar, selectScenario } from "./browser.test-helper.ts";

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
async function narrowPartsShell() {
  await page.viewport(600, 900);
  await expect.element(getSidebar("Part details")).toHaveStyle("width: 0px");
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
  const node = column.element();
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
  await close();
  const { width, transitions } = await started;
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
}

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("parts");
});

test("fits sticky sidebar panels to a size container around the shell", async () => {
  const panel = page.getByRole("navigation", { name: "Part navigation" });
  await expect.element(panel).toHaveStyle("max-height: 835px");
  // The 40rem pane minus the 65px sticky header, instead of the viewport.
  await setChecked(
    page.getByRole("checkbox", { name: "Size container pane" }),
    true,
  );
  await expect.element(panel).toHaveStyle("max-height: 575px");
  await setChecked(
    page.getByRole("checkbox", { name: "Size container pane" }),
    false,
  );
  await expect.element(panel).toHaveStyle("max-height: 835px");
});

test("lets a lone side part take the whole bar before its text wraps", async () => {
  // The note is wider than half of this bar and narrower than all of it.
  await narrowPartsShell();
  await setChecked(page.getByRole("checkbox", { name: "Sticky footer" }), true);
  await setChecked(
    page.getByRole("checkbox", { name: "Long footer note" }),
    true,
  );
  const footer = page.getByRole("contentinfo", { name: "Part footer" });
  const start = footer.getByCss(":scope > .ui-shell-start");
  await expect.element(start).toMatchTextContent(/wider than half of the bar/);
  const lineHeight = Number.parseFloat(
    getComputedStyle(start.element()).lineHeight,
  );
  const footerBox = getBox(footer);
  const startBox = getBox(start);
  expect(startBox.width).toBeGreaterThan(footerBox.width / 2);
  expect(startBox.height).toBeCloseTo(lineHeight, 0);
});

// https://github.com/ariakit/ariakit/issues/8474
test("lets a side part take the room that the other side part leaves before its text wraps", async () => {
  // The actions are wider than half of this bar and fit beside the note.
  await narrowPartsShell();
  await setChecked(page.getByRole("checkbox", { name: "Sticky footer" }), true);
  await setChecked(
    page.getByRole("checkbox", { name: "Footer actions" }),
    true,
  );
  const footer = page.getByRole("contentinfo", { name: "Part footer" });
  const start = footer.getByCss(":scope > .ui-shell-start");
  const end = footer.getByCss(":scope > .ui-shell-end");
  await expect.element(end).toMatchTextContent(/Discard or save/);
  const lineHeight = Number.parseFloat(
    getComputedStyle(end.element()).lineHeight,
  );
  const footerBox = getBox(footer);
  const startBox = getBox(start);
  const endBox = getBox(end);
  expect(endBox.width).toBeGreaterThan(footerBox.width / 2);
  expect(endBox.height).toBeCloseTo(lineHeight, 0);
  // The parts stay at the edges of the bar and apart.
  expect(startBox.x).toBeCloseTo(12, 0);
  expect(endBox.x + endBox.width).toBeCloseTo(footerBox.width - 12, 0);
  expect(startBox.x + startBox.width).toBeLessThan(endBox.x);
});

// https://github.com/ariakit/ariakit/issues/8474
test("keeps the room of a side part while its popover is open", async () => {
  // The popover is in a portal, so it adds an anchor after its disclosure,
  // which is the end part.
  await narrowPartsShell();
  await setChecked(page.getByRole("checkbox", { name: "Sticky footer" }), true);
  await setChecked(
    page.getByRole("checkbox", { name: "Footer actions" }),
    true,
  );
  const footer = page.getByRole("contentinfo", { name: "Part footer" });
  const end = footer.getByCss(":scope > .ui-shell-end");
  const lineHeight = Number.parseFloat(
    getComputedStyle(end.element()).lineHeight,
  );
  await page.getByRole("button", { name: /Discard or save/ }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Footer actions" }))
    .toBeVisible();
  const footerBox = getBox(footer);
  const endBox = getBox(end);
  expect(endBox.width).toBeGreaterThan(footerBox.width / 2);
  expect(endBox.height).toBeCloseTo(lineHeight, 0);
});

test("sets the space above and below the parts with $py on main", async () => {
  await page
    .getByRole("combobox", { name: "Main header visibility" })
    .selectOptions("never");
  // A set space resolves at main, so the larger text of the intro doesn't
  // change it.
  await page
    .getByRole("combobox", { name: "Local text size" })
    .selectOptions("text-lg");
  const intro = page.getByCss(".ui-shell-main-intro");
  const body = page.getByRole("main").getByCss(":scope > .ui-shell-main-body");
  const nestedBody = page.getByCss(
    "#nested-parts-shell > .ui-shell-main > .ui-shell-main-body",
  );
  // At main's 16px: the 2rem page gutter, none, 10 steps, and 2em. The default
  // intro doesn't take the gutter from main, so its fluid 14 bar steps apply at
  // this shell width. The body ends with the space above the intro.
  for (const [option, space, edgeSpace] of [
    ["Gutter", 32, 56],
    ["None", 0, 0],
    ["10 steps", 40, 40],
    ["2em", 32, 32],
  ] as const) {
    await page
      .getByRole("combobox", { name: "Main block padding" })
      .selectOptions(option);
    await expect
      .poll(() =>
        getComputedStyle(intro.element()).getPropertyValue(
          "padding-block-start",
        ),
      )
      .toBe(`${edgeSpace}px`);
    await expect
      .poll(() =>
        getComputedStyle(body.element()).getPropertyValue("padding-block-end"),
      )
      .toBe(`${edgeSpace}px`);
    // The space below the intro stays fluid, whatever main sets. The body keeps
    // three bar steps above it, so the intro ends that much earlier.
    await expect.element(intro).toHaveStyle("padding-block-end: 44px");
    await expect.element(body).toHaveStyle("padding-block-start: 12px");
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByRole("region", { name: "Main content" }).element(),
        ).getPropertyValue("scroll-margin-block-start"),
      )
      .toBe(`${65 + Math.max(16, space)}px`);
    // The nested main keeps its own 1rem gutter.
    await expect.element(nestedBody).toHaveStyle("padding-block-start: 16px");
  }
});

test("grows the intro space with the shell width and sets it with $py", async () => {
  await page
    .getByRole("combobox", { name: "Main header visibility" })
    .selectOptions("never");
  const intro = page.getByCss(".ui-shell-main-intro");
  const title = page.getByRole("heading", { name: "Explicit shell parts" });
  const body = page.getByRole("main").getByCss(":scope > .ui-shell-main-body");
  const getIntroSpace = () =>
    Number.parseFloat(getComputedStyle(intro.element()).paddingBlockStart);
  // 5% of the width in whole pixels, between 5 and 14 bar steps.
  const getAutoSpace = (width: number) =>
    Math.round(Math.min(56, Math.max(20, width * 0.05)));
  const getSpaceError = () => {
    const expected = getAutoSpace(getBox(intro).width);
    const end = Number.parseFloat(
      getComputedStyle(intro.element()).paddingBlockEnd,
    );
    // The body starts three bar steps lower, so the intro ends that much
    // earlier and the space up to the body is the space above the intro.
    return Math.max(
      Math.abs(getIntroSpace() - expected),
      Math.abs(end + 12 - expected),
    );
  };
  // After an intro, the body ends with the space above the intro.
  const getBodyEndError = () => {
    const end = Number.parseFloat(
      getComputedStyle(body.element()).paddingBlockEnd,
    );
    return Math.abs(end - getIntroSpace());
  };
  for (const width of [375, 900, 1440, 2000]) {
    await page.viewport(width, 800);
    await expect.poll(getSpaceError).toBeLessThan(0.1);
    await expect.poll(getBodyEndError).toBeLessThan(0.1);
    // A target can't read the percentage, so it clears the largest space at
    // every width, and a table of contents marks it current at the top.
    await expect.element(title).toHaveStyle("scroll-margin-block-start: 121px");
  }
  // A sidebar beside the intro reduces the space. The end sidebar that starts
  // at the body doesn't, so the space returns when it stops being beside it.
  await page.viewport(1200, 800);
  await page
    .getByRole("combobox", { name: "End sidebar starts at" })
    .selectOptions("intro");
  await expect.poll(getSpaceError).toBeLessThan(0.1);
  const besideSpace = getIntroSpace();
  await page
    .getByRole("combobox", { name: "End sidebar starts at" })
    .selectOptions("body");
  await expect.poll(getIntroSpace).toBeGreaterThan(besideSpace);
  await expect.poll(getSpaceError).toBeLessThan(0.1);
  // The intro spans this sidebar and the body doesn't, but the body still ends
  // with the space above the intro.
  await expect.poll(getBodyEndError).toBeLessThan(0.1);
  await page
    .getByRole("combobox", { name: "End sidebar starts at" })
    .selectOptions("intro");
  await expect.poll(getIntroSpace).toBe(besideSpace);
  await setChecked(
    page.getByRole("checkbox", { name: "Second start sidebar" }),
    true,
  );
  await expect.poll(getIntroSpace).toBeLessThan(besideSpace);
  await expect.poll(getSpaceError).toBeLessThan(0.1);
  await setChecked(
    page.getByRole("checkbox", { name: "Second start sidebar" }),
    false,
  );
  await page.viewport(1440, 800);
  await setChecked(
    page.getByRole("checkbox", { name: "More targets in the intro" }),
    true,
  );
  // A nested main doesn't take the space of an intro around it: the 65px page
  // header and the minimum 16px, not the 56px of the intro.
  await expect
    .element(page.getByText("Nested shell target"))
    .toHaveStyle("scroll-margin-block-start: 81px");
  // This target has a larger font and sits in a query container, and the space
  // still resolves at the intro.
  const queryTarget = page.getByText("Query container target");
  for (const [option, space] of [
    ["Auto", 56],
    ["Gutter", 32],
    ["None", 0],
    ["10 steps", 40],
  ] as const) {
    await page
      .getByRole("combobox", { name: "Intro block padding" })
      .selectOptions(option);
    await expect
      .poll(() =>
        getComputedStyle(intro.element()).getPropertyValue(
          "padding-block-start",
        ),
      )
      .toBe(`${space}px`);
    // The intro ends three bar steps early for the body below it. A space
    // smaller than those steps keeps them.
    await expect
      .poll(() =>
        getComputedStyle(intro.element()).getPropertyValue("padding-block-end"),
      )
      .toBe(`${Math.max(0, space - 12)}px`);
    await expect.element(body).toHaveStyle("padding-block-start: 12px");
    // The body can't read a value set on the intro, so it keeps the 2rem page
    // gutter at its end. With `auto`, it ends with the intro's space.
    await expect
      .poll(() =>
        getComputedStyle(body.element()).getPropertyValue("padding-block-end"),
      )
      .toBe(`${option === "Auto" ? space : 32}px`);
    // A target in the intro stops where it starts, so a table of contents marks
    // it current at the top of the page.
    const margin = `${65 + Math.max(16, space)}px`;
    await expect
      .poll(() =>
        getComputedStyle(title.element()).getPropertyValue(
          "scroll-margin-block-start",
        ),
      )
      .toBe(margin);
    await expect
      .poll(() =>
        getComputedStyle(queryTarget.element()).getPropertyValue(
          "scroll-margin-block-start",
        ),
      )
      .toBe(margin);
  }
  // At this root font size, the largest space is 52.5px and the padding rounds
  // up to 53px, so the scroll margin must round too.
  await page
    .getByRole("combobox", { name: "Intro block padding" })
    .selectOptions("Auto");

  document.documentElement.style.fontSize = "15px";
  await expect
    .poll(() => {
      const node = title.element();
      const { top } = node.getBoundingClientRect();
      const { scrollMarginBlockStart } = getComputedStyle(node);
      return Number.parseFloat(scrollMarginBlockStart) - top - scrollY;
    })
    .toBeGreaterThanOrEqual(0);

  document.documentElement.style.removeProperty("font-size");
  // A value on the intro replaces the space that main sets above it.
  await page
    .getByRole("combobox", { name: "Intro block padding" })
    .selectOptions("10 steps");
  await page
    .getByRole("combobox", { name: "Main block padding" })
    .selectOptions("2em");
  await expect.element(intro).toHaveStyle("padding-block-start: 40px");
  await expect.element(title).toHaveStyle("scroll-margin-block-start: 105px");
  // After an intro that sets `$py`, `$py` on main sets the body's end.
  await page
    .getByRole("combobox", { name: "Main block padding" })
    .selectOptions("None");
  await expect.element(body).toHaveStyle("padding-block-end: 0px");
  await page
    .getByRole("combobox", { name: "Main block padding" })
    .selectOptions("2em");
  await page
    .getByRole("combobox", { name: "Intro block padding" })
    .selectOptions("Auto");
  await expect.element(intro).toHaveStyle("padding-block-start: 32px");
  await expect.element(intro).toHaveStyle("padding-block-end: 44px");
  await expect.element(title).toHaveStyle("scroll-margin-block-start: 97px");
});

test("keeps the intro space at the end of an intro without a body", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Intro without a body" }),
    true,
  );
  const intro = page.getByCss("#intro-only-shell .ui-shell-main-intro");
  await expect.element(intro).toBeVisible();
  const start = getComputedStyle(intro.element()).paddingBlockStart;
  // Any space detects an early end, which would be three bar steps less.
  expect(Number.parseFloat(start)).toBeGreaterThan(0);
  // Only an intro before a body ends three bar steps early.
  await expect
    .poll(() =>
      getComputedStyle(intro.element()).getPropertyValue("padding-block-end"),
    )
    .toBe(start);
});

for (const [trigger, control, checkedWhenClosed] of [
  ["its toggle", "Open end sidebar", false],
  ["a narrower shell", "Narrow shell", true],
] as const) {
  test(`folds an end sidebar that starts at main above the main header through ${trigger}`, async () => {
    await page
      .getByRole("combobox", { name: "End sidebar starts at" })
      .selectOptions("main");
    await page
      .getByRole("combobox", { name: "End sidebar visibility" })
      .selectOptions("5xl");
    const column = getSidebar("Part details");
    const header = page.getByCss(".ui-shell-main-header");
    await expect.element(column).toHaveStyle("width: 160px");
    const fold = await getFoldPaint(column, mainHeaderSelector, () =>
      setChecked(
        page.getByRole("checkbox", { name: control }),
        checkedWhenClosed,
      ),
    );
    expect(fold.columnWidth).toBeGreaterThan(0);
    expect(fold.columnWidth).toBeLessThan(160);
    // The header spans the column at once, which the column must fold over.
    expect(fold.barEnd).toBeCloseTo(fold.columnEnd, 0);
    expect(fold.onTop).toBe("column");
    await expect.element(column).toHaveStyle("width: 0px");
    await setChecked(
      page.getByRole("checkbox", { name: control }),
      !checkedWhenClosed,
    );
    await expect.element(column).toHaveStyle("width: 160px");
    // An open column stays below the main header and its popovers.
    const [columnLevel, headerLevel] = [column, header].map((locator) =>
      Number(getComputedStyle(locator.element()).zIndex),
    );
    expect(columnLevel).toBeLessThan(Number(headerLevel));
  });
}

test("folds a second end sidebar that starts at main above the main header", async () => {
  // The first column leaves the main header's row free, so the header reaches
  // the second column, and the first column's state doesn't raise the second.
  await page
    .getByRole("combobox", { name: "End sidebar starts at" })
    .selectOptions("body");
  await setChecked(
    page.getByRole("checkbox", { name: "Second end sidebar" }),
    true,
  );
  await page
    .getByRole("combobox", { name: "Second end sidebar starts at" })
    .selectOptions("main");
  const secondColumn = getSidebar("More details");
  await expect.element(secondColumn).toHaveStyle("width: 160px");
  const fold = await getFoldPaint(secondColumn, mainHeaderSelector, () =>
    setChecked(
      page.getByRole("checkbox", { name: "Open second end sidebar" }),
      false,
    ),
  );
  expect(fold.barEnd).toBeCloseTo(fold.columnEnd, 0);
  expect(fold.onTop).toBe("column");
});

for (const [bar, selector] of [
  ["shell header", ":scope > .ui-shell-header"],
  ["sticky footer", ":scope > .ui-shell-footer"],
] as const) {
  test(`keeps the ${bar} above a folding end sidebar that isn't sticky`, async () => {
    await page
      .getByRole("combobox", { name: "End sidebar starts at" })
      .selectOptions("main");
    await setChecked(
      page.getByRole("checkbox", { name: "Sticky end sidebar" }),
      false,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "Sticky footer" }),
      true,
    );
    const column = getSidebar("Part details");
    await expect.element(column).toHaveStyle("width: 160px");
    const fold = await getFoldPaint(column, selector, () =>
      setChecked(
        page.getByRole("checkbox", { name: "Open end sidebar" }),
        false,
      ),
    );
    expect(fold.barEnd).toBeCloseTo(fold.columnEnd, 0);
    expect(fold.onTop).toBe("bar");
  });
}

for (const from of ["intro", "body"]) {
  test(`shows the main header above its breakpoint and releases sticky ${from} sidebars below it`, async () => {
    await page
      .getByRole("combobox", { name: "End sidebar starts at" })
      .selectOptions(from);
    await setChecked(
      page.getByRole("checkbox", { name: "Second end sidebar" }),
      true,
    );
    await page
      .getByRole("combobox", { name: "Main header visibility" })
      .selectOptions("5xl");
    const header = page.getByCss(".ui-shell-main-header");
    const nestedHeader = page.getByCss(
      "#nested-parts-shell > .ui-shell-header",
    );
    await expect.element(header).toBeVisible();
    await setChecked(
      page.getByRole("checkbox", { name: "Narrow shell" }),
      true,
    );
    await expect.element(header).not.toBeVisible();
    for (const name of ["Part details", "More details"]) {
      await expect
        .element(page.getByRole("complementary", { name }))
        .toBeVisible();
      await expect
        .element(page.getByRole("complementary", { name }))
        .toHaveStyle("top: 65px");
      await expect
        .element(page.getByRole("complementary", { name }))
        .toHaveStyle("max-height: 835px");
    }
    await expect.element(nestedHeader).toHaveStyle("top: 65px");
    await expect
      .element(page.getByRole("region", { name: "Main content" }))
      .toHaveStyle("scroll-margin-block-start: 81px");
    // Playwright can scroll the page to click "Narrow shell", such as when it
    // retries the click while the columns still move.
    // https://github.com/ariakit/ariakit/issues/7595
    window.scrollTo(0, 0);
    expect(getBox(page.getByCss(".ui-shell-main-intro")).y).toBeCloseTo(65, 0);
    window.scrollTo(0, 700);
    await expect
      .poll(
        () =>
          getBox(page.getByRole("complementary", { name: "Part details" })).y,
      )
      .toBeCloseTo(65, 0);
    await setChecked(
      page.getByRole("checkbox", { name: "Narrow shell" }),
      false,
    );
    await expect.element(header).toBeVisible();
    await expect
      .element(page.getByRole("complementary", { name: "Part details" }))
      .toHaveStyle("top: 130px");
    await expect.element(nestedHeader).toHaveStyle("top: 130px");
    await setChecked(
      page.getByRole("checkbox", { name: "Sticky main header" }),
      false,
    );
    await expect
      .element(page.getByRole("complementary", { name: "Part details" }))
      .toHaveStyle("top: 65px");
    await page
      .getByRole("combobox", { name: "Main header visibility" })
      .selectOptions("always");
    await setChecked(
      page.getByRole("checkbox", { name: "Narrow shell" }),
      true,
    );
    await expect.element(header).toBeVisible();
  });

  test(`shows the main header below its breakpoint and releases sticky ${from} sidebars above it`, async () => {
    await page
      .getByRole("combobox", { name: "End sidebar starts at" })
      .selectOptions(from);
    await setChecked(
      page.getByRole("checkbox", { name: "Second end sidebar" }),
      true,
    );
    await page
      .getByRole("combobox", { name: "Main header visibility" })
      .selectOptions("max-5xl");
    const header = page.getByCss(".ui-shell-main-header");
    const nestedHeader = page.getByCss(
      "#nested-parts-shell > .ui-shell-header",
    );
    await expect.element(header).not.toBeVisible();
    for (const width of [1023, 1024, 1440]) {
      await page.viewport(width, 900);
      const visible = width < 1024;
      if (visible) {
        await expect.element(header).toBeVisible();
      } else {
        await expect.element(header).not.toBeVisible();
      }
      for (const name of ["Part details", "More details"]) {
        await expect
          .poll(() =>
            getComputedStyle(
              page.getByRole("complementary", { name }).element(),
            ).getPropertyValue("top"),
          )
          .toBe(visible ? "130px" : "65px");
        await expect
          .poll(() =>
            getComputedStyle(
              page.getByRole("complementary", { name }).element(),
            ).getPropertyValue("max-height"),
          )
          .toBe(visible ? "770px" : "835px");
      }
      await expect
        .poll(() =>
          getComputedStyle(nestedHeader.element()).getPropertyValue("top"),
        )
        .toBe(visible ? "130px" : "65px");
      await expect
        .poll(() =>
          getComputedStyle(
            page.getByRole("region", { name: "Main content" }).element(),
          ).getPropertyValue("scroll-margin-block-start"),
        )
        .toBe(`${(visible ? 130 : 65) + getScrollGap(width)}px`);
    }
    await setChecked(
      page.getByRole("checkbox", { name: "Narrow shell" }),
      true,
    );
    await expect.element(header).toBeVisible();
    await expect
      .element(page.getByRole("complementary", { name: "Part details" }))
      .toHaveStyle("top: 130px");
    window.scrollTo(0, 700);
    await expect
      .poll(
        () =>
          getBox(page.getByRole("complementary", { name: "Part details" })).y,
      )
      .toBeCloseTo(130, 0);
    await setChecked(
      page.getByRole("checkbox", { name: "Narrow shell" }),
      false,
    );
    await expect.element(header).not.toBeVisible();
    window.scrollTo(0, 700);
    await expect
      .poll(
        () =>
          getBox(page.getByRole("complementary", { name: "Part details" })).y,
      )
      .toBeCloseTo(65, 0);
  });

  test(`hides the main header at every width and releases sticky ${from} sidebars`, async () => {
    await page
      .getByRole("combobox", { name: "End sidebar starts at" })
      .selectOptions(from);
    await setChecked(
      page.getByRole("checkbox", { name: "Second end sidebar" }),
      true,
    );
    const header = page.getByCss(".ui-shell-main-header");
    const nestedHeader = page.getByCss(
      "#nested-parts-shell > .ui-shell-header",
    );
    for (const width of [1440, 1000]) {
      await page.viewport(width, 900);
      await page
        .getByRole("combobox", { name: "Main header visibility" })
        .selectOptions("never");
      await expect.element(header).not.toBeVisible();
      for (const name of ["Part details", "More details"]) {
        await expect
          .element(page.getByRole("complementary", { name }))
          .toBeVisible();
        await expect
          .element(page.getByRole("complementary", { name }))
          .toHaveStyle("top: 65px");
        await expect
          .element(page.getByRole("complementary", { name }))
          .toHaveStyle("max-height: 835px");
      }
      await expect.element(nestedHeader).toHaveStyle("top: 65px");
      await expect.element(nestedHeader).toBeVisible();
      await expect
        .poll(() =>
          getComputedStyle(
            page.getByRole("region", { name: "Main content" }).element(),
          ).getPropertyValue("scroll-margin-block-start"),
        )
        .toBe(`${65 + getScrollGap(width)}px`);
      window.scrollTo(0, 0);
      expect(getBox(page.getByCss(".ui-shell-main-intro")).y).toBeCloseTo(
        65,
        0,
      );
      window.scrollTo(0, 700);
      await expect
        .poll(
          () =>
            getBox(page.getByRole("complementary", { name: "Part details" })).y,
        )
        .toBeCloseTo(65, 0);
      for (const visibility of ["always", "default"]) {
        await page
          .getByRole("combobox", { name: "Main header visibility" })
          .selectOptions(visibility);
        await expect.element(header).toBeVisible();
        await expect
          .element(page.getByRole("complementary", { name: "Part details" }))
          .toHaveStyle("top: 130px");
        await expect.element(nestedHeader).toHaveStyle("top: 130px");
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
  test(`applies ${visibility} sidebar visibility to all four columns`, async () => {
    await setChecked(
      page.getByRole("checkbox", { name: "Second start sidebar" }),
      true,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "Second end sidebar" }),
      true,
    );
    // Change the visibility at the first width, so the change itself can show
    // or hide the sidebars.
    const [[firstWidth]] = widths;
    await page.viewport(firstWidth, 900);
    await page
      .getByRole("combobox", { name: "Start sidebar visibility" })
      .selectOptions(visibility);
    await page
      .getByRole("combobox", { name: "End sidebar visibility" })
      .selectOptions(visibility);
    for (const [width, visible] of widths) {
      await page.viewport(width, 900);
      for (const name of sidebarNames) {
        await expect
          .poll(() =>
            getComputedStyle(getSidebar(name).element()).getPropertyValue(
              "width",
            ),
          )
          .toBe(visible ? "160px" : "0px");
        const panel = getSidebar(name).getByCss(":scope > *");
        if (visible) {
          await expect.element(panel).toBeVisible();
        } else {
          await expect.element(panel).not.toBeVisible();
        }
      }
      expect(
        getBox(page.getByRole("main").getByCss(":scope > .ui-shell-main-body"))
          .width,
      ).toBeCloseTo(width - (visible ? 640 : 0), 0);
    }
  });
}

test("preserves the closed state of a sidebar that the shell width hides", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Second start sidebar" }),
    true,
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Second end sidebar" }),
    true,
  );
  await page
    .getByRole("combobox", { name: "Start sidebar visibility" })
    .selectOptions("max-5xl");
  await page
    .getByRole("combobox", { name: "End sidebar visibility" })
    .selectOptions("max-5xl");
  for (const name of sidebarNames) {
    await expect.element(getSidebar(name)).toHaveStyle("width: 0px");
  }
  await setChecked(page.getByRole("checkbox", { name: "Narrow shell" }), true);
  for (const name of sidebarNames) {
    await expect.element(getSidebar(name)).toHaveStyle("width: 160px");
  }
  await setChecked(
    page.getByRole("checkbox", { name: "Open end sidebar" }),
    false,
  );
  await expect.element(getSidebar("Part details")).toHaveStyle("width: 0px");
  await setChecked(page.getByRole("checkbox", { name: "Narrow shell" }), false);
  for (const name of sidebarNames) {
    await expect.element(getSidebar(name)).toHaveStyle("width: 0px");
  }
  await setChecked(page.getByRole("checkbox", { name: "Narrow shell" }), true);
  await expect.element(getSidebar("More details")).toHaveStyle("width: 160px");
  await expect.element(getSidebar("Part details")).toHaveStyle("width: 0px");
  await expect
    .element(page.getByRole("checkbox", { name: "Open end sidebar" }))
    .not.toBeChecked();
  await setChecked(
    page.getByRole("checkbox", { name: "Open end sidebar" }),
    true,
  );
  await expect.element(getSidebar("Part details")).toHaveStyle("width: 160px");
});

test("inherits the height of the shell header and adds local borders", async () => {
  const mainHeader = page.getByCss(".ui-shell-main-header");
  const sidebarHeader = page.getByCss(".ui-shell-sidebar-header");
  const nestedHeader = page.getByCss("#nested-parts-shell > .ui-shell-header");
  // The 64px of the shell header without its border, plus the local border: 1px
  // on the main header and 5px on the sidebar header.
  await expect.element(mainHeader).toHaveStyle("height: 65px");
  await expect.element(mainHeader).toHaveStyle("border-bottom-width: 1px");
  await expect.element(sidebarHeader).toHaveStyle("height: 69px");
  await expect.element(sidebarHeader).toHaveStyle("border-bottom-width: 5px");
  const headerBox = getBox(mainHeader);
  const actionsBox = getBox(page.getByCss('[aria-label="Main actions"]'));
  expect(actionsBox.y + actionsBox.height / 2).toBeCloseTo(
    headerBox.y + (headerBox.height - 1) / 2,
    0,
  );
  await expect.element(nestedHeader).toHaveStyle("top: 130px");
  await expect
    .element(page.getByRole("complementary", { name: "Part details" }))
    .toHaveStyle("top: 130px");
  await expect
    .element(page.getByRole("navigation", { name: "Part navigation" }))
    .toHaveStyle("top: 65px");
  await setChecked(
    page.getByRole("checkbox", { name: "No global border" }),
    true,
  );
  await expect
    .element(page.getByRole("banner"))
    .toHaveStyle("border-bottom-width: 0px");
  // The border adds to the shell header only.
  await expect.element(page.getByRole("banner")).toHaveStyle("height: 64px");
  await expect.element(mainHeader).toHaveStyle("height: 65px");
  await expect.element(sidebarHeader).toHaveStyle("height: 69px");
  await setChecked(
    page.getByRole("checkbox", { name: "Compact local headers" }),
    true,
  );
  await expect.element(mainHeader).toHaveStyle("height: 57px");
  await expect.element(sidebarHeader).toHaveStyle("height: 61px");
  await expect.element(nestedHeader).toHaveStyle("top: 121px");
  window.scrollTo(0, 700);
  await expect.poll(() => getBox(mainHeader).y).toBeCloseTo(64, 0);
  await setChecked(
    page.getByRole("checkbox", { name: "Sticky main header" }),
    false,
  );
  await expect.element(nestedHeader).toHaveStyle("top: 64px");
  await expect
    .element(page.getByRole("complementary", { name: "Part details" }))
    .toHaveStyle("top: 64px");
  await setChecked(
    page.getByRole("checkbox", { name: "Global header" }),
    false,
  );
  await expect.element(mainHeader).toHaveStyle("height: 57px");
  await setChecked(
    page.getByRole("checkbox", { name: "Compact local headers" }),
    false,
  );
  await expect.element(mainHeader).toHaveStyle("height: 65px");
  await expect.element(nestedHeader).toHaveStyle("top: 0px");
});

test("includes nested main headers in the three-level sticky chain", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Nested main headers" }),
    true,
  );
  const middle = page.getByCss("#nested-parts-shell");
  const inner = page.getByCss("#inner-parts-shell");
  const middleHeader = middle.getByCss(
    ":scope > .ui-shell-main > .ui-shell-main-header",
  );
  const innerHeader = inner.getByCss(":scope > .ui-shell-header");
  const innerMainHeader = inner.getByCss(
    ":scope > .ui-shell-main > .ui-shell-main-header",
  );
  await expect
    .element(middle.getByCss(":scope > .ui-shell-header"))
    .toHaveStyle("top: 130px");
  await expect.element(middleHeader).toHaveStyle("top: 195px");
  await expect.element(middleHeader).toHaveStyle("height: 57px");
  await expect.element(innerHeader).toHaveStyle("top: 252px");
  await expect.element(innerMainHeader).toHaveStyle("top: 317px");
  await expect.element(innerMainHeader).toHaveStyle("height: 73px");
  await setChecked(
    page.getByRole("checkbox", { name: "Taller nested main header" }),
    true,
  );
  await expect.element(middleHeader).toHaveStyle("height: 73px");
  await expect.element(middleHeader).toHaveStyle("top: 195px");
  await expect.element(innerHeader).toHaveStyle("top: 268px");
  await expect.element(innerMainHeader).toHaveStyle("top: 333px");
  window.scrollTo(0, 1400);
  await expect.poll(() => getBox(innerHeader).y).toBeCloseTo(268, 0);
  await expect.poll(() => getBox(innerMainHeader).y).toBeCloseTo(333, 0);
});

for (const unbounded of [false, true]) {
  test(`keeps shared geometry in ${unbounded ? "unbounded" : "bounded"} parts when text sizes differ`, async () => {
    await setChecked(
      page.getByRole("checkbox", { name: "Use spacing gutter" }),
      true,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "Unbounded content" }),
      unbounded,
    );
    const mainHeader = page.getByCss(".ui-shell-main-header");
    const sidebarHeader = page.getByCss(".ui-shell-sidebar-header");
    const actions = page.getByCss('[aria-label="Main actions"]');
    const content = page.getByRole("region", { name: "Main content" });
    const nestedHeader = page.getByCss(
      "#nested-parts-shell > .ui-shell-header",
    );
    for (const size of ["text-sm", "text-lg"]) {
      await page
        .getByRole("combobox", { name: "Local text size" })
        .selectOptions(size);
      await expect.element(mainHeader).toHaveStyle("height: 65px");
      await expect.element(sidebarHeader).toHaveStyle("height: 69px");
      const contentBox = getBox(content);
      if (!unbounded) {
        expect(contentBox.width).toBeCloseTo(480, 0);
      } else {
        expect(contentBox.x - getBox(page.getByRole("main")).x).toBeCloseTo(
          12,
          0,
        );
      }
      for (const part of [
        actions,
        page.getByRole("heading", { name: "Explicit shell parts" }),
      ]) {
        expect(getBox(part).x).toBeCloseTo(contentBox.x, 0);
        expect(getBox(part).width).toBeCloseTo(contentBox.width, 0);
      }
      await expect.element(nestedHeader).toHaveStyle("top: 130px");
      await setChecked(
        page.getByRole("checkbox", { name: "Compact local headers" }),
        true,
      );
      await expect.element(mainHeader).toHaveStyle("height: 57px");
      await expect.element(sidebarHeader).toHaveStyle("height: 61px");
      await expect.element(nestedHeader).toHaveStyle("top: 122px");
      window.scrollTo(0, 900);
      const headerBox = getBox(mainHeader);
      expect(
        getBox(page.getByRole("complementary", { name: "Part details" })).y,
      ).toBeCloseTo(headerBox.y + headerBox.height, 0);
      await setChecked(
        page.getByRole("checkbox", { name: "Compact local headers" }),
        false,
      );
    }
  });
}

for (const rtl of [false, true]) {
  test(`spans only adjacent free end columns and aligns content in ${rtl ? "RTL" : "LTR"}`, async () => {
    await setChecked(
      page.getByRole("checkbox", { name: "Right to left" }),
      rtl,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "Second end sidebar" }),
      true,
    );
    const body = page
      .getByRole("main")
      .getByCss(":scope > .ui-shell-main-body");
    const header = page.getByCss(".ui-shell-main-header");
    const intro = page.getByCss(".ui-shell-main-intro");
    const bodyContent = page.getByRole("region", { name: "Main content" });
    const headerContent = page.getByCss('[aria-label="Main actions"]');
    const introContent = page.getByRole("heading", {
      name: "Explicit shell parts",
    });
    for (const from of ["main", "intro", "body"]) {
      await page
        .getByRole("combobox", { name: "End sidebar starts at" })
        .selectOptions(from);
      const width = getBox(body).width;
      expect(getBox(header).width).toBeCloseTo(
        width + (from === "main" ? 0 : 320),
        0,
      );
      expect(getBox(intro).width).toBeCloseTo(
        width + (from === "body" ? 320 : 0),
        0,
      );
      await expect
        .poll(() =>
          getComputedStyle(
            page.getByRole("complementary", { name: "Part details" }).element(),
          ).getPropertyValue("top"),
        )
        .toBe(from === "main" ? "65px" : "130px");
      await expect
        .poll(() =>
          getComputedStyle(
            page.getByRole("complementary", { name: "More details" }).element(),
          ).getPropertyValue("top"),
        )
        .toBe(from === "main" ? "65px" : "130px");
      for (const unbounded of [false, true]) {
        await setChecked(
          page.getByRole("checkbox", { name: "Unbounded content" }),
          unbounded,
        );
        const content = getBox(bodyContent);
        for (const part of [headerContent, introContent]) {
          await expect
            .poll(() => {
              const [box, contentBox] = [getBox(part), getBox(bodyContent)];
              return box.x - contentBox.x;
            })
            .toBeCloseTo(0, 0);
          expect(getBox(part).width).toBeCloseTo(content.width, 0);
        }
      }
    }
    await page
      .getByRole("combobox", { name: "End sidebar starts at" })
      .selectOptions("main");
    await setChecked(
      page.getByRole("checkbox", { name: "Open end sidebar" }),
      false,
    );
    await expect.element(getSidebar("Part details")).toHaveStyle("width: 0px");
    expect(getBox(header).width - getBox(body).width).toBeCloseTo(160, 0);
    await expect
      .element(page.getByRole("complementary", { name: "More details" }))
      .toHaveStyle("top: 130px");
    await setChecked(
      page.getByRole("checkbox", { name: "Open end sidebar" }),
      true,
    );
    await page.viewport(700, 900);
    await expect.element(getSidebar("Part details")).toHaveStyle("width: 0px");
    await expect.element(getSidebar("More details")).toHaveStyle("width: 0px");
    expect(getBox(header).width).toBeCloseTo(getBox(body).width, 0);
  });
}

test("starts main sidebars at the first present main part without empty rows", async () => {
  await page
    .getByRole("combobox", { name: "End sidebar starts at" })
    .selectOptions("main");
  const sidebar = getSidebar("Part details");
  const header = page.getByCss(".ui-shell-main-header");
  expect(getBox(sidebar).y).toBeCloseTo(getBox(header).y, 0);
  await setChecked(page.getByRole("checkbox", { name: "Main header" }), false);
  expect(getBox(sidebar).y).toBeCloseTo(
    getBox(page.getByCss(".ui-shell-main-intro")).y,
    0,
  );
  await setChecked(page.getByRole("checkbox", { name: "Main intro" }), false);
  expect(getBox(sidebar).y).toBeCloseTo(
    getBox(page.getByRole("main").getByCss(":scope > .ui-shell-main-body")).y,
    0,
  );
  await expect.element(page.getByRole("main")).toHaveStyle("top: auto");
  // Playwright can scroll the page when it retries a click on a checkbox that
  // moves after the shell rows change, and main scrolls with the page.
  // https://github.com/ariakit/ariakit/issues/8059
  window.scrollTo(0, 0);
  expect(getBox(page.getByRole("main")).y).toBeCloseTo(65, 0);
});

test("keeps sidebar header and footer fixed while its body scrolls", async () => {
  const panel = page.getByRole("navigation", { name: "Part navigation" });
  const header = panel.getByCss(".ui-shell-sidebar-header");
  const footer = panel.getByCss(".ui-shell-sidebar-footer");
  const body = panel.getByCss(".ui-shell-sidebar-body");
  const headerBefore = getBox(header);
  const footerBefore = getBox(footer);
  body.element().scrollTo(0, 500);
  await expect.poll(() => body.element().scrollTop).toBe(500);
  expect(getBox(header).y).toBeCloseTo(headerBefore.y, 0);
  expect(getBox(footer).y).toBeCloseTo(footerBefore.y, 0);
  const panelBox = getBox(panel);
  expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(900);
  window.scrollTo(0, 400);
  await expect.poll(() => getBox(header).y).toBeCloseTo(65, 0);
});

test("selects shared padding from the nearest shell width and supports local overrides", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Unbounded content" }),
    true,
  );
  const header = page.getByCss('[aria-label="Main actions"]');
  const intro = page.getByRole("heading", { name: "Explicit shell parts" });
  const body = page.getByRole("region", { name: "Main content" });
  const mainBox = getBox(page.getByRole("main"));
  for (const part of [header, intro, body]) {
    expect(getBox(part).x - mainBox.x).toBeCloseTo(32, 0);
  }
  await setChecked(
    page.getByRole("checkbox", { name: "Open end sidebar" }),
    false,
  );
  await expect.element(getSidebar("Part details")).toHaveStyle("width: 0px");
  expect(getBox(body).x - mainBox.x).toBeCloseTo(32, 0);
  const nested = page.getByCss("#nested-parts-shell");
  const nestedBox = getBox(nested);
  expect(getBox(nested.getByCss("p")).x - nestedBox.x).toBeCloseTo(16, 0);
  await setChecked(
    page.getByRole("checkbox", { name: "Local intro padding" }),
    true,
  );
  expect(getBox(intro).x - mainBox.x).toBeCloseTo(8, 0);
  expect(getBox(header).x - mainBox.x).toBeCloseTo(32, 0);
  await setChecked(page.getByRole("checkbox", { name: "Narrow shell" }), true);
  expect(getBox(body).x - mainBox.x).toBeCloseTo(16, 0);
  expect(getBox(header).x - mainBox.x).toBeCloseTo(16, 0);
});

test("aligns main parts throughout an interrupted end-sidebar fold", async () => {
  await page
    .getByRole("combobox", { name: "End sidebar starts at" })
    .selectOptions("main");
  const sidebar = getSidebar("Part details");
  await expect.element(sidebar).toHaveStyle("width: 160px");
  const toggle = page.getByRole("checkbox", { name: "Open end sidebar" });
  const input = toggle.element();
  // Reverse inside the frame recorder. A test-process round trip can miss the
  // entire fold on a busy runner.
  const column = sidebar.element();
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

  // check/uncheck verify the final state, which the recorder reverses.
  await toggle.click();
  const result = await finished;
  expect(result.reversed).toBe(true);
  expect(result.alignment).toBeLessThan(2);
  expect(result.panelShift).toBeLessThan(2);
  await expect.element(toggle).toBeChecked();
  await expect.element(sidebar).toHaveStyle("width: 160px");
});

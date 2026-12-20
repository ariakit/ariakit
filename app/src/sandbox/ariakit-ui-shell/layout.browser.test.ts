import { expect, test, beforeEach } from "vitest";
import { page, userEvent, server } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  expectCentered,
  getSidebar,
  selectScenario,
} from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("geometry");
});

// https://github.com/ariakit/ariakit/issues/7532
test("starts contents below the intro and sticks its body under the header", async () => {
  await page.getByRole("button", { name: "Toggle layout navigation" }).click();
  await page.getByRole("button", { name: "Toggle layout contents" }).click();
  const start = getSidebar("Layout navigation");
  const end = getSidebar("Layout contents");
  const intro = page.getByCss('[aria-label="Page introduction"]');
  expect(getBox(start).y).toBeCloseTo(getBox(intro).y, 0);
  expect(getBox(end).y).toBeCloseTo(
    getBox(page.getByRole("main").getByCss(":scope > .ui-shell-main-body")).y,
    0,
  );
  expect(getBox(end).y).toBeGreaterThan(getBox(intro).y);
  const introBox = getBox(intro);
  expect(introBox.x + introBox.width).toBeCloseTo(1440, 0);
  window.scrollTo(0, 500);
  // The header's 1px border adds to its 64px.
  await expect
    .poll(
      () => getBox(page.getByRole("navigation", { name: "Layout contents" })).y,
    )
    .toBeCloseTo(65, 0);
  await expect
    .element(page.getByCss(".ui-shell"))
    .toHaveStyle("overflow-x: visible");
  await expect
    .element(page.getByRole("main"))
    .toHaveStyle("overflow-x: visible");
  await expect
    .element(page.getByRole("main").getByCss(":scope > .ui-shell-main-body"))
    .toHaveStyle("overflow-x: clip");
  await expect.element(intro).toHaveStyle("overflow-x: clip");
});

for (const width of [1440, 560]) {
  // https://github.com/ariakit/ariakit/issues/7532
  test(`places plain children across their band and explicit content in the centered column at ${width}px without a wide table shrinking the content`, async () => {
    await page.viewport(width, 900);
    const content = getBox(page.getByRole("main").getByCss("#layout-content"));
    const bands = [];
    for (const name of ["Popout", "Feature", "Wide", "Full"]) {
      const band = page.getByCss(`[aria-label="${name} band"]`);
      const text = getBox(band.getByText(`${name} text`, { exact: true }));
      const bandBox = getBox(band);
      expect(text.x).toBeCloseTo(bandBox.x, 0);
      expect(text.width).toBeCloseTo(bandBox.width, 0);
      const centeredText = getBox(
        band.getByText(`Content inside ${name.toLowerCase()}`, {
          exact: true,
        }),
      );
      expect(centeredText.x).toBeCloseTo(content.x, 0);
      expect(centeredText.width).toBeCloseTo(content.width, 0);
      await expect.element(band).toHaveStyle("padding-left: 0px");
      await expect.element(band).toHaveStyle("container-type: normal");
      bands.push(getBox(band));
    }
    const [popout, feature, wide, full] = bands;
    if (!popout || !feature || !wide || !full) {
      throw new Error("Missing main band");
    }
    expect(popout.width).toBeGreaterThanOrEqual(content.width);
    expect(feature.width).toBeGreaterThanOrEqual(popout.width);
    expect(full.width).toBeCloseTo(
      getBox(page.getByRole("main").getByCss(":scope > .ui-shell-main-body"))
        .width,
      0,
    );
    // Without an open sidebar, nothing offsets the content.
    expect(wide.x).toBeCloseTo(full.x, 0);
    expect(wide.width).toBeCloseTo(full.width, 0);
    for (const [name, outer] of [
      ["popout", popout],
      ["feature", feature],
      ["wide", wide],
    ] as const) {
      const nested = getBox(
        page.getByCss(`[aria-label="Nested ${name} band"]`),
      );
      expect(nested.x).toBeCloseTo(outer.x, 0);
      expect(nested.width).toBeCloseTo(outer.width, 0);
    }
    const explicitContent = getBox(
      page.getByCss('[aria-label="Content band"]'),
    );
    expect(explicitContent.x).toBeCloseTo(content.x, 0);
    expect(explicitContent.width).toBeCloseTo(content.width, 0);
    if (width === 1440) {
      expect(content.width).toBeCloseTo(640, 0);
      expect(popout.width).toBeCloseTo(672, 0);
      expect(feature.width).toBeCloseTo(784, 0);
    } else {
      expect(content.width).toBeGreaterThan(300);
    }
  });
}

for (const width of [1440, 560]) {
  test(`places the text of a Prose in the centered column and its bands in their own columns at ${width}px`, async () => {
    await page.viewport(width, 900);
    const content = getBox(page.getByRole("main").getByCss("#layout-content"));
    const prose = page.getByCss('[aria-label="Prose with bands"]');
    const text = getBox(prose.getByText("Prose text", { exact: true }));
    expect(text.x).toBeCloseTo(content.x, 0);
    expect(text.width).toBeCloseTo(content.width, 0);
    // A band in the Prose takes the same columns as a band in the body.
    for (const name of ["Popout", "Feature", "Wide", "Full"]) {
      const outer = getBox(page.getByCss(`[aria-label="${name} band"]`));
      const inner = getBox(
        page.getByCss(`[aria-label="Prose ${name.toLowerCase()} band"]`),
      );
      expect(inner.x).toBeCloseTo(outer.x, 0);
      expect(inner.width).toBeCloseTo(outer.width, 0);
    }
  });
}

test("keeps the wide band centered on the content beside an open start sidebar while the full band fills the main body", async () => {
  await page.getByRole("button", { name: "Toggle layout navigation" }).click();
  await expect
    .element(getSidebar("Layout navigation"))
    .toHaveStyle("width: 192px");
  const body = page.getByRole("main").getByCss(":scope > .ui-shell-main-body");
  const content = page.getByRole("main").getByCss("#layout-content");
  const wide = page.getByCss('[aria-label="Wide band"]');
  const full = page.getByCss('[aria-label="Full band"]');
  // The body starts after the sidebar, and the content stays centered in the
  // 1440px shell, so the wide band ends 192px before the shell edge.
  await expect.poll(() => getBox(body).x).toBeCloseTo(192, 0);
  // The wide band stays centered on the content on every frame of the fold, so
  // its width carries the wait for the fold to end.
  await expect.poll(() => getBox(wide).width).toBeCloseTo(1056, 0);
  await expectCentered(wide, content);
  expect(getBox(wide).x).toBeCloseTo(192, 0);
  // A wide band inside a full band selects the same columns.
  const nestedWide = getBox(page.getByCss('[aria-label="Nested wide band"]'));
  expect(nestedWide.x).toBeCloseTo(192, 0);
  expect(nestedWide.width).toBeCloseTo(1056, 0);
  const fullBox = getBox(full);
  expect(fullBox.x).toBeCloseTo(192, 0);
  expect(fullBox.width).toBeCloseTo(1248, 0);
  // At 1100px, the 908px body has 100px left for compensation after the
  // content, popout, feature, and gutter tracks. The wide band gives the rest
  // of the sidebar width back and stays centered on the content.
  await page.viewport(1100, 900);
  await expect.poll(() => getBox(wide).width).toBeCloseTo(808, 0);
  await expectCentered(wide, content);
  expect(getBox(wide).x).toBeCloseTo(192, 0);
  expect(getBox(full).width).toBeCloseTo(908, 0);
});

// https://github.com/ariakit/ariakit/issues/7532
test("collapses an open sidebar at 3xl with the fold and compensation together", async () => {
  await page.viewport(800, 900);
  await page.getByRole("button", { name: "Toggle layout navigation" }).click();
  const sidebar = getSidebar("Layout navigation");
  const link = sidebar.getByRole("link", { name: "Layout section" });
  const toggle = page.getByRole("button", { name: "Toggle layout navigation" });
  await expect.element(sidebar).toHaveStyle("width: 192px");
  link.element().focus();
  await expect.element(link).toHaveFocus();
  // Start recording before the resize. Resolving a locator after it can take
  // longer than the fold on a busy runner.
  const column = sidebar.element();
  const body = column.parentElement?.querySelector(
    ".ui-shell-main > .ui-shell-main-body",
  );
  if (!body) {
    throw new Error("Missing main body");
  }
  const samples: { width: number; space: number }[] = [];
  // A busy CI runner can render no frame during the whole fold, so the samples
  // may jump to zero. Transition events still arrive with the next frame and
  // show whether the width transition ran without being cancelled. The sync
  // check below only compares the frames it samples.
  const transitions: string[] = [];
  const onTransition = (event: Event) => {
    if (event.target !== column) return;
    if (!(event instanceof TransitionEvent)) return;
    if (event.propertyName !== "width") return;
    transitions.push(event.type);
  };
  column.addEventListener("transitionrun", onTransition);
  column.addEventListener("transitioncancel", onTransition);
  const finished = new Promise<{
    samples: typeof samples;
    transitions: typeof transitions;
  }>((resolve) => {
    const sample = () => {
      const width = column.getBoundingClientRect().width;
      samples.push({
        width,
        space: Number.parseFloat(
          getComputedStyle(body).getPropertyValue("--shell-start-1-space"),
        ),
      });
      if (width === 0) {
        // A cancel that this frame's style change causes dispatches its event
        // in the next frame, before its animation frame callbacks.
        requestAnimationFrame(() => {
          column.removeEventListener("transitionrun", onTransition);
          column.removeEventListener("transitioncancel", onTransition);
          resolve({ samples, transitions });
        });
      } else {
        requestAnimationFrame(sample);
      }
    };
    sample();
  });

  await page.viewport(740, 900);
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await finished;
  // WebKit can cancel the exit fold on a breakpoint resize, as the display
  // tests describe.
  // https://github.com/ariakit/ariakit/issues/7972
  if (server.browser !== "webkit") {
    expect(transitions).toContain("transitionrun");
    expect(transitions).not.toContain("transitioncancel");
  }
  for (const sample of samples) {
    expect(Math.abs(sample.width - sample.space)).toBeLessThan(2);
  }
  await expect.element(sidebar).toHaveStyle("width: 0px");
  await expect.element(link).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("navigation", { name: "Layout navigation" }))
    .toHaveLength(0);
  page.getByRole("combobox", { name: "Scenario" }).element().focus();
  await userEvent.tab();
  if (
    page
      .getByRole("checkbox", { name: "Right to left" })
      .query()
      ?.checkVisibility({ visibilityProperty: true })
  ) {
    await expect
      .element(page.getByRole("checkbox", { name: "Right to left" }))
      .toHaveFocus();
    await userEvent.tab();
  }
  await expect.element(toggle).toHaveFocus();
  await page.viewport(800, 900);
  await expect.element(link).toBeVisible();
  await expect.element(sidebar).toHaveStyle("width: 192px");
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
});

// https://github.com/ariakit/ariakit/issues/7532
test("aligns intro and main content with a sidebar that starts below the intro", async () => {
  await page.getByRole("button", { name: "Toggle layout navigation" }).click();
  await expect
    .element(getSidebar("Layout navigation"))
    .toHaveStyle("width: 192px");
  const toggle = page.getByRole("button", { name: "Toggle layout contents" });
  const end = getSidebar("Layout contents");
  const heading = page.getByRole("heading", { name: "Columns and frames" });
  const content = page.getByRole("main").getByCss("#layout-content");
  for (const unbounded of [false, true]) {
    await setChecked(
      page.getByRole("checkbox", { name: "Unbounded content" }),
      unbounded,
    );
    for (const open of [false, true, false]) {
      if (toggle.element().getAttribute("aria-expanded") !== String(open)) {
        await toggle.click();
      }
      await expect
        .poll(() => getComputedStyle(end.element()).getPropertyValue("width"))
        .toBe(open ? "160px" : "0px");
      await expect
        .poll(() => getBox(heading).x - getBox(content).x)
        .toBeCloseTo(0, 0);
      await expect
        .poll(() => getBox(heading).width - getBox(content).width)
        .toBeCloseTo(0, 0);
      const intro = getBox(page.getByCss('[aria-label="Page introduction"]'));
      expect(intro.x + intro.width).toBeCloseTo(1440, 0);
    }
  }
});

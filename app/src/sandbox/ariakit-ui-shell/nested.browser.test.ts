import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { getSidebar, selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("nested");
});

// https://github.com/ariakit/ariakit/issues/7532
test("stacks three sticky headers and sidebars and updates only the changed depth", async () => {
  const shells = ["outer", "middle", "inner"].map((id) =>
    page.getByCss(`#${id}-shell`),
  );
  const headers = shells.map((shell) =>
    shell.getByCss(":scope > .ui-shell-header"),
  );
  // Each header is 56, 64, or 72px without its border, plus the 1px border.
  const heights = [57, 65, 73];
  const offsets = heights.map((_, index) =>
    heights.slice(0, index).reduce((sum, height) => sum + height, 0),
  );
  const widths = [160, 192, 160];
  window.scrollTo(0, 500);
  for (const [index, name] of ["Outer", "Middle", "Inner"].entries()) {
    const shell = shells[index];
    const header = headers[index];
    const height = heights[index];
    const offset = offsets[index];
    if (!shell || !header || height == null || offset == null)
      throw new Error("Missing shell depth");
    await expect
      .poll(() => getComputedStyle(header.element()).getPropertyValue("height"))
      .toBe(`${height}px`);
    await expect.poll(() => getBox(header).y).toBeCloseTo(offset, 0);
    await expect
      .poll(
        () =>
          getBox(page.getByRole("navigation", { name: `${name} navigation` }))
            .y,
      )
      .toBeCloseTo(offset + height, 0);
    await expect
      .poll(() =>
        getComputedStyle(
          getSidebar(`${name} navigation`).element(),
        ).getPropertyValue("width"),
      )
      .toBe(`${widths[index]}px`);
    await expect.element(shell).toHaveStyle("isolation: isolate");
    await expect.element(shell).toHaveStyle("overflow-x: visible");
  }
  await setChecked(
    page.getByRole("checkbox", { name: "Taller middle header" }),
    true,
  );
  window.scrollTo(0, 500);
  const [outerHeader, middleHeader, innerHeader] = headers;
  if (!outerHeader || !middleHeader || !innerHeader)
    throw new Error("Missing headers");
  await expect.element(outerHeader).toHaveStyle("height: 57px");
  await expect.element(middleHeader).toHaveStyle("height: 73px");
  await expect.poll(() => getBox(innerHeader).y).toBeCloseTo(130, 0);
  await expect
    .poll(
      () =>
        getBox(page.getByRole("navigation", { name: "Inner navigation" })).y,
    )
    .toBeCloseTo(203, 0);
  await expect
    .element(page.getByRole("navigation", { name: "Outer navigation" }))
    .toHaveStyle("top: 57px");
});

// https://github.com/ariakit/ariakit/issues/7532
test("paints an overlay with automatic z-index above every shell header", async () => {
  await page.getByRole("button", { name: "Open overlay" }).click();
  const overlay = page.getByRole("dialog", { name: "Shell overlay" });
  await expect.element(overlay).toBeVisible();
  await expect.element(overlay).toHaveStyle("z-index: auto");
  expect(overlay.element().contains(document.elementFromPoint(20, 20))).toBe(
    true,
  );
  await page.getByRole("button", { name: "Close overlay" }).click();
  await expect.element(overlay).toHaveLength(0);
  window.scrollTo(0, 500);
  const header = page.getByCss("#outer-shell > .ui-shell-header");
  expect(header.element().contains(document.elementFromPoint(20, 20))).toBe(
    true,
  );
});

// https://github.com/ariakit/ariakit/issues/7532
test("slides an inner header under its parent when the inner shell ends", async () => {
  const inner = page.getByCss("#inner-shell");
  const middleHeader = page.getByCss("#middle-shell > .ui-shell-header");
  const innerHeader = inner.getByCss(":scope > .ui-shell-header");
  window.scrollTo(0, 500);
  const middleBox = getBox(middleHeader);
  // End the inner shell halfway through its parent's sticky header so both
  // headers occupy the hit-test point, regardless of their height presets.
  const overlapBottom = middleBox.y + middleBox.height / 2;
  const bottom = getBox(inner).bottom + window.scrollY;
  window.scrollTo(0, bottom - overlapBottom);
  await expect.poll(() => getBox(innerHeader).y).toBeLessThan(middleBox.y);
  const innerBox = getBox(innerHeader);
  expect(innerBox.y + innerBox.height).toBeGreaterThan(middleBox.y);
  expect(innerBox.y + innerBox.height).toBeLessThan(
    middleBox.y + middleBox.height,
  );
  expect(
    middleHeader.element().contains(
      document.elementFromPoint(
        {
          x: innerBox.x + 20,
          y: (middleBox.y + innerBox.y + innerBox.height) / 2,
        }.x,
        {
          x: innerBox.x + 20,
          y: (middleBox.y + innerBox.y + innerBox.height) / 2,
        }.y,
      ),
    ),
  ).toBe(true);
});

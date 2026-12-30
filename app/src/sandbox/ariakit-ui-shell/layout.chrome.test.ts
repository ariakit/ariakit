import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { getSidebar, selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("geometry");
});

// https://github.com/ariakit/ariakit/issues/7532
test("aligns the default bar padding and main gutter and changes them independently", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Unbounded content" }),
    true,
  );
  const content = page.getByRole("main").getByCss("#layout-content");
  const headerText = page
    .getByRole("banner")
    .getByCss(".ui-shell-start > span");
  const footerText = page.getByText("Layout footer", { exact: true });
  expect(getBox(content).x).toBeCloseTo(getBox(headerText).x, 0);
  expect(getBox(content).x).toBeCloseTo(getBox(footerText).x, 0);
  // The header's 1px border adds to its 64px.
  await expect.element(page.getByRole("banner")).toHaveStyle("height: 65px");
  await setChecked(
    page.getByRole("checkbox", { name: "Compact gutter" }),
    true,
  );
  expect(getBox(content).x).toBeCloseTo(8, 0);
  expect(getBox(headerText).x).toBeCloseTo(12, 0);
  await setChecked(
    page.getByRole("checkbox", { name: "Wide bar padding" }),
    true,
  );
  expect(getBox(content).x).toBeCloseTo(8, 0);
  expect(getBox(headerText).x).toBeCloseTo(48, 0);
  expect(getBox(footerText).x).toBeCloseTo(48, 0);
  await expect.element(page.getByRole("banner")).toHaveStyle("height: 65px");
});

// https://github.com/ariakit/ariakit/issues/7532
test("passes the gutter and square shell corners to nested frames", async () => {
  const inset = page.getByCss('[aria-label="Inset frame"]');
  const flush = page.getByCss('[aria-label="Flush frame"]');
  const mainBody = page
    .getByRole("main")
    .getByCss(":scope > .ui-shell-main-body");
  const getGutter = () =>
    getComputedStyle(mainBody.element()).getPropertyValue("--ak-frame-padding");
  await expect
    .element(page.getByCss(".ui-shell"))
    .toHaveStyle("border-top-left-radius: 0px");
  // The bar's padding keeps its controls more than half an em from the square
  // edge, so they keep their own radius.
  await expect
    .element(page.getByRole("combobox", { name: "Scenario" }))
    .toHaveStyle("border-top-left-radius: 5.25px");
  await expect.element(inset).toHaveStyle("border-top-left-radius: 8px");
  // Half an em from a square edge, a frame keeps its own radius. The radius
  // doesn't change, so the gutter shows that the frame is at that distance.
  await setChecked(
    page.getByRole("checkbox", { name: "Compact gutter" }),
    true,
  );
  await expect.poll(getGutter).toBe("8px");
  await expect.element(inset).toHaveStyle("border-top-left-radius: 8px");
  // On the edge, a frame takes the 0.125em minimum of a square parent.
  await setChecked(page.getByRole("checkbox", { name: "Flush gutter" }), true);
  await expect.element(flush).toHaveStyle("border-bottom-left-radius: 2px");
  expect(getBox(flush).width).toBeCloseTo(getBox(mainBody).width, 0);
});

// https://github.com/ariakit/ariakit/issues/7532
test("publishes each sidebar width and header height from the part", async () => {
  await page.getByRole("button", { name: "Toggle layout navigation" }).click();
  await page.getByRole("button", { name: "Toggle layout contents" }).click();
  const start = getSidebar("Layout navigation");
  const end = getSidebar("Layout contents");
  await expect.element(start).toHaveStyle("width: 192px");
  await expect.element(end).toHaveStyle("width: 160px");
  await expect
    .poll(
      () =>
        getBox(page.getByRole("main").getByCss(":scope > .ui-shell-main-body"))
          .x,
    )
    .toBeCloseTo(192, 0);
  await setChecked(
    page.getByRole("checkbox", { name: "Wide navigation" }),
    true,
  );
  await setChecked(page.getByRole("checkbox", { name: "Large header" }), true);
  await expect.element(start).toHaveStyle("width: 320px");
  await expect.element(end).toHaveStyle("width: 160px");
  await expect
    .poll(
      () =>
        getBox(page.getByRole("main").getByCss(":scope > .ui-shell-main-body"))
          .x,
    )
    .toBeCloseTo(320, 0);
  // The header's 1px border adds to its 72px.
  await expect.element(page.getByRole("banner")).toHaveStyle("height: 73px");
  await expect
    .element(page.getByRole("navigation", { name: "Layout navigation" }))
    .toHaveStyle("top: 73px");
});

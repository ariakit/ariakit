import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

test.use({ viewport: { width: 1440, height: 900 } });

test("reading pages set the default text in a 42em column beside smaller bars", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const prose = page
    .getByRole("main")
    .locator(":scope > .ui-shell-main-body > .ui-shell-popout > .ui-prose");
  await expect(prose).toHaveCSS("font-size", "16px");
  await expect(prose).toHaveCSS("row-gap", "20px");
  await expect(prose).toHaveCSS("width", "672px");
  await expect(page.getByRole("navigation", { name: "Site" })).toHaveCSS(
    "font-size",
    "14px",
  );
  await expect(page.getByRole("banner")).toHaveCSS("font-size", "14px");
});

test("reading pages pop code fences out of the 42em column", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  await gotoAndSettle(page, "/react/components/styling/");
  const content = page
    .getByRole("main")
    .locator(":scope > .ui-shell-main-body > .ui-shell-popout");
  const prose = content.locator(":scope > .ui-prose").first();
  const fence = content.locator(":scope > .ui-shell-popout").first();
  await expect(prose).toHaveCSS("width", "672px");
  // The popout tracks add 1rem on each side of the text column.
  await expect(fence).toHaveCSS("width", "704px");
  // The popout band has square corners, and the block keeps its own radius.
  await expect(fence.locator(".ui-code-block")).toHaveCSS(
    "border-radius",
    "12px",
  );
});

test("reading pages name the scroll area of untitled code", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  await gotoAndSettle(page, "/react/components/styling/");
  // The first fence of the guide is an untitled jsx fence. Its scroll area is a
  // tab stop, so its language names it.
  await expect(
    page.getByRole("region", { name: "JSX code", exact: true }),
  ).toHaveAttribute("tabindex", "0");
});

test("reading pages lay out gallery tiles with only lines between them", async ({
  page,
}) => {
  // A gallery grid fills main with tiles, which only lines of 1px separate.
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const grid = page.locator(".preview-grid").first();
  await expect(grid).toHaveCSS("padding-inline-start", "0px");
  await expect(grid).toHaveCSS("column-gap", "1px");
});

test("reading pages use base text and the gutter of the shell's text on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const prose = page
    .getByRole("main")
    .locator(":scope > .ui-shell-main-body > .ui-shell-popout > .ui-prose");
  await expect(prose).toHaveCSS("font-size", "16px");
  const box = await prose.boundingBox();
  expect(box?.x).toBeCloseTo(14, 0);
  expect(box?.width).toBeCloseTo(362, 0);
});

for (const { name, path } of [
  { name: "guide code", path: "/react/components/styling/" },
  { name: "API reference types", path: "/react/components/separator/" },
]) {
  test(`${name} stays inside the body`, async ({ page }) => {
    await gotoAndSettle(page, path);
    const body = page.getByRole("main").locator(":scope > .ui-shell-main-body");
    // The body clips its overflow, so a long line that leaves its block shows
    // only as extra scroll width here.
    const overflow = await body.evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

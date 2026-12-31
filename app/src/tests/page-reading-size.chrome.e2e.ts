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
    .locator(":scope > .ui-shell-main-body > .ui-shell-popout > .ui-prose")
    // The drawings split the text into more than one.
    .first();
  await expect(prose).toHaveCSS("font-size", "16px");
  await expect(prose).toHaveCSS("row-gap", "20px");
  await expect(prose).toHaveCSS("width", "672px");
  // The links of the site are larger than the text.
  for (const name of ["Site", "Main"]) {
    const navigation = page.getByRole("navigation", { name });
    await expect(
      navigation
        .getByRole("link", { name: "Text Field" })
        .or(navigation.getByRole("link", { name: "Recipes" })),
    ).toHaveCSS("font-size", "18px");
  }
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
  // The code is in a square box, whose crosshairs mark its corners.
  await expect(fence.locator(".ui-code-block")).toHaveCSS(
    "border-radius",
    "0px",
  );
  await expect(fence.locator("[data-crosshair]")).toHaveCount(1);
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
  // A gallery grid fills main between its gutters with tiles, which only lines
  // of 1px separate.
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const grid = page.locator(".preview-grid").first();
  await expect(grid).toHaveCSS("padding-inline-start", "0px");
  await expect(grid).toHaveCSS("column-gap", "1px");
});

test("reading pages use base text and a gutter of 1rem on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoAndSettle(page, "/react/recipes/text-field/");
  const prose = page
    .getByRole("main")
    .locator(":scope > .ui-shell-main-body > .ui-shell-popout > .ui-prose")
    // The drawings split the text into more than one.
    .first();
  await expect(prose).toHaveCSS("font-size", "16px");
  const box = await prose.boundingBox();
  expect(box?.x).toBeCloseTo(16, 0);
  expect(box?.width).toBeCloseTo(358, 0);
});

for (const { name, path } of [
  { name: "guide code", path: "/react/components/styling/" },
  {
    name: "API reference types",
    path: "/react/components/separator/separator/",
  },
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

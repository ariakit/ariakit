import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import {
  getArrowLeftInset,
  getPillRadius,
  ringColor,
} from "./browser.test-helper.ts";

test("arrow takes the new theme colors when the popover opens after a theme switch", async () => {
  const disclosure = page.getByRole("button", { name: "Themed popover" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Themed popover" });
  const arrow = dialog.getByCss(".arrow");
  await expect.element(arrow).toHaveStyle("fill: rgb(255, 255, 255)");
  await expect
    .poll(() => getComputedStyle(arrow.element()).getPropertyValue("stroke"))
    .toBe(ringColor);
  await expect.element(arrow).toHaveStyle("stroke-width: 2px");

  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await setChecked(page.getByRole("checkbox", { name: "Dark theme" }), true);

  // The switch happened while the popover was closed and re-rendered nothing
  // inside it, so only a fresh read on open can pick up the dark colors.
  await disclosure.click();
  await expect.element(dialog).toBeVisible();
  await expect.element(arrow).toHaveStyle("fill: rgb(15, 23, 42)");
  await expect.element(arrow).toHaveStyle("stroke: rgb(250, 204, 21)");
  await expect.element(arrow).toHaveStyle("stroke-width: 4px");
});

for (const [prop, label] of [
  ["alwaysVisible", "Pin shortcuts"],
  ["hidden", "Unhide shortcuts"],
] as const) {
  test(`arrow takes the popover colors when the ${prop} prop shows a closed popover`, async () => {
    const dialog = page.getByRole("dialog", { name: "Shortcuts" });
    await expect.element(dialog).not.toBeInTheDocument();
    await setChecked(page.getByRole("checkbox", { name: label }), true);

    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).not.toHaveAttribute("data-open");
    const arrow = dialog.getByCss(".arrow");
    await expect.element(arrow).toHaveStyle("fill: rgb(15, 23, 42)");
    await expect.element(arrow).toHaveStyle("stroke: rgb(250, 204, 21)");
    await expect.element(arrow).toHaveStyle("stroke-width: 4px");
  });
}

// See https://github.com/ariakit/ariakit/issues/8090
test("arrow follows the new corner radius when the tooltip opens after a shape change", async () => {
  await setChecked(page.getByRole("radio", { name: "Square" }), true);
  const anchor = page.getByRole("button", { name: "Star" });
  await anchor.hover();
  const tooltip = page.getByRole("tooltip", { name: "Add to favorites" });
  await expect.element(tooltip).toBeVisible();

  // Square corners leave the whole bottom side straight, so the arrow can move
  // up to the minimum 4px padding next to the corner.
  await expect.poll(() => getArrowLeftInset(tooltip)).toBeCloseTo(4, 0);

  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(tooltip).not.toBeInTheDocument();
  await setChecked(page.getByRole("radio", { name: "Pill" }), true);

  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  const radius = getPillRadius(tooltip);
  await expect.poll(() => getArrowLeftInset(tooltip)).toBeCloseTo(radius, 0);
});

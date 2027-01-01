import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("moves the bar between the links of a scaled navigation", async () => {
  // The travel time is a custom property. A long one keeps the bar at the old
  // current link while the test reads it.
  addStyle(":root { --glider-duration: 300s; }");
  const nav = page.getByRole("navigation", {
    name: "Empty, false, and unknown current values",
  });
  const element = nav.element();
  // A fractional width doesn't match offsetWidth, which is a whole number.
  element.style.width = "200.4px";
  element.style.transformOrigin = "top left";
  element.style.transform = "scale(2, 3)";
  // The scaled navigation goes over the examples beside it.
  element.style.zIndex = "100";
  element.style.position = "relative";
  const overview = nav.getByRole("link", { name: "Overview" });
  const changelog = nav.getByRole("link", { name: "Changelog" });
  const { top, left } = element.getBoundingClientRect();
  const bar = getBox(overview.getByCss(".ui-bar"));
  await changelog.click();
  await expect.element(nav).toHaveAttribute("data-bar-traveling");
  // No locator finds the ::after pseudo-element that travels, so its place
  // comes from its computed style, before the scale.
  const style = getComputedStyle(element, "::after");
  const [x = "0", y = "0"] = style.translate.split(" ");
  expect(left + Number.parseFloat(x) * 2).toBeCloseTo(bar.x, 0);
  expect(Math.abs(top + Number.parseFloat(y) * 3 - bar.y)).toBeLessThan(5);
  expect(Number.parseFloat(style.width) * 2).toBeCloseTo(bar.width, 1);
  expect(Number.parseFloat(style.height) * 3).toBeCloseTo(bar.height, 1);
});

import { expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";

function getCenter(locator: Locator) {
  const element = locator.element();
  const rect = element.getBoundingClientRect();
  return rect.left + rect.width / 2;
}

// The bar that travels is the `::after` pseudo-element of the navigation, which
// no locator finds, so its place comes from its computed style. The bar moves
// from the start of the navigation with a translation.
function getTravelingBarCenter(nav: Locator) {
  const element = nav.element();
  const style = getComputedStyle(element, "::after");
  const rect = element.getBoundingClientRect();
  const start = rect.left + element.clientLeft - element.scrollLeft;
  const [x = "0"] = style.translate.split(" ");
  const left = Number.parseFloat(x) || 0;
  return start + left + Number.parseFloat(style.width) / 2;
}

test("moves the bar from the old current link to the new one", async () => {
  // The travel time is a custom property. A long one keeps the bar on its way
  // while the test reads it.
  addStyle(":root { --glider-duration: 30s; }");
  const nav = page.getByRole("navigation", { name: "Main" });
  const overview = nav.getByRole("link", { name: "Overview" });
  const analytics = nav.getByRole("link", { name: "Analytics" });
  await analytics.click();
  await expect.element(analytics).toHaveAttribute("aria-current", "page");
  await expect.element(nav).toHaveAttribute("data-bar-traveling");
  // The bar of the new current link waits for the bar that travels to it.
  await expect.element(analytics.getByCss(".ui-bar")).not.toBeVisible();
  await expect
    .poll(() => {
      const center = getTravelingBarCenter(nav);
      if (center <= getCenter(overview)) return false;
      return center < getCenter(analytics);
    })
    .toBe(true);
});

test("shows the bar of the new current link when the travel ends", async () => {
  const nav = page.getByRole("navigation", { name: "Main" });
  const analytics = nav.getByRole("link", { name: "Analytics" });
  await analytics.click();
  // The bar shows only after the bar that travels to it arrives.
  await expect.element(analytics.getByCss(".ui-bar")).toBeVisible();
  await expect.element(nav).not.toHaveAttribute("data-bar-traveling");
});

test("shows the bar of the new current link at once with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  // A travel would hide the bar for this long.
  addStyle(":root { --glider-duration: 30s; }");
  const nav = page.getByRole("navigation", { name: "Main" });
  const analytics = nav.getByRole("link", { name: "Analytics" });
  await analytics.click();
  await expect.element(analytics.getByCss(".ui-bar")).toBeVisible();
  await expect.element(nav).not.toHaveAttribute("data-bar-traveling");
});

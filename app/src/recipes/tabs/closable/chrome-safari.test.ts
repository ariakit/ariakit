import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// The strip scroll buttons, fades, and panel corners follow scroll-driven
// animations, which the Firefox build of Playwright supports only from version
// 159, so these tests run only in Chrome and Safari.

// The fades and the panel corners have no accessible state, so their progress
// is read from the custom properties that their animations set.
function getProgress(node: Element, ...names: string[]) {
  const style = getComputedStyle(node);
  return names.map((name) => style.getPropertyValue(name));
}

test("drops the scroll state of the strip when closing a tab stops it from scrolling", async () => {
  // Four tabs overflow the strip at this width, and three fit.
  await page.viewport(500, 600);
  await page.getByRole("button", { name: "New note" }).click();
  await expect.element(page.getByRole("tab")).toHaveLength(4);
  // The panel corner beside the selected first tab opens while the strip
  // scrolls it out.
  await page.getByRole("tab", { name: "Groceries" }).click();
  await page.getByRole("button", { name: "Next tabs" }).click();
  await expect
    .element(page.getByRole("button", { name: "Previous tabs" }))
    .toBeVisible();
  // The close mark is the last element in its tab.
  await page
    .getByRole("tab", { name: "Note 1" })
    .getByCss(":scope > :last-child")
    .click();
  await expect.element(page.getByRole("tab")).toHaveLength(3);
  const strip = page.getByRole("tablist", { name: "Open notes" });
  await expect
    .poll(() => strip.element().scrollWidth - strip.element().clientWidth)
    .toBe(0);
  // The strip stops scrolling above, but a button that stays shows only on the
  // frames that render after the scroll timeline goes inactive.
  await flushFrames();
  await expect
    .element(page.getByRole("button", { name: "Previous tabs" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Next tabs" }))
    .not.toBeInTheDocument();
  await expect
    .poll(() =>
      getProgress(strip.element(), "--scroller-start", "--scroller-end"),
    )
    .toEqual(["0", "0"]);
  // The panel corners belong to the element around the tab panels.
  const panels = page
    .getByRole("tabpanel", { name: "Groceries" })
    .element().parentElement;
  if (!panels) throw new Error("Missing tab panel container");
  await expect.poll(() => getProgress(panels, "--tabs-open-s")).toEqual(["0"]);
});

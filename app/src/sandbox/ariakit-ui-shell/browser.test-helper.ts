import { expect } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

/** Selects a scenario from the list in the header. */
export function selectScenario(scenario: string) {
  return page
    .getByRole("combobox", { name: "Scenario" })
    .selectOptions(scenario);
}

/** The outermost shell when shells are nested. */
export function getShell() {
  return page.getByCss(".ui-shell").first();
}

export function getPanel(name: string) {
  const options = { name, includeHidden: true };
  return page
    .getByRole("navigation", options)
    .or(page.getByRole("complementary", options));
}

/** The column that contains the named sidebar panel. */
export function getSidebar(name: string) {
  return page.getByCss(".ui-shell-sidebar").filter({ has: getPanel(name) });
}

/**
 * Opens the sidebar and waits until its fold ends. The end of the fold is so
 * slow that the column reaches its final width a few milliseconds before the
 * transition ends. A close at that time cancels the opening transition. An
 * empty `getAnimations()` list can also come before the browser settles the
 * transition, so only its end event shows that the column is at rest.
 */
export async function openSidebar(sidebar: Locator, toggle: Locator) {
  const column = sidebar.element();
  let ended = false;
  const onTransitionEnd = (event: Event) => {
    if (event.target !== column) return;
    if (!(event instanceof TransitionEvent)) return;
    if (event.propertyName !== "width") return;
    ended = true;
  };
  column.addEventListener("transitionend", onTransitionEnd);
  await toggle.click();
  await expect
    .poll(() => ended, { message: "Expected the sidebar to end its fold" })
    .toBe(true);
  column.removeEventListener("transitionend", onTransitionEnd);
}

/** The first rendered child of main, which sits in the content column. */
export function getContent() {
  return page
    .getByRole("main")
    .getByCss(":scope > .ui-shell-main-body > :not(style)")
    .first();
}

/**
 * How far the center of the inner box sits from the center of the outer box, in
 * pixels.
 */
export function getCenterOffset(inner: Locator, outer: Locator) {
  const innerBox = getBox(inner);
  const outerBox = getBox(outer);
  return innerBox.x + innerBox.width / 2 - (outerBox.x + outerBox.width / 2);
}

/** Waits until both edges of the part align with the edges of the target. */
export async function expectAligned(part: Locator, target: Locator) {
  await expect
    .poll(() => {
      const partBox = getBox(part);
      const targetBox = getBox(target);
      const start = Math.abs(partBox.left - targetBox.left);
      const end = Math.abs(partBox.right - targetBox.right);
      return Math.max(start, end);
    })
    .toBeLessThan(0.5);
}

export async function expectCentered(inner: Locator, outer: Locator) {
  await expect
    .poll(() => getCenterOffset(inner, outer), { timeout: 5_000 })
    .toBeCloseTo(0, 0);
}

/** The largest offset in any frame while the drawer moves. */
export async function sampleCenterOffset(
  inner: Locator,
  outer: Locator,
  duration: number,
) {
  const innerElement = inner.element();
  const outerElement = outer.element();
  const start = performance.now();
  let largest = 0;
  for (;;) {
    const innerBox = innerElement.getBoundingClientRect();
    const outerBox = outerElement.getBoundingClientRect();
    const offset =
      innerBox.x + innerBox.width / 2 - (outerBox.x + outerBox.width / 2);
    largest = Math.max(largest, Math.abs(offset));
    if (performance.now() - start >= duration) {
      return largest;
    }
    await new Promise(requestAnimationFrame);
  }
}

import type { query } from "@ariakit/test/playwright";
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";

export type Query = ReturnType<typeof query>;

/** Switches the sandbox to one of its scenarios through the header select. */
export async function selectScenario(q: Query, scenario: string) {
  await q.combobox("Scenario").selectOption(scenario);
}

/** The panel of a sidebar: the landmark with the sidebar's name. */
export function getPanel(q: Query, name: string) {
  return q
    .navigation(name, { includeHidden: true })
    .or(q.complementary(name, { includeHidden: true }));
}

/** The column of the sidebar whose landmark has the given name. */
export function getSidebar(q: Query, name: string) {
  return getPanel(q, name).locator(
    "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' ui-shell-sidebar ')][1]",
  );
}

export async function getBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("The element has no box");
  }
  return box;
}

/** Waits until both edges of `part` are on the edges of `target`. */
export async function expectAligned(part: Locator, target: Locator) {
  await expect
    .poll(async () => {
      const [partBox, targetBox] = await Promise.all([
        getBox(part),
        getBox(target),
      ]);
      const start = Math.abs(partBox.x - targetBox.x);
      const end = Math.abs(
        partBox.x + partBox.width - (targetBox.x + targetBox.width),
      );
      return Math.max(start, end);
    })
    .toBeLessThan(0.5);
}

import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** Switches the sandbox to one of its scenarios through the header select. */
export async function selectScenario(page: Page, scenario: string) {
  await page
    .getByRole("combobox", { name: "Scenario", exact: true })
    .selectOption(scenario);
}

/** The panel of a sidebar: the landmark with the sidebar's name. */
export function getPanel(page: Page, name: string) {
  return page
    .getByRole("navigation", { name, exact: true, includeHidden: true })
    .or(
      page.getByRole("complementary", {
        name,
        exact: true,
        includeHidden: true,
      }),
    );
}

/** The column of the sidebar whose landmark has the given name. */
export function getSidebar(page: Page, name: string) {
  return getPanel(page, name).locator(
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

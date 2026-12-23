import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

/**
 * Returns the different widths that the element has in several frames. An item
 * of a list that updates without end gets a little wider in each frame.
 */
async function getWidths(locator: Locator) {
  const widths = new Set<number>();
  for (let frame = 0; frame < 10; frame += 1) {
    widths.add(getBox(locator).width);
    // The width must not change, so no state tells that the updates are done.
    await flushFrames(1);
  }
  return [...widths];
}

// https://github.com/ariakit/ariakit/issues/9045
test.each(["Up next", "Zoomed out"])(
  "keeps the width of the last item in the %s list",
  async (title) => {
    const section = page.getByRole("region", { name: title });
    await section.getByRole("button", { name: "Show episodes" }).click();
    const last = section.getByRole("listitem").last();
    await expect.element(last).toMatchTextContent("The long search");
    await expect.poll(() => getWidths(last)).toHaveLength(1);
    // The list has only the estimated size of 200 pixels left for this item.
    // The offset width is in the units of the list, so the zoom doesn't change
    // it.
    const { offsetWidth } = last.element() as HTMLElement;
    expect(offsetWidth).toBe(200);
  },
);

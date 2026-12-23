import { expect, onTestFinished, test } from "vitest";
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

/**
 * Returns a function that tells how many times the renderer changed the width
 * of the list since the last call. One frame can have many of these changes.
 */
function countWidthChanges(section: Locator, list: Locator) {
  let count = 0;
  const observer = new MutationObserver((records) => {
    const element = list.query();
    count += records.filter((record) => record.target === element).length;
  });
  observer.observe(section.element(), {
    subtree: true,
    attributeFilter: ["style"],
  });
  onTestFinished(() => observer.disconnect());
  return () => {
    const result = count;
    count = 0;
    return result;
  };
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

// https://github.com/ariakit/ariakit/issues/9050
test.each(["Padding", "Padding at the end", "Seasons"])(
  "gives the last item its full width at once in the %s list",
  async (title) => {
    const section = page.getByRole("region", { name: title, exact: true });
    const items = section.getByRole("listitem");
    const list = section.getByRole("list").last();
    const search = section.getByText(
      "The long search for a battery that lasts a whole week",
    );
    const visit = section.getByText(
      "A visit to the quietest room in the world",
    );
    const getWidthChanges = countWidthChanges(section, list);

    const expectFullWidth = async (last: Locator) => {
      await expect.element(last).toBeVisible();
      await expect.poll(() => getWidths(last)).toHaveLength(1);
      // The list changes a few times, when the measured sizes replace the
      // estimated ones. An item that takes the padding adds a change for each 8
      // pixels of its text.
      expect(getWidthChanges()).toBeLessThan(10);
      const box = getBox(last);
      const listBox = getBox(list);
      // The text is on one line, as the text of the first item.
      expect(box.height).toBe(getBox(items.first()).height);
      expect(listBox.right - box.right).toBeCloseTo(8, 0);
      // The item has no space around it that makes the list scroll further.
      expect(list.element().scrollWidth - listBox.width).toBeLessThan(1);
    };

    await section.getByRole("button", { name: "Show episodes" }).click();
    await expectFullWidth(search);
    const { width } = getBox(search);

    await section.getByRole("button", { name: "Add an episode" }).click();
    await expectFullWidth(visit);
    // The item that was the last one keeps its width, and the new one starts
    // after the gap.
    const searchBox = getBox(search);
    expect(searchBox.width).toBeCloseTo(width, 0);
    expect(getBox(visit).left - searchBox.right).toBeCloseTo(8, 0);
  },
);

// https://github.com/ariakit/ariakit/issues/9050
test("reaches the end of a long list with a padding", async () => {
  const section = page.getByRole("region", { name: "Releases" });
  const list = section.getByRole("list");
  const latest = section.getByRole("button", { name: "Latest" });
  await expect
    .element(section.getByText("Version 1", { exact: true }))
    .toBeVisible();
  // The first click scrolls to an end that the renderer estimated. After it,
  // the renderer has measured the items around the end.
  for (let click = 0; click < 2; click += 1) {
    await latest.click();
    // The list is at its end right after each click. Wait until it no longer
    // changes, because the measured items can move the end.
    await expect.poll(() => getWidths(list)).toHaveLength(1);
  }
  const listBox = getBox(list);
  const scroller = list.element().parentElement;
  if (!scroller) throw new Error("The list has no scroll element");
  const view = scroller.getBoundingClientRect();
  expect(Math.abs(listBox.right - view.right)).toBeLessThan(2);
  await expect
    .element(section.getByRole("listitem").last())
    .toMatchTextContent("Version 301");
});

import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

/** The space between each two children of a row, in pixels. */
function getGaps(row: Locator) {
  return row.evaluate((element) => {
    const boxes = Array.from(element.children, (child) =>
      child.getBoundingClientRect(),
    );
    return boxes.slice(1).map((box, index) => {
      const previous = boxes[index];
      if (!previous) return Number.NaN;
      return Math.round(box.left - previous.right);
    });
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("sets the gap between children", async ({ q }) => {
    expect(await getGaps(q.group("Spacing step"))).toEqual([16, 16]);
    expect(await getGaps(q.group("Arbitrary length"))).toEqual([10, 10]);
    expect(await getGaps(q.group("Frame padding"))).toEqual([12, 12]);
  });

  test("lets other gap utilities replace the frame gap", async ({ q }) => {
    expect(await getGaps(q.group("Gap utility"))).toEqual([32, 32]);
    expect(await getGaps(q.group("No frame gap"))).toEqual([8, 8]);
  });

  test("publishes the gap of the nearest frame", async ({ q }) => {
    expect(await getGaps(q.group("Wrapper"))).toEqual([24, 24]);
    expect(await getGaps(q.group("Nested frame"))).toEqual([0, 0]);
  });

  test("publishes the gap of an element that isn't a frame", async ({ q }) => {
    expect(await getGaps(q.group("Gap without a frame"))).toEqual([8, 8]);
  });

  test("publishes 0px for a gap that isn't a length", async ({ q }) => {
    expect(await getGaps(q.group("Unitless zero"))).toEqual([0, 0]);
    expect(await getGaps(q.group("Percentage"))).toEqual([0, 0]);
  });

  test("joins items when the frame gap is zero", async ({ q }) => {
    // Joined items overlap their 2px borders.
    expect(await getGaps(q.group("No padding"))).toEqual([-2, -2]);
    expect(await getGaps(q.group("Padding"))).toEqual([0, 0]);
    expect(await getGaps(q.group("Padding with a zero gap"))).toEqual([-2, -2]);
    expect(await getGaps(q.group("No padding with a gap"))).toEqual([8, 8]);
    expect(await getGaps(q.group("Gap of the padding"))).toEqual([8, 8]);
  });
});

import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

/** The space between each two children of a row, in pixels. */
function getGaps(row: Locator) {
  const element = row.element();
  const boxes = Array.from(element.children, (child) =>
    child.getBoundingClientRect(),
  );
  return boxes.slice(1).map((box, index) => {
    const previous = boxes[index];
    if (!previous) return Number.NaN;
    return Math.round(box.left - previous.right);
  });
}

test("sets the gap between children", () => {
  expect(getGaps(page.getByRole("group", { name: "Spacing step" }))).toEqual([
    16, 16,
  ]);
  expect(
    getGaps(page.getByRole("group", { name: "Arbitrary length" })),
  ).toEqual([10, 10]);
  expect(getGaps(page.getByRole("group", { name: "Frame padding" }))).toEqual([
    12, 12,
  ]);
});

test("lets other gap utilities replace the frame gap", () => {
  expect(getGaps(page.getByRole("group", { name: "Gap utility" }))).toEqual([
    32, 32,
  ]);
  expect(getGaps(page.getByRole("group", { name: "No frame gap" }))).toEqual([
    8, 8,
  ]);
});

test("publishes the gap of the nearest frame", () => {
  expect(getGaps(page.getByRole("group", { name: "Wrapper" }))).toEqual([
    24, 24,
  ]);
  expect(getGaps(page.getByRole("group", { name: "Nested frame" }))).toEqual([
    0, 0,
  ]);
});

test("publishes the gap of an element that isn't a frame", () => {
  expect(
    getGaps(page.getByRole("group", { name: "Gap without a frame" })),
  ).toEqual([8, 8]);
});

test("publishes 0px for a gap that isn't a length", () => {
  expect(getGaps(page.getByRole("group", { name: "Unitless zero" }))).toEqual([
    0, 0,
  ]);
  expect(getGaps(page.getByRole("group", { name: "Percentage" }))).toEqual([
    0, 0,
  ]);
});

test("joins items when the frame gap is zero", () => {
  // Joined items overlap their 2px borders.
  expect(getGaps(page.getByRole("group", { name: "No padding" }))).toEqual([
    -2, -2,
  ]);
  expect(getGaps(page.getByRole("group", { name: "Padding" }))).toEqual([0, 0]);
  expect(
    getGaps(page.getByRole("group", { name: "Padding with a zero gap" })),
  ).toEqual([-2, -2]);
  expect(
    getGaps(page.getByRole("group", { name: "No padding with a gap" })),
  ).toEqual([8, 8]);
  expect(
    getGaps(page.getByRole("group", { name: "Gap of the padding" })),
  ).toEqual([8, 8]);
});

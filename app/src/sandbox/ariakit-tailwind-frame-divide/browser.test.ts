import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

/** Border widths in the physical order top, right, bottom, left. */
function getBorderWidths(frame: Locator) {
  const element = frame.element();
  const style = getComputedStyle(element);
  return [
    style.borderTopWidth,
    style.borderRightWidth,
    style.borderBottomWidth,
    style.borderLeftWidth,
  ].join(" ");
}

/** The gaps between a cover frame and the border box of its parent. */
function getCoverGeometry(frame: Locator) {
  const element = frame.element();
  const parent = element.parentElement;
  if (!parent) {
    throw new Error("Parent not found");
  }
  const rect = element.getBoundingClientRect();
  const parentRect = parent.getBoundingClientRect();
  const style = getComputedStyle(element);
  return {
    topGap: Math.round(rect.top - parentRect.top),
    leftGap: Math.round(rect.left - parentRect.left),
    rightGap: Math.round(parentRect.right - rect.right),
    bottomGap: Math.round(parentRect.bottom - rect.bottom),
    topLeftRadius: style.borderTopLeftRadius,
    bottomLeftRadius: style.borderBottomLeftRadius,
    bottomRightRadius: style.borderBottomRightRadius,
  };
}

test("draws the sides that face siblings in a column", () => {
  expect(getBorderWidths(page.getByRole("group", { name: "Header" }))).toBe(
    "0px 0px 1px 0px",
  );
  expect(getBorderWidths(page.getByRole("group", { name: "Middle" }))).toBe(
    "1px 0px 1px 0px",
  );
  expect(getBorderWidths(page.getByRole("group", { name: "Footer" }))).toBe(
    "1px 0px 0px 0px",
  );
});

test("keeps the cover stretch and concentric corners", () => {
  const footer = getCoverGeometry(page.getByRole("group", { name: "Footer" }));
  expect(footer).toMatchObject({
    leftGap: 1,
    rightGap: 1,
    bottomGap: 1,
    bottomLeftRadius: "15px",
    bottomRightRadius: "15px",
  });
});

test("follows the inline direction in a row", () => {
  expect(getBorderWidths(page.getByRole("group", { name: "Start ltr" }))).toBe(
    "0px 1px 0px 0px",
  );
  expect(getBorderWidths(page.getByRole("group", { name: "End ltr" }))).toBe(
    "0px 0px 0px 1px",
  );
  expect(getBorderWidths(page.getByRole("group", { name: "Start rtl" }))).toBe(
    "0px 0px 0px 1px",
  );
  expect(getBorderWidths(page.getByRole("group", { name: "End rtl" }))).toBe(
    "0px 1px 0px 0px",
  );
});

test("applies explicit and inherited widths", () => {
  expect(
    getBorderWidths(page.getByRole("group", { name: "Explicit width" })),
  ).toBe("4px 0px 0px 0px");
  expect(
    getBorderWidths(page.getByRole("group", { name: "Inherited width" })),
  ).toBe("4px 0px 0px 0px");
});

test("inherits the width through a frame without an edge", () => {
  expect(
    getBorderWidths(page.getByRole("group", { name: "Width through a frame" })),
  ).toBe("4px 0px 0px 0px");
});

// https://github.com/ariakit/ariakit/pull/8467#discussion_r4581298207
test("skips hidden siblings on both sides", () => {
  const first = page.getByRole("group", { name: "First visible" });
  expect(getBorderWidths(first)).toBe("0px 0px 1px 0px");
  expect(
    getBorderWidths(page.getByRole("group", { name: "Last visible" })),
  ).toBe("1px 0px 0px 0px");
  // The start flag also gives the cover its top stretch and corners.
  expect(getCoverGeometry(first)).toMatchObject({
    topGap: 1,
    topLeftRadius: "15px",
  });
});

test("works without a cover frame", () => {
  expect(getBorderWidths(page.getByRole("group", { name: "First" }))).toBe(
    "0px 0px 1px 0px",
  );
  expect(getBorderWidths(page.getByRole("group", { name: "Second" }))).toBe(
    "1px 0px 0px 0px",
  );
});

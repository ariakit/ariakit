import { expect, test } from "vitest";
import { page } from "vitest/browser";

const LIGHT = "3px";
const DARK = "2px";
const LIGHT_HIGH = "16px";
const LIGHT_LOW = "12px";
const DARK_LOW = "8px";
const DARK_HIGH = "4px";
const NOT_DARK = "underline";
const DARK_LINE = "none";

// The ak-outset-* variants set the bottom border, the padding, and the
// underline. The regular variants set the top border.

test("ak-outset variants read the outer layer where ak-outset applies", () => {
  const darkTab = page.getByRole("region", {
    name: "Outset bar under a dark tab",
  });
  const darkTabBar = getComputedStyle(darkTab.getByText("Bar").element());
  expect(darkTabBar.borderBottomWidth).toBe(LIGHT);
  expect(darkTabBar.paddingInlineStart).toBe(LIGHT_HIGH);
  expect(darkTabBar.textDecorationLine).toBe(NOT_DARK);

  const lightTab = page.getByRole("region", {
    name: "Outset bar under a light tab",
  });
  const lightTabBar = getComputedStyle(lightTab.getByText("Bar").element());
  expect(lightTabBar.borderBottomWidth).toBe(DARK);
  expect(lightTabBar.paddingInlineStart).toBe(DARK_HIGH);
  expect(lightTabBar.textDecorationLine).toBe(DARK_LINE);
});

test("regular variants read the parent layer on an ak-outset element", () => {
  const darkTab = page.getByRole("region", {
    name: "Outset bar under a dark tab",
  });
  expect(
    getComputedStyle(darkTab.getByText("Bar").element()).borderTopWidth,
  ).toBe(DARK);
  expect(
    getComputedStyle(darkTab.getByText("Tab label").element()).borderTopWidth,
  ).toBe(DARK);

  const lightTab = page.getByRole("region", {
    name: "Outset bar under a light tab",
  });
  expect(
    getComputedStyle(lightTab.getByText("Bar").element()).borderTopWidth,
  ).toBe(LIGHT);
  expect(
    getComputedStyle(lightTab.getByText("Tab label").element()).borderTopWidth,
  ).toBe(LIGHT);
});

test("ak-outset variants split like the regular variants on the outer layer", () => {
  const cyan = page.getByRole("region", {
    name: "Outset bar on a vivid cyan surface",
  });
  const surfaceText = getComputedStyle(
    cyan.getByText("Surface text").element(),
  );
  expect(surfaceText.borderTopWidth).toBe(LIGHT);
  expect(surfaceText.paddingInlineEnd).toBe(DARK_LOW);
  const bar = getComputedStyle(cyan.getByText("Bar").element());
  expect(bar.borderBottomWidth).toBe(LIGHT);
  expect(bar.paddingInlineStart).toBe(DARK_LOW);
});

test("ak-outset variants match the low bands of the outer layer", () => {
  const darkLow = page.getByRole("region", {
    name: "Outset bar on a dark low surface",
  });
  expect(
    getComputedStyle(darkLow.getByText("Bar").element()).paddingInlineStart,
  ).toBe(DARK_LOW);

  const lightLow = page.getByRole("region", {
    name: "Outset bar on a light low surface",
  });
  expect(
    getComputedStyle(lightLow.getByText("Bar").element()).paddingInlineStart,
  ).toBe(LIGHT_LOW);
});

test("ak-outset variants read the nearest layer where the parent isn't a layer", () => {
  const darkTab = page.getByRole("region", {
    name: "Outset bar under a dark tab",
  });
  const nested = getComputedStyle(darkTab.getByText("Nested text").element());
  expect(nested.borderBottomWidth).toBe(DARK);
  expect(nested.paddingInlineStart).toBe(DARK_HIGH);
  expect(nested.textDecorationLine).toBe(DARK_LINE);

  const lightTab = page.getByRole("region", {
    name: "Outset bar under a light tab",
  });
  expect(
    getComputedStyle(lightTab.getByText("Nested text").element())
      .borderBottomWidth,
  ).toBe(LIGHT);
});

test("ak-outset variants read the outer layer where a conditional ak-outset doesn't apply", () => {
  const over = page.getByRole("region", { name: "Bar over a dark tab" });
  const bar = getComputedStyle(over.getByText("Bar").element());
  expect(bar.paddingInlineStart).toBe(LIGHT_HIGH);
  expect(bar.textDecorationLine).toBe(NOT_DARK);
  // The regular variants that the bar adds for this case read the tab.
  expect(bar.borderBottomWidth).toBe(DARK);
});

test("a bare layer with ak-outset takes the color of the outer layer", () => {
  for (const label of [
    "Outset bar under a dark tab",
    "Outset bar under a light tab",
  ]) {
    const surface = page.getByRole("region", { name: label });
    const surfaceColor = getComputedStyle(surface.element()).backgroundColor;
    expect(
      getComputedStyle(surface.getByText("Bar").element()).backgroundColor,
    ).toBe(surfaceColor);
  }
});

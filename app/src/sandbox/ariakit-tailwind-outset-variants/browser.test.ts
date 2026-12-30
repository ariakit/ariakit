import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";

const LIGHT = "3px";
const DARK = "2px";
const LIGHT_HIGH = "16px";
const LIGHT_LOW = "12px";
const DARK_LOW = "8px";
const DARK_HIGH = "4px";
const NOT_DARK = "underline";
const DARK_LINE = "none";

interface ReadColorParams {
  region?: string;
  text: string;
  property?: "background-color" | "border-top-color" | "color";
  pseudo?: "::before" | "::after";
}

/**
 * Reads a computed color with its channels rounded, because two paths to the
 * same color can differ in the last digits.
 */
function readColor({
  region,
  text,
  property = "background-color",
  pseudo,
}: ReadColorParams) {
  const scope = region ? page.getByRole("region", { name: region }) : page;
  const element = scope.getByText(text, { exact: true }).element();
  return roundColor(
    getComputedStyle(element, pseudo).getPropertyValue(property),
  );
}

function roundColor(color: string) {
  return color.replace(/\d+\.\d+(e-\d+)?/g, (channel) =>
    String(Math.round(Number(channel) * 1000) / 1000),
  );
}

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

// https://github.com/ariakit/ariakit/issues/8926
test.each([
  "Outset bar in an outset frame",
  "Outset bar in an important outset frame",
])(
  "ak-outset in an ak-outset layer reads the surface around both: %s",
  (region) => {
    expect(readColor({ region, text: "Outset bar" })).toBe(
      readColor({ region, text: "Surface bar" }),
    );
    expect(readColor({ region, text: "Outset note", property: "color" })).toBe(
      readColor({ region, text: "Surface note", property: "color" }),
    );
  },
);

// https://github.com/ariakit/ariakit/issues/8926
test("ak-outset reads the nearest layer where the parent isn't a layer", () => {
  const region = "Outset elements in a wrapper";
  expect(readColor({ region, text: "Wrapped bar" })).toBe(
    readColor({ region, text: "Tab bar" }),
  );
});

// ak-outset changes the parent color that ak-layer reads, so it must work
// wherever each one comes from.
// https://github.com/ariakit/ariakit/issues/8926
test.each([
  "Applied layer bar",
  "Applied outset bar",
  "Important layer bar",
  "Responsive layer bar",
  "Important layer bar with an applied outset",
  "Important applied layer bar",
])("ak-outset reads the outer layer in the cascade: %s", (text) => {
  const region = "Outset bars in the cascade";
  expect(readColor({ region, text })).toBe(
    readColor({ region, text: "Surface bar" }),
  );
});

// https://github.com/ariakit/ariakit/issues/8926
test("ak-outset reads the outer layer on pseudo-elements", () => {
  const region = "Outset pseudo-elements";
  const text = "Pseudo tab";
  expect(
    readColor({ region, text, property: "color", pseudo: "::before" }),
  ).toBe(readColor({ region, text: "Surface note", property: "color" }));
  expect(readColor({ region, text, pseudo: "::after" })).toBe(
    readColor({ region, text: "Surface bar" }),
  );
});

// An ak-outset element without ak-layer doesn't start a layer, so the parent
// color that it inherits must reach the elements inside it.
// https://github.com/ariakit/ariakit/issues/8926
test("ak-outset text keeps the parent layer color for its descendants", () => {
  const region = "Outset elements in a wrapper";
  const surface = page.getByRole("region", { name: region }).element();
  expect(
    readColor({ region, text: "Badge", property: "border-top-color" }),
  ).toBe(roundColor(getComputedStyle(surface).backgroundColor));
});

// A body layer paints the canvas, so there is no other surface around it.
// https://github.com/ariakit/ariakit/issues/8926
test("ak-outset on a child of a body layer reads the body", () => {
  const { body } = document;
  const { className } = body;
  body.classList.add("ak-layer", "ak-layer-l-20");
  const bars = [
    ["Body bar", "ak-layer ak-layer-contrast"],
    [
      "Outset body bar",
      "ak-layer ak-layer-contrast ak-outset ak-outset-dark:border-b-[2px] ak-outset-dark-high:ps-1",
    ],
  ].map(([text = "", className = ""]) => {
    const bar = document.createElement("div");
    bar.className = className;
    bar.textContent = text;
    body.append(bar);
    return bar;
  });
  onTestFinished(() => {
    body.className = className;
    for (const bar of bars) {
      bar.remove();
    }
  });
  expect(readColor({ text: "Outset body bar" })).toBe(
    readColor({ text: "Body bar" }),
  );
  const outsetBar = getComputedStyle(
    page.getByText("Outset body bar", { exact: true }).element(),
  );
  expect(outsetBar.borderBottomWidth).toBe(DARK);
  expect(outsetBar.paddingInlineStart).toBe(DARK_HIGH);
});

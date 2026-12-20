import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

async function getRadius(frame: Locator) {
  await expect.element(frame).toBeVisible();
  return getComputedStyle(frame.element()).borderStartStartRadius;
}

function getList(example: Locator) {
  return getRadius(example.getByCss("[data-list]"));
}

function getItem(example: Locator, name = "lg") {
  return getRadius(example.getByCss(`[data-item="${name}"]`));
}

test("adds the padding and the border to the declared radius", async () => {
  const example = page.getByRole("region", { name: "Inner radius" });
  // lg is 8px, the padding 4px, and the border 1px.
  expect(await getList(example)).toBe("13px");
  expect(await getItem(example)).toBe("8px");
  const variable = page.getByRole("region", { name: "Variable radius" });
  expect(await getList(variable)).toBe("10px");
  expect(await getItem(variable)).toBe("6px");
});

test("lets a larger item keep its own radius at a large padding", async () => {
  const example = page.getByRole("region", { name: "Large padding" });
  expect(await getList(example)).toBe("40px");
  expect(await getItem(example)).toBe("8px");
  // The item is farther from the list edge than half the list radius, so it
  // moves to its own xl radius.
  expect(await getItem(example, "xl")).toBe("12px");
});

test("leaves out a ring, which takes no room", async () => {
  const example = page.getByRole("region", { name: "Ring" });
  expect(await getList(example)).toBe("12px");
  expect(await getItem(example)).toBe("8px");
});

test("forces the sum with ak-frame-force", async () => {
  const example = page.getByRole("region", { name: "Forced in a card" });
  // Without the sum, the forced radius would be 8px.
  expect(await getList(example)).toBe("13px");
  expect(await getItem(example)).toBe("8px");
});

// https://github.com/ariakit/ariakit/pull/8784
test("keeps the sum at any margin of a frame without a parent frame", async () => {
  for (const label of ["Margin", "Negative margin"]) {
    const example = page.getByRole("region", { name: label });
    expect(await getList(example)).toBe("13px");
    expect(await getItem(example)).toBe("8px");
  }
});

test("keeps the corners square in a square theme", async () => {
  const example = page.getByRole("region", { name: "Square theme" });
  // The padding and the border alone would round the list to 5px.
  expect(await getList(example)).toBe("0px");
  expect(await getItem(example)).toBe("0px");
});

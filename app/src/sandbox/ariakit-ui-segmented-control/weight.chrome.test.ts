import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Raised, flat, and icon radio segments, and segmented tabs from children and
// from the tabs prop.
const groups = [
  { name: "Raised", role: "radiogroup", item: "radio" },
  { name: "Flat", role: "radiogroup", item: "radio" },
  { name: "Icons with labels", role: "radiogroup", item: "radio" },
  { name: "Project", role: "tablist", item: "tab" },
  { name: "Period", role: "tablist", item: "tab" },
] as const;

// The weight of the first text in each segment, which comes from its label. A
// radio input covers its segment, so the segment is the label around it.
function getWeights(items: Locator) {
  return items.elements().map((node) => {
    const segment = node.closest("label") ?? node;
    const walker = document.createTreeWalker(segment, NodeFilter.SHOW_TEXT);
    let text = walker.nextNode();
    while (text && !text.textContent?.trim()) {
      text = walker.nextNode();
    }
    const element = text?.parentElement ?? segment;
    return Number(getComputedStyle(element).fontWeight);
  });
}

function getWidths(items: Locator) {
  return items.elements().map((node) => node.getBoundingClientRect().width);
}

async function expectSelected(segment: Locator, item: "radio" | "tab") {
  if (item === "radio") {
    await expect.element(segment).toBeChecked();
    return;
  }
  await expect.element(segment).toHaveAttribute("aria-selected", "true");
}

for (const { name, role, item } of groups) {
  test(`gives only the selected segment the heavier weight in ${name}`, async () => {
    const group = page.getByRole(role, { name });
    const enabled = group.getByRole(item, { disabled: false });
    const unselected =
      item === "radio"
        ? group.getByRole("radio", { checked: false })
        : group.getByRole("tab", { selected: false });
    for (const segment of enabled.all()) {
      await segment.click();
      await expectSelected(segment, item);
      const [selected] = getWeights(segment);
      const others = getWeights(unselected);
      expect(others.length).toBeGreaterThan(0);
      for (const weight of others) {
        expect(selected).toBeGreaterThan(weight);
      }
    }
  });

  test(`keeps the width of each segment when the selection moves in ${name}`, async () => {
    const group = page.getByRole(role, { name });
    const items = group.getByRole(item);
    const widths = getWidths(items);
    const enabled = group.getByRole(item, { disabled: false });
    for (const segment of enabled.all()) {
      await segment.click();
      await expectSelected(segment, item);
      // The press scales the segment down for a moment, so the widths are
      // polled.
      await expect.poll(() => getWidths(items)).toEqual(widths);
    }
  });
}

// The segments of this group have a weight class, which applies to every
// segment in the default contrast.
test("keeps the weight class on every segment in Medium", async () => {
  const group = page.getByRole("radiogroup", { name: "Medium" });
  const items = group.getByRole("radio");
  const widths = getWidths(items);
  for (const segment of items.all()) {
    await segment.click();
    await expect.element(segment).toBeChecked();
    const weights = getWeights(items);
    expect(new Set(weights)).toEqual(new Set([500]));
    // The press scales the segment down for a moment, so the widths are polled.
    await expect.poll(() => getWidths(items)).toEqual(widths);
  }
});

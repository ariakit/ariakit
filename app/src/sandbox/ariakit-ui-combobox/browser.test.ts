import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("scrolls the search results while the field stays in place", async () => {
  const article = page.getByRole("article", { name: "Scrollable search" });
  const input = article.getByRole("combobox", {
    name: "Search shipping countries",
  });
  const list = article.getByRole("listbox", { name: "Shipping country" });
  await list.hover();
  const inputBox = input.element().getBoundingClientRect();
  await commands.wheel(0, 400);
  await expect.poll(() => list.element().scrollTop).toBeGreaterThan(0);
  await expect.element(input).toBeVisible();
  const scrolledInputBox = input.element().getBoundingClientRect();
  expect(scrolledInputBox.y).toBeCloseTo(inputBox.y);
  await input.fill("Norway");
  await expect.element(list.getByRole("option")).toHaveLength(1);
  await expect
    .element(list.getByRole("option", { name: "Norway" }))
    .toBeVisible();
});

/** Where the content of an element starts and ends, inside its padding. */
function getContentEdges(element: Element) {
  const { left, right } = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const start = [style.borderLeftWidth, style.paddingLeft];
  const end = [style.borderRightWidth, style.paddingRight];
  const sum = (values: string[]) =>
    values.reduce((total, value) => total + Number.parseFloat(value), 0);
  return { start: left + sum(start), end: right - sum(end) };
}

test.for([
  { kind: "field", name: "Billing country", option: "Spain", fits: true },
  // The longest option is wider than this button, so only the start lines up.
  { kind: "button", name: "Review status", option: "Draft", fits: false },
])("lines up the options with a $kind", async ({ name, option, fits }) => {
  const select = page.getByRole("combobox", { name });
  await select.click();
  const item = page.getByRole("option", { name: option });
  await expect.element(item).toBeVisible();
  const expected = getContentEdges(select.element());
  const getEdges = () => getContentEdges(item.element());
  // The popup grows to its full size while it opens.
  await expect.poll(() => getEdges().start).toBeCloseTo(expected.start, 0);
  if (!fits) return;
  await expect.poll(() => getEdges().end).toBeCloseTo(expected.end, 0);
});

test("keeps the surface of an open select while the pointer is on an option", async () => {
  const select = page.getByRole("combobox", { name: "Billing country" });
  const getSurface = () => getComputedStyle(select.element()).backgroundColor;
  const closed = getSurface();
  await select.click();
  await page.getByRole("option", { name: "Spain" }).hover();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await expect.poll(getSurface).not.toBe(closed);
  await page.getByRole("option", { name: "Spain" }).click();
  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  // The pointer is no longer on the select.
  await expect.poll(getSurface).toBe(closed);
});

// A group covers the padding of the popup when it's the first part that people
// see. The popup can have a 1px border.
test("keeps a group at the top of the popup after a sizer", async () => {
  await page.getByRole("combobox", { name: "Topics" }).click();
  const group = page.getByRole("group", { name: "Crafts" });
  const popup = page.getByRole("listbox", { name: "Topics" });
  await expect.element(group).toBeVisible();
  // The popup grows to its full size while it opens.
  await expect.poll(() => getBox(group).y - getBox(popup).y).toBeLessThan(1.5);
  expect(getBox(group).y).toBeGreaterThanOrEqual(getBox(popup).y);
});

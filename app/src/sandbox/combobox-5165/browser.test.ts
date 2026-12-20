import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("popover scroll position is preserved when items change during infinite scroll", async () => {
  const popover = page.getByRole("listbox");
  await expect.element(popover).toBeVisible();
  await expect.element(popover).not.toHaveAttribute("data-placing");

  const combobox = page.getByRole("combobox");
  combobox.element().focus();

  // Wheel scrolling triggers the fixture's next page of items.
  await popover.wheel({ delta: { y: 10000 } });

  await expect
    .poll(() => popover.getByRole("option").length)
    .toBeGreaterThan(20);

  // Item updates must not let `scrollIntoView` reset the popover to the top.
  const scrollTop = popover.element().scrollTop;
  expect(scrollTop).toBeGreaterThan(50);
});

test("popover scroll position is preserved on non-wheel scroll", async () => {
  const popover = page.getByRole("listbox");
  await expect.element(popover).toBeVisible();
  await expect.element(popover).not.toHaveAttribute("data-placing");

  const combobox = page.getByRole("combobox");
  combobox.element().focus();

  // Scroll programmatically without a wheel event to simulate scrollbar drag or
  // other non-wheel scroll paths
  const element = popover.element();
  element.scrollTop = element.scrollHeight - element.clientHeight - 50;

  await expect
    .poll(() => popover.getByRole("option").length)
    .toBeGreaterThan(20);

  // Item updates must not let `scrollIntoView` reset the popover to the top.
  const scrollTop = popover.element().scrollTop;
  expect(scrollTop).toBeGreaterThan(50);
});

import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("popover scroll position is preserved when items change during infinite scroll", async () => {
  const popover = page.getByRole("listbox");
  await expect.element(popover).toBeVisible();
  await expect.element(popover).not.toHaveAttribute("data-placing");

  const combobox = page.getByRole("combobox", { name: "Items", exact: true });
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

  const combobox = page.getByRole("combobox", { name: "Items", exact: true });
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

test("popover scroll position is preserved when the user scrolls as the popover opens", async () => {
  const combobox = page.getByRole("combobox", { name: "Items", exact: true });
  const popover = page.getByRole("listbox");
  await expect.element(popover).toBeVisible();
  const element = popover.element();

  combobox.element().focus();
  await userEvent.keyboard("{Escape}");
  await expect.element(popover).not.toBeInTheDocument();

  // The combobox ignores its own scroll events only until the next frame, so
  // the scroll must come in the frame that opens the popover. A test command
  // can take longer than a frame, so an observer scrolls instead.
  const observer = new MutationObserver(() => {
    if (!element.clientHeight) return;
    if (element.hasAttribute("data-placing")) return;
    observer.disconnect();
    element.scrollTop = element.scrollHeight - element.clientHeight - 50;
  });
  observer.observe(element, { attributeFilter: ["data-placing"] });
  onTestFinished(() => observer.disconnect());

  await combobox.click();

  await expect
    .poll(() => popover.getByRole("option").length)
    .toBeGreaterThan(20);
  // The combobox reads the new items in an effect, which can run after the
  // options are in the DOM.
  await flushFrames();

  // Item updates must not let `scrollIntoView` reset the popover to the top.
  const scrollTop = popover.element().scrollTop;
  expect(scrollTop).toBeGreaterThan(50);
});

test("active item stays in view when the popover opens at that item and the order changes", async () => {
  const combobox = page.getByRole("combobox", { name: "Sortable items" });
  const option = page.getByRole("option", { name: "Option T0" });

  combobox.element().focus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(option).toHaveAttribute("data-active-item");
  await expect.element(option).toBeInViewport({ ratio: 0.9 });
  // No state shows that the browser sent the scroll event of the open. It comes
  // with the next frame.
  await flushFrames();

  await page.getByRole("button", { name: "Reverse order" }).click();
  await expect
    .element(page.getByRole("option").first())
    .toHaveTextContent("Option T0");
  await expect.element(option).toBeInViewport({ ratio: 0.9 });
});

test("active item stays in view when the app moves to a loaded item and the order changes", async () => {
  const combobox = page.getByRole("combobox", { name: "Sortable items" });
  const option = page.getByRole("option", { name: "Option N1" });

  await combobox.click();
  await page.getByRole("button", { name: "Load more items" }).click();
  await expect.element(option).toHaveAttribute("data-active-item");
  await expect.element(option).toBeInViewport({ ratio: 0.9 });
  // No state shows that the browser sent the scroll event of the move. It comes
  // with the next frame.
  await flushFrames();

  await page.getByRole("button", { name: "Reverse order" }).click();
  await expect
    .element(page.getByRole("option").first())
    .toHaveTextContent("Option N1");
  await expect.element(option).toBeInViewport({ ratio: 0.9 });
});

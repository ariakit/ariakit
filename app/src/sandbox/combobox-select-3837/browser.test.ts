import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/3837
//
// On some Android devices, the keyboard's autocomplete bar repeatedly changes
// the visual viewport height while typing. That changes the available space
// Floating UI computes for the popover (the `--popover-available-height`
// variable), which drives the popover max-height and, in a virtualized list,
// the set of rendered items. With `autoSelect`, every rendered-items change
// re-ran the auto-select logic and called `store.move()` on the already-active
// item. Because `move()` always bumps the internal `moves` counter, Composite
// re-focused the item via `focusIntoView`, bouncing DOM focus off the input and
// back. This focus churn dropped characters while typing.
//
// We simulate the viewport change deterministically by shrinking the popover
// through the same `--popover-available-height` variable, then assert that
// focus never leaves the combobox input.
test("resizing the popover does not bounce focus while auto-selecting", async () => {
  const selectButton = page.getByRole("combobox", { name: "Country" });
  const input = page.getByRole("combobox", { name: "Search countries" });
  const popover = page.getByCss(".popover");

  await selectButton.click();
  await expect.element(input).toHaveFocus();

  await userEvent.keyboard("a");
  // The first matching item is auto-selected as the user types.
  await expect
    .element(page.getByRole("option").first())
    .toHaveAttribute("data-active-item");

  // The list is virtualized, so only a few of the matches are rendered.
  const renderedBefore = page.getByRole("option").length;
  expect(renderedBefore).toBeGreaterThan(2);
  expect(renderedBefore).toBeLessThan(50);

  // The virtualizer's ResizeObserver ignores its very first callback, so flush
  // a couple of frames to make sure that first callback has already fired.
  // Otherwise a fast run could have our resize below swallowed as the ignored
  // one, and the bug would not reproduce.
  await flushFrames(2);

  // From now on, count any focus event that lands on an option element.
  let optionFocusCount = 0;
  const countFocus = (event: FocusEvent) => {
    const { target } = event;
    if (target instanceof Element && target.getAttribute("role") === "option") {
      optionFocusCount++;
    }
  };
  document.addEventListener("focusin", countFocus, true);
  onTestFinished(() =>
    document.removeEventListener("focusin", countFocus, true),
  );

  const heightBefore = popover.element().clientHeight;

  // Shrink the popover the same way Floating UI does when the available
  // viewport space changes (it writes `--popover-available-height` on the
  // wrapper; the popover consumes it through `max-height`). Setting it on the
  // popover itself produces the same layout result.
  popover.element().style.setProperty("--popover-available-height", "120px");

  // Wait until the popover and its virtualized window have actually shrunk.
  await expect
    .poll(() => popover.element().clientHeight)
    .toBeLessThan(heightBefore);
  await expect
    .poll(() => page.getByRole("option").length)
    .toBeLessThan(renderedBefore);
  // Focus staying on the input is an absence of side effects, so cross the
  // remaining focus checkpoint before asserting that nothing moved.
  await flushFrames(5);

  // The auto-selected item is still active, but focus must have stayed on the
  // input the whole time — the resize must not move focus to the option.
  await expect.element(input).toHaveFocus();
  await expect
    .element(page.getByRole("option").first())
    .toHaveAttribute("data-active-item");
  expect(optionFocusCount).toBe(0);
});

import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("navigates a non-looping composite", async () => {
  const apple = page.getByRole("button", { name: "Apple" });
  const grape = page.getByRole("button", { name: "Grape" });
  const orange = page.getByRole("button", { name: "Orange" });
  await expect.element(apple).not.toHaveFocus();
  await expect.element(apple).toHaveAttribute("data-active-item");

  await userEvent.tab();
  await expect.element(apple).toHaveFocus();
  await expect.element(apple).toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(grape).toHaveFocus();
  await expect.element(grape).toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(orange).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(grape).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(orange).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(grape).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(orange).toHaveFocus();
  await expect.element(orange).toHaveAttribute("data-active-item");
});

// https://github.com/ariakit/ariakit/issues/4083
test("moves focus-visible state to the next item", async () => {
  await userEvent.tab();
  const apple = page.getByRole("button", { name: "Apple" });
  const grape = page.getByRole("button", { name: "Grape" });
  await expect.element(apple).toHaveAttribute("data-focus-visible", "true");
  await expect.element(apple).toHaveAttribute("data-active-item", "true");

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(apple).not.toHaveAttribute("data-focus-visible");
  await expect.element(apple).not.toHaveAttribute("data-active-item");
  await expect.element(grape).toHaveAttribute("data-focus-visible", "true");
  await expect.element(grape).toHaveAttribute("data-active-item", "true");
});

test("navigates a grid without focus shifting", async () => {
  await page.getByRole("gridcell", { name: "0A1" }).click();
  for (const [key, name] of [
    ["ArrowDown", "0B1"],
    ["ArrowRight", "0B2"],
    ["ArrowDown", "0C2"],
    ["ArrowRight", "0C3"],
    ["ArrowUp", "0A3"],
    ["ArrowDown", "0C3"],
  ] as const) {
    await userEvent.keyboard(`{${key}}`);
    await expect.element(page.getByRole("gridcell", { name })).toHaveFocus();
  }
});

test("navigates a grid with focus shifting", async () => {
  await page.getByRole("gridcell", { name: "1A1" }).click();
  for (const [key, name] of [
    ["ArrowDown", "1B1"],
    ["ArrowRight", "1B2"],
    ["ArrowDown", "1C2"],
    ["ArrowRight", "1C3"],
    ["ArrowUp", "1B2"],
    ["ArrowUp", "1A2"],
    ["ArrowRight", "1A3"],
    ["ArrowDown", "1B2"],
    ["ArrowDown", "1C2"],
  ] as const) {
    await userEvent.keyboard(`{${key}}`);
    await expect.element(page.getByRole("gridcell", { name })).toHaveFocus();
  }
});

// https://github.com/ariakit/ariakit/issues/7099
test("moves focus-visible with an Alt-modified navigation key", async () => {
  const apple = page.getByRole("button", { name: "Apple" });
  const grape = page.getByRole("button", { name: "Grape" });

  await apple.click();
  await expect.element(apple).toHaveFocus();
  await expect.element(apple).not.toHaveAttribute("data-focus-visible");

  await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
  await expect.element(grape).toHaveFocus();
  await expect.element(grape).toHaveAttribute("data-focus-visible", "true");
});

// https://github.com/ariakit/ariakit/issues/7099
// Orange is the last item of the non-looping composite, so the key moves
// nothing and no focus event fires. Only the item's own keydown handling can
// apply the attribute here. The test above moves focus instead, which discards
// that handling when the item blurs before its callback runs.
test("shows focus-visible on the item when an Alt-modified navigation key doesn't move focus", async () => {
  const orange = page.getByRole("button", { name: "Orange" });

  await orange.click();
  await expect.element(orange).toHaveFocus();
  await expect.element(orange).not.toHaveAttribute("data-focus-visible");

  await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
  await expect.element(orange).toHaveFocus();
  await expect.element(orange).toHaveAttribute("data-focus-visible", "true");
});

// https://github.com/ariakit/ariakit/issues/7099
test("moves focus-visible with Ctrl+Home on a grid", async () => {
  const cell = page.getByRole("gridcell", { name: "0B2" });
  const firstCell = page.getByRole("gridcell", { name: "0A1" });

  await cell.click();
  await expect.element(cell).toHaveFocus();
  await expect.element(cell).not.toHaveAttribute("data-focus-visible");

  await userEvent.keyboard("{Control>}{Home}{/Control}");
  await expect.element(firstCell).toHaveFocus();
  await expect.element(firstCell).toHaveAttribute("data-focus-visible", "true");
});

// https://github.com/ariakit/ariakit/issues/7099
// The counterpart of the tests above. A modified key that Ariakit doesn't use
// to move focus is typing or a shortcut, so it must keep pointer modality.
test("keeps pointer modality on a modified non-navigation key", async () => {
  const orange = page.getByRole("button", { name: "Orange" });
  const grape = page.getByRole("button", { name: "Grape" });

  await orange.click();
  await expect.element(orange).toHaveFocus();

  await userEvent.keyboard("{Control>}c{/Control}");
  await expect.element(orange).toHaveFocus();
  await expect.element(orange).not.toHaveAttribute("data-focus-visible");

  // The shortcut must leave the global modality alone too, which is only
  // observable on the next element to receive focus.
  grape.element().focus();
  await expect.element(grape).toHaveFocus();
  // focus() only flushes microtasks, so cross the frame the queued
  // focus-visible callback would use before asserting it never arrives.
  await flushFrames();
  await expect.element(grape).not.toHaveAttribute("data-focus-visible");
});

test("updates focus order through the deprecated prop", async () => {
  await page
    .getByRole("checkbox", { name: "Include composite element in focus order" })
    .click();
  await expect
    .element(
      page.getByRole("checkbox", {
        name: "Include composite element in focus order",
      }),
    )
    .toBeChecked();

  page.getByRole("button", { name: "Legacy two" }).element().focus();
  await userEvent.keyboard("{ArrowRight}");

  await expect
    .element(page.getByRole("toolbar", { name: "Legacy focus order" }))
    .toHaveFocus();
});

test("doesn't make the items of a nested composite part of the row", async () => {
  const cell = page.getByRole("gridcell", { name: "Yesterday" });
  await expect.element(cell).toHaveAttribute("aria-setsize", "2");
  await expect.element(cell).toHaveAttribute("aria-posinset", "2");

  for (const name of ["Share", "Export"]) {
    const item = page.getByRole("button", { name });
    await expect.element(item).not.toHaveAttribute("aria-setsize");
    await expect.element(item).not.toHaveAttribute("aria-posinset");
  }
});

test("navigates a grid whose rows and cells use connected stores", async () => {
  for (const position of [1, 2, 3, 4]) {
    const seat = page.getByRole("gridcell", { name: `Seat ${position}` });
    await expect.element(seat).toHaveAttribute("aria-setsize", "4");
    await expect
      .element(seat)
      .toHaveAttribute("aria-posinset", String(position));
  }
  await page.getByRole("gridcell", { name: "Seat 2" }).click();
  for (const [key, name] of [
    ["ArrowDown", "Seat 4"],
    ["ArrowLeft", "Seat 3"],
    ["ArrowUp", "Seat 1"],
  ] as const) {
    await userEvent.keyboard(`{${key}}`);
    await expect.element(page.getByRole("gridcell", { name })).toHaveFocus();
  }

  // The new cells change the position of the cells after them in each row.
  await page.getByRole("button", { name: "Add seats" }).click();
  for (const [name, position] of [
    ["Extra seat", "1"],
    ["Seat 1", "2"],
    ["Seat 2", "3"],
    ["Another seat", "4"],
    ["Seat 3", "5"],
    ["Seat 4", "6"],
  ] as const) {
    const seat = page.getByRole("gridcell", { name });
    await expect.element(seat).toHaveAttribute("aria-setsize", "6");
    await expect.element(seat).toHaveAttribute("aria-posinset", position);
  }
});

test("keeps a single active item when a move skips to another one", async () => {
  const coupon = page.getByRole("button", { name: "Coupon" });
  const payment = page.getByRole("button", { name: "Payment" });
  await expect.element(coupon).toHaveAttribute("tabindex", "-1");

  // Focusing the item would render it again for its focus styles, so move
  // without focus.
  await page.getByRole("button", { name: "Next step" }).click();

  await expect.element(payment).toHaveAttribute("data-active-item");
  await expect.element(payment).not.toHaveAttribute("tabindex", "-1");
  await expect.element(coupon).not.toHaveAttribute("data-active-item");
  await expect.element(coupon).toHaveAttribute("tabindex", "-1");
});

test("keeps a single tab stop when the active item is replaced", async () => {
  const draft = page.getByRole("button", { name: /^Draft/ });
  const review = page.getByRole("button", { name: /^Review/ });
  const publish = page.getByRole("button", { name: /^Publish/ });
  // The other items render before the new active item registers, so the active
  // item must be the last one.
  await publish.click();
  await expect.element(publish).toHaveAttribute("data-active-item");
  await expect.element(draft).toHaveAttribute("tabindex", "-1");

  await page.getByRole("button", { name: "Refresh tasks" }).click();

  await expect.element(publish).toHaveTextContent("Publish (updated)");
  await expect.element(publish).toHaveAttribute("data-active-item");
  await expect.element(publish).not.toHaveAttribute("tabindex", "-1");
  await expect.element(draft).toHaveAttribute("tabindex", "-1");
  await expect.element(review).toHaveAttribute("tabindex", "-1");
});

// Composite items are focused with `preventScroll`, so the item is only
// revealed because the composite scrolls it into view afterwards. Without that,
// keyboard navigation would silently move focus off screen.
test("scrolls the page to reveal the item reached with the keyboard", async () => {
  const near = page.getByRole("button", { name: "Near fruit" });
  const distant = page.getByRole("button", { name: "Distant fruit" });
  near.element().focus();
  await expect.element(near).toHaveFocus();
  await expect.element(distant).not.toBeInViewport();
  const scrollY = window.scrollY;

  await userEvent.keyboard("{ArrowDown}");

  await expect.element(distant).toHaveAttribute("data-active-item");
  await expect.element(distant).toHaveFocus();
  await expect.element(distant).toBeInViewport();
  // Pin the movement to the document scroller so a scrollable wrapper added to
  // the fixture later cannot silently satisfy the viewport check instead.
  await expect.poll(() => window.scrollY).toBeGreaterThan(scrollY);
});

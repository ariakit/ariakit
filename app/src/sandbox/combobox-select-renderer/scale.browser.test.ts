import { beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { addStyle, flushFrames } from "#app/test-utils/browser.ts";
import { hideShelves } from "./renderer.test-helper.ts";

beforeEach(hideShelves);

for (const label of ["Scaled country", "Scaled grouped country"]) {
  // https://github.com/ariakit/ariakit/issues/7777
  test(`keeps a far move in view in the ${label} popup`, async () => {
    const list = page.getByRole("listbox", { name: label });
    const uganda = list.getByRole("option", { name: "Uganda" });
    await page.getByRole("combobox", { name: label }).click();
    await expect.element(list).not.toHaveAttribute("data-placing");
    await userEvent.keyboard("u");
    await expect.element(uganda).toHaveAttribute("data-active-item");
    // The initial scroll shows an estimated offset. The next frames render and
    // measure the items, which can move the active item.
    await flushFrames();
    await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
  });

  // https://github.com/ariakit/ariakit/issues/7777
  test(`does not overlap measured items in the ${label} popup`, async () => {
    const list = page.getByRole("listbox", { name: label });
    await page.getByRole("combobox", { name: label }).click();
    await expect.element(list).not.toHaveAttribute("data-placing");
    const argentina = list.getByRole("option", { name: "Argentina" });
    const australia = list.getByRole("option", { name: "Australia" });
    await expect.element(argentina).toBeInViewport({ ratio: 0.9 });
    await expect.element(australia).toBeInViewport({ ratio: 0.9 });
    // The estimated offsets can leave gaps before measurement replaces them.
    // Cross that update before checking that rows do not overlap.
    await flushFrames();
    await expect
      .poll(() => {
        const first = argentina.element().getBoundingClientRect();
        const second = australia.element().getBoundingClientRect();
        return second.y - first.y - first.height;
      })
      .toBeGreaterThanOrEqual(-0.05);
  });
}

// https://github.com/ariakit/ariakit/issues/7777
test("renders the visible window after scrolling a scaled horizontal list", async () => {
  addStyle(`.clipped-popover {
      max-width: 219.6px;
      transform: scale(0.9);
      transform-origin: top left;
    }`);
  await page.getByRole("combobox", { name: "Clipped fruit" }).click();
  const list = page.getByRole("listbox", { name: "Clipped fruit" });
  await expect.element(list).not.toHaveAttribute("data-placing");
  // Fixed item sizes keep the scroll range stable during this scrollbar move.
  // No keyboard move keeps the destination item mounted.
  list.element().scrollLeft = 3000;
  await expect
    .element(page.getByRole("option", { name: "Fruit 33" }))
    .toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7777
test("measures content-box items with fractional padding in a scaled popup", async () => {
  addStyle(`.scaled-country-popover,
      .scaled-country-popover [role="option"] {
        box-sizing: content-box;
        padding-block: 3.5px;
        border-block-width: 1.5px;
      }`);
  await page.getByRole("combobox", { name: "Scaled country" }).click();
  const list = page.getByRole("listbox", { name: "Scaled country" });
  await expect.element(list).not.toHaveAttribute("data-placing");
  // Initial estimated offsets precede the measured border-box sizes.
  await flushFrames();
  await expect
    .poll(() => {
      const first = list
        .getByRole("option", { name: "Argentina" })
        .element()
        .getBoundingClientRect();
      const second = list
        .getByRole("option", { name: "Australia" })
        .element()
        .getBoundingClientRect();
      return second.y - first.y - first.height;
    })
    .toBeCloseTo(0, 1);
  await userEvent.keyboard("u");
  const uganda = list.getByRole("option", { name: "Uganda" });
  await expect.element(uganda).toHaveAttribute("data-active-item");
  // The scroll renders a new window before measuring its item sizes.
  await flushFrames();
  await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
});

describe("Scaled grid", () => {
  beforeEach(() => {
    addStyle(`.measured-grid-scroller {
        width: 299.6px;
        height: 199.6px;
        transform: scale(0.85, 1.15);
        transform-origin: top left;
      }`);
  });

  // https://github.com/ariakit/ariakit/issues/7777
  test("keeps a far grid move in view with different scales on each axis", async () => {
    await page.getByRole("gridcell", { name: "1, 1" }).click();
    await userEvent.keyboard("{Control>}{End}{/Control}");
    const last = page.getByRole("gridcell", { name: "48, 48" });
    await expect.element(last).toHaveFocus();
    // Each axis measures the items rendered after the initial scroll.
    await flushFrames();
    await expect.element(last).toBeInViewport({ ratio: 0.9 });
  });

  // https://github.com/ariakit/ariakit/issues/7777
  test("lays out adjacent measured cells without scaled gaps or overlaps", async () => {
    const first = page.getByRole("gridcell", { name: "1, 1" });
    first.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    await expect.element(first).toBeInViewport({ ratio: 0.9 });
    // Wait for measurement to replace the initial estimates on both axes.
    await flushFrames();
    await expect
      .poll(() => {
        const origin = first.element().getBoundingClientRect();
        const column = page
          .getByRole("gridcell", { name: "1, 2" })
          .element()
          .getBoundingClientRect();
        const row = page
          .getByRole("gridcell", { name: "2, 1" })
          .element()
          .getBoundingClientRect();
        return Math.max(
          Math.abs(column.x - origin.x - origin.width),
          Math.abs(row.y - origin.y - origin.height),
        );
      })
      .toBeLessThan(0.05);
  });
});

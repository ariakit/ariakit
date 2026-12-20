import { assert, beforeEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { addStyle, flushFrames } from "#app/test-utils/browser.ts";

beforeEach(() => {
  // Variable-width digits in the counter can move the anchor and trigger
  // another position update each time the counter changes.
  addStyle("output { width: 4ch }");
});

// The autoUpdate observers reposition the popup after open and resize. No state
// marks the last update, so wait for the count to hold across frames.
async function readSettledCount() {
  const updates = page.getByRole("status", { name: "Position updates" });
  const count = () => Number(updates.element().textContent);
  await expect.poll(count).toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const current = count();
      await flushFrames();
      return count() - current;
    })
    .toBe(0);
  return count();
}

async function expectOverflowPadding(padding: number) {
  const popover = page.getByRole("listbox");
  await expect.element(popover).toBeVisible();
  await expect
    .element(popover)
    .toHaveStyle({ width: `${window.innerWidth - 2 * padding}px` });
  const wrapper = popover.element().parentElement;
  assert.isNotNull(wrapper);
  expect(
    getComputedStyle(wrapper).getPropertyValue("--popover-overflow-padding"),
  ).toBe(`${padding}px`);
}

// https://github.com/ariakit/ariakit/issues/5696
test("uses the greatest horizontal overflow padding for CSS sizing", async () => {
  await page.viewport(800, 600);
  await expectOverflowPadding(32);

  const combobox = page.getByRole("combobox", { name: "Favorite fruit" });
  await combobox.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await combobox.click();
  await expectOverflowPadding(32);
});

// https://github.com/ariakit/ariakit/issues/5696
test("does not reposition when inline padding values are unchanged", async () => {
  const popover = page.getByRole("listbox");
  await expect.element(popover).toBeVisible();
  const initial = await readSettledCount();

  await page.getByRole("button", { name: "Rerender" }).click();

  await expect.element(popover).toBeVisible();
  expect(await readSettledCount()).toBe(initial);
});

// https://github.com/ariakit/ariakit/issues/5696
test("repositions when an inline padding value changes", async () => {
  await page.viewport(800, 600);
  await expect.element(page.getByRole("listbox")).toBeVisible();
  const initial = await readSettledCount();

  await page.getByRole("button", { name: "Change padding" }).click();

  await expectOverflowPadding(40);
  expect(await readSettledCount()).toBeGreaterThan(initial);
});

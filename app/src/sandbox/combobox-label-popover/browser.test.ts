import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3649284696
test("names the input with the label rendered inside the popover", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await select.click();

  // The label reaches the input through `htmlFor` alone, so the browser's own
  // name computation is what proves the association.
  const input = page.getByRole("combobox", { name: "Search fruits" });
  await expect.element(input).toBeVisible();
  await expect.element(input).toHaveFocus();

  // The label inside the popover doesn't take over the names the select label
  // owns.
  await expect.element(select).toBeVisible();
  await expect
    .element(page.getByRole("listbox", { name: "Favorite fruit" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3649284696
test("focuses the input when clicking the label inside the popover", async () => {
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toBeVisible();

  // Clicking a label focuses its control in the browser. Were the label bound
  // to the select outside the popover, this would pull focus out of it.
  await page.getByText("Search fruits").click();

  await expect
    .element(page.getByRole("combobox", { name: "Search fruits" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toBeVisible();
});

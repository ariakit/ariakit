import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/5047
test("combobox keeps focus when selected item reappears after filtering", async () => {
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Search fruits" }))
    .toHaveFocus();
  // Type a query that filters out the selected item ("Apple"), then bring it
  // back by deleting a character. The selected item gets reappended to the DOM,
  // which should not steal focus from the combobox input. On iOS Safari,
  // element.focus() dismisses the keyboard.
  await userEvent.keyboard("appc");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toHaveFocus();
  await expect
    .element(page.getByRole("combobox", { name: "Search fruits" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("aria-selected", "true");
});

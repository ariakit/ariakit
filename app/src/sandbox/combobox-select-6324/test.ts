import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6324
test("keeps focus on the select while arrow keys move the active item", async () => {
  const select = page.getByRole("combobox", { name: "Fruit" });
  await select.click();
  await expect.element(select).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");

  await expect
    .element(page.getByRole("option", { name: "Banana" }))
    .toHaveAttribute("data-active-item");
  await expect.element(select).toHaveFocus();
});

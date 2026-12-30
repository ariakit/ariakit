import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6986
test("moves focus through the menu while its store is closed", async () => {
  const save = page.getByRole("menuitem", { name: "Save" });
  const close = page.getByRole("menuitem", { name: "Close" });

  await save.click();
  await expect.element(save).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");

  await expect.element(close).toHaveAttribute("data-active-item");
  await expect.element(close).toHaveFocus();
});

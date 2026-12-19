import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("combobox should not throw when input type=email", async () => {
  const combobox = page.getByRole("combobox", { name: "Email" });
  await combobox.click();

  await combobox.fill("e");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "email1@ariakit.com" }))
    .toHaveAttribute("data-active-item");
  await expect.element(combobox).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/3086
test("moves focus back to the email input when typing on an item", async () => {
  const combobox = page.getByRole("combobox", { name: "Real focus email" });
  await combobox.click();
  await combobox.fill("e");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("option", { name: "real-focus-email1@ariakit.com" }),
    )
    .toHaveFocus();

  await userEvent.keyboard("2");
  await expect.element(combobox).toHaveFocus();
  await expect.element(combobox).toHaveValue("e2");
});

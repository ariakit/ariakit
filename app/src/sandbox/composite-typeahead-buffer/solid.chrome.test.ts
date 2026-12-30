import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("typeahead cycles through enabled matches before child handlers run", async () => {
  const apple = page.getByRole("button", { name: "Apple" });
  const olive = page.getByRole("button", { name: "Green olive" });
  const onion = page.getByRole("button", { name: "Onion" });
  await apple.click();
  await userEvent.keyboard("o");
  await expect.element(olive).toHaveFocus();
  await userEvent.keyboard("o");
  await expect.element(onion).toHaveFocus();
  const input = page.getByRole("textbox", { name: "Other ingredient" });
  await input.click();
  await userEvent.keyboard("ox");
  await expect.element(input).toHaveValue("o");
  await page.getByRole("button", { name: "Disable typeahead" }).click();
  await apple.click();
  await userEvent.keyboard("o");
  await expect.element(apple).toHaveFocus();
});

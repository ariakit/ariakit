import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("not call the onFocus callback on every key pressed", async () => {
  await page.getByRole("combobox").click();
  await userEvent.keyboard("Applee");
  await expect
    .element(page.getByText(/^Number of onFocus calls: 1(?!\d)/))
    .toBeVisible();
  await userEvent.keyboard("e");
  await expect
    .element(page.getByText(/^Number of onFocus calls: 1(?!\d)/))
    .toBeVisible();
  await userEvent.keyboard("e");
  await expect
    .element(page.getByText(/^Number of onFocus calls: 1(?!\d)/))
    .toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(page.getByRole("combobox")).not.toHaveFocus();
  await page.getByRole("combobox").click();
  await expect
    .element(page.getByText(/^Number of onFocus calls: 2(?!\d)/))
    .toBeVisible();
});

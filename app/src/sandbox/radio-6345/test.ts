import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6345
test("onChange commits the value on arrow-key selection", async () => {
  const apple = page.getByRole("radio", { name: "apple" });
  const orange = page.getByRole("radio", { name: "orange" });

  await apple.click();
  await expect.element(apple).toBeChecked();
  await expect.element(page.getByText("Selected fruit: apple")).toBeVisible();

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(orange).toHaveFocus();
  await expect.element(orange).toBeChecked();
  await expect.element(page.getByText("Selected fruit: orange")).toBeVisible();

  await userEvent.keyboard("{ArrowUp}");
  await expect.element(apple).toHaveFocus();
  await expect.element(apple).toBeChecked();
  await expect.element(page.getByText("Selected fruit: apple")).toBeVisible();
});

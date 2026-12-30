import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("data-enter is re-added when dialog with render wrapper reopens", async () => {
  const showModalButton = page.getByRole("button", { name: "Show modal" });

  // After closing and reopening, data-enter should be re-added so enter
  // animations replay correctly. See
  // https://github.com/ariakit/ariakit/issues/5057
  await showModalButton.click();
  await expect
    .element(page.getByRole("dialog", { name: "Success" }))
    .toBeVisible();
  await page.getByRole("button", { name: "OK" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Success" }))
    .not.toBeInTheDocument();

  await expect
    .element(page.getByRole("dialog", { name: "Success", includeHidden: true }))
    .not.toHaveAttribute("data-enter");

  await showModalButton.click();
  const dialog = page.getByRole("dialog", { name: "Success" });
  await expect.element(dialog).toBeVisible();
  await expect.element(dialog).toHaveAttribute("data-enter", "true");
});

import { expect, test } from "vitest";
// See https://github.com/ariakit/ariakit/issues/7344
import { page } from "vitest/browser";

test("backdrop carries the hidden attribute along with the dialog", async () => {
  await expect
    .element(page.getByRole("dialog", { includeHidden: true }))
    .toHaveAttribute("hidden");
  // The dialog renders the backdrop when it first opens, and keeps it after
  // that.
  await expect
    .element(page.getByRole("presentation", { includeHidden: true }))
    .not.toBeInTheDocument();

  await page.getByRole("button", { name: "Show dialog" }).click();
  await expect.element(page.getByRole("dialog")).not.toHaveAttribute("hidden");
  await expect
    .element(page.getByRole("presentation"))
    .not.toHaveAttribute("hidden");

  await page.getByRole("button", { name: "Close" }).click();
  await expect
    .element(page.getByRole("dialog", { includeHidden: true }))
    .toHaveAttribute("hidden");
  await expect
    .element(page.getByRole("presentation", { includeHidden: true }))
    .toHaveAttribute("hidden");
});

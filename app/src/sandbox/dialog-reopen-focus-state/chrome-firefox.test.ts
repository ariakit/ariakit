import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("resets outside-interaction focus tracking when reopened", async () => {
  const openDialogButton = page.getByRole("button", { name: "Open dialog" });
  const mountedDialog = page.getByRole("dialog", {
    name: "Dialog",
    includeHidden: true,
  });
  const insideFieldInput = page.getByRole("textbox", { name: "Inside field" });

  await openDialogButton.click();
  await expect.element(mountedDialog).toBeVisible();

  // Mark the dialog as interacted-with by focusing a field inside it, then
  // close and reopen it. Asserting the focus landed inside guards against the
  // test silently passing without exercising the reopen reset.
  await insideFieldInput.click();
  await expect.element(insideFieldInput).toHaveFocus();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await expect.element(mountedDialog).not.toBeVisible();

  await openDialogButton.click();
  await expect.element(mountedDialog).toBeVisible();

  // Revealing the outside field moves focus to a brand-new node outside the
  // dialog. Because reopening reset the "was focused inside" flag, this counts
  // as interacting outside and closes the dialog.
  await page.getByRole("button", { name: "Reveal outside field" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Dynamic outside field" }))
    .toHaveFocus();
  await expect.element(mountedDialog).not.toBeVisible();
});

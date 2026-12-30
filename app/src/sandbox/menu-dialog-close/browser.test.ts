import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("menu button receives focus after menu closes", async () => {
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  const menuButton = page.getByRole("button", { name: "Menu" });
  await menuButton.click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await menuButton.click();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(menuButton).toHaveFocus();
});

test("clicking non-interactive element before programmatic open does not hijack disclosure", async () => {
  const dialog = page.getByRole("dialog");

  const openButton = page.getByRole("button", { name: "Open dialog" });

  // Open and close dialog normally (sets disclosure to openButton)
  await openButton.click();
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(openButton).toHaveFocus();

  // Click on non-interactive text (sets mousedown ref on Safari, but the target
  // is not focusable so isFocusable() guard filters it out)
  await page.getByText("Non-interactive text").click();

  // Open dialog programmatically via keyboard shortcut (no mousedown)
  await userEvent.keyboard("{F2}");
  await expect.element(dialog).toBeVisible();
  // Wait for auto-focus to move inside the dialog before closing.
  await expect
    .element(page.getByRole("button", { name: "Menu" }))
    .toHaveFocus();

  // Close dialog
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();

  // Focus returns to the original disclosure (openButton) from the first open.
  // The non-interactive click did not hijack the disclosure because the
  // isFocusable() guard filtered out the non-focusable mousedown target.
  await expect.element(openButton).toHaveFocus();
});

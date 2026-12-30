import { expect, test } from "vitest";
import { page } from "vitest/browser";

// See https://github.com/ariakit/ariakit/issues/6310
test("reopened portaled popover focuses the first focusable element when a hidden element comes first", async () => {
  const attachmentsButton = page.getByRole("button", { name: "Attachments" });
  const dialog = page.getByRole("dialog", { name: "Attachments" });
  const chooseFileButton = page.getByRole("button", { name: "Choose file" });

  // First open: focus correctly lands on the visible button, skipping the
  // hidden file input that comes before it in the DOM.
  await attachmentsButton.click();
  await expect.element(dialog).toBeVisible();
  await expect.element(chooseFileButton).toHaveFocus();

  // Closing via the disclosure moves focus out of the portal, which disables
  // focus inside it and leaves "Choose file" with tabindex="-1". The slow click
  // reproduces a real click's gap between mousedown (focus leaves the portal)
  // and mouseup (the popover closes), so the disable runs while the popover is
  // still visible, like the manual reproduction.
  await attachmentsButton.click({ delay: 200 });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(attachmentsButton).toHaveFocus();
  // Guard the bug precondition: the reopen only exercises the broken fallback
  // when no element inside is tabbable, so confirm the disable actually ran.
  await expect
    .element(
      page.getByRole("button", { name: "Choose file", includeHidden: true }),
    )
    .toHaveAttribute("tabindex", "-1");

  // Reopening must move focus to the visible button again, exactly like the
  // first open did. Before the fix, focus stayed on the disclosure because the
  // focusable fallback resolved to the hidden file input.
  await attachmentsButton.click();
  await expect.element(dialog).toBeVisible();
  await expect.element(chooseFileButton).toHaveFocus();
});

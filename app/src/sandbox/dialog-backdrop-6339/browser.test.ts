import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6339
test("backdrop fades out on close when only the backdrop is animated", async () => {
  const showDialogButton = page.getByRole("button", { name: "Show dialog" });
  const closeButton = page.getByRole("button", { name: "Close" });

  await showDialogButton.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  const backdrop = page.getByRole("presentation").element();
  await expect.element(backdrop).toHaveAttribute("data-enter", "true");
  await expect.element(closeButton).toHaveFocus();
  await closeButton.click();
  // Focus returns to the disclosure as soon as the dialog closes, so a failure
  // below unambiguously points at the backdrop leave transition.
  await expect.element(showDialogButton).toHaveFocus();
  // On close, the backdrop must receive data-leave and remain visible while its
  // 2s exit transition runs. Before the fix, the dialog hides instantly and
  // data-leave is never applied.
  await expect.element(backdrop).toHaveAttribute("data-leave", "true");
  await expect.element(backdrop).toBeVisible();
  await expect.element(backdrop).toHaveStyle({ display: "none" });
  await expect.element(backdrop).not.toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/6339
test("backdrop finishes its longer fade out when the panel has a shorter transition", async () => {
  const showFastDialogButton = page.getByRole("button", {
    name: "Show fast dialog",
  });
  const closeButton = page.getByRole("button", { name: "Close" });

  await showFastDialogButton.click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  const backdrop = page.getByRole("presentation").element();
  await expect.element(backdrop).toHaveAttribute("data-enter", "true");
  await expect.element(closeButton).toHaveFocus();
  await closeButton.click();
  await expect.element(showFastDialogButton).toHaveFocus();
  await expect.element(backdrop).toHaveAttribute("data-leave", "true");
  // Wait past the panel's 150ms transition. The backdrop must keep leaving
  // until its own 2s transition ends. Before the fix, the panel's shorter
  // timeout stopped the shared animation state, hiding the backdrop at 150ms.
  await new Promise((resolve) => setTimeout(resolve, 250));
  await expect.element(backdrop).toHaveAttribute("data-leave", "true");
  await expect.element(backdrop).toBeVisible();
  await expect.element(backdrop).toHaveStyle({ display: "none" });
  await expect.element(backdrop).not.toBeVisible();
});

import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("dialog with explicit store waits for leave transition before unmount", async () => {
  // See https://github.com/ariakit/ariakit/issues/3403
  await page.getByRole("button", { name: "Show dialog with store" }).click();

  const dialog = page.getByRole("dialog", {
    name: "Dialog with store",
    includeHidden: true,
  });
  await expect.element(dialog).toBeVisible();

  await page.getByRole("button", { name: "Close" }).click();
  await expect.element(dialog).toBeInTheDocument();
  await expect.element(dialog).toHaveAttribute("data-leave", "true");
  await expect.element(dialog).not.toBeInTheDocument();
});

test("controlled dialog without explicit store waits for leave transition before unmount", async () => {
  // See https://github.com/ariakit/ariakit/issues/3403
  await page.getByRole("button", { name: "Show dialog without store" }).click();

  const dialog = page.getByRole("dialog", {
    name: "Dialog without store",
    includeHidden: true,
  });
  await expect.element(dialog).toBeVisible();

  await page.getByRole("button", { name: "Close" }).click();
  await expect.element(dialog).toBeInTheDocument();
  await expect.element(dialog).toHaveAttribute("data-leave", "true");
  await expect.element(dialog).not.toBeInTheDocument();
});

test("route dialog without unmountOnHide preserves close behavior", async () => {
  await page
    .getByRole("button", { name: "Show route dialog without unmountOnHide" })
    .click();

  const dialog = page.getByRole("dialog", {
    name: "Route dialog without unmountOnHide",
    includeHidden: true,
  });
  await expect.element(dialog).toBeVisible();
  // The enter state is where Ariakit finds that this dialog has no transition,
  // so Escape then hides it in the keydown task instead of after leave frames
  // that a stalled CI runner can delay.
  // https://github.com/ariakit/ariakit/issues/7606
  await expect.element(dialog).toHaveAttribute("data-enter", "true");

  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeVisible();
  await expect.element(dialog).toBeInTheDocument();
});

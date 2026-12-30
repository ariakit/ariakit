import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("opens the return policy and focuses the close button", async () => {
  const button = page.getByRole("button", { name: "Return policy" });
  const dialog = page.getByRole("dialog", { name: "Free returns" });
  const close = page.getByRole("button", { name: "Close" });

  await button.click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog)
    .toHaveAccessibleDescription(
      "You can return unused items within 30 days of delivery.",
    );
  await expect.element(close).toHaveFocus();
  await close.click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("returns focus to the disclosure on Escape", async () => {
  const button = page.getByRole("button", { name: "Return policy" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("button", { name: "Close" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

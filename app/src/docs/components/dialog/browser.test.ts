import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("starts on Cancel and returns to the draft on Enter", async () => {
  const editor = page.getByRole("textbox", { name: "Message" });
  await editor.fill("See you at noon.");
  await page.getByRole("button", { name: "Discard draft" }).click();

  const dialog = page.getByRole("dialog", { name: "Discard draft?" });
  await expect
    .element(dialog)
    .toHaveAccessibleDescription(
      "You can’t recover this message once you discard it.",
    );
  await expect
    .element(dialog.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(editor).toHaveFocus();
  await expect.element(editor).toHaveValue("See you at noon.");
});

test("focuses the empty editor after discarding the draft", async () => {
  const discard = page.getByRole("button", { name: "Discard draft" });
  await discard.click();
  await page.getByRole("button", { name: "Discard", exact: true }).click();

  const editor = page.getByRole("textbox", { name: "Message" });
  await expect.element(editor).toHaveFocus();
  await expect.element(editor).toHaveValue("");
  await expect.element(discard).toBeDisabled();
});

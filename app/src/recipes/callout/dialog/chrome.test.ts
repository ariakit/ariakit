import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows the caution in the dialog with its type word", async () => {
  const disclosure = page.getByRole("button", { name: "Delete workspace" });
  await disclosure.click();
  const dialog = page.getByRole("alertdialog", {
    name: "Delete “Marketing site”?",
  });
  await expect
    .element(dialog.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();
  await expect
    .element(dialog.getByRole("note"))
    .toMatchTextContent(/^CautionThis also removes/);
  await expect
    .element(page.getByRole("alertdialog"))
    .toHaveAccessibleDescription(
      "Members lose access to the workspace and its settings. Caution This also removes 12 deployments and 3 domains. You can't undo this.",
    );
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("alertdialog")).toHaveLength(0);
  await expect.element(disclosure).toHaveFocus();
});

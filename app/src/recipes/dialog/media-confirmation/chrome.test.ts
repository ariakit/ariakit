import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("archives the projects from the alert dialog", async () => {
  const disclosure = page.getByRole("button", { name: "Archive projects" });
  await disclosure.click();
  const dialog = page.getByRole("alertdialog", { name: "Archive 3 projects?" });
  await expect
    .element(dialog.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();
  await dialog.getByRole("button", { name: "Archive" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("3 projects were archived");
  await expect.element(disclosure).toHaveFocus();
});

test("closes without archiving from Cancel", async () => {
  await page.getByRole("button", { name: "Archive projects" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Archive 3 projects?" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByRole("status")).toBeEmptyDOMElement();
});

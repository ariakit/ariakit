import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("pairs panels by order and unmounts only the hidden editor contents", async () => {
  const edit = page.getByRole("tab", { name: "Edit" });
  const preview = page.getByRole("tab", { name: "Preview" });
  const panel = page.getByRole("tabpanel", { name: "Document preview" });
  const editor = page.getByRole("tabpanel", {
    name: "Edit",
    includeHidden: true,
  });
  const draft = page.getByRole("textbox", { includeHidden: true });
  await expect.element(preview).toHaveAttribute("aria-selected", "true");
  await expect.element(panel).toBeVisible();
  await expect
    .element(preview)
    .toHaveAttribute("aria-controls", panel.element().id);
  await expect.element(editor).toBeInTheDocument();
  await expect.element(draft).not.toBeInTheDocument();
  await page.getByRole("tab", { name: "Publish" }).click();
  await expect.element(panel).toBeVisible();

  await page.getByRole("checkbox", { name: "Enable editing" }).click();
  await edit.click();
  await expect.element(draft).toBeVisible();
  await expect
    .element(edit)
    .toHaveAttribute("aria-controls", editor.element().id);
  await preview.click();
  await expect.element(draft).not.toBeInTheDocument();
  await expect.element(editor).toBeInTheDocument();
});

import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("wraps right from the first RTL item only when looping is on", async () => {
  const file = page.getByRole("menuitem", { name: "File" });
  const edit = page.getByRole("menuitem", { name: "Edit" });
  await expect.element(edit).toHaveAttribute("tabindex", "-1");
  await file.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(edit).toHaveFocus();

  await page.getByRole("checkbox", { name: "Wrap navigation" }).click();
  await file.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(file).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(edit).toHaveFocus();
});

test("moving the outer bar to a sidebar keeps the inner bar horizontal", async () => {
  const editor = page.getByRole("menubar", { name: "Editor" });
  const formatting = page.getByRole("menubar", { name: "Formatting" });
  await expect
    .element(editor)
    .toHaveAttribute("aria-orientation", "horizontal");
  await page.getByRole("button", { name: "Move to sidebar" }).click();
  await expect.element(editor).toHaveAttribute("aria-orientation", "vertical");
  await expect
    .element(formatting)
    .toHaveAttribute("aria-orientation", "horizontal");

  await page.getByRole("menuitem", { name: "File" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toHaveFocus();
  await page.getByRole("menuitem", { name: "Bold" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "Italic" }))
    .toHaveFocus();
});

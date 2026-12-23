import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/9025
test("selects the first command when the menu opens again", async () => {
  const openMenu = page.getByRole("button", { name: "Open command menu" });
  const menu = page.getByRole("dialog", { name: "Command menu" });
  await openMenu.click();
  await page.getByRole("option", { name: "Go to Projects" }).click();
  await expect.element(menu).not.toBeInTheDocument();

  await openMenu.click();
  await expect
    .element(page.getByRole("combobox", { name: "Command" }))
    .toHaveFocus();
  await userEvent.keyboard("Buy milk");
  await expect
    .element(page.getByRole("option", { name: "Create task “Buy milk”" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("list", { name: "Tasks" }))
    .toHaveTextContent("Buy milk");
});

// https://github.com/ariakit/ariakit/issues/9025
test("moves on each arrow key press after the toolbar shows again", async () => {
  await page.getByRole("button", { name: "Hide formatting" }).click();
  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "Show formatting" }).click();

  const bold = page.getByRole("button", { name: "Bold" });
  const italic = page.getByRole("button", { name: "Italic" });
  await expect.element(bold).toBeVisible();
  await userEvent.keyboard("{Tab}");
  await expect.element(bold).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(italic).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(bold).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(italic).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/9025
test("moves on each arrow key press after an item unmounts in Strict Mode", async () => {
  await page.getByRole("button", { name: "Show history" }).click();
  await page.getByRole("button", { name: "Clear history" }).click();
  await expect
    .element(page.getByRole("button", { name: "Undo" }))
    .not.toBeInTheDocument();

  const save = page.getByRole("button", { name: "Save" });
  const share = page.getByRole("button", { name: "Share" });
  await userEvent.keyboard("{Tab}");
  await expect.element(save).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(share).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(save).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(share).toHaveFocus();
});

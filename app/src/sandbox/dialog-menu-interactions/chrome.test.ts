import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("show dialog", async () => {
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await page.getByRole("button", { name: "View recipe" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
});

test("show/hide menu", async () => {
  const menu = page.getByRole("menu");
  const shareButton = page.getByRole("button", { name: "Share" });

  await expect.element(menu).not.toBeInTheDocument();
  await page.getByRole("button", { name: "View recipe" }).click();
  await shareButton.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await shareButton.click();
  await expect.element(menu).not.toBeInTheDocument();
  await shareButton.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
});

test("hide menu and dialog with esc", async () => {
  const viewRecipeButton = page.getByRole("button", { name: "View recipe" });
  const shareButton = page.getByRole("button", { name: "Share" });
  const dialog = page.getByRole("dialog");

  await viewRecipeButton.click();
  await shareButton.click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(shareButton).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(viewRecipeButton).toHaveFocus();
});

test("hide menu by clicking on dialog", async () => {
  const dialog = page.getByRole("dialog");

  await page.getByRole("button", { name: "View recipe" }).click();
  await page.getByRole("button", { name: "Share" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await dialog.click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(dialog).toHaveFocus();
});

test("hide both menu and dialog by clicking outside dialog", async () => {
  const viewRecipeButton = page.getByRole("button", { name: "View recipe" });
  const dialog = page.getByRole("dialog");

  await viewRecipeButton.click();
  await page.getByRole("button", { name: "Share" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("menu")).toBeVisible();
  const dialogId = dialog.element().id;
  await page
    .getByCss(`[data-backdrop="${dialogId}"]`)
    .click({ position: { x: 8, y: 8 } });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(viewRecipeButton).not.toHaveFocus();
});

test("move back to menu button with Shift+Tab", async () => {
  const shareButton = page.getByRole("button", { name: "Share" });

  await page.getByRole("button", { name: "View recipe" }).click();
  await shareButton.click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await userEvent.tab({ shift: true });
  await expect.element(shareButton).toHaveFocus();
});

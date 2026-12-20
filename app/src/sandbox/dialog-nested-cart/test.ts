import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function backdrop(name: string) {
  const dialog = page.getByRole("dialog", { name });
  const id = dialog.element().id;
  const backdrop = document.querySelector(`[data-backdrop="${id}"]`);
  expect(backdrop).toBeInTheDocument();
  return backdrop as HTMLElement;
}

test("show cart dialog", async () => {
  const dialog = page.getByRole("dialog", { name: "Your Shopping Cart" });

  await expect.element(dialog).not.toBeInTheDocument();
  await page.getByRole("button", { name: "View Cart" }).click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .toHaveFocus();
});

test("hide cart dialog with escape", async () => {
  const viewCartButton = page.getByRole("button", { name: "View Cart" });
  const dialog = page.getByRole("dialog", { name: "Your Shopping Cart" });

  await viewCartButton.click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(viewCartButton).toHaveFocus();
});

test("hide cart dialog by clicking outside", async () => {
  const viewCartButton = page.getByRole("button", { name: "View Cart" });
  const dialog = page.getByRole("dialog", { name: "Your Shopping Cart" });

  await viewCartButton.click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .toHaveFocus();
  await userEvent.click(backdrop("Your Shopping Cart"));
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(viewCartButton).not.toHaveFocus();
});

test("show confirm dialog", async () => {
  const removeProductDialog = page.getByRole("dialog", {
    name: "Remove product",
  });
  const removeWarmJacketButton = page.getByRole("button", {
    name: "Remove Warm Jacket",
  });
  const mountedYourShoppingCartDialog = page.getByRole("dialog", {
    name: "Your Shopping Cart",
    includeHidden: true,
  });

  await page.getByRole("button", { name: "View Cart" }).click();
  await expect.element(removeProductDialog).not.toBeInTheDocument();
  await removeWarmJacketButton.click();
  await expect.element(mountedYourShoppingCartDialog).toBeVisible();
  await expect
    .poll(() => mountedYourShoppingCartDialog.element().closest("[inert]"))
    .not.toBeNull();
  await expect.element(removeProductDialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(removeProductDialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("dialog", { name: "Your Shopping Cart" }))
    .toBeVisible();
  await expect.element(removeWarmJacketButton).toHaveFocus();
});

test("hide confirm dialog by pressing escape", async () => {
  const removeWarmJacketButton = page.getByRole("button", {
    name: "Remove Warm Jacket",
  });
  const removeProductDialog = page.getByRole("dialog", {
    name: "Remove product",
  });

  await page.getByRole("button", { name: "View Cart" }).click();
  await removeWarmJacketButton.click();
  await expect.element(removeProductDialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(removeProductDialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("dialog", { name: "Your Shopping Cart" }))
    .toBeVisible();
  await expect.element(removeWarmJacketButton).toHaveFocus();
});

test("hide confirm dialog by clicking outside", async () => {
  const removeWarmJacketButton = page.getByRole("button", {
    name: "Remove Warm Jacket",
  });
  const removeProductDialog = page.getByRole("dialog", {
    name: "Remove product",
  });

  await page.getByRole("button", { name: "View Cart" }).click();
  await removeWarmJacketButton.click();
  await expect.element(removeProductDialog).toBeVisible();
  await userEvent.click(backdrop("Remove product"));
  await expect.element(removeProductDialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("dialog", { name: "Your Shopping Cart" }))
    .toBeVisible();
  await expect.element(removeWarmJacketButton).not.toHaveFocus();
});

function getButton(name: string) {
  return page.getByRole("button", { name });
}

function getDialog(name: string) {
  return page.getByRole("dialog", { name });
}

test("remove product", async () => {
  await getButton("View Cart").click();
  await expect.element(getDialog("Your Shopping Cart")).toBeVisible();
  await expect.element(getButton("Dismiss popup")).toHaveFocus();
  await getButton("Remove Warm Jacket").click();
  await expect.element(getDialog("Remove product")).toBeVisible();
  await expect.element(getButton("Cancel")).toHaveFocus();
  await getDialog("Remove product")
    .getByRole("button", { name: "Remove" })
    .click();
  await expect.element(getDialog("Remove product")).not.toBeInTheDocument();
  await expect.element(getDialog("Your Shopping Cart")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(getDialog("Your Shopping Cart")).not.toBeInTheDocument();
});

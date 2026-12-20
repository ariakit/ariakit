import { expect, test } from "vitest";
import { page } from "vitest/browser";

function backdrop() {
  const id = page.getByRole("dialog").element().getAttribute("id");
  return page.getByCss(`[data-backdrop="${id}"]`);
}

test("dragging the cursor to outside the dialog", async () => {
  const dialog = page.getByRole("dialog");

  await page.getByRole("button", { name: "View recipe" }).click();
  await expect.element(dialog).toBeVisible();
  await dialog.dropTo(backdrop(), {
    targetPosition: { x: 0, y: 0 },
  });
  await expect.element(dialog).toBeVisible();
});

test("dragging the cursor to outside the menu", async () => {
  const dialog = page.getByRole("dialog");

  await page.getByRole("button", { name: "View recipe" }).click();
  await page.getByRole("button", { name: "Share" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await page.getByRole("menuitem", { name: "Facebook" }).dropTo(dialog);
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("menu")).toBeVisible();
});

test("dragging the cursor to outside both", async () => {
  await page.getByRole("button", { name: "View recipe" }).click();
  await page.getByRole("button", { name: "Share" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await page.getByRole("menuitem", { name: "Facebook" }).dropTo(backdrop(), {
    targetPosition: { x: 0, y: 0 },
  });
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(page.getByRole("menu")).toBeVisible();
});

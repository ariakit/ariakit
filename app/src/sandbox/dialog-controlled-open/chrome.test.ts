import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("keep dialog open when pressing escape", async () => {
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "OK" })).toHaveFocus();
});

test("keep dialog open when clicking outside", async () => {
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.click(document.body);
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "OK" })).toHaveFocus();
});

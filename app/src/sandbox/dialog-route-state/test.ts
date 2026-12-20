import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("show/hide on disclosure click with mouse", async () => {
  const dialog = page.getByRole("dialog");

  await expect.element(dialog).not.toBeInTheDocument();
  await page.getByRole("link", { name: "Post" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await page.getByRole("link", { name: "Dismiss popup" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "Post" })).toHaveFocus();
});

test("show/hide on disclosure click with keyboard", async () => {
  const dialog = page.getByRole("dialog");

  await expect.element(dialog).not.toBeInTheDocument();
  await page.getByRole("link", { name: "Post" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("link", { name: "Dismiss popup" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "Post" })).toHaveFocus();
});

test("hide on escape", async () => {
  await page.getByRole("link", { name: "Post" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "Post" })).toHaveFocus();
});

test("hide on click outside", async () => {
  await page.getByRole("link", { name: "Post" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.click(document.body);
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "Post" })).toHaveFocus();
});

test("hide on submit", async () => {
  await page.getByRole("link", { name: "Post" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "Post" })).toHaveFocus();
});

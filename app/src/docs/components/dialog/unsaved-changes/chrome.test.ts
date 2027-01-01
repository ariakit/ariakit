import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const button = page.getByRole("button", { name: "New post" });
const dialog = page.getByRole("dialog", { name: "New post" });
const post = page.getByRole("textbox", { name: "Post" });
const warning = page.getByRole("dialog", { name: "Discard this post?" });

test("closes without a question when the post is empty", async () => {
  await button.click();
  await expect.element(post).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(warning).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("asks before it discards the text", async () => {
  await button.click();
  await expect.element(post).toHaveFocus();
  await userEvent.keyboard("Hello{Escape}");
  await expect.element(warning).toBeVisible();
  await warning.getByRole("button", { name: "Keep editing" }).click();
  await expect.element(warning).not.toBeInTheDocument();
  await expect.element(post).toHaveValue("Hello");
  await expect.element(post).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await warning.getByRole("button", { name: "Discard" }).click();
  await expect.element(warning).not.toBeInTheDocument();
  await expect.element(dialog).not.toBeInTheDocument();
  await button.click();
  await expect.element(post).toHaveValue("");
});

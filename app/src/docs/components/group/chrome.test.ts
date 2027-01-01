import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("names the group and keeps each checkbox in the Tab order", async () => {
  const group = page.getByRole("group", { name: "Email me about" });
  const comments = group.getByRole("checkbox", { name: "Comments" });
  const mentions = group.getByRole("checkbox", { name: "Mentions" });
  await expect.element(comments).toBeChecked();
  await expect.element(mentions).not.toBeChecked();
  await userEvent.tab();
  await expect.element(comments).toHaveFocus();
  await userEvent.tab();
  await expect.element(mentions).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(mentions).toBeChecked();
});

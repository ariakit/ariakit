import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("typing edits the title and Escape returns to the container", async () => {
  const title = page.getByRole("group", { name: "Title" });
  const input = title.getByRole("textbox", { name: "Document title" });
  await title.click({ position: { x: 4, y: 4 } });
  await expect.element(title).toHaveFocus();
  await userEvent.keyboard("a");
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("bc");
  await expect.element(input).toHaveValue("abc");
  await userEvent.keyboard("{Escape}");
  await expect.element(title).toHaveFocus();
});

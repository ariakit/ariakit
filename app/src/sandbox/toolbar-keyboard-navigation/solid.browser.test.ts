import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("wraps at the end of the text and returns to the toolbar on Escape", async () => {
  const next = page.getByRole("button", { name: "Find next" });
  const replacement = page.getByRole("textbox", { name: "Replace with" });
  const search = page.getByRole("group", { name: "Search" });
  const find = page.getByRole("textbox", { name: "Find" });

  await expect.element(replacement).toHaveAttribute("type", "text");
  await expect.element(replacement).toHaveAttribute("tabindex", "-1");
  await next.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(replacement).toHaveFocus();
  await userEvent.keyboard("abc{ArrowLeft}{ArrowRight}");
  await expect.element(replacement).toHaveValue("abc");
  await expect.element(replacement).toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(search).toHaveFocus();
  await expect.element(find).toHaveAttribute("tabindex", "-1");
  await userEvent.keyboard("{Enter}");
  await expect.element(find).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(search).toHaveFocus();
});

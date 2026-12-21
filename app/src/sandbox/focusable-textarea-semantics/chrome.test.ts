import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("preserves textarea semantics and keyboard focus visibility", async () => {
  const textarea = page.getByRole("textbox", { name: "Comment" });
  await expect.element(textarea).toHaveProperty("tagName", "TEXTAREA");
  await expect
    .element(textarea)
    .toHaveAttribute("placeholder", "Write your comment, be kind");

  await userEvent.tab();
  await expect.element(textarea).toHaveFocus();
  await expect.element(textarea).toHaveAttribute("data-focus-visible", "true");
});

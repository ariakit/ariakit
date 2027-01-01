import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("keeps the disabled button within reach of the keyboard", async () => {
  const button = page.getByRole("button", { name: "Save" });
  await expect.element(button).toHaveAttribute("aria-disabled", "true");
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
});

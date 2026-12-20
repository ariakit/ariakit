import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("the scroll area is a tab stop before the copy button", async () => {
  // Safari doesn't focus a scroll area without a tabindex, so this matters most
  // there. The copy button shows over the code, so it comes after it.
  await userEvent.tab();
  await expect
    .element(page.getByRole("region", { name: "Counter component" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Copy code" }))
    .toHaveFocus();
});

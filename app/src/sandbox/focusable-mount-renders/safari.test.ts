import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Safari only focuses a button on click when it has the tabindex attribute.
// https://github.com/ariakit/ariakit/pull/9014#discussion_r5021299185
test("focuses an element on click after it becomes a button", async () => {
  await page.getByRole("button", { name: "Change tag" }).click();
  const button = page.getByRole("button", { name: "Becomes a button" });
  await button.click();
  await expect.element(button).toHaveFocus();
});

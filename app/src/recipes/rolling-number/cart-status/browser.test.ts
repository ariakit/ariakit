import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("selects the phrase around the count as one line", async () => {
  await page.getByRole("button", { name: "Add to cart" }).click();
  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("1 item in your cart");
  // Chromium and Safari copy a line break after a block box, even an empty one,
  // so the parts of the number must not reach the selection.
  getSelection()?.selectAllChildren(status.element());
  const selection = getSelection()?.toString() ?? "";
  expect(selection).toBe("1 item in your cart");
});

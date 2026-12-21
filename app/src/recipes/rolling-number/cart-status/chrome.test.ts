import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

test("announces the count with its phrase", async () => {
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("0 items in your cart");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("1 item in your cart");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("2 items in your cart");
  await page.getByRole("button", { name: "Remove one" }).click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("1 item in your cart");
});

testClipboard(
  "copies the phrase around the count as one line",
  async ({ clipboard }) => {
    await page.getByRole("button", { name: "Add to cart" }).click();
    const status = page.getByRole("status");
    await expect.element(status).toHaveTextContent("1 item in your cart");
    getSelection()?.selectAllChildren(status.element());
    await userEvent.copy();
    const copied = await clipboard.readText();
    expect(copied).toBe("1 item in your cart");
  },
);

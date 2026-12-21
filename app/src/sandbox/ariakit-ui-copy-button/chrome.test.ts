import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

test("names an icon button Copy by default", async () => {
  await expect
    .element(page.getByRole("button", { name: "Copy", exact: true }))
    .toBeVisible();
});

test("reports a failure when the value function throws", async () => {
  await page.getByRole("button", { name: "Copy broken value" }).click();
  await expect
    .element(page.getByRole("button", { name: "Couldn't copy" }))
    .toBeVisible();
});

testClipboard(
  "skips the copy when onClick prevents the default",
  async ({ clipboard }) => {
    await clipboard.writeText("before");
    const copy = page.getByRole("button", { name: "Copy secret" });
    const button = copy.element();
    await copy.click();
    // A retrying assertion would pass before a copy could settle. The browser
    // handles clipboard calls in order, so a single read comes after any copy
    // that the click started.
    const unchanged = await clipboard.readText();
    expect(unchanged).toBe("before");
    await expect.element(copy).toBeVisible();
    await page
      .getByRole("checkbox", { name: "I understand this key is secret" })
      .click();
    await copy.click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    expect(page.getByRole("button", { name: "Copied" }).element()).toBe(button);
    const copied = await clipboard.readText();
    expect(copied).toBe("secret");
  },
);

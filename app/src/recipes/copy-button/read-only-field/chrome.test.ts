import { expect } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard("copies the value of the field", async ({ clipboard }) => {
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copied" }))
    .toBeVisible();
  const copied = await clipboard.readText();
  expect(copied).toBe(
    (
      page
        .getByRole("textbox", { name: "Invite link" })
        .element() as HTMLInputElement
    ).value,
  );
});

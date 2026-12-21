import { expect } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "names the scroll area and the copy button with the title",
  async ({ clipboard }) => {
    await expect
      .element(page.getByRole("region", { name: "format-price.ts" }))
      .toHaveAttribute("tabindex", "0");
    // The block has no label for the button, so it takes it from the title.
    await page.getByRole("button", { name: "Copy format-price.ts" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    const copied = await clipboard.readText();
    expect(copied).toMatch(/^export function formatPrice\(/);
  },
);

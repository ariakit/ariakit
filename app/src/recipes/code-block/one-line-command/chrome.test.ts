import { expect } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

const command = "npm install @ariakit/react";

testClipboard(
  "leaves the prompt sign out of the copy and the selection",
  async ({ clipboard }) => {
    await page.getByRole("button", { name: "Copy command" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    const copied = await clipboard.readText();
    expect(copied).toBe(command);
    const element = page
      .getByRole("region", { name: "Install command" })
      .element();
    const selection = getSelection();
    selection?.selectAllChildren(element);
    const selected = selection?.toString();
    expect(selected).toBe(command);
  },
);

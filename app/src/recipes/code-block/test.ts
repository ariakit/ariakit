import { expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

const source = `import { useState } from "react";

export function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}`;

function getColor(locator: Locator) {
  return getComputedStyle(locator.element()).color;
}

testClipboard("copies the code", async ({ clipboard }) => {
  await page.getByRole("button", { name: "Copy code" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copied" }))
    .toBeVisible();
  const copied = await clipboard.readText();
  expect(copied).toBe(source);
});

test("names the scroll area with its label", async () => {
  const code = page.getByRole("region", { name: "Counter component" });
  await expect.element(code).toBeVisible();
  await expect.element(code).toHaveAttribute("tabindex", "0");
  await expect
    .element(code)
    .toHaveTextContent(source, { normalizeWhitespace: false });
});

test("adapts token colors when the layer changes", async () => {
  const keyword = page
    .getByRole("region", { name: "Counter component" })
    .getByText("export");
  await commands.emulateMedia({ colorScheme: "dark" });
  const darkColor = getColor(keyword);
  await commands.emulateMedia({ colorScheme: "light" });
  // The token follows the layer, which follows the color scheme of the page.
  await expect.poll(() => getColor(keyword)).not.toBe(darkColor);
  await commands.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => getColor(keyword)).toBe(darkColor);
});

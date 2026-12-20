import { expect } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "leaves line numbers out of the copy and the selection",
  async ({ clipboard }) => {
    const code = page.getByRole("region", { name: "use-debounced-value.ts" });
    await page
      .getByRole("button", { name: "Copy use-debounced-value.ts" })
      .click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    const copied = await clipboard.readText();
    expect(copied).toMatch(/^import \{ useEffect, useState \} from "react";\n/);
    expect(copied).not.toMatch(/^\s*\d/m);
    expect(copied).toMatch(/\n {2}return debouncedValue;\n\}$/);
    // Select the whole code, as a person who drags over it would.
    const selection = getSelection();
    selection?.selectAllChildren(code.element());
    expect(selection?.toString()).toBe(copied);
  },
);

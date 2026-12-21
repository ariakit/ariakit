import { expect } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "copies the code without the line numbers and the marks",
  async ({ clipboard }) => {
    await page.getByRole("button", { name: "Copy fetch-users.ts" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeInTheDocument();
    const copied = await clipboard.readText();
    expect(copied).toMatch(/^import type \{ User \} from "\.\/types\.ts";\n\n/);
    expect(copied).toContain('limit: "20" });\n');
  },
);

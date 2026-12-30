import { expect } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "copies each format and keeps its name during the feedback",
  async ({ clipboard }) => {
    const formats = [
      { name: "HEX", value: "#4f46e5" },
      { name: "RGB", value: "rgb(79 70 229)" },
      { name: "OKLCH", value: "oklch(51.1% 0.23 277)" },
    ];
    for (const { name, value } of formats) {
      const copy = page.getByRole("button", { name: `Copy ${value} ${name}` });
      const before = getBox(copy);
      await copy.click();
      const copied = page.getByRole("button", { name: `Copied ${name}` });
      await expect.element(copied).toBeVisible();
      expect(getBox(copied).toJSON()).toEqual(before.toJSON());
      expect(await clipboard.readText()).toBe(value);
    }
  },
);

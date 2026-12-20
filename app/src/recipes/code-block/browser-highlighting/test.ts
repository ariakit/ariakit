import { expect } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "copies the code with a label that doesn't name the title",
  async ({ clipboard }) => {
    await page.getByRole("button", { name: "Copy code" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeInTheDocument();
    expect(await clipboard.readText()).toBe(
      "export function Greeting({ name }) {\n  return <p>Hello, {name}!</p>;\n}",
    );
  },
);

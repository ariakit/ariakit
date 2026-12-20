import { expect } from "vitest";
import { page } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "copies the code as written, without the marks",
  async ({ clipboard }) => {
    await page.getByRole("button", { name: "Copy disclosure.tsx" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeInTheDocument();
    const copied = await clipboard.readText();
    expect(copied).toContain("  const [open, setOpen] = useState(false);\n");
    expect(copied).toContain(
      "<button aria-expanded={open} onClick={() => setOpen(!open)}>",
    );
  },
);

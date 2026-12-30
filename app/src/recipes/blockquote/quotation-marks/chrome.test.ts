import { expect, test } from "vitest";
import { getAccessibilityNodes } from "#app/test-utils/browser/accessibility.ts";

test("keeps the quotation marks out of the accessibility tree", async () => {
  // A decorative quote marker can appear as StaticText in Chromium even if it
  // comes from CSS.
  const readText = async () => {
    const nodes = await getAccessibilityNodes();
    return nodes
      .filter((node) => node.role === "StaticText")
      .map((node) => node.name);
  };
  await expect
    .poll(readText)
    .toContain("Gutes Lesedesign tritt in den Hintergrund.");
  const marks = ["“", "”", "„", "«", "»", "「", "」"];
  for (const text of await readText()) {
    expect(marks).not.toContain(text.trim());
  }
});

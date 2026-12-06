import { createAccessibilityNodesReader } from "#app/test-utils/accessibility.ts";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps the quotation marks out of the accessibility tree", async ({
    page,
  }) => {
    const readNodes = await createAccessibilityNodesReader(page);
    const readText = async () =>
      (await readNodes())
        .filter((node) => node.role === "StaticText")
        .map((node) => node.name);
    await test.expect
      .poll(readText)
      .toContain("Gutes Lesedesign tritt in den Hintergrund.");
    const marks = ["“", "”", "„", "«", "»", "「", "」"];
    for (const text of await readText()) {
      test.expect(marks).not.toContain(text.trim());
    }
  });
});

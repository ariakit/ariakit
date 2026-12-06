import { createAccessibilityNodesReader } from "#app/test-utils/accessibility.ts";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps the pull quote out of the landmarks", async ({ page }) => {
    const readNodes = await createAccessibilityNodesReader(page);
    await test.expect
      .poll(async () => (await readNodes()).map((node) => node.role))
      .toContain("article");
    const roles = (await readNodes()).map((node) => node.role);
    test.expect(roles).not.toContain("complementary");
    test.expect(roles).not.toContain("blockquote");
  });
});

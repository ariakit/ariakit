import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("increment count", async ({ q }) => {
    await q.button("Count: 0").click();
    await test.expect(q.button("Count: 1")).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/8743
  test("renders text in the Inter web font", async ({ page, q }) => {
    await test.expect(q.button("Count: 0")).toBeVisible();
    // Only CDP tells which font face actually draws the text. The computed font
    // family lists the whole stack, even when it falls back to system-ui.
    const session = await page.context().newCDPSession(page);
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const getButtonFonts = async () => {
      const { root } = await session.send("DOM.getDocument", { depth: 0 });
      const { nodeId } = await session.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: "button",
      });
      const { fonts } = await session.send("CSS.getPlatformFontsForNode", {
        nodeId,
      });
      return fonts.map((font) => ({
        familyName: font.familyName,
        isCustomFont: font.isCustomFont,
      }));
    };
    // The font face swaps in after the file loads.
    await test.expect
      .poll(getButtonFonts)
      .toEqual([{ familyName: "Inter", isCustomFont: true }]);
  });
});

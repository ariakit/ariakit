import {
  expectMedia,
  forEachColorScheme,
  getCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ id, test }) => {
  // Forced colors hide every pattern, so the booked slots keep their meaning
  // only through their text.
  test("hides the hatching and keeps the labels in forced colors @visual", async ({
    page,
    q,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      const slots = q.region("Thursday, May 14");
      await test.expect(q.text("Unavailable")).toHaveCount(3);
      await visual(
        getCapture(slots, colorScheme, { item: `${id}/forced-colors` }),
      );
    });
  });
});

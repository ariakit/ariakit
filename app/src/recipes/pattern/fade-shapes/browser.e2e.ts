import {
  forEachColorScheme,
  getCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ id, test }) => {
  // On a right-to-left page, the start fade clears the right edge and the end
  // fade clears the left edge, and the corner fades mirror the same way.
  test("mirrors the start and end fades on a right-to-left page @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await page.evaluate(() => {
        document.documentElement.dir = "rtl";
      });
      await visual(
        getCapture(page.getByRole("list"), colorScheme, { item: `${id}/rtl` }),
      );
    });
  });
});

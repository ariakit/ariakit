import {
  forEachColorScheme,
  getViewportCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ id, test }) => {
  test("shows the main header at the top after a scroll @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      // A fixed offset, rather than the wheel, scrolls each engine to the same
      // place.
      await page.evaluate(() => window.scrollTo(0, 400));
      await test.expect(q.banner()).not.toBeInViewport();
      await visual(getViewportCapture(page, colorScheme, `${id}/scrolled`));
    });
  });
});

import {
  capturePage,
  captureInView,
  forEachColorScheme,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-pattern/page",
      }),
    );
  });

  // On a right-to-left page, cells at the start sit at the right, and their
  // content shares the right edge.
  test("keeps cells at the start on one edge on a right-to-left page @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Cells at the start"],
      async (colorScheme) => {
        await page.evaluate(() => {
          document.documentElement.dir = "rtl";
        });
        await captureInView({
          visual,
          box: q.article("Cells at the start"),
          colorScheme,
          item: "ariakit-ui-pattern/rtl/cells-at-the-start",
        });
      },
    );
  });
});

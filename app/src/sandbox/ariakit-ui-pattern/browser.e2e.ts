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
          box: page.getByRole("article", {
            name: "Cells at the start",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-pattern/rtl/cells-at-the-start",
        });
      },
    );
  });

  // On a right-to-left page, a grid with $center={false} starts at the right
  // edge, and a stretched cell still fills its row.
  test("starts the grid of cells at the right edge on a right-to-left page @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Cells from the start edge"],
      async (colorScheme) => {
        await page.evaluate(() => {
          document.documentElement.dir = "rtl";
        });
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Cells from the start edge",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-pattern/rtl/cells-from-the-start-edge",
        });
      },
    );
  });
});

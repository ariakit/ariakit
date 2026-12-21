import {
  captureInView,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("shows the digits in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, (colorScheme) =>
      captureInView({
        visual,
        box: page.getByRole("article", {
          name: "Numbers in a right-to-left page",
          exact: true,
        }),
        colorScheme,
        item: "ariakit-ui-rolling-number/forced-colors",
      }),
    );
  });

  test("shows a selected number in the system colors in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Numbers in a right-to-left page",
        exact: true,
      });
      await box.locator("dl").selectText();
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-rolling-number/forced-colors-selected",
      });
    });
  });
});

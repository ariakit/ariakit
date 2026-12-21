import {
  capturePage,
  expectMedia,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // Forced colors paint transparent borders and remove fills, so only the
  // selected segment may keep an edge. Joined cells mark it with an outline.
  test("page in forced colors @visual", async ({ page, visual }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      await capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-segmented-control/forced-colors",
      });
    });
  });
});

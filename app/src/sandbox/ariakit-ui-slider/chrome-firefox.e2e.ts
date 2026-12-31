import {
  captureInView,
  expectFocusVisible,
  expectMedia,
  forEachColorSchemeOf,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("shows native sliders and drawn ranges in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(page, ["Text inside"], async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      await captureInView({
        visual,
        box: page.getByRole("article", { name: "Text inside" }),
        colorScheme,
        item: "ariakit-ui-slider/forced-colors/text-inside",
      });
    });
  });

  test("shows focus in the color of the fill @visual", async ({
    page,
    visual,
  }) => {
    const titles = ["Text inside", "Thumbs"];
    await forEachColorSchemeOf(page, titles, async (colorScheme) => {
      const text = page.getByRole("article", { name: "Text inside" });
      const contrast = text.getByRole("slider", { name: "Contrast" });
      await tabTo(page, contrast);
      await expectFocusVisible(contrast);
      await captureInView({
        visual,
        box: text,
        colorScheme,
        item: "ariakit-ui-slider/focus/text-inside",
      });
      const thumbs = page.getByRole("article", { name: "Thumbs" });
      const hole = thumbs.getByRole("slider", { name: "Hole", exact: true });
      await tabTo(page, hole);
      await expectFocusVisible(hole);
      await captureInView({
        visual,
        box: thumbs,
        colorScheme,
        item: "ariakit-ui-slider/focus/thumb",
      });
    });
  });
});

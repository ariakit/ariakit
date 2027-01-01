import {
  captureInView,
  expectMedia,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // In forced colors, Chromium replaces the fill of the dots with the canvas
  // color, and Firefox keeps it. Each unselected dot must be a ring in both.
  test("shows the dots and the selected one in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Slides per view"],
      async (colorScheme) => {
        await expectMedia(page, "(forced-colors: active)");
        const box = page.getByRole("article", { name: "Slides per view" });
        await test
          .expect(box.getByRole("tab").first())
          .toHaveAttribute("aria-selected", "true");
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-carousel/forced-colors/slides-per-view",
        });
      },
    );
  });
});

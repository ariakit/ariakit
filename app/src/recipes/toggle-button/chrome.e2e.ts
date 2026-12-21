import {
  expectMedia,
  forEachColorScheme,
  getCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ id, test }) => {
  // Forced colors replace the pressed surface with the canvas color.
  test("paints a pressed toggle with the highlight colors in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      await test
        .expect(page.getByRole("button", { name: "Shuffle", exact: true }))
        .toHaveAttribute("aria-pressed", "true");
      await visual(
        getCapture(
          page.getByRole("group", { name: "Playback", exact: true }),
          colorScheme,
          {
            item: `${id}/forced-colors`,
          },
        ),
      );
    });
  });
});

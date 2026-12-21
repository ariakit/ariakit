import {
  capturePage,
  forEachColorScheme,
  getCapture,
  OVERLAY_CLIP_MARGIN,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-popover/page",
      }),
    );
  });

  test("floats the live popover away from its disclosure @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await page
        .getByRole("button", { name: "Event details", exact: true })
        .click();
      const popover = page.getByRole("dialog", {
        name: "Design review",
        exact: true,
      });
      await test.expect(popover).toBeVisible();
      await visual(
        getCapture(popover, colorScheme, {
          item: "ariakit-ui-popover/live-popover",
          clipMargin: OVERLAY_CLIP_MARGIN,
        }),
      );
    });
  });
});

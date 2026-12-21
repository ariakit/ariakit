import {
  captureInView,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r4000661269
  test("keeps the empty message borderless in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(page, ["Empty state"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Empty state",
        exact: true,
      });
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-combobox/forced-colors/empty-message",
      });
    });
  });
});

import {
  captureInView,
  expectMedia,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // An adaptive text color targets nested text and icons directly, so the
  // disabled buttons of this card need the system color on the same targets.
  // https://github.com/ariakit/ariakit/issues/7871
  // The icon of an enabled button with an adaptive text color uses the system
  // text color of the button, like the label.
  // https://github.com/ariakit/ariakit/issues/7873
  // An icon that sets its own adaptive text color uses the system text color.
  // https://github.com/ariakit/ariakit/pull/7876#discussion_r4258247930
  test("uses system colors on colored text and icons in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Text color modifiers"],
      async (colorScheme) => {
        await expectMedia(page, "(forced-colors: active)");
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Text color modifiers",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-layer/forced-colors/text-color-modifiers",
        });
      },
    );
  });
});

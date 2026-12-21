import {
  captureInView,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("keeps inherited text styles on the digits @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorScheme(page, (colorScheme) =>
      captureInView({
        visual,
        box: page.getByRole("article", {
          name: "Numbers in styled text",
          exact: true,
        }),
        colorScheme,
        item: "ariakit-ui-rolling-number/styled-text",
      }),
    );
  });
});

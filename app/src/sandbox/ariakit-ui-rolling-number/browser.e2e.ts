import {
  captureInView,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("keeps inherited text styles on the digits @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorScheme(page, (colorScheme) =>
      captureInView({
        visual,
        box: q.article("Numbers in styled text"),
        colorScheme,
        item: "ariakit-ui-rolling-number/styled-text",
      }),
    );
  });
});

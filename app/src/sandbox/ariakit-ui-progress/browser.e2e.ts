import {
  captureInView,
  capturePage,
  expectMedia,
  forEachColorScheme,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ query, test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-progress/page",
      }),
    );
  });

  // The track's inset ring used to read the border width of the bordered
  // example box around it, so $border={false} still drew the edge where the
  // edge shows: in high contrast.
  test("draws the track edge only on a bordered track in high contrast @visual", async ({
    page,
    q,
    visual,
  }) => {
    await page.emulateMedia({ contrast: "more" });
    await forEachColorSchemeOf(
      page,
      ["Default", "Borderless track"],
      async (colorScheme) => {
        await expectMedia(page, "(prefers-contrast: more)");
        await captureInView({
          visual,
          box: q.article("Default"),
          colorScheme,
          item: "ariakit-ui-progress/high-contrast/bordered-track",
        });
        await captureInView({
          visual,
          box: q.article("Borderless track"),
          colorScheme,
          item: "ariakit-ui-progress/high-contrast/borderless-track",
        });
      },
    );
  });

  // The fill animates toward each value, and the capture disables animations,
  // so it shows where the bar and the ring settle.
  test("moves the bar and the ring to a new value @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Value change"], async (colorScheme) => {
      const box = q.article("Value change");
      const scope = query(box);
      await scope.button("Advance").click();
      await test
        .expect(scope.progressbar("Build bar"))
        .toHaveAttribute("aria-valuenow", "0.5");
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-progress/value-change",
      });
    });
  });
});

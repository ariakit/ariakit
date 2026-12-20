import {
  capturePage,
  captureInView,
  forEachColorScheme,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test, query }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-carousel/page",
      });
    });
  });

  test("shows the last slides @visual", async ({ page, q, visual }) => {
    await forEachColorSchemeOf(
      page,
      ["Slides per view", "Slides with fades"],
      async (colorScheme) => {
        for (const name of ["Slides per view", "Slides with fades"]) {
          const box = query(q.article(name));
          const tabs = box.tab();
          await tabs.last().click();
          await test
            .expect(tabs.last())
            .toHaveAttribute("aria-selected", "true");
          await test
            .expect(box.button("Next slide"))
            .toHaveAttribute("aria-disabled", "true");
        }
        for (const name of ["Slides per view", "Slides with fades"]) {
          await captureInView({
            visual,
            box: q.article(name),
            colorScheme,
            item: `ariakit-ui-carousel/last-slides-${name === "Slides per view" ? "thirds" : "fades"}`,
          });
        }
      },
    );
  });
});

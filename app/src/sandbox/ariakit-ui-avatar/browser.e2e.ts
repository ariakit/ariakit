import {
  capturePage,
  captureInView,
  expectFocusVisible,
  expectMedia,
  forEachColorScheme,
  forEachColorSchemeOf,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("page @visual @visual-firefox @visual-safari", async ({
    page,
    visual,
  }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-avatar/page",
      }),
    );
  });

  // A higher contrast setting can move the fill of an avatar to the color of
  // the surface around it, such as a tint on a white page, so the adaptive edge
  // of its border shows, as in forced colors.
  test("keeps avatar boundaries in high contrast @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ contrast: "more" });
    const examples = [
      ["default", "Default"],
      ["colors", "Colors"],
      ["group", "Group"],
      ["slot-counts", "Slot counts"],
      ["ring", "Ring"],
    ] as const;
    await forEachColorSchemeOf(
      page,
      examples.map(([, title]) => title),
      async (colorScheme) => {
        await expectMedia(page, "(prefers-contrast: more)");
        for (const [key, title] of examples) {
          await captureInView({
            visual,
            box: page.getByRole("article", { name: title }),
            colorScheme,
            item: `ariakit-ui-avatar/high-contrast/${key}`,
          });
        }
      },
    );
  });

  test("draws the focus ring of a link avatar over the next avatar @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      const box = page.getByRole("article", { name: "Group of links" });
      const link = box.getByRole("link", { name: "Tom Becker" });
      await tabTo(page, link);
      await expectFocusVisible(link);
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-avatar/group-focus",
      });
    });
  });
});

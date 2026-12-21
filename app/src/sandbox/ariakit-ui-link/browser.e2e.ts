import {
  captureInView,
  capturePage,
  expectFocusVisible,
  forEachColorScheme,
  forEachColorSchemeOf,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({ page, visual, colorScheme, item: "ariakit-ui-link/page" }),
    );
  });

  // https://github.com/ariakit/ariakit/issues/7483
  test("keeps the focus ring against an inline link @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Default"], async (colorScheme) => {
      const box = page.getByRole("article", { name: "Default", exact: true });
      const link = box.getByRole("link", {
        name: "styling guide",
        exact: true,
      });
      await tabTo(page, link);
      await expectFocusVisible(link);
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-link/inline-link-focus",
      });
    });
  });

  test("offsets the focus ring of a standalone link @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Offset focus ring"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Offset focus ring",
          exact: true,
        });
        const link = box.getByRole("link", { name: "View all", exact: true });
        await tabTo(page, link);
        await expectFocusVisible(link);
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-link/standalone-link-focus",
        });
      },
    );
  });
});

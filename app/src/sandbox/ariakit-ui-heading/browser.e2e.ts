import {
  capturePage,
  forEachColorScheme,
  forEachColorSchemeOf,
  getCapture,
  hoverOver,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-heading/page",
      }),
    );
  });

  test("underlines a permalink on hover @visual", async ({ page, visual }) => {
    await forEachColorSchemeOf(page, ["Permalink"], async (colorScheme) => {
      const box = page.getByRole("article", { name: "Permalink", exact: true });
      await hoverOver(
        box.getByRole("link", { name: "Anchored heading", exact: true }),
      );
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-heading/permalink-hover",
        }),
      );
    });
  });
});

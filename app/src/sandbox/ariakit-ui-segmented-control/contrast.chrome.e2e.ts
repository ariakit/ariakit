import { slugify } from "#app/lib/string.ts";
import {
  captureInView,
  capturePage,
  expectFocusVisible,
  expectMedia,
  forEachColorScheme,
  forEachColorSchemeOf,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // The thumb has an adaptive edge, which shows only in high contrast.
  test("page in high contrast @visual", async ({ page, visual }) => {
    await page.emulateMedia({ contrast: "more" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(prefers-contrast: more)");
      await capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-segmented-control/high-contrast",
      });
    });
  });

  // The color of the focus ring contrasts with the surface around the segment,
  // so the ring needs a gap to stand out from the selected surface. A glider
  // paints that surface in another element.
  for (const contrast of ["no-preference", "more"] as const) {
    test(`focus ring with ${contrast} contrast @visual`, async ({
      page,
      visual,
    }) => {
      await page.emulateMedia({ contrast });
      const titles = ["No surface", "Colors without a surface", "Inverted"];
      await forEachColorSchemeOf(page, titles, async (colorScheme) => {
        await expectMedia(page, `(prefers-contrast: ${contrast})`);
        for (const [title, name] of [
          ["No surface", "No surface"],
          ["Colors without a surface", "Brand without a surface"],
          ["Colors without a surface", "Inverted without a surface"],
          ["Colors without a surface", "Gliding without a surface"],
          ["Inverted", "Inverted"],
        ] as const) {
          const segment = page
            .getByRole("radiogroup", { name, exact: true })
            .getByRole("radio", { name: "List" });
          await tabTo(page, segment);
          await expectFocusVisible(segment);
          await captureInView({
            visual,
            box: page.getByRole("article", { name: title, exact: true }),
            colorScheme,
            item: `ariakit-ui-segmented-control/focus-${slugify(name)}-${contrast}`,
          });
        }
      });
    });
  }
});

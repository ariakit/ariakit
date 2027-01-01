import {
  captureInView,
  capturePage,
  expectMedia,
  forEachColorScheme,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import type { ColorScheme } from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({ page, visual, colorScheme, item: "ariakit-ui-tag/page" }),
    );
  });

  test("highlights the tag with focus @visual", async ({ page, visual }) => {
    const capture = async (colorScheme: ColorScheme) => {
      const box = page.getByRole("article", { name: "Colors" });
      const tag = box.getByRole("option", { name: "skipped" });
      await tag.click();
      await test.expect(tag).toBeFocused();
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-tag/focused-tag",
      });
    };
    await forEachColorSchemeOf(page, ["Colors"], capture);
    // Forced colors remove the fill, so an outline shows the focus.
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(page, ["Colors"], async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      await capture(colorScheme);
    });
  });
});

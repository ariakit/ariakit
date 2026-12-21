import {
  expectMedia,
  forEachColorScheme,
  getCapture,
  hoverOver,
  OVERLAY_CLIP_MARGIN,
} from "#app/test-utils/ariakit-ui.ts";
import { withDeferredVisualLoad } from "#app/test-utils/preview.ts";
import { tooltips } from "./tooltips.test-helper.ts";

// Forced colors paint each surface in the system colors, so the captures show
// the boundaries of the tooltips that differ only in color.
const colorItems = new Set(["inverted", "surface", "brand"]);

withDeferredVisualLoad(import.meta.dirname, async ({ id, test }) => {
  for (const { button, text, item } of tooltips) {
    if (!colorItems.has(item)) continue;
    test(`keeps a boundary on the ${item} tooltip in forced colors @visual`, async ({
      page,
      visual,
    }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await forEachColorScheme(page, async (colorScheme) => {
        await expectMedia(page, "(forced-colors: active)");
        await hoverOver(
          page.getByRole("button", { name: button, exact: true }),
        );
        const tooltip = page.getByRole("tooltip", { name: text, exact: true });
        await test.expect(tooltip).toBeVisible();
        await visual(
          getCapture(tooltip, colorScheme, {
            item: `${id}/forced-colors/${item}`,
            clipMargin: OVERLAY_CLIP_MARGIN,
          }),
        );
      });
    });
  }
});

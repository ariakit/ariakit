import {
  forEachColorScheme,
  getCapture,
  hoverOver,
  OVERLAY_CLIP_MARGIN,
} from "#app/test-utils/ariakit-ui.ts";
import { withDeferredVisualLoad } from "#app/test-utils/preview.ts";
import { tooltips } from "./tooltips.test-helper.ts";

withDeferredVisualLoad(import.meta.dirname, async ({ id, test }) => {
  for (const { button, text, item } of tooltips) {
    test(`shows the ${item} tooltip @visual`, async ({ page, visual }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        await hoverOver(
          page.getByRole("button", { name: button, exact: true }),
        );
        const tooltip = page.getByRole("tooltip", { name: text, exact: true });
        await test.expect(tooltip).toBeVisible();
        await visual(
          getCapture(tooltip, colorScheme, {
            item: `${id}/${item}`,
            clipMargin: OVERLAY_CLIP_MARGIN,
          }),
        );
      });
    });
  }
});

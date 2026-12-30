import { expect } from "@playwright/test";
import {
  forEachColorScheme,
  getViewportCapture,
} from "#app/test-utils/ariakit-ui.ts";
import { withDeferredVisualLoad } from "#app/test-utils/preview.ts";

withDeferredVisualLoad(import.meta.dirname, async ({ test }) => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.describe("captures", () => {
    test.describe.configure({ timeout: 120_000 });

    // WebKit cannot emulate forced colors. Keep this existing capture in the
    // two engines that apply the requested media feature.
    // https://github.com/ariakit/ariakit/issues/7532
    test("blurred header in forced colors @visual", async ({
      page,
      visual,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.emulateMedia({ forcedColors: "active" });
      await forEachColorScheme(page, async (colorScheme) => {
        await page.evaluate(() => window.scrollTo(0, 300));
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);
        await visual(
          getViewportCapture(
            page,
            colorScheme,
            "ariakit-ui-shell/forced-colors/blurred-header",
          ),
        );
      });
    });
  });
});

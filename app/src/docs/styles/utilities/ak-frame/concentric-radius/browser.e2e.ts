import { forEachColorScheme, getCapture } from "#app/test-utils/ariakit-ui.ts";
import { withDeferredVisualLoad } from "#app/test-utils/preview.ts";

withDeferredVisualLoad(import.meta.dirname, async ({ id, test }) => {
  test("figure @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      const figure = page.getByRole("figure");
      await test.expect(figure.locator("svg circle")).not.toHaveCount(0);
      await visual(getCapture(figure, colorScheme, { item: `${id}/figure` }));
    });
  });
});

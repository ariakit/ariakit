import {
  forEachColorScheme,
  getCapture,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ id, test }) => {
  // The block shows only the edges of the tabs and the code, and the pipe next
  // to the selected tab hides.
  test("shows the file tabs @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await test
        .expect(page.getByRole("tab", { name: "toggle.tsx", exact: true }))
        .toHaveAttribute("aria-selected", "true");
      await visual(
        getCapture(page.locator(".ui-code-block"), colorScheme, {
          item: `${id}/selected-file`,
        }),
      );
    });
  });
});

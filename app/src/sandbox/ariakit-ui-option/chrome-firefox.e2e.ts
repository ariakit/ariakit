import {
  captureInView,
  expectMedia,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // Forced colors replace the brand fill with the canvas color, so the system
  // highlight colors mark the focused option. A selected fill already has those
  // colors, so a ring marks its focus. The colors of a label and a badge give
  // way to the highlight colors, so their text stays readable.
  // https://github.com/ariakit/ariakit/issues/9360
  for (const [key, title] of [
    ["option-focus", "Focus on the option"],
    ["list-focus", "Focus on the list"],
  ] as const) {
    test(`shows the focused option in forced colors with ${key} @visual`, async ({
      page,
      visual,
    }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await forEachColorSchemeOf(page, [title], async (colorScheme) => {
        await expectMedia(page, "(forced-colors: active)");
        const box = page.getByRole("article", { name: title });
        const list = box.getByRole("listbox", { name: title });
        await list.getByRole("option", { name: "Share" }).focus();
        for (const name of ["Duplicate", "Archive", "Pin", "Remove"]) {
          await page.keyboard.press("ArrowDown");
          await test
            .expect(list.getByRole("option", { name }))
            .toHaveAttribute("data-focus-visible");
          await captureInView({
            visual,
            box,
            colorScheme,
            item: `ariakit-ui-option/forced-colors/${key}/${name.toLowerCase()}`,
          });
        }
      });
    });
  }
});

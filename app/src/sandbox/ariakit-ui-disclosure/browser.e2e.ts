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
        item: "ariakit-ui-disclosure/page",
      }),
    );
  });

  // https://github.com/ariakit/ariakit/issues/7478
  test("default shape on hover @visual", async ({ page, visual }) => {
    await forEachColorSchemeOf(page, ["Default"], async (colorScheme) => {
      const box = page.getByRole("article", { name: "Default", exact: true });
      const button = box.getByRole("button", {
        name: "What is Ariakit?",
        exact: true,
      });
      await button.click();
      await test.expect(button).toHaveAttribute("aria-expanded", "false");
      // Center before hovering so the capture does not move the button away
      // from the pointer.
      // https://github.com/ariakit/ariakit/pull/7494#discussion_r3995263559
      await box.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await hoverOver(button);
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-disclosure/default-hover",
        }),
      );
      await test.expect
        .poll(() => button.evaluate((node) => node.matches(":hover")))
        .toBe(true);
    });
  });
});

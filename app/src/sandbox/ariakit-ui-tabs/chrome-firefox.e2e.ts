import {
  captureInView,
  expectFocusVisible,
  expectMedia,
  forEachColorSchemeOf,
  getCapture,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

const forcedColorsCaptures = [
  ["edgeless", "Edgeless"],
  ["flat-tabs", "Flat tabs"],
  ["borderless-flat-tabs", "Borderless flat tabs"],
  ["without-outer-edge", "Without outer edge"],
  // The selected first folder meets the panel on the hidden root edge.
  ["without-outer-edge-first-tab", "Without outer edge", "Preview"],
  ["darkened-strip-without-outer-edge", "Darkened strip without outer edge"],
] as const;

withCaptures(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r3997273277
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r4000461790
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r4000913151
  // https://github.com/ariakit/ariakit/issues/7519
  // Forced colors also draw the transparent root edge of `$outerEdge={false}`
  // in the text color.
  test("keeps unselected tabs and hidden outer edges borderless in forced colors @visual", async ({
    page,
    visual,
  }) => {
    const titles = forcedColorsCaptures.map(([, title]) => title);
    await page.emulateMedia({ forcedColors: "active" });
    // Captures on the full sandbox left the test close to its time budget on
    // slow runners, so only the captured boxes load.
    // https://github.com/ariakit/ariakit/issues/8430
    await forEachColorSchemeOf(page, titles, async (colorScheme) => {
      for (const [key, title, tab = "Usage"] of forcedColorsCaptures) {
        const box = page.getByRole("article", { name: title, exact: true });
        const selected = box.getByRole("tab", { name: tab });
        await selected.click();
        await box.getByRole("heading", { name: title }).click();
        await test.expect(selected).toHaveAttribute("aria-selected", "true");
        await captureInView({
          visual,
          box,
          colorScheme,
          item: `ariakit-ui-tabs/forced-colors/${key}`,
        });
      }
    });
  });

  // Forced colors drop the shadow that covers the content past the frame of a
  // sticky row and behind its tabs, so the frame keeps that cover in the canvas
  // color.
  // https://github.com/ariakit/ariakit/pull/8553#discussion_r4656810061
  test("keeps the cover of a sticky frame in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Sticky tab row"],
      async (colorScheme) => {
        const box = page.getByRole("article", { name: "Sticky tab row" });
        const area = box.getByRole("group", {
          name: "Sticky tab row scroll area",
        });
        await area.evaluate((node) => {
          node.scrollTo({ top: 90, behavior: "instant" });
        });
        // The first line leaves the scroll area, so the scroll took effect.
        await test
          .expect(
            area.getByRole("checkbox", { name: "Preview line 1", exact: true }),
          )
          .not.toBeInViewport({ ratio: 1 });
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-tabs/forced-colors/sticky-row-scrolled",
          }),
        );
      },
    );
  });

  // Forced colors remove the focus fill, so a ring marks an unselected tab with
  // focus.
  // https://github.com/ariakit/ariakit/issues/9360
  for (const [key, title] of [
    ["flat", "Flat tabs without select on move"],
    ["folder", "Folder tabs"],
  ] as const) {
    test(`shows the focus of an unselected ${key} tab in forced colors @visual`, async ({
      page,
      visual,
    }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await forEachColorSchemeOf(page, [title], async (colorScheme) => {
        await expectMedia(page, "(forced-colors: active)");
        const box = page.getByRole("article", { name: title });
        const usage = box.getByRole("tab", { name: "Usage" });
        // Firefox leaves the modality of a click in place when an arrow key
        // moves focus, so the strip is reached with the keyboard.
        await tabTo(page, box.getByRole("tab", { name: "Code" }));
        await page.keyboard.press("ArrowRight");
        await expectFocusVisible(usage);
        await test.expect(usage).toHaveAttribute("aria-selected", "false");
        await captureInView({
          visual,
          box,
          colorScheme,
          item: `ariakit-ui-tabs/forced-colors/focused-tab/${key}`,
        });
      });
    });
  }
});

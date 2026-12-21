import {
  captureInView,
  expectFocusVisible,
  expectMedia,
  forEachColorScheme,
  forEachColorSchemeOf,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r4000661269
  test("keeps a filled control boundary in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Control surfaces"],
      async (colorScheme) => {
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Control surfaces",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/control-surfaces",
        });
      },
    );
  });

  test("keeps the boundary of badges in box slots in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Badges in box slots", "Disabled badges in box slots"],
      async (colorScheme) => {
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Badges in box slots",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/badges-in-box-slots",
        });
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Disabled badges in box slots",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/disabled-badges-in-box-slots",
        });
      },
    );
  });

  // https://github.com/ariakit/ariakit/pull/7500#discussion_r4000661269
  test("keeps joined selection boundaries and inherited widths in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Joined selection"],
      async (colorScheme) => {
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Joined selection",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/joined-selection",
        });
      },
    );
  });

  // https://github.com/ariakit/ariakit/issues/7476
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r3995296714
  test("keeps disabled layers borderless and preserves bevels in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Layer disabled"],
      async (colorScheme) => {
        await expectMedia(page, "(forced-colors: active)");
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Layer disabled",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/disabled-layer",
        });
      },
    );
  });

  // The cards disable their buttons through the native attribute, the recipe
  // class alone, a fieldset, and aria-disabled.
  // https://github.com/ariakit/ariakit/issues/7871
  test("uses the system disabled color in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      for (const [key, title] of [
        ["disabled", "Disabled"],
        ["disabled-upload-label", "Disabled upload label"],
        ["disabled-avatars", "Disabled avatars"],
        ["disabled-fieldset", "Disabled fieldset"],
        ["focusable-disabled", "Focusable disabled"],
      ] as const) {
        await captureInView({
          visual,
          box: page.getByRole("article", { name: title, exact: true }),
          colorScheme,
          item: `ariakit-ui-button/forced-colors/${key}`,
        });
      }
    });
  });

  // https://github.com/ariakit/ariakit/issues/7476
  // https://github.com/ariakit/ariakit/issues/7591
  test("keeps filled and bevel button boundaries in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      for (const [key, title] of [
        ["default", "Default"],
        ["lifted", "Lifted"],
        ["pushed", "Pushed"],
        ["contrast", "Contrast"],
        ["desaturated", "Desaturated"],
        ["brand", "Brand"],
        ["bevel", "Bevel"],
        ["inverted", "Inverted"],
        ["count-badge", "Count badge"],
        ["initial-avatar", "Initial avatar"],
      ] as const) {
        await captureInView({
          visual,
          box: page.getByRole("article", { name: title, exact: true }),
          colorScheme,
          item: `ariakit-ui-button/forced-colors/${key}`,
        });
      }
      const box = page.getByRole("article", {
        name: "Thick focus ring",
        exact: true,
      });
      const button = box.getByRole("button", { name: "Move", exact: true });
      await tabTo(page, button);
      await expectFocusVisible(button);
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-button/forced-colors/focus-ring",
      });
    });
  });

  // https://github.com/ariakit/ariakit/issues/7476
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r3996535606
  test("preserves explicit ring and inset button edges in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(page, ["Ring borders"], async (colorScheme) => {
      await captureInView({
        visual,
        box: page.getByRole("article", { name: "Ring borders", exact: true }),
        colorScheme,
        item: "ariakit-ui-button/forced-colors/ring-borders",
      });
    });
  });

  // Forced colors replace a pressed surface with the canvas color, so the
  // system highlight colors mark a pressed toggle.
  test("paints pressed toggles with the highlight colors in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Pressed toggles"],
      async (colorScheme) => {
        await captureInView({
          visual,
          box: page.getByRole("article", {
            name: "Pressed toggles",
            exact: true,
          }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/pressed-toggles",
        });
      },
    );
  });
});

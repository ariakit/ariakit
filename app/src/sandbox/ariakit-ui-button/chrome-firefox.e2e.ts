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
          box: page.getByRole("article", { name: "Control surfaces" }),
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
          box: page.getByRole("article", { name: "Joined selection" }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/joined-selection",
        });
      },
    );
  });

  // https://github.com/ariakit/ariakit/issues/7476
  // https://github.com/ariakit/ariakit/pull/7500#discussion_r3995296714
  test("keeps disabled layers borderless in forced colors @visual", async ({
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
          box: page.getByRole("article", { name: "Layer disabled" }),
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
  test("keeps filled button boundaries in forced colors @visual", async ({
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
      const box = page.getByRole("article", { name: "Thick focus ring" });
      const button = box.getByRole("button", { name: "Move" });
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
        box: page.getByRole("article", { name: "Ring borders" }),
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
          box: page.getByRole("article", { name: "Pressed toggles" }),
          colorScheme,
          item: "ariakit-ui-button/forced-colors/pressed-toggles",
        });
      },
    );
  });

  // Forced colors remove the focus fill, so a ring marks the focus. On a
  // pressed fill, which already has the highlight color, it has the color of
  // the text.
  // https://github.com/ariakit/ariakit/issues/9360
  test("shows the focus of highlighted buttons in forced colors @visual", async ({
    page,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorSchemeOf(
      page,
      ["Highlighted focus"],
      async (colorScheme) => {
        await expectMedia(page, "(forced-colors: active)");
        const box = page.getByRole("article", { name: "Highlighted focus" });
        for (const name of ["Duplicate", "Pin"]) {
          const button = box.getByRole("button", { name });
          await tabTo(page, button);
          await expectFocusVisible(button);
          await captureInView({
            visual,
            box,
            colorScheme,
            item: `ariakit-ui-button/forced-colors/highlighted-focus/${name.toLowerCase()}`,
          });
        }
      },
    );
  });
});

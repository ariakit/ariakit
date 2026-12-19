import {
  captureInView,
  capturePage,
  expectFocusVisible,
  expectMedia,
  forEachColorScheme,
  forEachColorSchemeOf,
  getCapture,
  hoverOver,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ query, test }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-checkbox/page",
      }),
    );
  });

  // Hover darkens the selected fill. On dark surfaces, the neutral edge keeps
  // the darker fill apart from the surface.
  test("shows hover on a checked box @visual", async ({ page, q, visual }) => {
    await forEachColorSchemeOf(page, ["Default"], async (colorScheme) => {
      const box = q.article("Default");
      await hoverOver(query(box).checkbox("Select row"));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-checkbox/checked-hover",
        }),
      );
    });
  });

  // High contrast raises the edge floor, and hover still darkens the fill.
  test("shows hover on a checked box in high contrast @visual", async ({
    page,
    q,
    visual,
  }) => {
    await page.emulateMedia({ contrast: "more" });
    await forEachColorSchemeOf(page, ["Default"], async (colorScheme) => {
      await expectMedia(page, "(prefers-contrast: more)");
      const box = q.article("Default");
      await hoverOver(query(box).checkbox("Select row"));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-checkbox/checked-hover",
        }),
      );
    });
  });

  // A field row has its own hover rule, so it needs the same result.
  test("shows hover on a checked switch from its row @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Switch mark"], async (colorScheme) => {
      const box = q.article("Switch mark");
      await test.expect(query(box).switch("On")).toBeChecked();
      await hoverOver(query(box).text("On"));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-checkbox/checked-switch-hover",
        }),
      );
    });
  });

  test("draws the ring of a focused field on its box @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Checkbox field"],
      async (colorScheme) => {
        const box = q.article("Checkbox field");
        const input = query(box).checkbox("Remember me");
        await tabTo(page, input);
        await expectFocusVisible(input);
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-checkbox/focused-field-ring",
        });
      },
    );
  });

  // The check of an unchecked chip is hidden, so the ring of the card alone
  // shows the focus of its input.
  test("draws the ring of a focused chip whose check is hidden @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Centered filter chips"],
      async (colorScheme) => {
        const box = q.article("Centered filter chips");
        const docs = query(box).checkbox("Docs");
        await test.expect(docs).not.toBeChecked();
        await tabTo(page, docs);
        await expectFocusVisible(docs);
        const card = await docs.evaluate((input) => {
          const label = input.closest("label");
          const check = label?.querySelector(".ui-choice-card-check");
          if (!label || !check) return null;
          const { outlineStyle, outlineWidth } = getComputedStyle(label);
          return {
            outlineStyle,
            outlineWidth,
            scale: getComputedStyle(check).scale,
          };
        });
        test.expect(card).toEqual({
          outlineStyle: "solid",
          outlineWidth: "2px",
          scale: "0",
        });
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-checkbox/centered-chip-focus",
        });
      },
    );
  });

  // The card draws the focus ring of its input, so keyboard focus on the input
  // ranks Italic above the checked Bold in the joined group, also under the
  // pointer, and Bold doesn't cover the ring.
  test("keeps the ring of a focused joined card above a checked neighbor @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Joined segmented cards"],
      async (colorScheme) => {
        const group = q.group("Text style");
        const italic = query(group).checkbox("Italic");
        await tabTo(page, italic);
        await expectFocusVisible(italic);
        await hoverOver(italic);
        await visual(
          getCapture(group, colorScheme, {
            item: "ariakit-ui-checkbox/joined-segmented-cards/focus-hover",
          }),
        );
      },
    );
  });
});

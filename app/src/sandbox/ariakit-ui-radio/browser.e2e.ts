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
      capturePage({ page, visual, colorScheme, item: "ariakit-ui-radio/page" }),
    );
  });

  test("lights an enabled card on hover @visual", async ({ page, visual }) => {
    await forEachColorSchemeOf(page, ["Cards"], async (colorScheme) => {
      const box = page.getByRole("article", { name: "Cards", exact: true });
      // The card is the label around the hidden input.
      await hoverOver(
        box
          .getByRole("radio", { name: "Hobby", exact: true })
          .locator("xpath=.."),
      );
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-radio/enabled-card-hover",
        }),
      );
    });
  });

  // A click can't change a checked radio, so hovering it, its row, or its card
  // doesn't light it.
  test("keeps a checked radio unlit on hover @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Group"], async (colorScheme) => {
      const box = page.getByRole("article", { name: "Group", exact: true });
      await hoverOver(box.getByText("Pro", { exact: true }));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-radio/checked-field-hover",
        }),
      );
    });
  });

  // Outside a field row, the input's own hover rule lights it.
  test("keeps a checked inline radio unlit on hover @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Inline radios"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Inline radios",
        exact: true,
      });
      await hoverOver(box.getByRole("radio", { name: "Office", exact: true }));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-radio/checked-inline-hover",
        }),
      );
    });
  });

  test("keeps a checked card unlit on hover @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Cards"], async (colorScheme) => {
      const box = page.getByRole("article", { name: "Cards", exact: true });
      await hoverOver(
        box
          .getByRole("radio", { name: "Pro", exact: true })
          .locator("xpath=.."),
      );
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-radio/checked-card-hover",
        }),
      );
    });
  });

  test("keeps a card of a disabled grid unlit on hover @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Disabled card grid"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Disabled card grid",
          exact: true,
        });
        await hoverOver(
          box
            .getByRole("radio", { name: "Hobby", exact: true })
            .locator("xpath=.."),
        );
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-radio/disabled-card-hover",
          }),
        );
      },
    );
  });
});

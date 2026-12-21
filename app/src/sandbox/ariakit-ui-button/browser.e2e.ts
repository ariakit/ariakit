import {
  captureInView,
  capturePage,
  expectFocusVisible,
  forEachColorScheme,
  forEachColorSchemeOf,
  getCapture,
  hoverOver,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // The page capture also keeps the static states of the button group fixture
  // under visual regression: joined borders, kept corners and the selected
  // surface.
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3972227948
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974550181
  // https://github.com/ariakit/ariakit/issues/7466
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-button/page",
      }),
    );
  });

  test("shows the thick focus ring on keyboard focus @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Thick focus ring"],
      async (colorScheme) => {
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
          item: "ariakit-ui-button/thick-focus-ring",
        });
      },
    );
  });

  test("moves the segmented control selection to the clicked radio @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Segmented control"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Segmented control",
          exact: true,
        });
        const grid = box
          .getByRole("radiogroup", { name: "View", exact: true })
          .getByRole("radio", { name: "Grid", exact: true });
        await grid.click();
        await test.expect(grid).toBeChecked();
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-button/segmented-control-click",
        });
      },
    );
  });

  // A hovered control owns both of its shared edges, so each one takes the
  // hovered surface instead of darkening where two borders overlap.
  // https://github.com/ariakit/ariakit/issues/7466
  for (const [key, title] of [
    ["horizontal", "Horizontal"],
    ["joined-vertical", "Joined vertical"],
  ] as const) {
    test(`tints both shared edges of the hovered middle control in ${title} @visual`, async ({
      page,
      visual,
    }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        const group = page.getByRole("group", { name: title, exact: true });
        await hoverOver(
          group.getByRole("button", { name: "Week", exact: true }),
        );
        await visual(
          getCapture(group, colorScheme, {
            item: `ariakit-ui-button/shared-edge-hover/${key}`,
          }),
        );
      });
    });
  }

  // Selection comes before hover, so the hovered Month doesn't take the edge
  // that it shares with the current Week.
  test("keeps the shared edges of the current control while a neighbor is hovered @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Joined selection"],
      async (colorScheme) => {
        const group = page.getByRole("group", {
          name: "Joined selection",
          exact: true,
        });
        await hoverOver(
          group.getByRole("button", { name: "Month", exact: true }),
        );
        await visual(
          getCapture(group, colorScheme, {
            item: "ariakit-ui-button/joined-selection/neighbor-hover",
          }),
        );
      },
    );
  });

  // Focus comes before selection, so the current Week, which is later in the
  // DOM, doesn't cover the focus ring of Day. Hover on the focused Day must not
  // lower it below the current Week.
  test("shows the whole focus ring of a hovered control beside the current control @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Joined selection"],
      async (colorScheme) => {
        const group = page.getByRole("group", {
          name: "Joined selection",
          exact: true,
        });
        const day = group.getByRole("button", { name: "Day", exact: true });
        await tabTo(page, day);
        await expectFocusVisible(day);
        await hoverOver(day);
        await visual(
          getCapture(group, colorScheme, {
            item: "ariakit-ui-button/joined-selection/focus-hover",
          }),
        );
      },
    );
  });
});

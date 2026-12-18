import {
  captureInView,
  capturePage,
  expectFocusVisible,
  forEachColorScheme,
  forEachColorSchemeOf,
  getCapsOffset,
  getCapture,
  hoverOver,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { examples } from "#app/test-utils/preview.ts";

withCaptures(import.meta.dirname, async ({ query, test }) => {
  // Each engine rounds the half-leading of a line box its own way, so the badge
  // text centers only once its box is trimmed to the capitals.
  // https://github.com/ariakit/ariakit/issues/7588
  test("centers the badge text in its slot", async ({ q }) => {
    const text = query(q.article("Count badge")).text("12");
    await test.expect(text).toBeVisible();
    test.expect(await getCapsOffset(text)).toBeCloseTo(0, 1);
  });

  // The press lands on the text of the button, which is its last child. WebKit
  // starts the next sequential focus navigation from that text.
  // https://bugs.webkit.org/show_bug.cgi?id=316027
  test(
    "moves the focus to the button before it with Shift+Tab after a click on its text",
    examples("Layer disabled"),
    async ({ page, q }) => {
      const box = q.article("Layer disabled");
      const apply = query(box).button("Apply action");
      await apply.click();
      await test.expect(apply).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await test.expect(query(box).button("Cancel action")).toBeFocused();
      // The clicked button stays in the tab order.
      await page.keyboard.press("Tab");
      await test.expect(apply).toBeFocused();
    },
  );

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
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Thick focus ring"],
      async (colorScheme) => {
        const box = q.article("Thick focus ring");
        const button = query(box).button("Move");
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
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Segmented control"],
      async (colorScheme) => {
        const box = q.article("Segmented control");
        const grid = query(query(box).radiogroup("View")).radio("Grid");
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
      q,
      visual,
    }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        const group = q.group(title);
        await hoverOver(query(group).button("Week"));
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
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Joined selection"],
      async (colorScheme) => {
        const group = q.group("Joined selection");
        await hoverOver(query(group).button("Month"));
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
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Joined selection"],
      async (colorScheme) => {
        const group = q.group("Joined selection");
        const day = query(group).button("Day");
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

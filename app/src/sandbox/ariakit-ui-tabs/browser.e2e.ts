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
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({ page, visual, colorScheme, item: "ariakit-ui-tabs/page" }),
    );
  });

  test("keeps the frame of the panel around the content that scrolls under a sticky row @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Sticky tab row"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Sticky tab row",
          exact: true,
        });
        const area = box.getByRole("group", {
          name: "Sticky tab row scroll area",
          exact: true,
        });
        const firstLine = area.getByText("Preview line 1", { exact: true });
        await area.hover();
        await page.mouse.wheel(0, 90);
        // The first line leaves the scroll area, so the scroll took effect.
        await test.expect(firstLine).not.toBeInViewport({ ratio: 1 });
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-tabs/sticky-row-scrolled",
          }),
        );
      },
    );
  });

  test("shows what is under the strip of a transparent root @visual", async ({
    page,
    visual,
  }) => {
    const title = "Transparent tabs over a pattern";
    await forEachColorSchemeOf(page, [title], (colorScheme) =>
      visual(
        getCapture(
          page.getByRole("article", { name: title, exact: true }),
          colorScheme,
          {
            item: "ariakit-ui-tabs/transparent-pattern",
          },
        ),
      ),
    );
  });

  // A negative distance puts the bar over its tab, so the bar inverts from the
  // tab instead of the tab list.
  test("paints a bar over its tab @visual", async ({ page, visual }) => {
    for (const contrast of ["no-preference", "more"] as const) {
      await page.emulateMedia({ contrast });
      await forEachColorSchemeOf(
        page,
        ["Bar placement"],
        async (colorScheme) => {
          const distance = page.getByRole("combobox", {
            name: "Tab bar distance",
            exact: true,
          });
          await distance.selectOption("-3px");
          await test.expect(distance).toHaveValue("-3px");
          await captureInView({
            visual,
            box: page.getByRole("article", {
              name: "Bar placement",
              exact: true,
            }),
            colorScheme,
            item: "ariakit-ui-tabs/bar-over-tab",
          });
        },
      );
    }
  });

  test("paints the hover pill on a hovered tab @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Folder tabs"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Folder tabs",
        exact: true,
      });
      // A synthesized pointer move that scrolls the strip into view does not
      // apply :hover in WebKit until the pointer enters another element, so the
      // pointer passes over Usage on its way to Preview.
      await box.getByRole("tab", { name: "Usage", exact: true }).hover();
      await hoverOver(box.getByRole("tab", { name: "Preview", exact: true }));
      await visual(
        getCapture(box, colorScheme, { item: "ariakit-ui-tabs/hovered-tab" }),
      );
    });
  });

  test("paints the focus pill on a tab without selecting it @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Folder tabs"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Folder tabs",
        exact: true,
      });
      const usage = box.getByRole("tab", { name: "Usage", exact: true });
      // Firefox leaves the modality of a click in place when an arrow key moves
      // focus, so the strip is reached with the keyboard.
      await tabTo(page, box.getByRole("tab", { name: "Code", exact: true }));
      await page.keyboard.press("ArrowRight");
      await expectFocusVisible(usage);
      await test.expect(usage).toHaveAttribute("aria-selected", "false");
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-tabs/focused-tab",
      });
    });
  });

  // The root edge cuts the curve of the selected first tab. The focus edge
  // thickens the tab sides, so the side border that closes the cut thickens
  // with them.
  test("paints the focus edge along a cut folder curve @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["With padding"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "With padding",
        exact: true,
      });
      const preview = box.getByRole("tab", { name: "Preview", exact: true });
      await tabTo(page, preview);
      await expectFocusVisible(preview);
      await test.expect(preview).toHaveAttribute("aria-selected", "true");
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-tabs/focused-cut-folder-tab",
      });
    });
  });

  // A panel without a tab stop inside takes the focus. The panels draw its ring
  // on their edge, over the seam with the selected folder, instead of the
  // browser ring around the text of the panel.
  test("paints the focus ring of a panel on the edge of the panels @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Folder tabs"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Folder tabs",
        exact: true,
      });
      await tabTo(page, box.getByRole("tab", { name: "Code", exact: true }));
      await page.keyboard.press("Tab");
      await expectFocusVisible(
        box.getByRole("tabpanel", { name: "Code", exact: true }),
      );
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-tabs/focused-panel",
      });
    });
  });

  // A strip outside a carousel has no layer, so its folder stacks with the
  // panels, which go up to it with focus. The ring crosses the folder.
  test("paints the focus ring of a scrollable panel across a static folder @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Static folder over a scrollable panel"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Static folder over a scrollable panel",
          exact: true,
        });
        const panel = box.getByRole("region", {
          name: "notes.md",
          exact: true,
        });
        await tabTo(page, panel);
        await expectFocusVisible(panel);
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-tabs/focused-static-folder-panel",
        });
      },
    );
  });

  // The panels turn off the outline of a focused tab panel inside, whose ring
  // they draw. A tab panel that draws the ring of a field in it keeps it.
  // https://github.com/ariakit/ariakit/pull/8610#discussion_r4715147068
  test("keeps the ring that a tab panel draws for a field in it @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Tab panel with the ring of its field"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Tab panel with the ring of its field",
          exact: true,
        });
        const field = box.getByRole("textbox", {
          name: "Monday note",
          exact: true,
        });
        await tabTo(page, field);
        await expectFocusVisible(field);
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-tabs/focused-field-panel",
        });
      },
    );
  });

  // Focus kept the selected offset of flat and bevel tabs, so the brand fill
  // fell under 3:1 against a dark strip, also while hovered. Without the
  // offset, a selected push alone lightens the fill under 3:1 in light mode.
  // https://github.com/ariakit/ariakit/issues/8101
  test("removes the selected lift from a focused tab @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Bar placement", "Flat tabs"],
      async (colorScheme) => {
        const placement = page.getByRole("article", {
          name: "Bar placement",
          exact: true,
        });
        const pushed = placement.getByRole("tab", {
          name: "Preview",
          exact: true,
        });
        // Firefox makes this overflowing strip a tab stop, and focusing it
        // clears the active tab, so the Tab back from it would skip the tabs.
        // Arrow keys reach the tab with the keyboard.
        await pushed.focus();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowLeft");
        await expectFocusVisible(pushed);
        await test.expect(pushed).toHaveAttribute("aria-selected", "true");
        await captureInView({
          visual,
          box: placement,
          colorScheme,
          item: "ariakit-ui-tabs/focused-pushed-tab",
        });
        const box = page.getByRole("article", {
          name: "Flat tabs",
          exact: true,
        });
        const code = box.getByRole("tab", { name: "Code", exact: true });
        await tabTo(page, code);
        await expectFocusVisible(code);
        await test.expect(code).toHaveAttribute("aria-selected", "true");
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-tabs/focused-selected-tab",
        });
        await hoverOver(code);
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-tabs/focused-hovered-selected-tab",
          }),
        );
      },
    );
  });

  // The hover offset darkened the brand fill of a focused unselected flat tab
  // under 3:1 against a dark strip.
  // https://github.com/ariakit/ariakit/issues/8111
  test("keeps the focus fill of a hovered unselected tab @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Flat tabs without select on move"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Flat tabs without select on move",
          exact: true,
        });
        const usage = box.getByRole("tab", { name: "Usage", exact: true });
        await hoverOver(usage);
        await tabTo(page, box.getByRole("tab", { name: "Code", exact: true }));
        await page.keyboard.press("ArrowRight");
        await expectFocusVisible(usage);
        await test.expect(usage).toHaveAttribute("aria-selected", "false");
        await test.expect
          .poll(() => usage.evaluate((node) => node.matches(":hover")))
          .toBe(true);
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-tabs/focused-hovered-tab",
          }),
        );
      },
    );
  });
});

import type { Locator } from "@playwright/test";
import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import {
  captureInView,
  capturePage,
  expectFocusVisible,
  forEachColorScheme,
  forEachColorSchemeOf,
  getCapture,
  hoverOver,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";
import { waitForFonts } from "#app/test-utils/visual.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  test("shares cell border geometry with focus without adding hover edges @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Cell edge override"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Cell edge override",
          exact: true,
        });

        const checkbox = box.getByRole("checkbox", {
          name: "Show all borders on Failed cells",
          exact: true,
        });
        await checkbox.check();
        for (const name of ["Plain cell edges", "Colored cell edges"]) {
          await hoverOver(
            box
              .getByRole("table", { name, exact: true })
              .getByRole("cell", { name: "Failed", exact: true }),
          );
        }
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-table/cell-edge/hover",
          }),
        );
        await checkbox.focus();
        await page.keyboard.press("Tab");
        await expectFocusVisible(
          box
            .getByRole("table", { name: "Plain cell edges", exact: true })
            .getByRole("cell", { name: "Failed", exact: true }),
        );
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-table/cell-edge/focus",
          }),
        );
      },
    );
  });

  test("shares row borders with focus across hover, selection, and pinned cells @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Row edge override"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Row edge override",
          exact: true,
        });

        const checkbox = box.getByRole("checkbox", {
          name: "Show all borders on Failed row",
          exact: true,
        });
        const row = box.getByRole("row", {
          name: "Failed Needs review",
          exact: true,
        });
        await checkbox.check();
        await hoverOver(row);
        await box
          .getByRole("checkbox", { name: "Select Failed row", exact: true })
          .check();
        await test.expect(row).toHaveAttribute("aria-selected", "true");
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-table/row-edge/selected",
          }),
        );
        await checkbox.uncheck();
        await checkbox.check();
        await checkbox.focus();
        await page.keyboard.press("Tab");
        await expectFocusVisible(row);
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-table/row-edge/focus",
          }),
        );
      },
    );
  });

  // https://github.com/ariakit/ariakit/pull/7498#discussion_r3998333745
  test("paints row borders above pinned cells while scrolling @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Row edge override"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Row edge override",
          exact: true,
        });

        await box
          .getByRole("checkbox", { name: "Scroll row borders", exact: true })
          .check();
        const scroller = box.getByRole("grid").locator("xpath=..");
        const cases = [
          {
            key: "failed-static",
            name: "Failed Needs review",
            focus: false,
          },
          {
            key: "failed-focus",
            name: "Failed Needs review",
            focus: true,
          },
          {
            key: "pending-static",
            name: "Pending Ready to test",
            focus: false,
          },
        ];
        for (const { key, name, focus } of cases) {
          const row = box.getByRole("row", { name, exact: true });
          await scroller.evaluate((node) => {
            node.scrollLeft = 0;
          });
          await box
            .getByRole("checkbox", {
              name: "Show all borders on Failed row",
              exact: true,
            })
            .focus();
          if (focus) {
            await page.keyboard.press("Tab");
            await row.focus();
            await expectFocusVisible(row);
          }
          await hoverOver(
            box.getByRole("checkbox", {
              name: "Scroll row borders",
              exact: true,
            }),
          );
          await scroller.evaluate((node) => {
            node.scrollLeft = (node.scrollWidth - node.clientWidth) / 2;
          });
          await test.expect
            .poll(() => scroller.evaluate((node) => node.scrollLeft))
            .toBeGreaterThan(0);
          await visual(
            getCapture(box, colorScheme, {
              item: `ariakit-ui-table/scrolled-row/${key}`,
            }),
          );
        }
      },
    );
  });

  // The narrow containers of the fixture tables let the cells scroll under the
  // pinned ones. A pinned cell must paint the row's surface, which the row
  // shows through the ordinary cells, at rest and in every row state.
  const scrollCellsUnderPinnedCell = async (table: Locator) => {
    const scroller = table.locator("xpath=..");
    const scrollLeft = await scroller.evaluate((node) => {
      node.scrollLeft = node.scrollWidth;
      return node.scrollLeft;
    });
    test.expect(scrollLeft).toBeGreaterThan(0);
  };

  // The page capture also keeps the cell layers and the inherited column styles
  // of the table fixtures under visual regression.
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3972228648
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974548937
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974552570
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({ page, visual, colorScheme, item: "ariakit-ui-table/page" }),
    );
  });

  test("draws a focused cell's ring inside the cell @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Selected rows"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Selected rows",
        exact: true,
      });

      await box
        .getByRole("checkbox", { name: "Select all rows", exact: true })
        .focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowRight");
      await expectFocusVisible(
        box.getByRole("rowheader", { name: "Glider", exact: true }),
      );
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-table/focused-cell-ring",
      });
    });
  });

  // The last row draws no line below it, and its ring follows the container's
  // rounded bottom corners inside its 1px border.
  test("rounds the ring of the focused last row @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Focusable rows"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Focusable rows",
          exact: true,
        });
        await box.getByRole("row", { name: /^Button / }).focus();
        await page.keyboard.press("End");
        await expectFocusVisible(box.getByRole("row", { name: /^Table / }));
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-table/focused-last-row-ring",
        });
      },
    );
  });

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3972228648
  test("shows the hovered row through ordinary cells @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Table cell layer"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Table cell layer",
          exact: true,
        });
        await scrollCellsUnderPinnedCell(box.getByRole("grid"));
        await hoverOver(box.getByText("Disabled surface", { exact: true }));
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-table/hovered-row-through-cells",
          }),
        );
      },
    );
  });

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3972228648
  test("shows the selected row through ordinary cells @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Table cell layer"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Table cell layer",
          exact: true,
        });
        await scrollCellsUnderPinnedCell(box.getByRole("grid"));
        await box
          .getByRole("checkbox", { name: "Select row", exact: true })
          .check();
        await test
          .expect(box.getByRole("row"))
          .toHaveAttribute("aria-selected", "true");
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-table/selected-row-through-cells",
        });
      },
    );
  });

  // The head cell sets the pinned column, and the body and foot cells inherit
  // it, so the names stay over the scrolled columns in every row group.
  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974552570
  test("keeps the names pinned over the scrolled columns @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Table rows"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Table rows",
        exact: true,
      });
      await scrollCellsUnderPinnedCell(
        box.getByRole("table", { name: "Team hours", exact: true }),
      );
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-table/pinned-names",
      });
    });
  });

  // https://github.com/ariakit/ariakit/pull/5240#discussion_r3974552570
  test("scrolls the names with the columns when they are unpinned @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Table rows"], async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Table rows",
        exact: true,
      });
      const pin = box.getByRole("checkbox", {
        name: "Pin contributor names",
        exact: true,
      });
      await pin.uncheck();
      await test.expect(pin).not.toBeChecked();
      await scrollCellsUnderPinnedCell(
        box.getByRole("table", { name: "Team hours", exact: true }),
      );
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-table/unpinned-names",
      });
    });
  });

  // Capture tests load this page through forEachColorSchemeOf. A box with
  // another size would change their images, and a browser that reserves room
  // for a scrollbar could size the shorter page differently.
  test("keeps the size of an example on the isolated page", async ({
    page,
  }) => {
    const box = page.getByRole("article", {
      name: "Row edge override",
      exact: true,
    });
    const getSize = () =>
      box.evaluate((node) => {
        const { width, height } = node.getBoundingClientRect();
        return { width, height };
      });
    const size = await getSize();
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      errors.push(message.text());
    });
    await page.goto(`${page.url()}isolated/?example=Row+edge+override`);
    await page.waitForFunction(isPreviewHydrated);
    await waitForFonts(page);

    await test.expect(page.getByRole("article")).toHaveCount(1);
    test.expect(await getSize()).toEqual(size);
    test.expect(errors).toEqual([]);
  });
});

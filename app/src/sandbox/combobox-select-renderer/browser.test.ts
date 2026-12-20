import { beforeEach, describe, expect, test } from "vitest";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";
import { addStyle, flushFrames } from "#app/test-utils/browser.ts";
import { hideShelves, isReact18, showShelves } from "./renderer.test-helper.ts";

beforeEach(hideShelves);

/**
 * Sets the scroll position of the list around the row, so that the end of the
 * row is the given distance below the view. The scroll has no wheel or touch
 * event, as a scrollbar drag, so it does not release the active item.
 */
function scrollRowToEnd(row: Locator, distance: number) {
  const element = row.element();
  const list = element.closest<HTMLElement>("[role=region]");
  if (!list) return Number.NaN;
  if (!("offsetTop" in element)) return Number.NaN;
  const bottom = element.offsetTop + element.offsetHeight;
  list.scrollTop = bottom - list.clientHeight - distance;
  return list.scrollTop;
}

// https://github.com/ariakit/ariakit/issues/7805
test("renders horizontal items when the popup also clips vertical overflow", async () => {
  await page.getByRole("combobox", { name: "Clipped fruit" }).click();
  const list = page.getByRole("listbox", { name: "Clipped fruit" });
  await expect.element(list).not.toHaveAttribute("data-placing");
  // Setting the offset exercises the same scroll event as a scrollbar drag,
  // without a wheel delta that varies between browser engines.
  list.element().scrollLeft = 3000;
  await expect
    .element(page.getByRole("option", { name: "Fruit 33" }))
    .toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7628
test("keeps a far typeahead move in view when items have different sizes", async () => {
  const uganda = page.getByRole("option", { name: "Uganda" });

  await page.getByRole("combobox", { name: "Country" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Country" }))
    .not.toHaveAttribute("data-placing");

  await userEvent.keyboard("u");
  await expect.element(uganda).toHaveAttribute("data-active-item");
  // The first scroll goes to an estimated offset that shows the item, so an
  // immediate check could pass before the item moves. The renderer handles that
  // scroll on the next animation frame and measures the items it then renders
  // on the frame after.
  await flushFrames();

  // Items that are not measured yet keep fractional estimated offsets, so the
  // ratio allows for subpixel clipping at the scroller edge.
  await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7628
test("keeps a far upward typeahead move in view when items have different sizes", async () => {
  const denmark = page.getByRole("option", { name: "Denmark" });

  await page.getByRole("combobox", { name: "Country" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Country" }))
    .not.toHaveAttribute("data-placing");

  // Measure the tall items at the end first, so the estimate for the items near
  // the start becomes too large.
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("option", { name: "Zambia" }))
    .toHaveAttribute("data-active-item");
  // The renderer drops the first window when it handles the scroll.
  await expect
    .element(page.getByRole("option", { name: "Australia" }))
    .toHaveLength(0);
  // It then measures the items of the new window, and the measured sizes move
  // the window once more. No rendered state shows the end of those two rounds,
  // and the move below must start from measured tall items.
  await flushFrames();

  await userEvent.keyboard("d");
  await expect.element(denmark).toHaveAttribute("data-active-item");
  // See the downward test above for these frames.
  await flushFrames();

  // Without the ratio, an item that is almost completely clipped at the
  // scroller edge would still count as in view.
  await expect.element(denmark).toBeInViewport({ ratio: 0.9 });
});

for (const gesture of ["wheel", "touchmove"]) {
  // https://github.com/ariakit/ariakit/issues/7628
  test(`does not adjust the scroll position after a ${gesture} scroll by the user`, async () => {
    const listbox = page.getByRole("listbox", { name: "Country" });
    const romania = page.getByRole("option", { name: "Romania" });

    await page.getByRole("combobox", { name: "Country" }).click();
    await expect.element(listbox).not.toHaveAttribute("data-placing");
    await userEvent.keyboard("u");
    await expect
      .element(page.getByRole("option", { name: "Uganda" }))
      .toHaveAttribute("data-active-item");
    // See the downward test above for these frames.
    await flushFrames();

    // The far move leaves measured items around Uganda. Each move up from there
    // measures one more item, so the fifth move puts the active item at the top
    // edge, below items that are not measured.
    const names = ["Turkey", "Thailand", "Sweden", "Spain", "Romania"];
    for (const name of names) {
      const option = page.getByRole("option", { name });
      // A move up needs the item above the active item. The renderer renders
      // that item on the frame after the list scrolls.
      await expect.element(option).toBeInTheDocument();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(option).toHaveAttribute("data-active-item");
    }
    await expect.element(romania).toBeInViewport({ ratio: 0.9 });

    // The position of the active item in the list content, which does not
    // change when the list scrolls.
    const getOffset = () => {
      const element = romania.element();
      const list = element.closest("[role=listbox]");
      if (!list) return Number.NaN;
      const listTop = list.getBoundingClientRect().top;
      const top = element.getBoundingClientRect().top;
      return top - listTop + list.scrollTop;
    };
    const offset = getOffset();

    // A real wheel needs the pointer over the list, where some engines then
    // make the item under the pointer the active item, and the desktop projects
    // have no touch input. The page dispatches the gesture event and scrolls by
    // the same distance, so the test covers only the scroll. The distance keeps
    // the active item in view, and it brings in items that the renderer has not
    // measured yet.
    const list = listbox.element();
    list.dispatchEvent(new Event(gesture, { bubbles: true }));
    list.scrollBy({ top: -60 });
    const scrollTop = list.scrollTop;
    // The renderer measures the items that enter above the active item, which
    // moves the active item down, past the bottom edge.
    await expect.poll(getOffset).not.toBe(offset);

    // The scroll position must not follow the active item.
    expect(listbox.element().scrollTop).toBe(scrollTop);
  });
}

// https://github.com/ariakit/ariakit/issues/7628
test("does not scroll to a partly visible active item when the renderer measures other items", async () => {
  const listbox = page.getByRole("listbox", { name: "Country" });
  const uganda = page.getByRole("option", { name: "Uganda" });

  await page.getByRole("combobox", { name: "Country" }).click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  await userEvent.keyboard("u");
  await expect.element(uganda).toHaveAttribute("data-active-item");
  // See the downward test above for these frames.
  await flushFrames();
  await expect.element(uganda).toBeInViewport({ ratio: 0.9 });

  // A scroll without a wheel or touch event, as a scrollbar drag makes, does
  // not release the active item. The distance leaves part of the active item in
  // view at the top edge, and it brings in items after it that the renderer has
  // not measured yet.
  const list = listbox.element();
  list.scrollBy({ top: 160 });
  const scroll = { top: list.scrollTop, height: list.scrollHeight };
  // The measured sizes of those items change the size of the list content, but
  // they do not move the active item.
  await expect
    .poll(() => listbox.element().scrollHeight)
    .not.toBe(scroll.height);

  // Without a move, the active item stays partly out of view.
  expect(listbox.element().scrollTop).toBe(scroll.top);
});

// https://github.com/ariakit/ariakit/issues/7628
test("keeps a far typeahead move in view in a grouped list when items have different sizes", async () => {
  const uganda = page.getByRole("option", { name: "Uganda" });

  await page.getByRole("combobox", { name: "Grouped country" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Grouped country" }))
    .not.toHaveAttribute("data-placing");

  // Uganda is the third item of its group, so the measured sizes move it twice:
  // its group moves in the list, and it moves in its group.
  await userEvent.keyboard("u");
  await expect.element(uganda).toHaveAttribute("data-active-item");
  // See the downward test above for these frames.
  await flushFrames();

  await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7628
test("keeps a far typeahead move in view when the measured sizes make the list shorter", async () => {
  const peru = page.getByRole("option", { name: "Peru" });

  await page.getByRole("combobox", { name: "Tall first country" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Tall first country" }))
    .not.toHaveAttribute("data-placing");

  // The tall items at the start make the estimate for the other items too
  // large. When the renderer measures the short items around Peru, the list
  // ends before the scroll position, so the browser moves the scroll position
  // back.
  await userEvent.keyboard("p");
  await expect.element(peru).toHaveAttribute("data-active-item");
  // See the downward test above for these frames.
  await flushFrames();

  await expect.element(peru).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7628
test("does not clip a far typeahead move when the renderer scrolls back in several steps", async () => {
  const latvia = page.getByRole("option", { name: "Latvia" });

  await page.getByRole("combobox", { name: "Tall first country" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Tall first country" }))
    .not.toHaveAttribute("data-placing");

  // Safari adds up the fractions of scroll distances only when it renders no
  // frame between the scrolls, as on a page that is idle when the user presses
  // the key. No state shows that the frames of the open ended. 100 ms is six
  // frames at 60 Hz.
  await new Promise((resolve) => setTimeout(resolve, 100));
  await userEvent.keyboard("l");
  await expect.element(latvia).toHaveAttribute("data-active-item");
  // See the downward test above for these frames.
  await flushFrames();

  // The added fractions clip 2 px or more of the 24 px of the item, so this
  // ratio allows for less clipping than the ratio of the other tests.
  await expect.element(latvia).toBeInViewport({ ratio: 0.95 });
});

// https://github.com/ariakit/ariakit/pull/7765#discussion_r4213071470
test("keeps a far typeahead move in view when the size of the popup is not a whole number of pixels", async () => {
  const uganda = page.getByRole("option", { name: "Uganda" });

  await page.getByRole("combobox", { name: "Uneven popup country" }).click();
  await expect
    .element(page.getByRole("listbox", { name: "Uneven popup country" }))
    .not.toHaveAttribute("data-placing");

  // The rounded layout size of the popup is not its real size, but the popup is
  // not scaled.
  await userEvent.keyboard("u");
  await expect.element(uganda).toHaveAttribute("data-active-item");
  // See the downward test above for these frames.
  await flushFrames();

  await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
});

// The two renderers keep different store values rendered, and ComboboxSelect
// centers its selected item when the popup opens, so the tests that open the
// popup on a selected item run with both. The other tests above run with
// ComboboxRenderer only.
for (const renderer of ["ComboboxRenderer", "SelectRenderer"]) {
  describe(renderer, () => {
    beforeEach(async () => {
      if (renderer === "SelectRenderer") {
        await page.getByRole("button", { name: "Use SelectRenderer" }).click();
      }
    });

    // https://github.com/ariakit/ariakit/issues/7628
    // React 18 selects the item but leaves the popup at the top on open.
    test.skipIf(isReact18)(
      "keeps a far selected item in view on open when items have different sizes",
      async () => {
        const select = page.getByRole("combobox", { name: "Country" });
        const uganda = page.getByRole("option", { name: "Uganda" });

        // Typeahead on the closed select changes the value before the popup
        // renders its items, so the first open presents an item that the
        // renderer has not measured yet.
        select.element().focus();
        await userEvent.keyboard("u");
        await expect.element(select).toHaveTextContent("Uganda");

        await select.click();
        await expect
          .element(page.getByRole("listbox", { name: "Country" }))
          .not.toHaveAttribute("data-placing");
        await expect.element(uganda).toHaveAttribute("data-active-item");
        // See the downward test above for these frames. Here, the first scroll
        // is the one that presents the selected item when the popup is placed.
        await flushFrames();

        await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
      },
    );

    // https://github.com/ariakit/ariakit/issues/7628
    test("keeps a far selected item in view on open when the popup has a scale transition", async () => {
      const select = page.getByRole("combobox", { name: "Animated country" });
      const listbox = page.getByRole("listbox", { name: "Animated country" });
      const uganda = page.getByRole("option", { name: "Uganda" });

      // See the test above for the typeahead on the closed select.
      select.element().focus();
      await userEvent.keyboard("u");
      await expect.element(select).toHaveTextContent("Uganda");

      await select.click();
      await expect.element(listbox).not.toHaveAttribute("data-placing");
      await expect.element(uganda).toHaveAttribute("data-active-item");
      // The popup is smaller than its layout size while its transition runs, so
      // its rectangles and its scroll positions have different units when the
      // renderer measures the first items. The transition ends at the layout
      // size.
      await expect
        .element(listbox)
        .toHaveStyle("transform: matrix(1, 0, 0, 1, 0, 0)");
      // See the downward test above for these frames.
      await flushFrames();

      await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
    });

    // https://github.com/ariakit/ariakit/issues/7628
    test("does not scroll the page when a list that fits in its popup opens", async () => {
      const select = page.getByRole("combobox", { name: "Short country" });

      // Typeahead on the closed select selects the fourth item.
      select.element().focus();
      await userEvent.keyboard("b");
      await expect.element(select).toHaveTextContent("Belgium");

      // The popup of this list does not scroll, so the page is the scroll
      // element of the list. The page is away from its start, as it is after
      // the user scrolled it.
      window.scrollTo(0, 30);
      const scrollY = window.scrollY;
      expect(scrollY).toBe(30);

      await select.click();
      await expect
        .element(page.getByRole("listbox", { name: "Short country" }))
        .not.toHaveAttribute("data-placing");
      await expect
        .element(page.getByRole("option", { name: "Belgium" }))
        .toHaveAttribute("data-active-item");
      // The popup moves to its place, and the renderer measures the items, on
      // the frames after the popup opens. The selected item stays in view, so
      // neither is a reason to scroll, and a check before those frames could
      // pass too early.
      await flushFrames();

      await expect.element(select).toBeInViewport();
      expect(window.scrollY).toBe(scrollY);
    });

    // https://github.com/ariakit/ariakit/issues/7628
    // React 18 misses the opening scroll when measurements move the last item.
    test.skipIf(isReact18)(
      "does not scroll the page when the measured items no longer fit in the popup",
      async () => {
        const select = page.getByRole("combobox", { name: "Crowded country" });
        const belgium = page.getByRole("option", { name: "Belgium" });

        // Typeahead on the closed select selects the last item.
        select.element().focus();
        await userEvent.keyboard("b");
        await expect.element(select).toHaveTextContent("Belgium");

        // The window ends 8px below the popup, which is 4px below the select
        // and 200px high. The last item is in the window at its estimated
        // offset. At its measured offset, it would be below the window if the
        // popup did not clip it.
        const selectBottom = select.element().getBoundingClientRect().bottom;
        const width = window.innerWidth;
        const height = Math.ceil(selectBottom) + 212;
        await page.viewport(width, height);
        const scrollY = window.scrollY;

        await select.click();
        await expect
          .element(page.getByRole("listbox", { name: "Crowded country" }))
          .not.toHaveAttribute("data-placing");
        await expect.element(belgium).toHaveAttribute("data-active-item");
        // The renderer measures the items on the frames after the popup opens.
        // The popup then scrolls and clips the selected item, so the offset of
        // the item in the page is not a reason to scroll the page, and a check
        // before those frames could pass too early.
        await flushFrames();

        await expect.element(belgium).toBeInViewport({ ratio: 0.9 });
        expect(window.scrollY).toBe(scrollY);
      },
    );

    // Whether the offsets settle depends on the exact sizes that the renderer
    // measured on the way to the item, so the list opens at several items.
    for (const country of ["Nepal", "Peru", "Zambia"]) {
      // https://github.com/ariakit/ariakit/issues/7792
      // React 18 never scrolls to the selected item used for the measurement.
      test.skipIf(isReact18)(
        `stops updating after it measures items with fractional sizes on the way to ${country}`,
        async () => {
          const select = page.getByRole("combobox", {
            name: "Fractional country",
          });
          const listbox = page.getByRole("listbox", {
            name: "Fractional country",
          });
          const option = page.getByRole("option", { name: country });
          const renders = page.getByRole("status", {
            name: "Fractional country item renders",
          });

          // See the first-open test above for the typeahead on the closed
          // select.
          select.element().focus();
          await userEvent.keyboard(country.charAt(0).toLowerCase());
          await expect.element(select).toHaveTextContent(country);

          await select.click();
          await expect.element(listbox).not.toHaveAttribute("data-placing");
          await expect.element(option).toHaveAttribute("data-active-item");
          // The renderer measures the items on the frames after the popup
          // opens, and the measured sizes move the list to the item. The check
          // below must start after those frames, when the list has no more
          // reason to update.
          await flushFrames();
          await expect.element(option).toBeInViewport({ ratio: 0.9 });

          // The page shows no change while the renderer updates without end, so
          // the list shows how many times its items rendered.
          const countRenders = async () => {
            const before = Number(renders.element().textContent);
            // A renderer that does not stop renders its items again every few
            // milliseconds, so 200 ms without a render shows that it stopped.
            await new Promise((resolve) => setTimeout(resolve, 200));
            return Number(renders.element().textContent) - before;
          };
          await expect.poll(countRenders).toBe(0);
        },
      );
    }

    // ComboboxRenderer centers the selected item when the popup opens, so the
    // list does not stay at its start there.
    if (renderer === "SelectRenderer") {
      // https://github.com/ariakit/ariakit/issues/7628
      // Exercise the first layout in a single mount. Strict Mode replays the
      // layout effects, so the renderer sees a second layout. React 18 scrolls
      // the group on its first layout.
      test.skipIf(isReact18)(
        "opens at the start of a grouped list when a near item is selected",
        { meta: { strictMode: false } },
        async () => {
          const select = page.getByRole("combobox", {
            name: "Grouped country",
          });

          // Typeahead on the closed select selects the first item of the second
          // group. A repeated initial moves to the next match, so unlike typing
          // "br", it does not depend on the 500ms typeahead window.
          select.element().focus();
          await userEvent.keyboard("b");
          await expect.element(select).toHaveTextContent("Belgium");
          await userEvent.keyboard("b");
          await expect.element(select).toHaveTextContent("Brazil");

          await select.click();
          await expect
            .element(page.getByRole("listbox", { name: "Grouped country" }))
            .not.toHaveAttribute("data-placing");
          await expect
            .element(page.getByRole("option", { name: "Brazil" }))
            .toHaveAttribute("data-active-item");
          // The group of the item renders at the start of the list until the
          // list gives it its first offset on the frames after the popup opens.
          // The item is in its place in the group by then, but that first
          // layout of the group is not a move, and a check before those frames
          // could pass too early.
          await flushFrames();

          await expect
            .element(page.getByRole("option", { name: "Argentina" }))
            .toBeInViewport({ ratio: 0.9 });
        },
      );
    }
  });
}

// https://github.com/ariakit/ariakit/issues/7628
// As above, the first layout needs a single mount of the group. React 18
// scrolls the group on its first layout.
test.skipIf(isReact18)(
  "does not scroll when items load into a scrolled container",
  { meta: { strictMode: false } },
  async () => {
    const scroller = page.getByRole("region", { name: "Late countries" });

    // A wheel scroll would release the active item, so the test sets the scroll
    // position, as the browser does when it restores a page.
    const element = scroller.element();
    element.scrollTop = element.scrollHeight;
    const scrollTop = element.scrollTop;
    expect(scrollTop).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Load late countries" }).click();
    // Thailand is the active item and the first item of its group, so the list
    // renders it and its group with the first items. The group renders at the
    // start of the list, where the item is fully in view, until the list gives
    // the group its first offset.
    await expect
      .element(page.getByRole("group", { name: "Countries 41 to 44" }))
      .not.toHaveStyle("top: 0px");

    // That first layout is not a move, so the text above the list stays in
    // view. A scroll adjustment would run in the same update as the layout.
    await expect
      .element(page.getByText("The countries load below this text."))
      .toBeInViewport();
    expect(scroller.element().scrollTop).toBe(scrollTop);
  },
);

// https://github.com/ariakit/ariakit/issues/7628
test("does not scroll the page when a list outside the window measures items", async () => {
  const scroller = page.getByRole("region", { name: "Late countries" });
  const thailand = page.getByRole("option", { name: "Thailand" });

  await page.getByRole("button", { name: "Load late countries" }).click();
  await expect.element(thailand).toHaveAttribute("data-active-item");
  // The active item is in its place when its group has its first offset.
  await expect
    .element(page.getByRole("group", { name: "Countries 41 to 44" }))
    .not.toHaveStyle("top: 0px");

  // The page and the list get scroll positions without a wheel or touch event,
  // as when the browser restores a page. The list is then above the window.
  const list = scroller.element();
  const { bottom } = list.getBoundingClientRect();
  window.scrollTo(0, window.scrollY + bottom + 100);
  const scrollY = window.scrollY;
  await expect.element(scroller).not.toBeInViewport();
  // The active item is then at the start of the view of the list.
  const listTop = list.getBoundingClientRect().top;
  list.scrollTop += thailand.element().getBoundingClientRect().top - listTop;

  // The list renders the items after the active item on the frame after its
  // scroll.
  await expect
    .element(page.getByRole("option", { name: "Turkey" }))
    .toBeInTheDocument();
  // The list measures those items on the frames after that. The measured sizes
  // are a reason to scroll the list only, and a check before those frames could
  // pass too early.
  await flushFrames();

  expect(window.scrollY).toBe(scrollY);
});

// https://github.com/ariakit/ariakit/pull/7765#discussion_r4213071464
test("keeps a far keyboard move in view in a grid that measures rows and columns", async () => {
  const first = page.getByRole("gridcell", { name: "1, 1" });
  const last = page.getByRole("gridcell", { name: "48, 48" });

  await first.click();
  await expect.element(first).toHaveFocus();

  // The rows and the cells of the last row have different renderers. Both
  // measure items after the move: the rows move the last cell down, and the
  // cells move it to the right.
  await userEvent.keyboard("{Control>}{End}{/Control}");
  await expect.element(last).toHaveFocus();
  // See the downward test above for these frames.
  await flushFrames();

  await expect.element(last).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/pull/7765#discussion_r4213071464
test("keeps a far keyboard move in view when each row is the scroll element of its cells", async () => {
  showShelves("Shelves");
  const first = page.getByRole("gridcell", { name: "S 1, 1" });
  const last = page.getByRole("gridcell", { name: "S 48, 48" });

  await first.click();
  await expect.element(first).toHaveFocus();

  // The rows and the cells of the last row have renderers with different scroll
  // elements. The rows have the size that their renderer estimates, so only the
  // cells move the last cell when the renderers measure.
  await userEvent.keyboard("{Control>}{End}{/Control}");
  await expect.element(last).toHaveFocus();
  // See the downward test above for these frames.
  await flushFrames();

  await expect.element(last).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7805
test("keeps both axes in view when measured rows scroll their own cells", async () => {
  showShelves("Measured");
  const first = page.getByRole("gridcell", { name: "M 1, 1" });
  const last = page.getByRole("gridcell", { name: "M 48, 48" });
  await first.click();
  await expect.element(first).toHaveFocus();
  await userEvent.keyboard("{Control>}{End}{/Control}");
  await expect.element(last).toHaveFocus();
  // The estimated offset initially shows the cell. The next scroll frame
  // renders more items, which resize and move it on the following frame.
  await flushFrames();
  await expect.element(last).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7805
test("keeps both axes in view when measured columns scroll their own cells", async () => {
  showShelves("Measured");
  await page.getByRole("button", { name: "Use measured columns" }).click();
  await page.getByRole("gridcell", { name: "C 1, 1" }).click();
  await expect
    .element(page.getByRole("gridcell", { name: "C 1, 1" }))
    .toHaveFocus();
  await userEvent.keyboard("{Control>}{End}{/Control}");
  const last = page.getByRole("gridcell", { name: "C 48, 48" });
  await expect.element(last).toHaveFocus();
  // The scroll frame renders more items and the next measurement frame moves
  // them, so the first estimated position must not satisfy this check.
  await flushFrames();
  await expect.element(last).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/issues/7805
test("corrects a measured grid on the hidden axis of its scroll container", async () => {
  addStyle(".measured-grid-scroller { overflow-x: hidden; }");
  await page.getByRole("gridcell", { name: "1, 1" }).click();
  await userEvent.keyboard("{Control>}{End}{/Control}");
  const last = page.getByRole("gridcell", { name: "48, 48" });
  await expect.element(last).toHaveFocus();
  // The scroll frame renders more items and the next measurement frame moves
  // them, so the first estimated position must not satisfy this check.
  await flushFrames();
  await expect.element(last).toBeInViewport({ ratio: 0.9 });
});

// https://github.com/ariakit/ariakit/pull/7765#discussion_r4213071470
test("does not scroll to a partly visible active item in a scaled list when the renderer measures other items", async () => {
  const scroller = page.getByRole("region", { name: "Scaled rows" });
  const row = page.getByRole("option", { name: "Scaled row 11" });
  await expect.element(row).toHaveAttribute("data-active-item");

  // The position leaves 4 px of the active item below the view. The scale makes
  // the rectangle of the item 8 px smaller than its layout size, so an item
  // size in the units of the rectangles would put the item in view.
  const scrollTop = scrollRowToEnd(row, 4);
  expect(scrollTop).toBeGreaterThan(0);
  const top = getComputedStyle(row.element()).top;

  await page
    .getByRole("button", { name: "Expand the first scaled row" })
    .click();
  // The measured size of the first row moves the rows after it.
  await expect
    .poll(() => getComputedStyle(row.element()).getPropertyValue("top"))
    .not.toBe(top);

  // The active item was partly out of view, so the list must not scroll to it.
  // A scroll would run in the same update as the move.
  expect(scroller.element().scrollTop).toBe(scrollTop);
});

// https://github.com/ariakit/ariakit/pull/7765#discussion_r4213071470
test("keeps the active item in view in an enlarged list when the renderer measures other items", async () => {
  const scroller = page.getByRole("region", { name: "Enlarged rows" });
  const row = page.getByRole("option", { name: "Enlarged row 11" });
  await expect.element(row).toHaveAttribute("data-active-item");
  scroller.element().scrollIntoView({ block: "nearest", inline: "nearest" });

  // The position puts the active item at the end edge of the view, fully in
  // view.
  const scrollTop = scrollRowToEnd(row, 0);
  expect(scrollTop).toBeGreaterThan(0);
  await expect.element(row).toBeInViewport({ ratio: 0.9 });
  const top = getComputedStyle(row.element()).top;

  await page
    .getByRole("button", { name: "Expand the first enlarged row" })
    .click();
  // The measured size of the first row moves the rows after it.
  await expect
    .poll(() => getComputedStyle(row.element()).getPropertyValue("top"))
    .not.toBe(top);

  // The active item was fully in view, so the list scrolls to it again. The
  // scroll runs in the same update as the move.
  await expect.element(row).toBeInViewport({ ratio: 0.9 });
});

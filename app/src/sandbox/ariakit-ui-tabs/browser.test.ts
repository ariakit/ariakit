import { TabList, Tabs } from "@ariakit/ui/components/tabs.ariakit.react";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, onTestFinished, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import {
  getBoxOffset,
  getTravelProgress,
} from "#app/sandbox/ariakit-ui-glider/browser.test-helper.ts";
import { setChecked, examples, flushFrames } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test(
  "keeps a sticky tab row in view while the area scrolls the panel",
  examples("Sticky tab row"),
  async () => {
    const box = page.getByRole("article", { name: "Sticky tab row" });
    const area = box.getByRole("group", { name: "Sticky tab row scroll area" });
    scrollAreaTo(area, 90);
    await expect
      .element(box.getByRole("checkbox", { name: "Preview line 1" }))
      .not.toBeInViewport({ ratio: 1 });
    await expect
      .element(box.getByRole("tab", { name: "Preview" }))
      .toBeInViewport({ ratio: 1 });
    await expect
      .element(box.getByRole("tab", { name: "Code" }))
      .toBeInViewport({ ratio: 1 });
    await expect
      .element(box.getByRole("button", { name: "Sticky tab row new tab" }))
      .toBeInViewport({ ratio: 1 });
    // The frame of the panel is a pseudo-element of the row, so this reads its
    // box from the computed style. The frame keeps the edge and the bottom
    // corners of the panel at the end of the area, with the margin of the tabs
    // below it as beside it.
    const list = box.getByRole("tablist", { name: "Sticky tab row" });
    await expect
      .poll(() => {
        const frame = getStickyFrame(list);
        return frame.bottomSpace - frame.sideSpace;
      })
      .toBe(0);
    const frame = getStickyFrame(list);
    expect(frame.sideSpace).toBeGreaterThan(0);
    // The panel takes the radius of the frame of the tabs.
    const root = list.element().closest(".ui-tabs");
    if (!root) {
      throw new Error("Missing tabs");
    }
    const panelCorner = Number.parseFloat(
      getComputedStyle(root).borderEndStartRadius,
    );
    expect(panelCorner).toBeGreaterThan(0);
    expect(frame.bottomStartCorner).toBe(panelCorner);
    expect(frame.bottomEndCorner).toBe(panelCorner);
  },
);

test(
  "lets the content in the frame of a sticky tab row take a press, but not the content under the margin",
  examples("Sticky tab row"),
  async () => {
    const box = page.getByRole("article", { name: "Sticky tab row" });
    const area = box.getByRole("group", { name: "Sticky tab row scroll area" });
    const list = box.getByRole("tablist", { name: "Sticky tab row" });
    const row = getParent(list);
    const lastPart = box.getByRole("button", {
      name: "Sticky tab row new tab",
    });
    const panel = box.getByRole("tabpanel", { name: "Preview" });
    // At rest, the panel starts below the top of its edge, which the bottom of
    // the row reaches over.
    const restRow = getBox(row);
    const restPanel = getBox(getParent(panel));
    const overlap = restRow.y + restRow.height - restPanel.y;
    expect(overlap).toBeGreaterThan(2);
    scrollAreaTo(area, 90);
    await expect
      .element(box.getByRole("checkbox", { name: "Preview line 1" }))
      .not.toBeInViewport({ ratio: 1 });
    const areaBox = getBox(area);
    const rowBox = getBox(row);
    const partBox = getBox(lastPart);
    const unselectedTab = getBox(box.getByRole("tab", { name: "Code" }));
    // Past the last part of the row, so no part takes the press.
    const besideParts =
      (partBox.x + partBox.width + rowBox.x + rowBox.width) / 2;
    // The margin of the tabs is around the frame, above the strip color that
    // fills the padding of the tabs above the row.
    const { sideSpace } = getStickyFrame(list);
    // The content shows in the frame, so it takes a press there. The strip
    // color covers it in the margin, which takes the press instead.
    const presses = [
      // The bottom of the row, which reaches below the top edge of the panel,
      // under an unselected tab. The strip ends at that edge.
      {
        x: unselectedTab.x + unselectedTab.width / 2,
        y: rowBox.y + rowBox.height - overlap / 2,
        reaches: true,
      },
      // The middle of the frame of the panel. The frame is a part of the row,
      // so it takes no pointer either.
      {
        x: areaBox.x + areaBox.width / 2,
        y: areaBox.y + areaBox.height / 2,
        reaches: true,
      },
      // The margin of the tabs above the row.
      { x: besideParts, y: areaBox.y + sideSpace / 2, reaches: false },
      // The margin of the tabs below the frame.
      {
        x: besideParts,
        y: areaBox.y + areaBox.height - sideSpace / 2,
        reaches: false,
      },
    ];
    for (const { x, y, reaches } of presses) {
      const name = getLineAt(area, y);
      const line = box.getByRole("checkbox", { name });
      const checked = line.element().matches(':checked, [aria-checked="true"]');
      await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft]" });
      // A press toggles a checkbox during the click, so a line that keeps its
      // state after the click didn't take the press.
      if (reaches !== checked) {
        await expect.element(line).toBeChecked();
      } else {
        await expect.element(line).not.toBeChecked();
      }
    }
  },
);

test(
  "keeps the top corners of a sticky frame with those of the panel while the selected box travels",
  examples("Sticky tab row with a glider"),
  async () => {
    const title = "Sticky tab row with a glider";
    const list = page
      .getByRole("article", { name: title })
      .getByRole("tablist", { name: title });
    const second = list.getByRole("tab", { name: "Week" });
    await second.click();
    await expect
      .poll(() => getBoxOffset(second), { timeout: 5000 })
      .toBeLessThan(1);
    // The travel is motion, and the frame is a pseudo-element of the row, so
    // this reads both corners in each frame of the travel back to the first
    // tab, until the corner stays the same for a few frames. The corner depends
    // on the box only near the start of the strip, where the box slows down at
    // the end of its one-second travel.
    const day = list.getByRole("tab", { name: "Day" });
    const read = () => {
      const corners = getStickyCorners(list);
      return { frame: corners.frame[0], panel: corners.panel[0] };
    };
    // The first sample is the corner before the press.
    const corners = [read()];
    await day.click();
    let still = 0;
    while (still < 5 && corners.length < 300) {
      await flushFrames(1);
      const sample = read();
      const changed = sample.frame !== corners[0]?.frame;
      const same = sample.frame === corners.at(-1)?.frame;
      still = changed && same ? still + 1 : 0;
      corners.push(sample);
    }
    expect(corners.length).toBeLessThan(300);
    for (const { frame, panel } of corners) {
      expect(Math.abs(frame - panel)).toBeLessThan(0.5);
    }
    const start = corners[0]?.frame ?? 0;
    const end = corners.at(-1)?.frame ?? 0;
    // The corner is round away from the first tab, and small beside it.
    expect(start).toBeGreaterThan(end + 1);
    // The corner changes with the box while it travels, not at once. A busy
    // machine can show few frames of the travel, so one frame between is
    // enough.
    const between = corners.filter(
      ({ frame }) => frame < start - 0.5 && frame > end + 0.5,
    );
    expect(between.length).toBeGreaterThanOrEqual(1);
  },
);

// The panel squares and opens its top corners with scroll-driven animations
// while the strip scrolls. Each step polls until the frame of the row has the
// corners of the panel, and the steps reach different corners.
for (const name of ["Sticky strip with fades", "Sticky strip without fades"]) {
  test(
    `keeps the top corners of the frame of a ${name.toLowerCase()} with those of the panel while the strip scrolls`,
    examples("Sticky tab row with an overflowing strip"),
    async () => {
      const list = page
        .getByRole("article", {
          name: "Sticky tab row with an overflowing strip",
        })
        .getByRole("tablist", { name });
      const panelCorners = new Set<string>();
      for (const distance of [0, 10, 40, 120]) {
        scrollStripFromStart(list, distance);
        // The corners follow the scroll with scroll-driven animations, which
        // the next frame updates. Until then, the frame and the panel still
        // match with the corners of the last step.
        await flushFrames(1);
        await expect
          .poll(() => {
            const { frame, panel } = getStickyCorners(list);
            return frame.join() === panel.join();
          })
          .toBe(true);
        panelCorners.add(getStickyCorners(list).panel.join());
      }
      for (const distance of [40, 10, 0]) {
        scrollStripFromEnd(list, distance);
        // The scroll-driven animations update on the next frame, like above.
        await flushFrames(1);
        await expect
          .poll(() => {
            const { frame, panel } = getStickyCorners(list);
            return frame.join() === panel.join();
          })
          .toBe(true);
        panelCorners.add(getStickyCorners(list).panel.join());
      }
      expect(panelCorners.size).toBeGreaterThan(1);
    },
  );
}

test(
  "keeps the top start corner of a sticky frame with that of the panel while the name before the strip folds",
  examples("Sticky tab row with a glider"),
  async () => {
    const title = "Sticky tab row glider fold";
    const box = page.getByRole("article", {
      name: "Sticky tab row with a glider",
    });
    const list = box.getByRole("tablist", { name: title });
    await expect
      .poll(() => getBoxOffset(list.getByRole("tab", { name: "Quotes" })))
      .toBeLessThan(0.5);
    const samples = await stepFold(
      box.getByText("Acme"),
      box.getByRole("button", { name: `${title} hide name` }),
    );
    for (const { frame, panel } of samples) {
      expect(Math.abs(frame - panel)).toBeLessThan(0.5);
    }
    // The corner shrinks as the first tab comes near the edge of the panel.
    const first = samples[0]?.panel ?? 0;
    const last = samples.at(-1)?.panel ?? 0;
    expect(last).toBeLessThan(first - 1);
  },
);

test(
  "scrolls the strip of a sticky row with a sideways wheel between two tabs",
  examples("Sticky tab row with an overflowing strip"),
  async () => {
    const name = "Sticky strip with fades";
    const area = page.getByRole("group", { name: `${name} scroll area` });
    const list = area.getByRole("tablist", { name });
    area.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    const first = getBox(list.getByRole("tab", { name: "Getting started" }));
    const second = getBox(list.getByRole("tab", { name: "Usage" }));
    const gap = second.x - (first.x + first.width);
    expect(gap).toBeGreaterThan(2);
    await userEvent.pointer({
      coords: {
        x: first.x + first.width + gap / 2,
        y: first.y + first.height / 2,
      },
    });
    await commands.wheel(120, 0);
    await expect.poll(() => list.element().scrollLeft).toBeGreaterThan(0);
  },
);

test(
  "scrolls the strip of a row without a panel with a sideways wheel below the tabs",
  examples("Tab row"),
  async () => {
    // A narrow window makes the box narrow, so the strip has tabs to scroll.
    await page.viewport(420, 800);
    const name = "Tab row without a panel";
    const list = page
      .getByRole("article", { name: "Tab row" })
      .getByRole("tablist", { name });
    list.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    await expect
      .poll(() => list.element().scrollWidth - list.element().clientWidth)
      .toBeGreaterThan(0);
    // Without a panel, the strip color below the tabs belongs to the strip.
    const tab = getBox(list.getByRole("tab", { name: "Billing" }));
    const row = getBox(getParent(list));
    const below = tab.y + tab.height;
    expect(row.y + row.height - below).toBeGreaterThan(4);
    await userEvent.pointer({
      coords: { x: tab.x + tab.width / 2, y: (below + row.y + row.height) / 2 },
    });
    await commands.wheel(120, 0);
    await expect.poll(() => list.element().scrollLeft).toBeGreaterThan(0);
  },
);

test(
  "moves the parts of a tab row without tabs onto the root edge like those of a row with tabs",
  examples("Tab row frame"),
  () => {
    const box = page.getByRole("article", { name: "Tab row frame" });
    // A part of a row moves onto a root edge wider than the space above the
    // row, so it starts above the top of the row by the same amount.
    const getOffset = (name: string) => {
      const button = box.getByRole("button", { name: `${name} sidebar` });
      const buttonBox = getBox(button);
      const rowBox = getBox(getParent(button));
      return buttonBox.y - rowBox.y;
    };
    expect(getOffset("Logo")).toBeCloseTo(getOffset("Notes"), 1);
    expect(getOffset("Notes")).toBeLessThan(0);
  },
);

test(
  "lines up a tab row frame with the buttons and the tabs of the row",
  examples("Tab row frame"),
  () => {
    const box = page.getByRole("article", { name: "Tab row frame" });
    for (const name of ["Notes", "Compact notes"]) {
      const frame = getParent(box.getByText(name, { exact: true }));
      const button = box.getByRole("button", { name: `${name} sidebar` });
      const tab = box
        .getByRole("tablist", { name })
        .getByRole("tab", { name: "Quotes" });
      const frameBox = getBox(frame);
      const buttonBox = getBox(button);
      const tabBox = getBox(tab);
      // The frame has the box of the button and the tabs.
      expect(frameBox.y).toBeCloseTo(buttonBox.y, 0);
      expect(frameBox.height).toBeCloseTo(buttonBox.height, 0);
      expect(frameBox.height).toBeCloseTo(tabBox.height, 0);
      // The icons have the same size and place in their boxes.
      const frameIcon = getBox(frame.getByCss("svg"));
      const buttonIcon = getBox(button.getByCss("svg"));
      expect(frameIcon.width).toBeCloseTo(buttonIcon.width, 0);
      expect(frameIcon.y).toBeCloseTo(buttonIcon.y, 0);
      expect(frameIcon.x - frameBox.x).toBeCloseTo(
        buttonIcon.x - buttonBox.x,
        0,
      );
      // The name is in line with the labels of the tabs.
      const nameBox = getBox(box.getByText(name, { exact: true }));
      const labelBox = getBox(tab.getByText("Quotes", { exact: true }));
      expect(nameBox.y + nameBox.height / 2).toBeCloseTo(
        labelBox.y + labelBox.height / 2,
        0,
      );
    }
  },
);

// The panel corners follow scroll-driven animations, which differ between
// engines, so these tests run in every desktop browser. The visual captures
// can't show the corners: a corner that squares or rounds changes only a few
// low-contrast pixels, below the comparison threshold. Each step polls a corner
// that changes at that scroll, so the other corner reads the same scroll
// position.
test(
  "keeps the panel corners round beside a fading strip",
  examples("Overflowing strip"),
  async () => {
    const title = "Overflowing strip";
    const list = page
      .getByRole("article", { name: title })
      .getByRole("tablist", { name: title });
    // The selected first tab joins the panel, so the start corner is square at
    // rest. Near the end, the end corner stays round under other tabs.
    await expect
      .poll(() => getPanelCorners(list))
      .toEqual({ start: 0, end: 12 });
    scrollStripFromEnd(list, 10);
    await expect
      .poll(() => getPanelCorners(list))
      .toEqual({ start: 12, end: 12 });
  },
);

// The fade at the end of a strip without buttons grows too slowly to hide a
// selected last tab that leaves the end, so the panel squares the end corner
// under the tab, as a strip without fades does, until the fade hides it.
test(
  "squares the end corner under a selected last tab that leaves the end",
  examples("Overflowing strip without buttons"),
  async () => {
    const title = "Overflowing strip without buttons";
    const list = page
      .getByRole("article", { name: title })
      .getByRole("tablist", { name: title });
    const tab = list.getByRole("tab", { name: "Changelog" });
    scrollStripFromEnd(list, 0);
    await tab.click();
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    // Each distance from the end changes the end corner from the one before.
    const steps = [
      { distance: 10, square: true },
      { distance: 40, square: false },
      { distance: 10, square: true },
      { distance: 0, square: false },
    ];
    for (const { distance, square } of steps) {
      scrollStripFromEnd(list, distance);
      const endCorner = expect.poll(() => getPanelCorners(list).end);
      // Almost square is less than half of the 12px corner.
      if (square) {
        await endCorner.toBeLessThan(6);
      } else {
        await endCorner.toBe(12);
      }
      expect(getPanelCorners(list).start).toBe(12);
    }
  },
);

test(
  "keeps a scrolled selected tab under a fade until the strip width changes",
  examples("Overflowing strip without buttons"),
  async () => {
    const title = "Overflowing strip without buttons";
    const list = page
      .getByRole("article", { name: title })
      .getByRole("tablist", { name: title });
    const tab = list.getByRole("tab", { name: "Usage" });
    const getTabStart = () =>
      tab.element().getBoundingClientRect().left -
      list.element().getBoundingClientRect().left;
    // Scroll the selected tab under the start fade right after mount, before
    // the initial ResizeObserver observation runs.
    list.element().scrollBy({ left: getTabStart() - 4, behavior: "instant" });
    // No state tracks an absent initial ResizeObserver scroll, so cross the
    // rendering update that delivers that observation.
    await flushFrames();
    expect(Math.abs(getTabStart() - 4)).toBeLessThanOrEqual(1);

    // Changing only the strip height must leave the scrolled position intact.
    const element = list.element();
    if (!(element instanceof HTMLElement)) {
      throw new Error("Expected HTML tablist element");
    }
    const previousHeight = element.offsetHeight;
    element.style.paddingBottom = "40px";
    expect(element.offsetHeight).toBeGreaterThan(previousHeight);
    // No state tracks an absent scroll on a height change, so cross the
    // ResizeObserver delivery for the taller strip.
    await flushFrames();
    expect(Math.abs(getTabStart() - 4)).toBeLessThanOrEqual(1);

    // Changing the strip width scrolls the selected tab clear of the start
    // fade.
    const previousWidth = element.clientWidth;
    await page.viewport(420, 600);
    await expect.poll(() => element.clientWidth).not.toBe(previousWidth);
    const clearStart = Number.parseFloat(
      getComputedStyle(element).scrollPaddingLeft,
    );
    await expect.poll(getTabStart).toBeGreaterThanOrEqual(clearStart - 1);
  },
);

test(
  "clears an initially selected tab from under the end scroll button on mount and reveal",
  examples("Tab row frame"),
  async () => {
    const box = page.getByRole("article", { name: "Tab row frame" });
    const expectBillingCentered = (name: string) => {
      const list = box.getByRole("tablist", { name });
      const tab = list.getByRole("tab", { name: "Billing" });
      expect(list.element().scrollLeft).toBeGreaterThan(0);
      const listBox = getBox(list);
      const tabBox = getBox(tab);
      // Both strips are narrower than the tab plus both scroll-button insets,
      // so the clear range centers Billing in the strip instead of leaving it
      // behind the next scroll button.
      const listCenter = listBox.x + listBox.width / 2;
      const tabCenter = tabBox.x + tabBox.width / 2;
      expect(Math.abs(tabCenter - listCenter)).toBeLessThanOrEqual(2);
    };
    for (const name of ["Notes", "Compact notes"]) {
      expectBillingCentered(name);
    }

    // Hiding a strip resets its width and scroll position; revealing it again
    // at scrollLeft 0 clears the selected tab back into view.
    const notesList = box.getByRole("tablist", { name: "Notes" });
    const notesListElement = notesList.element();
    const notesRoot = notesListElement.closest(".ui-tabs");
    if (!(notesRoot instanceof HTMLElement)) {
      throw new Error("Missing tabs root");
    }
    notesRoot.style.display = "none";
    await expect.poll(() => notesListElement.clientWidth).toBe(0);
    // No state tracks the ResizeObserver zero-width update, so cross the
    // rendering update that delivers it while the strip is hidden.
    await flushFrames();
    notesRoot.style.display = "";
    await expect.poll(() => notesListElement.scrollLeft).toBeGreaterThan(0);
    expectBillingCentered("Notes");
  },
);

test(
  "clears an auto-selected tab on mount without defaultSelectedId",
  examples("Tab row frame"),
  async () => {
    const container = document.createElement("div");
    container.style.flex = "none";
    container.style.width = "340px";
    document.body.append(container);
    const root = createRoot(container);
    onTestFinished(() => {
      root.unmount();
      container.remove();
    });
    // Leading tabs are disabled, so Ariakit auto-selects Usage in a microtask
    // where Usage starts inside the strip but under the end fade.
    root.render(
      createElement(
        Tabs,
        null,
        createElement(TabList, {
          "aria-label": "Auto-selected strip",
          buttons: false,
          tabs: {
            overview: { children: "Overview", disabled: true },
            "getting-started": { children: "Getting started", disabled: true },
            usage: "Usage",
            api: "API reference",
            styling: "Styling",
          },
        }),
      ),
    );
    const scope = page.elementLocator(container);
    const list = scope.getByRole("tablist", { name: "Auto-selected strip" });
    const usage = list.getByRole("tab", { name: "Usage" });
    await expect.element(usage).toHaveAttribute("aria-selected", "true");
    await expect.poll(() => list.element().scrollLeft).toBeGreaterThan(0);
    const listElement = list.element();
    const listBox = getBox(list);
    const tabBox = getBox(usage);
    const clearEnd =
      listBox.x +
      listBox.width -
      Number.parseFloat(getComputedStyle(listElement).scrollPaddingRight);
    expect(tabBox.x + tabBox.width).toBeLessThanOrEqual(clearEnd + 1);
  },
);

test(
  "squares the panel corners beside a strip without fades",
  examples("Overflowing strip without fades"),
  async () => {
    const title = "Overflowing strip without fades";
    const list = page
      .getByRole("article", { name: title })
      .getByRole("tablist", { name: title });
    // At rest, the tabs past the end of the strip square the end corner.
    await expect
      .poll(() => getPanelCorners(list))
      .toEqual({ start: 12, end: 0 });
    scrollStripFromStart(list, 120);
    await expect
      .poll(() => getPanelCorners(list))
      .toEqual({ start: 0, end: 0 });
  },
);

test(
  "keeps the round panel corners beside the buttons of a row with a glider",
  examples("Tab row with a glider"),
  async () => {
    const box = page.getByRole("article", { name: "Tab row with a glider" });
    const first = box.getByRole("tablist", { name: "Tab row glider" });
    const last = box.getByRole("tablist", { name: "Tab row glider stretch" });
    // The panel follows the box once the box is on the selected tab.
    await expect
      .poll(() => getBoxOffset(first.getByRole("tab", { name: "Quotes" })))
      .toBeLessThan(0.5);
    await expect
      .poll(() => getBoxOffset(last.getByRole("tab", { name: "Support" })))
      .toBeLessThan(0.5);
    // A button is before the first tab and after the stretched last tab, so the
    // selected folder is not at the corner of the panel.
    expect(getPanelCorners(first)).toEqual({ start: 12, end: 12 });
    expect(getPanelCorners(last)).toEqual({ start: 12, end: 12 });
  },
);

test(
  "keeps the full folder curve of the box beside a button of a row with a glider",
  examples("Tab row with a glider"),
  async () => {
    const title = "Tab row glider adapt";
    const list = page
      .getByRole("article", { name: "Tab row with a glider" })
      .getByRole("tablist", { name: title });
    const quotes = list.getByRole("tab", { name: "Quotes" });
    await expect.poll(() => getBoxOffset(quotes)).toBeLessThan(0.5);
    // A button is before the first tab, so the box paints the full start curve
    // of the selected tab under it, like the tab itself.
    await expect.poll(() => getFolderCurves(quotes)).toEqual([12, 12]);
    await list.getByRole("tab", { name: "Billing" }).click();
    await quotes.click();
    await expect.poll(() => getBoxOffset(quotes)).toBeLessThan(0.5);
    expect(getFolderCurves(quotes)).toEqual([12, 12]);
  },
);

test(
  "moves the panel corner with the first tab while the name before the strip folds",
  examples("Tab row with a glider"),
  async () => {
    const title = "Tab row glider fold";
    const box = page.getByRole("article", { name: "Tab row with a glider" });
    const list = box.getByRole("tablist", { name: title });
    const tab = list.getByRole("tab", { name: "Quotes" });
    await expect.poll(() => getBoxOffset(tab)).toBeLessThan(0.5);
    expect(getPanelCorners(list).start).toBe(12);
    const samples = await stepFold(
      box.getByText("Acme"),
      box.getByRole("button", { name: `${title} hide name` }),
    );
    expect(samples[0]?.panel).toBe(12);
    // The first tab reaches the edge of the panel, so the corner is square.
    expect(samples.at(-1)?.panel).toBe(0);
    await expect.poll(() => getDistanceFromPanel(tab)).toBeLessThanOrEqual(1);
    // The corner shrinks as the tab comes near the edge, through the values
    // between, and doesn't jump at the end of the fold.
    for (const [index, sample] of samples.entries()) {
      const previous = samples[index - 1];
      if (!previous) continue;
      expect(sample.panel).toBeLessThanOrEqual(previous.panel + 0.01);
    }
    const between = samples.filter(({ panel }) => panel > 0 && panel < 12);
    expect(between.length).toBeGreaterThanOrEqual(1);
  },
);

// The tab list of the fixed row keeps its outer size when its padding changes,
// and the other one keeps its content size.
for (const title of [
  "Tab row glider sidebar",
  "Tab row glider sidebar fixed",
]) {
  test(
    `rounds the panel corner when a button mounts before the strip of ${title}`,
    examples("Tab row with a glider"),
    async () => {
      const box = page.getByRole("article", { name: "Tab row with a glider" });
      const list = box.getByRole("tablist", { name: title });
      await expect
        .poll(() => getBoxOffset(list.getByRole("tab", { name: "Quotes" })))
        .toBeLessThan(0.5);
      // The selected first tab is at the corner of the panel.
      expect(getPanelCorners(list).start).toBe(0);
      const quotes = list.getByRole("tab", { name: "Quotes" });
      // The button changes the padding of the strip, so the tabs move in it,
      // and the box goes with the selected tab at once. A box that traveled
      // there would show between the old and the new place of the tab on the
      // frames of its two-second travel.
      const expectShiftAtOnce = (offsets: number[]) => {
        const shift = Math.max(...offsets);
        const between = offsets.filter(
          (offset) => offset > 0.5 && offset < shift - 0.5,
        );
        expect(between).toEqual([]);
      };
      const mount = recordOffsets(quotes);
      await setChecked(
        box.getByRole("checkbox", { name: `${title} open` }),
        false,
      );
      await expect
        .element(box.getByRole("button", { name: `${title} open sidebar` }))
        .toBeVisible();
      await expect.poll(() => getPanelCorners(list).start).toBe(12);
      await expect.poll(() => getBoxOffset(quotes)).toBeLessThan(0.5);
      expectShiftAtOnce(mount.stop());
      const unmount = recordOffsets(quotes);
      await box.getByRole("button", { name: `${title} open sidebar` }).click();
      await expect
        .element(box.getByRole("button", { name: `${title} open sidebar` }))
        .toHaveLength(0);
      await expect.poll(() => getPanelCorners(list).start).toBe(0);
      await expect.poll(() => getBoxOffset(quotes)).toBeLessThan(0.5);
      expectShiftAtOnce(unmount.stop());
    },
  );
}

test(
  "moves the panel corner with the fold of the name during a travel of the box",
  examples("Tab row with a glider"),
  async () => {
    const title = "Tab row glider fold";
    const box = page.getByRole("article", { name: "Tab row with a glider" });
    const list = box.getByRole("tablist", { name: title });
    await list.getByRole("tab", { name: "Billing" }).click();
    // The box of this row travels for three seconds.
    await expect
      .poll(() => getBoxOffset(list.getByRole("tab", { name: "Billing" })), {
        timeout: 10_000,
      })
      .toBeLessThan(0.5);
    const recording = recordFold(box.getByText("Acme"));
    await list.getByRole("tab", { name: "Quotes" }).click();
    await box.getByRole("button", { name: `${title} hide name` }).click();
    const samples = await recording;
    // The name folds in two seconds, while the box still travels to Quotes for
    // about one more second. The box is then a few pixels from the edge of the
    // panel, so the corner is almost square. A corner that waits for the end of
    // the travel would still be full.
    expect(samples.at(-1)?.corner).toBeLessThan(11);
  },
);

test(
  "keeps the box traveling when a part of the row mounts with the selection",
  examples("Tab row with a glider"),
  async () => {
    const title = "Tab row glider export";
    const box = page.getByRole("article", { name: "Tab row with a glider" });
    const list = box.getByRole("tablist", { name: title });
    const tab = list.getByRole("tab", { name: "Billing" });
    await expect
      .poll(() => getBoxOffset(list.getByRole("tab", { name: "Quotes" })))
      .toBeLessThan(0.5);
    const recording = recordTravel(tab);
    await tab.click();
    await expect
      .element(box.getByRole("button", { name: `${title} export` }))
      .toBeVisible();
    const { frames } = await recording;
    expect(frames[0]?.offset).toBeGreaterThan(50);
    // The button mounts with the selection, so a box that jumped with it would
    // be ahead of its two-second travel from the first frame on.
    expect(getTravelLead(frames, 2000)).toBeLessThan(1);
    expect(getFramesBetween(frames).length).toBeGreaterThanOrEqual(1);
  },
);

test(
  "keeps the box traveling while the count of the row loads",
  examples("Tab row with a glider"),
  async () => {
    const title = "Tab row glider status";
    const box = page.getByRole("article", { name: "Tab row with a glider" });
    const list = box.getByRole("tablist", { name: title });
    const tab = list.getByRole("tab", { name: "Billing" });
    const count = box.getByRole("status", { name: `${title} count` });
    await expect
      .poll(() => getBoxOffset(list.getByRole("tab", { name: "Quotes" })))
      .toBeLessThan(0.5);
    const recording = recordTravel(tab, count);
    await tab.click();
    await expect.element(count).toHaveTextContent("128 items");
    const { frames, counts } = await recording;
    expect(frames[0]?.offset).toBeGreaterThan(50);
    // The count loads a moment after the selection and changes its width.
    expect(counts.slice(1)).toEqual(["Loading", "128 items"]);
    // The travel takes four seconds, and the count loads after 300ms. A box
    // that jumped or ran faster with a new width of the count would be ahead of
    // its travel on the frames after the load.
    expect(getTravelLead(frames, 4000)).toBeLessThan(1);
    expect(getFramesBetween(frames).length).toBeGreaterThanOrEqual(1);
  },
);

// Records the distance of the selected glider box from a tab on each frame
// until the recording stops. The glider is presentation with aria-hidden, so
// this reads its box from the DOM, like getBoxOffset.
function recordOffsets(tab: Locator) {
  const element = tab.element();
  const control = element.closest(".ui-control");
  const box = control
    ?.closest(".ui-glider-group")
    ?.querySelector('.ui-glider-box[data-selected="true"]');
  if (!control || !box) {
    throw new Error("Missing glider box");
  }
  const offsets: number[] = [];
  let request = 0;
  const read = () => {
    const boxLeft = box.getBoundingClientRect().left;
    offsets.push(Math.abs(boxLeft - control.getBoundingClientRect().left));
    request = requestAnimationFrame(read);
  };
  read();
  const stop = () => {
    cancelAnimationFrame(request);
    return offsets;
  };
  onTestFinished(() => cancelAnimationFrame(request));
  return { stop };
}

interface TravelFrame {
  /** The distance of the selected glider box from the tab. */
  offset: number;
  /** The time of the frame, from its `requestAnimationFrame` callback. */
  frameTime: number;
  /** When the frame read the box, from `performance.now()`. */
  readTime: number;
}

interface TravelRecord {
  frames: TravelFrame[];
  /** Each text of the count of the row, in order, from the start. */
  counts: string[];
}

// Records the distance of the selected glider box from a tab on each frame
// until the box reaches the tab, and each text of the count of the row when
// there is one. A mutation observer reads the count, so a busy machine that
// shows few frames doesn't miss a text. The glider is presentation with
// aria-hidden, so this reads its box from the DOM, like getBoxOffset.
function recordTravel(tab: Locator, count?: Locator) {
  const countElement = count?.element();
  const element = tab.element();
  const box = element
    .closest(".ui-glider-group")
    ?.querySelector('.ui-glider-box[data-selected="true"]');
  if (!box) {
    throw new Error("Missing glider box");
  }
  const counts = countElement ? [countElement.textContent ?? ""] : [];
  const observer = new MutationObserver(() => {
    const text = countElement?.textContent ?? "";
    if (text === counts.at(-1)) return;
    counts.push(text);
  });
  if (countElement) {
    observer.observe(countElement, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  }
  const frames: TravelFrame[] = [];
  return new Promise<TravelRecord>((resolve) => {
    let request = 0;
    onTestFinished(() => {
      cancelAnimationFrame(request);
      observer.disconnect();
    });
    const read = (frameTime = performance.now()) => {
      const offset = Math.abs(
        box.getBoundingClientRect().left - element.getBoundingClientRect().left,
      );
      frames.push({ offset, frameTime, readTime: performance.now() });
      if (offset < 0.5 && frames.length > 1) {
        observer.disconnect();
        resolve({ frames, counts });
        return;
      }
      request = requestAnimationFrame(read);
    };
    read();
  });
}

// Returns the frames of a travel that show the box between its start and the
// tab.
function getFramesBetween(frames: TravelFrame[]) {
  const start = frames[0]?.offset ?? 0;
  return frames.filter(
    (frame) => frame.offset > 0.5 && frame.offset < start - 0.5,
  );
}

// Returns how many pixels the box is ahead of a travel of `duration`
// milliseconds at most, on the frames of a recordTravel. The travel starts no
// sooner than the last frame that shows the box at its start, so the box can't
// be farther along on a later read than a travel that started at the time of
// that frame. The bound follows the time on the frames, so it holds when a busy
// machine shows few of them. The travel runs on the compositor, which can show
// it a few frames ahead of the main thread, so the bound allows 100ms more.
function getTravelLead(frames: TravelFrame[], duration: number) {
  const start = frames[0]?.offset ?? 0;
  // The travel eases in, so its first frames move the box by much less than a
  // pixel.
  const lastAtStart = frames.findLastIndex(
    (frame) => Math.abs(frame.offset - start) < 0.01,
  );
  const startedAfter = (frames[lastAtStart]?.frameTime ?? 0) - 100;
  let lead = 0;
  for (const frame of frames.slice(lastAtStart + 1)) {
    const elapsed = frame.readTime - startedAfter;
    const progress = getTravelProgress(elapsed, duration);
    lead = Math.max(lead, start * (1 - progress) - frame.offset);
  }
  return lead;
}

// Returns the widths of the start curves of a selected folder tab and of the
// glider box that paints it. The glider is presentation with aria-hidden, so
// this reads its box from the DOM, like getBoxOffset.
function getFolderCurves(tab: Locator) {
  const element = tab.element();
  const box = element
    .closest(".ui-glider-group")
    ?.querySelector('.ui-glider-box[data-selected="true"]');
  if (!box) {
    throw new Error("Missing glider box");
  }
  return [element, box].map((node) =>
    Number.parseFloat(getComputedStyle(node, "::before").width),
  );
}

// Returns the distance of a tab from the start edge of the panel below it.
function getDistanceFromPanel(tab: Locator) {
  const node = tab.element();
  const panel = node
    .closest(".ui-tabs")
    ?.querySelector(":scope > :has(> [role=tablist]) + *");
  if (!panel) {
    throw new Error("Missing tab panels");
  }
  return node.getBoundingClientRect().left - panel.getBoundingClientRect().left;
}

interface FoldSample {
  /** The radius of the start corner of the panel. */
  corner: number;
}

// Records the panel corner on each frame of the fold of a part of a tab row,
// until the part has no width. The reads are in a resize observer that the test
// adds after the glider's, so each frame reads the corner after the glider
// moves the panel to the new place of the box. A task after the frame could lag
// on a slow machine.
function recordFold(name: Locator) {
  const element = name.element();
  // The name has padding, so it stops shrinking before the fold ends. The box
  // around it folds with the column.
  const part = element.parentElement;
  const panel = element
    .closest(".ui-tabs")
    ?.querySelector(":scope > :has(> [role=tablist]) + *");
  if (!part || !panel) {
    throw new Error("Missing tab panels");
  }
  const samples: FoldSample[] = [];
  return new Promise<FoldSample[]>((resolve) => {
    const observer = new ResizeObserver(([entry]) => {
      samples.push({
        corner: Number.parseFloat(
          getComputedStyle(panel).borderStartStartRadius,
        ),
      });
      if (entry?.borderBoxSize[0]?.inlineSize !== 0) return;
      observer.disconnect();
      resolve(samples);
    });
    observer.observe(part, { box: "border-box" });
    onTestFinished(() => observer.disconnect());
  });
}

interface FoldStep {
  /** The radius of the top start corner of the frame of a sticky row. */
  frame: number;
  /** The radius of the top start corner of the panel. */
  panel: number;
}

// Folds the name before the strip of a tab row with a press of its button, and
// reads the top start corners of the frame of the row and of the panel at steps
// of the fold. The fold is a CSS transition of the fixture, so this pauses it
// and moves it to each step. The reads then don't depend on how many frames a
// busy machine shows during the two seconds of the fold.
async function stepFold(name: Locator, button: Locator) {
  // A busy machine can end the fold before a read after the press, or before
  // its transitionrun event. The press changes the class of the columns, so a
  // mutation observer reads the transition that it starts before a frame, and
  // pauses it.
  const element = name.element();
  const columns = element.parentElement?.parentElement;
  if (!columns) {
    throw new Error("Missing fold");
  }
  const running = new Promise<Animation>((resolve) => {
    const observer = new MutationObserver(() => {
      const [animation] = columns.getAnimations();
      if (!animation) return;
      animation.pause();
      observer.disconnect();
      resolve(animation);
    });
    observer.observe(columns, {
      attributes: true,
      attributeFilter: ["class"],
    });
    onTestFinished(() => observer.disconnect());
  });
  await button.click();
  const transition = await running;
  const row = element.closest(".ui-tab-row");
  const panel = row?.nextElementSibling;
  if (!row || !panel) {
    throw new Error("Missing tab row or panels");
  }
  const duration = Number(transition.effect?.getComputedTiming().duration);
  // The glider reads the new size of the row in a resize observer after the
  // layout of the next frame, so the read waits for the frame after it.
  const readAfterGlider = async () => {
    await flushFrames();
    return {
      frame: Number.parseFloat(
        getComputedStyle(row, "::after").borderStartStartRadius,
      ),
      panel: Number.parseFloat(getComputedStyle(panel).borderStartStartRadius),
    };
  };
  const steps: FoldStep[] = [];
  const stepCount = 20;
  for (let step = 0; step < stepCount; step++) {
    transition.currentTime = (duration * step) / stepCount;
    steps.push(await readAfterGlider());
  }
  transition.finish();
  steps.push(await readAfterGlider());
  return steps;
}

// Returns the start and end radii of the top corners of the panel below a tab
// strip, in pixels.
function getPanelCorners(list: Locator) {
  const node = list.element();
  const panel = node
    .closest(".ui-tabs")
    ?.querySelector(":scope > :has(> [role=tablist]) + *");
  if (!panel) {
    throw new Error("Missing tab panels");
  }
  const style = getComputedStyle(panel);
  return {
    start: Number.parseFloat(style.borderStartStartRadius),
    end: Number.parseFloat(style.borderStartEndRadius),
  };
}

// Scrolls a tab strip to a distance from its start.
function scrollStripFromStart(list: Locator, left: number) {
  list.element().scrollTo({ left, behavior: "instant" });
}

// Scrolls a tab strip to a distance from its end.
function scrollStripFromEnd(list: Locator, distance: number) {
  const node = list.element();
  // These lengths are rounded, so their difference can stop short of the end in
  // Firefox. A scroll past the end stops at the exact end.
  const end = node.scrollWidth - node.clientWidth;
  const left = distance ? end - distance : node.scrollWidth;
  node.scrollTo({ left, behavior: "instant" });
}

// Brings an area into view and scrolls it at once. A wheel scroll can animate
// on Linux.
function scrollAreaTo(area: Locator, top: number) {
  const node = area.element();
  node.scrollIntoView({ block: "nearest", inline: "nearest" });
  node.scrollTo({ top, behavior: "instant" });
}

// Returns the top corners of the frame of a sticky row and of the panel below
// it, in pixels. The frame is a pseudo-element of the row that holds the tab
// list.
function getStickyCorners(list: Locator) {
  const node = list.element();
  const row = node.parentElement;
  const panel = row?.nextElementSibling;
  if (!row || !panel) {
    throw new Error("Missing tab row or panel");
  }
  const frameStyle = getComputedStyle(row, "::after");
  const panelStyle = getComputedStyle(panel);
  return {
    frame: [
      Number.parseFloat(frameStyle.borderStartStartRadius),
      Number.parseFloat(frameStyle.borderStartEndRadius),
    ],
    panel: [
      Number.parseFloat(panelStyle.borderStartStartRadius),
      Number.parseFloat(panelStyle.borderStartEndRadius),
    ],
  } as const;
}

// Returns the spaces between the frame of a sticky row and the end and the
// start side of its scroll area, and the bottom corners of the frame, in
// pixels. The frame is a pseudo-element of the row that holds the tab list.
function getStickyFrame(list: Locator) {
  const node = list.element();
  const row = node.parentElement;
  const area = row?.closest("[role=group]");
  if (!row || !area) {
    throw new Error("Missing tab row or scroll area");
  }
  const style = getComputedStyle(row, "::after");
  const frameBottom =
    row.getBoundingClientRect().top +
    Number.parseFloat(style.top) +
    Number.parseFloat(style.height);
  const frameLeft =
    row.getBoundingClientRect().left + Number.parseFloat(style.left);
  return {
    bottomSpace: Math.round(area.getBoundingClientRect().bottom - frameBottom),
    sideSpace: Math.round(frameLeft - area.getBoundingClientRect().left),
    bottomStartCorner: Number.parseFloat(style.borderEndStartRadius),
    bottomEndCorner: Number.parseFloat(style.borderEndEndRadius),
  };
}

// Returns the name of the line of a scroll area at a height on the page. The
// lines reach across the panel, so the height alone finds the line.
function getLineAt(area: Locator, y: number) {
  for (const line of area.element().querySelectorAll("label")) {
    const rect = line.getBoundingClientRect();
    if (rect.top <= y && y < rect.bottom && line.textContent) {
      return line.textContent;
    }
  }
  throw new Error(`No line at ${y}px`);
}

function getParent(locator: Locator) {
  const parent = locator.element().parentElement;
  if (!parent) throw new Error("Missing parent");
  return page.elementLocator(parent);
}

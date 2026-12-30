import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getCenter, getLeft, getTabNames } from "./browser.test-helper.ts";

function movePointer(x: number, y: number, distance: number, steps = 8) {
  return userEvent.pointer(
    Array.from({ length: steps }, (_, index) => ({
      coords: { x: x + (distance * (index + 1)) / steps, y },
    })),
  );
}

/**
 * Presses a tab with the mouse and moves the pointer by a distance along the
 * strip, in steps, as a hand does. The button stays down.
 */
async function pressAndMove(tab: Locator, distance: number) {
  const { x, y } = getCenter(tab);
  await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft>]" });
  await movePointer(x, y, distance);
}

/** The top corners of the panels of a tab list, at its start and its end. */
function getPanelCorners(panel: Locator) {
  const element = panel.element();
  const panels = element.parentElement;
  if (!panels) throw new Error("The panel has no parent.");
  const style = getComputedStyle(panels);
  return {
    start: Number.parseFloat(style.borderStartStartRadius),
    end: Number.parseFloat(style.borderStartEndRadius),
  };
}

// A drag with the mouse needs the layout and the pointer events of a browser.
test("moves a tab to the place where the pointer drops it", async () => {
  const list = page.getByRole("tablist", { name: "Open notes" });
  const tab = page.getByRole("tab", { name: "Groceries" });
  const distance =
    getLeft(page.getByRole("tab", { name: "Workshop" })) - getLeft(tab);
  await pressAndMove(tab, distance);
  // The other tab makes room before the drop, and the app has no call yet.
  await expect
    .poll(
      () => getLeft(page.getByRole("tab", { name: "Workshop" })) < getLeft(tab),
    )
    .toBe(true);
  await expect.element(page.getByText(/^Open notes: 0 moves\./)).toBeVisible();
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .element(page.getByText("Open notes: 1 move. Workshop, Groceries, Trip"))
    .toBeVisible();
  await expect
    .poll(() => getTabNames(list))
    .toEqual(["Workshop", "Groceries", "Trip"]);
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Groceries" }))
    .toBeVisible();
});

test("selects a tab when its drag starts", async () => {
  const tab = page.getByRole("tab", { name: "Trip" });
  await expect.element(tab).toHaveAttribute("aria-selected", "false");
  await pressAndMove(tab, -40);
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Trip" }))
    .toBeVisible();
  await userEvent.pointer("[/MouseLeft]");
});

test("moves the tab with the pointer from the move that starts its drag", async () => {
  const tab = page.getByRole("tab", { name: "Workshop" });
  const left = getLeft(tab);
  const { x, y } = getCenter(tab);
  await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft>]" });
  // One move past the 10 pixels that start the drag, and no move after it.
  await userEvent.pointer({ coords: { x: x + 12, y } });
  await expect.poll(() => getLeft(tab)).toBeCloseTo(left + 12, 0);
  await userEvent.keyboard("{Escape}");
  await userEvent.pointer("[/MouseLeft]");
});

test("makes room for the full size of a pressed tab", async () => {
  const list = page.getByRole("tablist", { name: "Open notes" });
  const tab = page.getByRole("tab", { name: "Trip" });
  const other = page.getByRole("tab", { name: "Workshop" });
  const { x, y } = getCenter(tab);
  await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft>]" });
  // A pressed tab that isn't selected yet shows a little smaller.
  await expect
    .poll(() => {
      const element = tab.element();
      // The computed width is the width in the layout, with no scale.
      const width = Number.parseFloat(getComputedStyle(element).width);
      return width - element.getBoundingClientRect().width;
    })
    .toBeGreaterThan(1);
  const distance = getLeft(other) - getLeft(tab);
  await movePointer(x, y, distance);
  await expect.poll(() => getLeft(other) > getLeft(tab)).toBe(true);
  // The place of the other tab after its slide, or after the slide at the drop,
  // if any.
  const getRestLeft = async () => {
    const element = other.element();
    const animations = element.getAnimations();
    await Promise.allSettled(animations.map((item) => item.finished));
    return element.getBoundingClientRect().left;
  };
  const room = await getRestLeft();
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .poll(() => getTabNames(list))
    .toEqual(["Groceries", "Trip", "Workshop"]);
  // With room for a smaller tab, the other tab would slide to its place at the
  // drop.
  expect(Math.abs((await getRestLeft()) - room)).toBeLessThan(0.25);
});

test("puts the tab back when Escape ends the drag", async () => {
  const list = page.getByRole("tablist", { name: "Open notes" });
  const tab = page.getByRole("tab", { name: "Trip" });
  const left = getLeft(tab);
  await pressAndMove(tab, -200);
  await expect.poll(() => getLeft(tab)).toBeLessThan(left - 150);
  await userEvent.keyboard("{Escape}");
  await userEvent.pointer("[/MouseLeft]");
  await expect.poll(() => getLeft(tab)).toBeCloseTo(left, 0);
  await expect.element(page.getByText(/^Open notes: 0 moves\./)).toBeVisible();
  await expect
    .poll(() => getTabNames(list))
    .toEqual(["Groceries", "Workshop", "Trip"]);
});

// The close mark is hidden from assistive technologies, so it has no role or
// name to query. It's the last element in its tab.
function getCloseMark(tab: Locator) {
  return tab.getByCss(":scope > :last-child");
}

// Presses a tab beside its close mark, drags it away, and drops it back in its
// place, with the mark under the pointer again.
async function dropOnCloseMark(tab: Locator) {
  const mark = getCenter(getCloseMark(tab));
  await userEvent.pointer({
    coords: { x: mark.x - 30, y: mark.y },
    keys: "[MouseLeft>]",
  });
  await movePointer(mark.x - 30, mark.y, 70);
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await movePointer(mark.x + 40, mark.y, -70);
  await userEvent.pointer("[/MouseLeft]");
  return mark;
}

test("doesn't press the close mark under the pointer at the drop", async () => {
  const tab = page.getByRole("tab", { name: "Workshop" });
  await dropOnCloseMark(tab);
  await expect.element(page.getByText(/^Open notes: 0 moves\./)).toBeVisible();
  // A click that closes the tab would come with the drop, and the tab would
  // then leave within its 200ms transition. The tab has no state to wait for
  // when it stays, so that time passes first.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(tab).toBeVisible();
});

test("doesn't drag a tab that starts to close while the pointer holds it", async () => {
  const tab = page.getByRole("tab", { name: "Workshop" });
  await tab.click();
  const { x, y } = getCenter(tab);
  // A move past the place of the last tab, which a drag of the tab would take.
  const distance =
    getCenter(page.getByRole("tab", { name: "Trip" })).x - x + 40;
  await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft>]" });
  // The Delete key closes the focused tab, which leaves with a transition.
  await userEvent.keyboard("{Delete}");
  await movePointer(x, y, distance);
  await expect.element(tab).toHaveLength(0);
  await userEvent.pointer("[/MouseLeft]");
  // The text shows no move already before the drop. A call at the drop would
  // change it as the app renders, so the frames of that render pass first.
  await flushFrames();
  expect(
    page.getByText(/^Open notes: \d+ moves?\./).element().textContent,
  ).toBe("Open notes: 0 moves. Groceries, Trip");
  // The start of a drag selects its tab, which would take the selection from
  // the tab that took the place of the closed tab.
  await expect
    .element(page.getByRole("tab", { name: "Trip" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Trip" }))
    .toBeVisible();
});

test("moves a tab with a drag that starts while another tab closes", async () => {
  // The tab before the closed tab stays in place while the closed tab shrinks,
  // so the press lands on it at any time.
  const tab = page.getByRole("tab", { name: "Groceries" });
  const closing = page.getByRole("tab", { name: "Workshop" });
  // In browsers that animate the width, the closed tab leaves with a 200ms
  // transition, and the drag usually starts before it is gone. Other browsers,
  // and a slow runner, start the drag after it is gone. The next test covers a
  // tab that closes during a drag in any browser.
  await getCloseMark(closing).click();
  await pressAndMove(tab, 400);
  await expect.element(closing).toHaveLength(0);
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .element(page.getByText("Open notes: 1 move. Trip, Groceries"))
    .toBeVisible();
  await expect
    .poll(() => getTabNames(page.getByRole("tablist", { name: "Open notes" })))
    .toEqual(["Trip", "Groceries"]);
});

test("moves a tab with a drag while another tab closes", async () => {
  const tab = page.getByRole("tab", { name: "Groceries" });
  const left = getLeft(tab);
  await pressAndMove(tab, 40);
  await expect.poll(() => getLeft(tab)).toBeGreaterThan(left + 20);
  // A plain arrow key moves the focus to the next tab, and the Delete key
  // closes it. The order from the start of the drag still has that tab.
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{Delete}");
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveLength(0);
  const { x, y } = getCenter(tab);
  await movePointer(x, y, 360);
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .element(page.getByText("Open notes: 1 move. Trip, Groceries"))
    .toBeVisible();
  await expect
    .poll(() => getTabNames(page.getByRole("tablist", { name: "Open notes" })))
    .toEqual(["Trip", "Groceries"]);
});

test("puts the tab back when it closes during its drag", async () => {
  const tab = page.getByRole("tab", { name: "Groceries" });
  await tab.click();
  const step =
    getLeft(page.getByRole("tab", { name: "Workshop" })) - getLeft(tab);
  await pressAndMove(tab, step);
  await expect
    .poll(
      () => getLeft(page.getByRole("tab", { name: "Workshop" })) < getLeft(tab),
    )
    .toBe(true);
  // The order from the start of the drag still has the tab that closes.
  await userEvent.keyboard("{Delete}");
  await expect.element(tab).toHaveLength(0);
  await userEvent.pointer("[/MouseLeft]");
  // The text shows no move already before the drop. A call at the drop would
  // change it as the app renders, so the frames of that render pass first.
  await flushFrames();
  expect(
    page.getByText(/^Open notes: \d+ moves?\./).element().textContent,
  ).toBe("Open notes: 0 moves. Workshop, Trip");
  await expect
    .poll(() => getTabNames(page.getByRole("tablist", { name: "Open notes" })))
    .toEqual(["Workshop", "Trip"]);
});

test("takes a press on the close mark right after a drop", async () => {
  const tab = page.getByRole("tab", { name: "Workshop" });
  const mark = await dropOnCloseMark(tab);
  await userEvent.pointer({
    coords: { x: mark.x, y: mark.y },
    keys: "[MouseLeft]",
  });
  await expect.element(tab).toHaveLength(0);
});

test("hides the separators beside the place of the dragged tab", async () => {
  const list = page.getByRole("tablist", { name: "Open notes" });
  const tab = page.getByRole("tab", { name: "Groceries" });
  // The separators are hidden from assistive technologies, so they have no role
  // or name to query. The row holds one before each tab after the first, and
  // one before the button after the tab list.
  const getOpacities = () => {
    const strip = list.element();
    const separators = strip.parentElement?.querySelectorAll(
      ".ui-control-separator",
    );
    return Array.from(separators ?? []).map((separator) => {
      return getComputedStyle(separator).opacity;
    });
  };
  // The separator beside the selected first tab hides.
  await expect.poll(getOpacities).toEqual(["0", "1", "1"]);
  const step =
    getLeft(page.getByRole("tab", { name: "Workshop" })) - getLeft(tab);
  await pressAndMove(tab, step);
  // The tab takes the second place, between two separators.
  await expect.poll(getOpacities).toEqual(["0", "0", "1"]);
  const { x, y } = getCenter(tab);
  await movePointer(x, y, step);
  // At the last place, the tab is beside the separator of the button.
  await expect.poll(getOpacities).toEqual(["1", "0", "0"]);
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .element(page.getByText("Open notes: 1 move. Workshop, Trip, Groceries"))
    .toBeVisible();
  // The separators keep that look in the new order, with no fade between them.
  // A fade would show for 200ms after the drop, and the look that stays has no
  // state to wait for, so that time passes first.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(getOpacities()).toEqual(["1", "0", "0"]);
});

test("makes the corners of the panel follow a selected first tab", async () => {
  const tab = page.getByRole("tab", { name: "Groceries" });
  const panel = page.getByRole("tabpanel", { name: "Groceries" });
  // A selected first tab leaves no room for the corner of the panel.
  await expect
    .poll(() => getPanelCorners(panel))
    .toMatchObject({
      start: 0,
    });
  // The drag starts after 10 pixels. The pointer then comes back, so the tab is
  // a few pixels from the start of the row, and the corner takes half of that
  // room: more than no corner, and less than a whole one.
  const whole = getPanelCorners(panel).end;
  const left = getLeft(tab);
  await pressAndMove(tab, 12);
  // The drag moves the tab on a frame after the pointer moves. Wait for the tab
  // to catch up before taking its center as the next starting point.
  await expect.poll(() => getLeft(tab)).toBeCloseTo(left + 12, 0);
  const { x, y } = getCenter(tab);
  await movePointer(x, y, -4, 2);
  await expect.poll(() => getPanelCorners(panel).start).toBeGreaterThan(0);
  expect(getPanelCorners(panel).start).toBeLessThan(whole);
  // Far from the start, the corner is whole.
  await movePointer(x - 4, y, 64);
  await expect
    .poll(() => getPanelCorners(panel))
    .toMatchObject({
      start: whole,
    });
  await userEvent.keyboard("{Escape}");
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .poll(() => getPanelCorners(panel))
    .toMatchObject({
      start: 0,
    });
});

test("keeps the corners of the panel with the dragged tab on each frame", async () => {
  const tab = page.getByRole("tab", { name: "Groceries" });
  const left = getLeft(tab);
  await pressAndMove(tab, 20);
  await expect.poll(() => getLeft(tab)).toBeCloseTo(left + 20, 0);
  // The corners and the curves of the tab read how far the tab is from the
  // start of its row. A value from the frame before would trail the tab while
  // the pointer moves, and would reach it after the pointer rests, so no state
  // after the move shows the difference. This reads the largest gap between the
  // value and the place of the tab on the frames of the move.
  const element = tab.element();
  const row = element.closest(".ui-tab-row");
  if (!row) throw new Error("Missing tab row");
  const { x, y } = getCenter(tab);
  const distance = 150;
  const target = getLeft(tab) + distance;
  let farthest = 0;
  const record = () => {
    const offset =
      element.getBoundingClientRect().left - row.getBoundingClientRect().left;
    const value =
      getComputedStyle(element).getPropertyValue("--tab-move-start");
    farthest = Math.max(farthest, Math.abs(offset - Number.parseFloat(value)));
    frame = requestAnimationFrame(record);
  };
  let frame = requestAnimationFrame(record);
  try {
    // Record at least 30 frames and keep sampling until the tab catches up with
    // the last pointer move, even on a busy runner.
    await Promise.all([movePointer(x, y, distance, 20), flushFrames(30)]);
    await expect.poll(() => getLeft(tab)).toBeCloseTo(target, 0);
  } finally {
    cancelAnimationFrame(frame);
  }
  expect(farthest).toBeLessThan(1);
  await userEvent.keyboard("{Escape}");
  await userEvent.pointer("[/MouseLeft]");
});

test("makes both corners follow a tab in a stretched tab list", async () => {
  const tab = page.getByRole("tab", { name: "Calendar" });
  const panel = page.getByRole("tabpanel", { name: "Calendar" });
  await tab.click();
  // A selected last tab of a stretched list meets the end corner.
  const rest = getPanelCorners(panel);
  expect(rest.end).toBe(0);
  const distance =
    getLeft(page.getByRole("tab", { name: "Board" })) - getLeft(tab);
  await pressAndMove(tab, distance);
  await expect
    .poll(() => getPanelCorners(panel))
    .toEqual({ start: 0, end: rest.start });
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .element(page.getByText("Views: 1 move. Calendar, Board, List"))
    .toBeVisible();
  await expect
    .poll(() => getPanelCorners(panel))
    .toEqual({ start: 0, end: rest.start });
});

test("moves a tab against the text direction from right to left", async () => {
  const tab = page.getByRole("tab", { name: "Home" });
  const distance =
    getLeft(page.getByRole("tab", { name: "Search" })) - getLeft(tab);
  await pressAndMove(tab, distance);
  await expect
    .poll(
      () => getLeft(page.getByRole("tab", { name: "Search" })) > getLeft(tab),
    )
    .toBe(true);
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .element(page.getByText("Pages: 1 move. Search, Home, Settings"))
    .toBeVisible();
});

test("keeps a disabled tab in its place", async () => {
  const tab = page.getByRole("tab", { name: "package.json" });
  tab.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const left = getLeft(tab);
  const { x, y } = getCenter(tab);
  await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft>]" });
  await movePointer(x, y, -120);
  // A drag would move the tab with the pointer by the next frame, and a tab
  // that stays has no state to wait for, so the frames pass first.
  await flushFrames();
  expect(getLeft(tab)).toBeCloseTo(left, 0);
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(page.getByText(/^Files: 0 moves\./)).toBeVisible();
});

test("keeps the tabs of a list without onReorder in their places", async () => {
  const tab = page.getByRole("tab", { name: "One" });
  // This tab list starts below the viewport, where the press doesn't reach it.
  tab.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const left = getLeft(tab);
  await pressAndMove(tab, 100);
  // See the test of the disabled tab.
  await flushFrames();
  expect(getLeft(tab)).toBeCloseTo(left, 0);
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .poll(() => getTabNames(page.getByRole("tablist", { name: "Fixed tabs" })))
    .toEqual(["One", "Two", "Three"]);
});

test("scrolls the strip while the pointer rests near its end", async () => {
  const list = page.getByRole("tablist", { name: "Files" });
  const tab = page.getByRole("tab", { name: "index.ts" });
  const box = list.element().getBoundingClientRect();
  const { x, y } = getCenter(tab);
  await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft>]" });
  await movePointer(x, y, box.right - 24 - x);
  // The strip scrolls to its end, where the last tab shows whole.
  await expect
    .element(page.getByRole("tab", { name: "vite.config.ts" }))
    .toBeInViewport({ ratio: 1 });
  await expect
    .poll(
      () =>
        list.element().scrollWidth -
        list.element().clientWidth -
        list.element().scrollLeft,
    )
    .toBeLessThan(1);
  await userEvent.pointer("[/MouseLeft]");
  // The tab passed every other tab, the disabled one too.
  await expect
    .element(page.getByText(/^Files: 1 move\..* vite\.config\.ts, index\.ts$/))
    .toBeVisible();
});

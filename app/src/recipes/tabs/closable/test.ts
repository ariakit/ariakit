import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getGrowthGap } from "./browser.test-helper.ts";

// The close mark is hidden from assistive technologies, so it has no role or
// name to query. It's the last element in its tab.
function getCloseMark(tab: Locator) {
  return tab.getByCss(":scope > :last-child");
}

/** The top corner of an element at the start of the row. */
function getStartCorner(node: Element) {
  const style = getComputedStyle(node);
  return Number.parseFloat(style.borderStartStartRadius);
}

interface WidthTransition {
  /** Whether a width transition started on the tab. */
  ran: boolean;
  /** Whether the tab was in the page when its width transition started. */
  ranBeforeRemoval: boolean;
}

interface WatchWidthTransitionParams {
  /** The id of the tab to watch. */
  id: string;
  /**
   * The id of the element whose removal ends the watch, such as a tab that
   * closes. Without it, the watch ends with the width transition of the tab.
   */
  until?: string;
  action: () => Promise<void>;
}

/**
 * Watches a tab for a width transition, from before an action until the `until`
 * element is removed, or until the transition ends. The browser sends
 * transitionrun when it creates a transition, whatever the frame rate, so a
 * slow machine can't hide a transition, as it can between two frames.
 */
async function watchWidthTransition({
  id,
  until,
  action,
}: WatchWidthTransitionParams) {
  const watching = new Promise<WidthTransition>((resolve) => {
    const result = { ran: false, ranBeforeRemoval: false };
    const isWidth = (event: TransitionEvent) => {
      if (event.propertyName !== "width") return false;
      return event.target instanceof Element && event.target.id === id;
    };
    const onRun = (event: TransitionEvent) => {
      if (!isWidth(event)) return;
      result.ran = true;
      result.ranBeforeRemoval = !!document.getElementById(id);
    };
    const onEnd = (event: TransitionEvent) => {
      if (until) return;
      if (isWidth(event)) finish();
    };
    const observer = new MutationObserver(() => {
      if (!until) return;
      if (!document.getElementById(until)) finish();
    });
    const finish = () => {
      observer.disconnect();
      document.removeEventListener("transitionrun", onRun, true);
      document.removeEventListener("transitionend", onEnd, true);
      document.removeEventListener("transitioncancel", onEnd, true);
      resolve(result);
    };
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("transitionrun", onRun, true);
    document.addEventListener("transitionend", onEnd, true);
    // The tab drops its transition as its timer ends, which can cancel the last
    // frame of the transition.
    document.addEventListener("transitioncancel", onEnd, true);
  });
  await action();
  return watching;
}

test("closes a tab with its close mark and keeps focus and selection", async () => {
  await page.getByRole("tab", { name: "Groceries" }).click();
  await getCloseMark(page.getByRole("tab", { name: "Workshop" })).click();
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveLength(0);
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Groceries" }))
    .toMatchTextContent("Oat milk");
  // The press on the mark doesn't take the focus from where it was.
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toHaveFocus();
});

test("moves the focus and the selection to the next tab with Delete", async () => {
  await page.getByRole("tab", { name: "Workshop" }).click();
  await userEvent.keyboard("{Delete}");
  await expect.element(page.getByRole("tab", { name: "Trip" })).toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Trip" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Trip" }))
    .toMatchTextContent("night train");
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveLength(0);
});

test("moves to the previous tab when Backspace closes the last tab", async () => {
  await page.getByRole("tab", { name: "Trip" }).click();
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Trip" })).toHaveLength(0);
});

test("opens a tab with a button that the Tab key reaches after the tabs", async () => {
  await page.getByRole("tab", { name: "Groceries" }).click();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "New note" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("tab", { name: "Note 1" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab")).toHaveLength(4);
  await expect
    .element(page.getByRole("button", { name: "New note" }))
    .toHaveFocus();
});

test("shrinks a closed tab before it removes it", async () => {
  const tab = page.getByRole("tab", { name: "Workshop" });
  const transition = await watchWidthTransition({
    id: "note-workshop",
    until: "note-workshop",
    action: () => getCloseMark(tab).click(),
  });
  await expect.element(tab).toHaveLength(0);
  expect(transition).toEqual({ ran: true, ranBeforeRemoval: true });
});

function nextPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve));
  });
}

async function sampleStartCorners(panels: Element) {
  const samples: Array<{ start: number; corner: number }> = [];
  const tab = page.getByRole("tab", { name: "Workshop" }).element();
  const row = tab.closest(".ui-tab-row");
  if (!row) throw new Error("The tab has no row");
  while (document.getElementById("note-groceries")) {
    await nextPaint();
    if (!document.getElementById("note-groceries")) break;
    const start =
      tab.getBoundingClientRect().left - row.getBoundingClientRect().left;
    samples.push({ start, corner: getStartCorner(panels) });
  }
  return samples;
}

// https://github.com/ariakit/ariakit/issues/8597
test("makes the corner of the panel follow a selected tab that slides to the start", async () => {
  await page.getByRole("tab", { name: "Workshop" }).click();
  const panels = page
    .getByRole("tabpanel", { name: "Workshop" })
    .element().parentElement;
  if (!panels) throw new Error("The tab panel has no container");
  // A selected tab that isn't first leaves the corner of the panel whole.
  const whole = getStartCorner(panels);
  expect(whole).toBeGreaterThan(0);
  // The closed tab shrinks to no width, so the selected tab slides to the start
  // of the row. This reads the place of the tab and the corner of the panels
  // after each frame, from before the click until the closed tab is gone.
  const sampling = sampleStartCorners(panels);
  await getCloseMark(page.getByRole("tab", { name: "Groceries" })).click();
  const frames = await sampling;
  // Near the start of the row, the corner leaves room for the curve of the tab,
  // as it does for a tab that a drag moves there.
  const near = frames.filter((frame) => frame.start < whole / 2);
  expect(near.length).toBeGreaterThan(0);
  for (const frame of near) {
    expect(frame.corner).toBeLessThan(whole);
  }
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toHaveLength(0);
  // A selected first tab leaves no room for the corner.
  await expect.poll(() => getStartCorner(panels)).toBe(0);
});

test("grows a new tab in", async () => {
  const transition = await watchWidthTransition({
    id: "note-new-1",
    action: () => page.getByRole("button", { name: "New note" }).click(),
  });
  await expect.element(page.getByRole("tab", { name: "Note 1" })).toBeVisible();
  expect(transition.ran).toBe(true);
});

test("closes a tab at once with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const transition = await watchWidthTransition({
    id: "note-workshop",
    until: "note-workshop",
    action: () =>
      getCloseMark(page.getByRole("tab", { name: "Workshop" })).click(),
  });
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveLength(0);
  expect(transition.ran).toBe(false);
});

test("closes one tab while Delete is held", async () => {
  await page.getByRole("tab", { name: "Groceries" }).click();
  // Three keydowns followed by one keyup simulate a held key.
  await userEvent.keyboard("{Delete>3/}");
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toHaveLength(0);
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveFocus();
  await expect.element(page.getByRole("tab")).toHaveLength(2);
});

test("keeps the last tab still while the tab before it leaves", async () => {
  await page.getByRole("tab", { name: "Groceries" }).click();
  await userEvent.keyboard("{Delete}");
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toHaveLength(0);
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveFocus();
  // Two presses in a row: Workshop leaves, and Trip gets the second press while
  // the example still counts two notes. Trip is then the only tab left, so it
  // must not start to leave and come back.
  const transition = await watchWidthTransition({
    id: "note-trip",
    until: "note-workshop",
    action: async () => {
      await userEvent.keyboard("{Delete}");
      await userEvent.keyboard("{Delete}");
    },
  });
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveLength(0);
  await expect.element(page.getByRole("tab", { name: "Trip" })).toHaveFocus();
  expect(transition.ran).toBe(false);
});

// Start the click and the measurement in the same frame.
function clickNow(button: Locator) {
  const element = button.element();
  if (!(element instanceof HTMLElement)) throw new Error("Missing button");
  element.click();
}

async function sampleStrip(strip: Element, frames: number) {
  const samples: Array<{ scroll: number; width: number; hidden: number }> = [];
  for (let frame = 0; frame < frames; frame++) {
    await nextPaint();
    const tabs = strip.querySelectorAll("[role='tab']");
    const tab = tabs[tabs.length - 1];
    if (!tab) continue;
    const rect = tab.getBoundingClientRect();
    samples.push({
      scroll: strip.scrollLeft,
      width: rect.width,
      hidden: rect.right - strip.getBoundingClientRect().right,
    });
  }
  return samples;
}

// Chrome grows a new tab from no width. A browser that can't animate a width to
// auto shows the whole tab at once, so the strip can't scroll before the tab
// has grown there.
test("scrolls a full row to a new note before the note has grown in", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 4; count++) {
    await newNote.click();
  }
  await expect
    .element(page.getByRole("tab", { name: "Note 4" }))
    .toBeInViewport({ ratio: 1 });
  await expect
    .poll(() =>
      getGrowthGap(
        page.getByRole("tab", { name: "Note 4" }),
        page.getByRole("tab", { name: "Note 3" }),
      ),
    )
    .toBeLessThan(0.5);
  // The growth and the scroll are motion, so this reads the strip and the new
  // tab after each frame of the growth.
  const strip = page.getByRole("tablist").element();
  const start = strip.scrollLeft;
  clickNow(newNote);
  const frames = await sampleStrip(strip, 30);
  const last = frames.at(-1);
  if (!last) {
    throw new Error("The strip has no frames");
  }
  expect(last.scroll).toBeGreaterThan(start + 1);
  // The strip scrolls while the note still grows, so the note grows where it
  // shows. The note ends its enter on a timer with the growth time, so a slow
  // machine can paint its first frame late and show the note whole in the next
  // one, while the scroll still eases out. The strip then can't be in place in
  // a frame with the note still growing, but it moves before the note is whole
  // and is in place when it is.
  const grown = frames.findIndex((frame) => frame.width >= last.width - 1);
  // The scroll eases out, so its last frames move the strip by a pixel or less,
  // while a scroll that waits for the growth is a whole note away.
  const arrived = frames.findIndex((frame) => frame.scroll >= last.scroll - 2);
  // A machine that paints its first frame after the growth has no frame before
  // the note is whole, and the strip must be in place on that one.
  if (grown > 0) {
    expect(frames[grown - 1]?.scroll).toBeGreaterThan(start + 1);
  }
  expect(arrived).toBeLessThanOrEqual(grown);
  // The strip never scrolls back, such as when the room for the note goes.
  for (const [index, frame] of frames.entries()) {
    const previous = frames[index - 1];
    if (!previous) continue;
    expect(frame.scroll).toBeGreaterThanOrEqual(previous.scroll - 0.5);
  }
  await expect
    .element(page.getByRole("tab", { name: "Note 5" }))
    .toBeInViewport({ ratio: 1 });
});

test("scrolls a full row once to a new note after quick presses", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 3; count++) {
    await newNote.click();
  }
  // The scroll is motion, so this reads the strip and the new tab after each
  // frame.
  const strip = page.getByRole("tablist").element();
  // The second press comes one frame after the first, so the note before the
  // last one still grows when the last one comes.
  clickNow(newNote);
  await flushFrames(1);
  clickNow(newNote);
  const frames = await sampleStrip(strip, 24);
  expect(frames.length).toBeGreaterThan(10);
  for (const [index, frame] of frames.entries()) {
    const previous = frames[index - 1];
    if (!previous) continue;
    expect(frame.scroll).toBeGreaterThanOrEqual(previous.scroll - 0.5);
  }
  // The strip goes to the grown note, and not to where the note is while the
  // notes before it still grow. A strip that stopped short would leave the
  // grown note past its end until it scrolled again.
  const grownFrames = frames.filter((frame) => frame.width > 0);
  expect(Math.max(...grownFrames.map((frame) => frame.hidden))).toBeLessThan(1);
});

// An app can render a large panel as a tab opens. A new transition takes its
// start time on the next frame, so the note starts to grow after that long
// task.
test("brings a new note into view after a long task", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 4; count++) {
    await newNote.click();
  }
  await expect
    .element(page.getByRole("tab", { name: "Note 4" }))
    .toBeInViewport({ ratio: 1 });
  const strip = page.getByRole("tablist").element();
  // The strip keeps the room of the new note in its end padding as the scroll
  // starts, so the long task runs right after that, before the next frame.
  const observer = new MutationObserver(() => {
    observer.disconnect();
    const end = performance.now() + 300;
    while (performance.now() < end) {
      // The long task keeps the page busy.
    }
  });
  observer.observe(strip, { attributes: true, attributeFilter: ["style"] });
  clickNow(newNote);
  await expect
    .element(page.getByRole("tab", { name: "Note 5" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "Note 5" }))
    .toBeInViewport({ ratio: 1 });
});

test("brings a new note into view when it gets the selection back as it grows in", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 4; count++) {
    await newNote.click();
  }
  await expect
    .element(page.getByRole("tab", { name: "Note 4" }))
    .toBeInViewport({ ratio: 1 });
  // The selection moves while the new note still grows in, so this presses the
  // tabs in the page. The note ends its enter on a timer with the growth time.
  // A slow render can make that timer due before a press, so each press after
  // the first waits for the selection of the press before it on a mutation
  // observer, which runs before any timer.
  const strip = page.getByRole("tablist").element();
  const id = "note-new-5";
  const isSelected = () =>
    document.getElementById(id)?.getAttribute("aria-selected") === "true";
  const whenSelected = (selected: boolean) =>
    new Promise<void>((resolve) => {
      if (isSelected() === selected) {
        resolve();
        return;
      }
      const observer = new MutationObserver(() => {
        if (isSelected() !== selected) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(strip, {
        attributes: true,
        childList: true,
        subtree: true,
      });
    });
  clickNow(newNote);
  await whenSelected(true);
  const tabs = strip.querySelectorAll<HTMLElement>("[role='tab']");
  tabs[tabs.length - 2]?.click();
  await whenSelected(false);
  tabs[tabs.length - 1]?.click();
  await expect
    .element(page.getByRole("tab", { name: "Note 5" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "Note 5" }))
    .toBeInViewport({ ratio: 1 });
});

test("moves a note with the keyboard and closes it at its new place", async () => {
  const tab = page.getByRole("tab", { name: "Groceries" });
  await tab.click();
  await userEvent.keyboard(
    "{ControlOrMeta>}{Shift>}{ArrowRight}{/Shift}{/ControlOrMeta}",
  );
  await expect
    .poll(() =>
      page
        .getByRole("tab")
        .elements()
        .map((element) => element.textContent),
    )
    .toEqual(["Workshop", "Groceries", "Trip"]);
  await expect.element(tab).toHaveFocus();
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Groceries moved to position 2 of 3");
  // The next note in the new order takes the place of the closed note.
  await userEvent.keyboard("{Delete}");
  await expect
    .element(page.getByRole("tab", { name: "Trip" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Trip" })).toHaveFocus();
});

test("names each tab without its close mark", async () => {
  await expect.element(page.getByRole("tab")).toHaveLength(3);
  for (const name of ["Groceries", "Workshop", "Trip"]) {
    await expect
      .element(page.getByRole("tab", { name }))
      .toHaveAccessibleName(name);
    await expect
      .element(getCloseMark(page.getByRole("tab", { name })))
      .toHaveAttribute("aria-hidden", "true");
  }
});

test("selects the next tab when the close mark closes the selected tab", async () => {
  await getCloseMark(page.getByRole("tab", { name: "Groceries" })).click();
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Workshop" }))
    .toMatchTextContent("Sand the shelf");
});

test("keeps the only tab that is left", async () => {
  await page.getByRole("tab", { name: "Trip" }).click();
  await userEvent.keyboard("{Delete}");
  await userEvent.keyboard("{Delete}");
  await expect.element(page.getByRole("tab")).toHaveLength(1);
  const last = page.getByRole("tab", { name: "Groceries" });
  await expect.element(last).toHaveFocus();
  // The tab that can't close shows no close mark.
  expect(last.element().querySelector("svg")).toBeNull();
  await userEvent.keyboard("{Delete}");
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toBeInTheDocument();
});

test("opens a tab with the button after the tab list", async () => {
  const list = page.getByRole("tablist", { name: "Open notes" });
  await expect
    .element(list.getByRole("button", { name: "New note" }))
    .not.toBeInTheDocument();
  await page.getByRole("button", { name: "New note" }).click();
  await expect.element(page.getByRole("tab")).toHaveLength(4);
  await expect
    .element(page.getByRole("tab", { name: "Note 1" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Note 1" }))
    .toMatchTextContent("This note is empty.");
});

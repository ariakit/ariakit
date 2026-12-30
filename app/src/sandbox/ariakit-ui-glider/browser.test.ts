import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import {
  addStyle,
  examples,
  flushFrames,
  setChecked,
} from "#app/test-utils/browser.ts";
import {
  afterPaint,
  setTravelTime,
  SLOW_TRAVEL,
  VERY_SLOW_TRAVEL,
  getBoxOffset,
  getControl,
  getItemsToScale,
  getLargestTravel,
  getTravelProgress,
} from "./browser.test-helper.ts";

function countBoxes(article: Locator) {
  return article.element().querySelectorAll(".ui-glider-box").length;
}

// The element around the tab panels draws the corners that meet the selected
// folder, and the glider writes the place of the box to it.
function getCorners(panel: Locator) {
  const node = panel.element();
  const panels = node.closest(".ui-glider-follower");
  if (!panels) return null;
  const style = getComputedStyle(panels);
  return `${style.borderStartStartRadius} ${style.borderStartEndRadius}`;
}

// Whether the element around the tab panels still travels to the place of the
// box. The glider writes that place to it as properties that transition.
function hasFollowerTravel(panel: Locator) {
  const node = panel.element();
  const panels = node.closest(".ui-glider-follower");
  if (!panels) return false;
  return panels.getAnimations().some((animation) => {
    if (!(animation instanceof CSSTransition)) return false;
    return animation.transitionProperty.startsWith("--glider-");
  });
}

// Records whether the glider masks a control from now on. The mask lasts only
// for the travel, which may end before the first assertion after a click.
function recordMask(element: HTMLElement) {
  const record = { masked: false };
  const observer = new MutationObserver(() => {
    if (!element.hasAttribute("data-glider-masked")) return;
    record.masked = true;
    observer.disconnect();
  });
  observer.observe(element, {
    attributes: true,
    attributeFilter: ["data-glider-masked"],
  });
  return record;
}

function getSelectedBox() {
  return page.getByCss('.ui-glider-box[data-selected="true"]').element();
}

function getLeft(element: Element) {
  return element.getBoundingClientRect().left;
}

// A mask may disappear for a single frame, so check every frame of the travel.
async function expectMaskedUntil(
  target: HTMLElement,
  arrived: () => boolean,
  timeout: number,
) {
  const start = performance.now();
  while (performance.now() - start < timeout) {
    await flushFrames(1);
    if (arrived()) return;
    expect(target).toHaveAttribute("data-glider-masked");
  }
  throw new Error("The glider did not reach its target");
}

// A long task, such as a render, that holds the page while the box travels on
// the compositor.
const LONG_TASK = 600;

interface LongTaskTimes {
  /** When the probe selects the item that the box travels to. */
  clickedAt: number;
  /** After the first frame that follows the click, when the travel shows. */
  shownAt: number;
  /** When the probe changes the glider after the long task. */
  changedAt: number;
  /** When the probe reads the box. */
  readAt: number;
}

/**
 * Returns the range, as a part of the distance, where the box can show after a
 * long task during its travel. The range comes from the time that passed, so
 * slow frames on a busy machine move it with the box. The bounds are halfway to
 * the places of the bugs: a travel that starts again from where the page last
 * drew the box, near the start, and one that counts the long task twice.
 */
function getLongTaskRange(times: LongTaskTimes, duration: number) {
  // The travel shows from the first frame after the click, so the box is about
  // this far when the change comes. The browser can report the start of the
  // travel a frame or more late, so the bound has a margin.
  const least = getTravelProgress(times.changedAt - times.shownAt, duration);
  // The travel can't start before the click, so the box is at most this far
  // when the probe reads it.
  const most = getTravelProgress(times.readAt - times.clickedAt, duration);
  const twice = getTravelProgress(
    times.readAt - times.clickedAt + LONG_TASK,
    duration,
  );
  return { min: least / 2, max: (most + twice) / 2 };
}

test(
  "rests the selected box on the selected item",
  examples(
    "Glider",
    "Tabs",
    "Folder tabs",
    "Stretched folder tabs",
    "Right to left",
    "Vertical navigation",
  ),
  async () => {
    const items = [
      page
        .getByRole("article", { name: "Glider" })
        .getByRole("radio", { name: "Grid" }),
      page
        .getByRole("article", { name: "Tabs" })
        .getByRole("tab", { name: "Quarter" }),
      page
        .getByRole("article", { name: "Folder tabs" })
        .getByRole("tab", { name: "Month" }),
      page
        .getByRole("article", { name: "Stretched folder tabs" })
        .getByRole("tab", { name: "Year" }),
      page
        .getByRole("article", { name: "Right to left" })
        .getByRole("radio", { name: "Board" }),
      page
        .getByRole("article", { name: "Vertical navigation" })
        .getByRole("link", { name: "Accessibility" }),
    ];
    for (const item of items) {
      await item.click();
      await expect.poll(() => getBoxOffset(item)).toBeLessThan(0.5);
    }
  },
);

// https://github.com/ariakit/ariakit/issues/8489
test(
  "rests the selected box on the selected item under a scale transform",
  examples(
    "Glider",
    "Scrolling",
    "Scrolling right to left",
    "Tabs",
    "Folder tabs",
    "Vertical navigation",
  ),
  async () => {
    addStyle("body { transform-origin: 0 0; transform: scale(2); }");
    for (const item of getItemsToScale()) {
      await item.click();
      // The boxes are measured in screen pixels, which are twice the CSS pixels
      // here, so the tolerance doubles too.
      await expect.poll(() => getBoxOffset(item)).toBeLessThan(1);
    }
  },
);

// The size of a group can't tell these scales apart from rounding: a
// content-box group has only a rounded offset size, and a slight scale moves
// its sides by about a pixel.
const slightScales = [
  // https://github.com/ariakit/ariakit/pull/8491#discussion_r4607211345
  { name: "no scale", width: "120.5px", scale: "none" },
  // The height of the group changes by less than a pixel here.
  { name: "scale(1.02)", width: "120.5px", scale: "scale(1.02)" },
  // https://github.com/ariakit/ariakit/pull/8491#discussion_r4607564015
  { name: "scale(0.995)", width: "120px", scale: "scale(0.995)" },
];

for (const { name, width, scale } of slightScales) {
  test(
    `rests the selected box on the selected item in a content box group with ${name}`,
    examples("Scrolling"),
    async () => {
      addStyle(`
        [aria-label="Scrolling"] { box-sizing: content-box; width: ${width}; }
        body { transform-origin: 0 0; transform: ${scale}; }
      `);
      const item = page
        .getByRole("article")
        .getByRole("radio", { name: "Board" });
      await item.click();
      await expect.poll(() => getBoxOffset(item)).toBeLessThan(0.5);
    },
  );
}

test(
  "adds nothing to the scrollable content of the group",
  examples("Scrolling"),
  async () => {
    const group = page
      .getByRole("article")
      .getByRole("radiogroup", { name: "Scrolling" });
    const item = group.getByRole("radio", { name: "Board" });
    await item.click();
    await expect.poll(() => getBoxOffset(item)).toBeLessThan(0.5);
    // The scale probe of the glider is taller than the group. Unless it is
    // clipped, it adds to the scrollable height of the group.
    const overflow =
      group.element().scrollHeight - group.element().clientHeight;
    expect(overflow).toBe(0);
  },
);

test(
  "shows the item in the idle state until the box reaches it",
  examples("Glider"),
  async () => {
    // The slow travel time keeps the box away from the item long enough to
    // observe the masked state.
    await setTravelTime(SLOW_TRAVEL);
    const box = page.getByRole("article");
    const item = box.getByRole("radio", { name: "Calendar" });
    const control = getControl(item);
    const mask = recordMask(control);
    await item.click();
    await expect.poll(() => mask.masked).toBe(true);
    await expect.element(control).not.toHaveAttribute("data-glider-masked");
    await expect.poll(() => getBoxOffset(item)).toBeLessThan(0.5);
    await expect.element(item).toBeChecked();
  },
);

test(
  "moves the selected box at once to the item that the keyboard selects",
  examples("Glider", "Tabs", "Folder tabs"),
  async () => {
    // A travel would keep the box away from the item for 3s.
    await setTravelTime(VERY_SLOW_TRAVEL);
    // The arrow key moves the focus ring at once, and selects the item with it.
    const pressArrowTo = async (item: Locator, selected: string) => {
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(item).toHaveFocus();
      await expect.element(item).toHaveAttribute(selected, "true");
      // The ring of the item. After a click, Firefox shows it only when Ariakit
      // sets this attribute, a frame after the selection.
      await expect.element(item).toHaveAttribute("data-focus-visible");
      // A travel would bring the box to the item only after 3s, so the read
      // doesn't retry.
      expect(getBoxOffset(item)).toBeLessThan(0.5);
    };
    const radios = page.getByRole("article", { name: "Glider" });
    const tabs = page.getByRole("article", { name: "Tabs" });
    const folderTabs = page.getByRole("article", { name: "Folder tabs" });

    // A click focuses the selected item without its ring.
    await radios.getByRole("radio", { name: "List" }).click();
    await pressArrowTo(
      radios.getByRole("radio", { name: "Grid" }),
      "aria-checked",
    );
    await tabs.getByRole("tab", { name: "Day" }).click();
    await pressArrowTo(
      tabs.getByRole("tab", { name: "Week" }),
      "aria-selected",
    );
    await folderTabs.getByRole("tab", { name: "Day" }).click();
    await pressArrowTo(
      folderTabs.getByRole("tab", { name: "Week" }),
      "aria-selected",
    );
    expect(hasFollowerTravel(folderTabs.getByRole("tabpanel"))).toBe(false);

    // A focus after the keyboard shows the ring, and the arrow key passes it
    // on.
    radios.getByRole("radio", { name: "Grid" }).element().focus();
    await pressArrowTo(
      radios.getByRole("radio", { name: "Board" }),
      "aria-checked",
    );
    tabs.getByRole("tab", { name: "Week" }).element().focus();
    await pressArrowTo(
      tabs.getByRole("tab", { name: "Month" }),
      "aria-selected",
    );
    folderTabs.getByRole("tab", { name: "Week" }).element().focus();
    await pressArrowTo(
      folderTabs.getByRole("tab", { name: "Month" }),
      "aria-selected",
    );
    expect(hasFollowerTravel(folderTabs.getByRole("tabpanel"))).toBe(false);
  },
);

test(
  "fades the separators beside an item with the travel of the box",
  examples("Separators"),
  async () => {
    // The very slow travel time keeps the box away from the items long enough
    // to read the separators.
    await setTravelTime(VERY_SLOW_TRAVEL);
    const box = page.getByRole("article");
    const calendar = getControl(box.getByRole("radio", { name: "Calendar" }));
    const board = getControl(box.getByRole("radio", { name: "Board" }));
    // The separators are presentation, so this probe reads the one before an
    // item from the DOM.
    const getOpacity = (node: HTMLElement) => {
      const separator = node.previousElementSibling;
      if (!separator) return Number.NaN;
      return Number.parseFloat(getComputedStyle(separator).opacity);
    };
    // The time of the opacity transition of the separator before an item, in
    // milliseconds, which is the time of the state that it goes to.
    const getOpacityDuration = (node: HTMLElement) => {
      const separator = node.previousElementSibling;
      if (!separator) return Number.NaN;
      const style = getComputedStyle(separator);
      const properties = style.transitionProperty.split(", ");
      const durations = style.transitionDuration.split(", ");
      const index = properties.findIndex(
        (property) => property === "opacity" || property === "all",
      );
      if (index < 0) return Number.NaN;
      // The durations repeat when the list is shorter than the properties.
      const duration = durations[index % durations.length] ?? "";
      return Number.parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000);
    };
    // A separator hides with a 200ms opacity transition when no box travels.
    const separatorTime = 200;

    // A hover does not move the selected box, so the separator between Grid and
    // Board hides in its own time, not in the 3s travel time. A busy machine
    // can apply the hover late, so the probe reads the time of the fade from
    // the separator instead of a limit on the wall clock.
    await box.getByRole("radio", { name: "Grid" }).hover();
    await expect.poll(() => getOpacity(board)).toBe(0);
    expect(getOpacityDuration(board)).toBe(separatorTime);
    await userEvent.pointer({ coords: { x: 0, y: 0 } });

    // A hover or a focus on an item hides the separator beside it in its own
    // time, so buttons outside the group select the items here.
    await box.getByRole("button", { name: "Show the calendar" }).click();
    await expect.element(calendar).toHaveAttribute("data-glider-masked");
    // Without the travel time, the separator between Board and Calendar would
    // be gone after its 200ms transition, which no state tracks.
    await new Promise((resolve) => setTimeout(resolve, separatorTime));
    expect(getOpacity(calendar)).toBeGreaterThan(0);
    await expect.element(calendar).toHaveAttribute("data-glider-masked");
    await expect.element(calendar).not.toHaveAttribute("data-glider-masked");
    await expect.poll(() => getOpacity(calendar)).toBe(0);

    // The separator between Board and Calendar is beside the selected item for
    // the whole travel, so it stays hidden while the box moves across it.
    await box.getByRole("button", { name: "Show the board" }).click();
    await expect.element(board).toHaveAttribute("data-glider-masked");
    // A separator that wrongly fades in has its 200ms transition to show, which
    // no state tracks.
    await new Promise((resolve) => setTimeout(resolve, separatorTime));
    expect(getOpacity(calendar)).toBe(0);
    await expect.element(board).toHaveAttribute("data-glider-masked");
  },
);

test(
  "lets the items paint their own state when it is off",
  examples("Glider"),
  async () => {
    const article = page.getByRole("article");
    await expect.poll(() => countBoxes(article)).toBeGreaterThan(0);

    await setChecked(page.getByRole("checkbox", { name: /^Hydrated/ }), false);
    await expect.poll(() => countBoxes(article)).toBe(0);

    await setChecked(page.getByRole("checkbox", { name: /^Hydrated/ }), true);
    await expect.poll(() => countBoxes(article)).toBeGreaterThan(0);

    await commands.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => countBoxes(article)).toBe(0);

    await commands.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(() => countBoxes(article)).toBeGreaterThan(0);
  },
);

// Turns the glider off to read the corners that the server markup gives the
// panel, then turns it on again and expects the same corners.
const expectServerCorners = async (
  article: Locator,
  hydrated: Locator,
  item: Locator,
) => {
  const panel = article.getByRole("tabpanel");
  await expect.poll(() => getBoxOffset(item)).toBeLessThan(0.5);
  await setChecked(hydrated, false);
  await expect.poll(() => countBoxes(article)).toBe(0);
  const serverCorners = getCorners(panel);
  expect(serverCorners).not.toBeNull();
  await setChecked(hydrated, true);
  await expect.poll(() => getBoxOffset(item)).toBeLessThan(0.5);
  await expect.poll(() => getCorners(panel)).toBe(serverCorners);
};

const cornerCases = [
  { name: "Folder tabs", tabs: ["Month", "Day"] },
  { name: "Folder tabs with no outer edge", tabs: ["Month", "Day"] },
  { name: "Adapted folder curve", tabs: ["Month", "Day"] },
  { name: "Stretched folder tabs", tabs: ["Year", "Month", "Day"] },
  { name: "Flat tab before folders", tabs: ["Folder", "Flat"] },
];

// The Hydrated checkbox renders the whole page again, which takes seconds on a
// busy machine, so each tab gets its own test and its own time.
for (const { name, tabs } of cornerCases) {
  for (const tab of tabs) {
    test(
      `gives the panel of ${name.toLowerCase()} the corners of the server markup with ${tab} selected`,
      examples(name),
      async () => {
        const item = page.getByRole("article").getByRole("tab", { name: tab });
        await item.click();
        await expectServerCorners(
          page.getByRole("article"),
          page.getByRole("checkbox", { name: /^Hydrated/ }),
          item,
        );
      },
    );
  }
}

test(
  "keeps the panel corners with a glider in the panel",
  examples("Glider in a tab panel"),
  async () => {
    const name = "Glider in a tab panel";
    const box = page.getByRole("article", { name });
    const tab = box.getByRole("tab", { name: "Month" });
    await tab.click();
    await expect.poll(() => getBoxOffset(tab)).toBeLessThan(0.5);
    // The glider in the panel moves to the first radio, which sits at the start
    // of its own group.
    const grid = box.getByRole("radio", { name: "Grid" });
    await grid.click();
    await expect.poll(() => getBoxOffset(grid)).toBeLessThan(0.5);
    const list = box.getByRole("radio", { name: "List" });
    await list.click();
    await expect.poll(() => getBoxOffset(list)).toBeLessThan(0.5);
    await expectServerCorners(
      page.getByRole("article", { name }),
      page.getByRole("checkbox", { name: /^Hydrated/ }),
      tab,
    );
  },
);

// The panels element follows the glider of the strip, so a navigation in it,
// outside the panel, must not take the panels as its own followers.
test(
  "keeps the panel corners with a glider beside the panel",
  examples("Glider in a tab panel", "Glider beside a tab panel"),
  async () => {
    const reference = page.getByRole("article", {
      name: "Glider in a tab panel",
    });
    const box = page.getByRole("article", {
      name: "Glider beside a tab panel",
    });
    for (const tab of [
      reference.getByRole("tab", { name: "Month" }),
      box.getByRole("tab", { name: "Month" }),
    ]) {
      await tab.click();
      await expect.poll(() => getBoxOffset(tab)).toBeLessThan(0.5);
    }
    // The box of the navigation moves back to the first link, at the start of
    // its group, where it would square the panel corner that it took.
    for (const name of ["Components", "Overview"]) {
      const link = box.getByRole("link", { name });
      await link.click();
      await expect.poll(() => getBoxOffset(link)).toBeLessThan(0.5);
    }
    // A follower transitions to the place of the box over the same travel time,
    // so the frames after the box arrives cover the end of that transition. The
    // corners must not change there.
    await flushFrames();
    expect(getCorners(box.getByRole("tabpanel"))).toBe(
      getCorners(reference.getByRole("tabpanel")),
    );
  },
);

test(
  "keeps a new panels element with the box",
  examples("Panels that change with the selection"),
  async () => {
    await setTravelTime(SLOW_TRAVEL);
    const article = page.getByRole("article");
    // The probe reads the corner radius of the panels with the box at rest on
    // Month, which a busy machine can reach well after the 800ms travel. On the
    // first tab, the corner is square.
    const month = article.getByRole("tab", { name: "Month" });
    await month.click();
    await expect.poll(() => getBoxOffset(month)).toBeLessThan(0.5);
    // The box and the panels are presentation, so this probe reads the place
    // that each one takes on every frame. A new panels element replaces the old
    // one on each selection, including Day, which the user selects 100ms into
    // the travel to Week.
    const week = article
      .getByRole("tab", { name: "Week" })
      .element() as HTMLElement;
    const day = article.getByRole("tab", { name: "Day" });
    const panels = article.getByCss(".ui-glider-follower");
    const getStart = (element: Element) => {
      const value =
        getComputedStyle(element).getPropertyValue("--glider-start");
      return Number.parseFloat(value);
    };
    const box = getSelectedBox();
    const sample = async (duration: number) => {
      const samples: Array<{ panels: number; box: number }> = [];
      const start = performance.now();
      while (performance.now() - start < duration) {
        await flushFrames(1);
        samples.push({
          panels: getStart(panels.element()),
          box: getStart(box),
        });
      }
      return samples;
    };
    const radius = Number.parseFloat(
      getComputedStyle(panels.element()).borderStartStartRadius,
    );
    week.click();
    const toWeek = await sample(100);
    const beforeDay = getStart(box);
    (day.element() as HTMLElement).click();
    const toDay = await sample(1000);
    await expect.poll(() => getBoxOffset(day)).toBeLessThan(0.5);
    const end = getStart(getSelectedBox());
    // Firefox gives the new panels the place of the box from the last frame
    // before the click, but starts the new travel of the box from where it
    // shows after the click frame. Both travels go to Day in the same time, so
    // the panels trail the box by its move in the click frame, which shrinks
    // with the rest of the travel. A slow click frame on a busy machine makes
    // that move longer. The box rests on Month before Week, so the panels and
    // the box start from the same place there.
    const firstDay = toDay[0]?.box ?? Number.NaN;
    const getTrail = (box: number) => {
      const span = firstDay - end;
      // A machine that shows its first frame after the travel ends both travels
      // on it, so the panels have no trail.
      if (Math.abs(span) < 0.5) return 0;
      const rest = (box - end) / span;
      return Math.abs(beforeDay - firstDay) * Math.max(0, rest);
    };
    // The corners change only while half of the place is below the corner
    // radius, so the probe compares the places there, relative to the radius.
    // Without a start at the place of the box, the gap reaches many radii.
    const getLargestGap = (
      samples: typeof toDay,
      getAllowed: (box: number) => number,
    ) => {
      let gap = 0;
      for (const sample of samples) {
        if (Math.min(sample.panels, sample.box) >= radius * 2) continue;
        const excess =
          Math.abs(sample.panels - sample.box) - getAllowed(sample.box);
        gap = Math.max(gap, excess);
      }
      return gap / radius;
    };
    expect(getLargestGap(toWeek, () => 0)).toBeLessThan(0.5);
    expect(getLargestGap(toDay, getTrail)).toBeLessThan(0.5);
  },
);

// Groups of each kind, with the two items after the selected item. The box
// travels the same way to both, along the axis of the group.
const longTaskGroups = [
  {
    name: "Glider",
    kind: "radios",
    role: "radio",
    items: ["Grid", "Board"],
    axis: "x",
  },
  {
    name: "Tabs",
    kind: "tabs",
    role: "tab",
    items: ["Week", "Month"],
    axis: "x",
  },
  {
    name: "Vertical navigation",
    kind: "navigation links",
    role: "link",
    items: ["Components", "Styling"],
    axis: "y",
  },
] as const;

// The browser can report the start of a travel a frame or more after it starts
// on the compositor, so the long task comes one or two frames after the click.
for (const [frames, label] of [
  [1, "one frame"],
  [2, "two frames"],
] as const) {
  for (const { name, kind, role, items, axis } of longTaskGroups) {
    test(
      `starts a new travel from where the box shows after a long task ${label} after a click on ${kind}`,
      examples(name),
      async () => {
        // The very slow travel keeps the box short of the first item after the
        // long task, so a catch-up that counted the long task twice would show.
        await setTravelTime(VERY_SLOW_TRAVEL);
        const article = page.getByRole("article");
        const [firstLabel, secondLabel] = items;
        const firstItem = article.getByRole(role, { name: firstLabel });
        const secondItem = article.getByRole(role, { name: secondLabel });
        const first = firstItem.element() as HTMLElement;
        const second = secondItem.element() as HTMLElement;
        // The box is presentation, so this probe reads it from the DOM. The
        // travel to the first item runs on the compositor while a long task,
        // such as a render, holds the page at the frame before it. The second
        // item is past the first one, so the box keeps going the same way.
        const box = getSelectedBox();
        const firstControl = getControl(firstItem);
        const secondControl = getControl(secondItem);
        const getPlace = (element: Element) => {
          const rect = element.getBoundingClientRect();
          return axis === "x" ? rect.left : rect.top;
        };
        const start = getPlace(box);
        // A click can come right after a frame, such as while the hover box
        // travels. Safari then still has the time of that frame on its
        // timeline, and the travel must still show on the next frame.
        await afterPaint();
        first.click();
        const clickedAt = performance.now();
        await afterPaint();
        const shownAt = performance.now();
        for (let frame = 1; frame < frames; frame++) {
          await afterPaint();
        }
        const blockStart = performance.now();
        while (performance.now() - blockStart < LONG_TASK) {
          // A long task.
        }
        second.click();
        const changedAt = performance.now();
        await afterPaint();
        const next = getPlace(box);
        // The new travel of the box, which can still wait for its start.
        const travel = box
          .closest(".ui-glider-mover")
          ?.getAnimations()
          .find((animation) => {
            if (!("transitionProperty" in animation)) return false;
            return animation.transitionProperty === "translate";
          });
        const travelTime =
          typeof travel?.currentTime === "number" ? travel.currentTime : 0;
        const readAt = performance.now();
        const times = { clickedAt, shownAt, changedAt, readAt };
        // The new travel starts where the box shows after the long task, not
        // where the page last drew it, which would show the box go back. It
        // doesn't start where the box would show after twice the long task
        // either, near the first item. Each bound is halfway to one of these
        // places at the second click, and then moves toward the second item
        // with the progress of the new travel at the read, as a box from there
        // would. A new travel that still waits for its start, as in Chrome and
        // Firefox, leaves the bounds where they were at the second click.
        const distance = getPlace(firstControl) - start;
        const progress = (next - start) / distance;
        const range = getLongTaskRange(times, VERY_SLOW_TRAVEL);
        const atChange =
          (getTravelProgress(changedAt - clickedAt, VERY_SLOW_TRAVEL) +
            getTravelProgress(
              changedAt - clickedAt + LONG_TASK,
              VERY_SLOW_TRAVEL,
            )) /
          2;
        const toSecond = (getPlace(secondControl) - start) / distance;
        const newProgress = getTravelProgress(travelTime, VERY_SLOW_TRAVEL);
        const min = range.min + newProgress * (toSecond - range.min);
        const max = atChange + newProgress * (toSecond - atChange);
        expect(progress).toBeGreaterThan(min);
        expect(progress).toBeLessThan(max);
        // The new travel goes to the second item, not to the first one.
        await expect
          .poll(() => getBoxOffset(secondItem), {
            timeout: VERY_SLOW_TRAVEL + 1000,
          })
          .toBeLessThan(0.5);
      },
    );
  }
}

test(
  "keeps a travel on its way when an item changes after a long task",
  examples("A count that changes"),
  async () => {
    // The very slow travel keeps the box short of Calendar after the long task.
    await setTravelTime(VERY_SLOW_TRAVEL);
    const article = page.getByRole("article");
    // The first card shows the badge on Board, and the second one changes only
    // its count, so Calendar keeps its place.
    const addCard = article.getByRole("button", { name: "Add a card" });
    await addCard.click();
    await expect
      .element(article.getByRole("radio", { name: "Board 1" }))
      .toBeVisible();
    // The box is presentation, so this probe reads it from the DOM. The count
    // changes while the box travels to Calendar, after a long task, so the
    // glider reads where the box shows to start the copies again.
    const item = article.getByRole("radio", { name: "Calendar" });
    const calendar = item.element() as HTMLInputElement;
    const target = getControl(item);
    const button = addCard.element() as HTMLButtonElement;
    const box = getSelectedBox();
    const start = getLeft(box);
    calendar.click();
    const clickedAt = performance.now();
    await afterPaint();
    const shownAt = performance.now();
    await afterPaint();
    const blockStart = performance.now();
    while (performance.now() - blockStart < LONG_TASK) {
      // A long task.
    }
    button.click();
    const changedAt = performance.now();
    await afterPaint();
    const next = getLeft(box);
    const readAt = performance.now();
    const times = { clickedAt, shownAt, changedAt, readAt };
    // The box keeps its travel, so it shows where the time since the click puts
    // it, not where twice the long task would, near Calendar. The range has no
    // use here as a lower bound: Chrome can keep the travel pending, with no
    // start time, until after the read, so it reads the box at its start.
    const progress = (next - start) / (getLeft(target) - start);
    const range = getLongTaskRange(times, VERY_SLOW_TRAVEL);
    expect(progress).toBeLessThan(range.max);
  },
);

test(
  "doesn't move the box ahead when a long task delays the start of its travel",
  examples("Glider"),
  async () => {
    await setTravelTime(SLOW_TRAVEL);
    // The box is presentation, so this probe reads it from the DOM. A long task
    // right after the click on Grid holds the travel until its first frame, so
    // the box is still near List when Board takes the selection.
    const grid = page.getByRole("radio", { name: "Grid" });
    const board = page.getByRole("radio", { name: "Board" });
    const gridInput = grid.element() as HTMLInputElement;
    const boardInput = board.element() as HTMLInputElement;
    const gridControl = getControl(grid);
    const boardControl = getControl(board);
    const box = getSelectedBox();
    const start = getLeft(box);
    gridInput.click();
    const clickedAt = performance.now();
    await Promise.resolve();
    const blockStart = performance.now();
    while (performance.now() - blockStart < 500) {
      // A long task.
    }
    let lastFrameAt = 0;
    for (let frame = 0; frame < 3; frame++) {
      lastFrameAt = await afterPaint();
    }
    const lastFrame = getLeft(box);
    boardInput.click();
    const changedAt = performance.now();
    await afterPaint();
    const next = getLeft(box);
    const readAt = performance.now();

    // The new travel starts where the box shows, which moved for a few frames
    // only, not for the time of the long task, which would put it near Grid.
    // After the last frame, the box can still move as far as the travel to Grid
    // goes in the time to the read, and then as far as the travel to Board goes
    // from the click on Board, so slow frames on a busy machine move the bound
    // too. The bound is halfway to where the box would be ahead, when that is
    // past the move that the box can make.
    const distance = getLeft(gridControl) - start;
    const moved = (next - lastFrame) / distance;
    const canMove =
      getLargestTravel(readAt - lastFrameAt, SLOW_TRAVEL) +
      getTravelProgress(readAt - changedAt, SLOW_TRAVEL) *
        ((getLeft(boardControl) - start) / distance);
    const ahead =
      getTravelProgress(readAt - clickedAt, SLOW_TRAVEL) -
      (lastFrame - start) / distance;
    expect(moved).toBeLessThan((canMove + Math.max(canMove, ahead)) / 2);
  },
);

test(
  "keeps the copies until the box stops",
  examples("Items of two widths"),
  async () => {
    await setTravelTime(SLOW_TRAVEL);
    // The copies and the mask are presentation, so this probe reads them from
    // the DOM. It selects Board 300ms into the 800ms travel to Grid, so the
    // width of the box turns back while the box still moves.
    const box = getSelectedBox();
    const grid = page.getByRole("radio", { name: "Grid" });
    const board = page.getByRole("radio", { name: "Board" });
    const target = getControl(board);
    const input = board.element() as HTMLInputElement;
    (grid.element() as HTMLInputElement).click();
    await new Promise((resolve) => setTimeout(resolve, 300));
    input.click();
    await expectMaskedUntil(
      target,
      () => Math.abs(getLeft(box) - getLeft(target)) < 0.5,
      2000,
    );
  },
);

test(
  "keeps the copies while the item that the box travels to moves",
  examples("A count that changes"),
  async () => {
    await setTravelTime(VERY_SLOW_TRAVEL);
    // The copies and the mask are presentation, so this probe reads them from
    // the DOM. It adds a card 2s into the 3s travel to Calendar. The badge
    // makes Board grow, so Calendar moves, and the box starts a new move.
    const box = getSelectedBox();
    const calendar = page.getByRole("radio", { name: "Calendar" });
    const target = getControl(calendar);
    const button = page
      .getByRole("button", { name: "Add a card" })
      .element() as HTMLButtonElement;
    (calendar.element() as HTMLInputElement).click();
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const calendarLeft = getLeft(target);
    button.click();
    await flushFrames(1);
    expect(Math.abs(getLeft(target) - calendarLeft)).toBeGreaterThanOrEqual(1);
    await expectMaskedUntil(
      target,
      () => {
        const boxRect = box.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const left = Math.abs(boxRect.left - targetRect.left);
        const width = Math.abs(boxRect.width - targetRect.width);
        return left < 0.5 && width < 0.5;
      },
      5000,
    );
  },
);

test(
  "moves the copies with the items that resize while the box travels",
  examples("Glider"),
  async () => {
    await setTravelTime(VERY_SLOW_TRAVEL);
    // The copies are presentation, so this probe reads them from the DOM. It
    // clicks Calendar and resizes Grid and Board by opposite widths so the
    // group keeps its size.
    const node = page.getByRole("article").element();
    const calendar = page.getByRole("radio", { name: "Calendar" });
    const probe = page.getByCss(".ui-glider-scale-probe").element();
    const grid = getControl(page.getByRole("radio", { name: "Grid" }));
    const board = getControl(page.getByRole("radio", { name: "Board" }));
    const getCopies = () =>
      node
        .querySelector(".ui-glider-window > .ui-glider-layer")
        ?.querySelectorAll<HTMLElement>(".ui-glider-copy");
    // A style outside the group makes Grid wider and Board narrower by the same
    // width, so the group keeps its size, and only a resize callback of the
    // items reports the change. A new style sheet restyles the whole page,
    // which can take longer than the travel on a slow runner. So the page
    // restyles for the sheet before the travel, and the article turns it on
    // with an attribute and the widths, which restyle only the article.
    const rules = ["Grid", "Board"].map((value) => {
      const selector = `[data-resized] .ui-control:has(> input[value="${value}"])`;
      const width = `var(--${value.toLowerCase()}-width)`;
      return `${selector} { flex: none; width: ${width}; overflow: hidden; }`;
    });
    addStyle(rules.join("\n"));
    node.getBoundingClientRect();
    await calendar.click();
    await expect
      .poll(() => getCopies()?.length ?? 0, { timeout: 2000 })
      .toBeGreaterThan(0);
    const boardLeft = board.getBoundingClientRect().left;
    const gridWidth = grid.getBoundingClientRect().width + 20;
    const boardWidth = board.getBoundingClientRect().width - 20;
    node.style.setProperty("--grid-width", `${gridWidth}px`);
    node.style.setProperty("--board-width", `${boardWidth}px`);
    node.setAttribute("data-resized", "");
    expect(Math.abs(getLeft(board) - boardLeft)).toBeGreaterThanOrEqual(1);
    const items = Array.from(node.querySelectorAll(".ui-control")).filter(
      (control) => !control.closest(".ui-glider"),
    );
    const getLargestOffset = () => {
      const copies = getCopies();
      if (!copies?.length) return Number.POSITIVE_INFINITY;
      const probeLeft = probe.getBoundingClientRect().left;
      let largest = 0;
      for (const copy of copies) {
        const text = copy.textContent?.trim();
        const item = items.find((control) => {
          return control.textContent?.trim() === text;
        });
        if (!item) return Number.POSITIVE_INFINITY;
        const itemLeft = item.getBoundingClientRect().left - probeLeft;
        const copyLeft = Number.parseFloat(copy.style.left);
        largest = Math.max(largest, Math.abs(itemLeft - copyLeft));
      }
      return largest;
    };
    await expect.poll(getLargestOffset, { timeout: 2000 }).toBeLessThan(0.5);
  },
);

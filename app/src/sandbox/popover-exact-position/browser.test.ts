import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames, setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// These tests hold for any positioning engine. Each number follows from the
// pixels in the fixture and a 1280 by 720 viewport, not from a measured result.
// Unless a test says otherwise, every anchor is 120 by 80, and every popover is
// 200 by 100, 8px away from its anchor, and stays 8px away from the edges of
// the area that it can use.

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Position = readonly [x: number, y: number];

function getRect(locator: Locator): Rect {
  const { x, y, width, height } = getBox(locator);
  return { x, y, width, height };
}

async function expectRect(locator: Locator, rect: Rect) {
  await expect.poll(() => getRect(locator)).toEqual(rect);
  // The popover observes its size again on the next frame and can take another
  // pass then. No state tracks that pass, which must not move anything.
  await flushFrames();
  expect(getRect(locator)).toEqual(rect);
}

function expectAnchorAt(anchor: Locator, [x, y]: Position) {
  return expectRect(anchor, { x, y, width: 120, height: 80 });
}

function expectPopoverAt(popover: Locator, [x, y]: Position) {
  return expectRect(popover, { x, y, width: 200, height: 100 });
}

/** The space that the popover gets, which apps read as CSS variables. */
async function expectAvailableSize(
  popover: Locator,
  size: { width: number; height: number },
) {
  await expect
    .poll(() => {
      const style = getComputedStyle(popover.element());
      return {
        width: style.getPropertyValue("--popover-available-width"),
        height: style.getPropertyValue("--popover-available-height"),
      };
    })
    .toEqual({ width: `${size.width}px`, height: `${size.height}px` });
}

/** The point of the viewport that the popover scales from when it opens. */
function getTransformOrigin(popover: Locator): Position {
  const { x, y } = getBox(popover);
  const { transformOrigin } = getComputedStyle(popover.element());
  const [originX = Number.NaN, originY = Number.NaN] = transformOrigin
    .split(" ")
    .map(Number.parseFloat);
  return [x + originX, y + originY];
}

async function showLayout(name: string) {
  await page.getByRole("combobox", { name: "Layout" }).selectOptions(name);
}

function getAnchor(name: string) {
  return page.getByRole("button", { name });
}

function getPopover(name: string) {
  return page.getByRole("dialog", { name: `${name} details` });
}

// The anchor covers x 400 to 520 and y 300 to 380. A centered popover starts
// 40px before the anchor on the x axis and 10px before it on the y axis. The
// start and end of the x axis swap in right-to-left text, and those of the y
// axis don't.
const placements = [
  { placement: "top", ltr: [360, 192], rtl: [360, 192] },
  { placement: "top-start", ltr: [400, 192], rtl: [320, 192] },
  { placement: "top-end", ltr: [320, 192], rtl: [400, 192] },
  { placement: "right", ltr: [528, 290], rtl: [528, 290] },
  { placement: "right-start", ltr: [528, 300], rtl: [528, 300] },
  { placement: "right-end", ltr: [528, 280], rtl: [528, 280] },
  { placement: "bottom", ltr: [360, 388], rtl: [360, 388] },
  { placement: "bottom-start", ltr: [400, 388], rtl: [320, 388] },
  { placement: "bottom-end", ltr: [320, 388], rtl: [400, 388] },
  { placement: "left", ltr: [192, 290], rtl: [192, 290] },
  { placement: "left-start", ltr: [192, 300], rtl: [192, 300] },
  { placement: "left-end", ltr: [192, 280], rtl: [192, 280] },
] as const;

for (const dir of ["ltr", "rtl"] as const) {
  for (const { placement, [dir]: position } of placements) {
    test(`places the popover at ${placement} in ${dir} text`, async () => {
      document.documentElement.dir = dir;
      await page
        .getByRole("combobox", { name: "Placement" })
        .selectOptions(placement);
      await getAnchor("Anchor").click();
      await expectAnchorAt(getAnchor("Anchor"), [400, 300]);
      await expectPopoverAt(getPopover("Anchor"), position);
    });
  }
}

// The popover can cover x 8 to 1272 and y 8 to 712.
const edges = [
  {
    // The anchor covers y 40 to 120, so the popover starts at 128.
    name: "Top edge",
    flip: "top to bottom",
    anchor: [580, 40],
    popover: [540, 128],
    available: { width: 1264, height: 584 },
  },
  {
    // The anchor starts at x 1120, so the popover ends at 1112.
    name: "Right edge",
    flip: "right to left",
    anchor: [1120, 320],
    popover: [912, 310],
    available: { width: 1104, height: 704 },
  },
  {
    // The anchor starts at y 600, so the popover ends at 592.
    name: "Bottom edge",
    flip: "bottom to top",
    anchor: [580, 600],
    popover: [540, 492],
    available: { width: 1264, height: 584 },
  },
  {
    // The anchor covers x 40 to 160, so the popover starts at 168.
    name: "Left edge",
    flip: "left to right",
    anchor: [40, 320],
    popover: [168, 310],
    available: { width: 1104, height: 704 },
  },
  {
    // The anchor ends at x 1240, and so does the popover.
    name: "Bottom right corner",
    flip: "bottom-start to top-end",
    anchor: [1120, 600],
    popover: [1040, 492],
    available: { width: 1264, height: 584 },
  },
] as const;

for (const { name, flip, anchor, popover, available } of edges) {
  test(`flips the popover from ${flip}`, async () => {
    await showLayout("Viewport edges");
    await getAnchor(name).click();
    await expectAnchorAt(getAnchor(name), anchor);
    await expectPopoverAt(getPopover(name), popover);
    await expectAvailableSize(getPopover(name), available);
  });
}

// The anchor covers x -80 to 40, so its center is at x -20. The popover stays
// at x 8, and the nearest point on it is its edge.
test("keeps the transform origin on the popover", async () => {
  await showLayout("Viewport edges");
  const anchor = getAnchor("Cut off");
  const popover = getPopover("Cut off");
  await anchor.click({ position: { x: 100, y: 40 } });
  await expectAnchorAt(anchor, [-80, 480]);
  await expectPopoverAt(popover, [8, 568]);
  expect(getTransformOrigin(popover)).toEqual([8, 568]);
});

async function openContextMenu(placement: string) {
  await page
    .getByRole("combobox", { name: "Placement" })
    .selectOptions(placement);
  // The canvas starts at y 100, so the pointer is at (300, 300).
  await page
    .getByRole("region", { name: "Canvas" })
    .click({ button: "right", position: { x: 300, y: 200 } });
  return page.getByRole("menu", { name: "Canvas" });
}

// The pointer has no size, so an aligned menu starts or ends exactly at it. A
// 20px arrow that stays 10px off the corners can't point there, so it moves the
// menu by 20px. The arrow also adds half of its height to the gutter. In both
// cases, the transform origin is in line with the pointer, 8px away from it.
const contextMenus = [
  {
    placement: "top-end",
    withoutArrow: [100, 192],
    withArrow: [120, 182],
    origin: [300, 292],
  },
  {
    placement: "right-start",
    withoutArrow: [308, 300],
    withArrow: [318, 280],
    origin: [308, 300],
  },
  {
    placement: "bottom-start",
    withoutArrow: [300, 308],
    withArrow: [280, 318],
    origin: [300, 308],
  },
  {
    placement: "left-end",
    withoutArrow: [92, 200],
    withArrow: [82, 220],
    origin: [292, 300],
  },
] as const;

for (const { placement, withoutArrow, withArrow, origin } of contextMenus) {
  test(`opens a context menu exactly at the pointer at ${placement}`, async () => {
    await showLayout("Context menu");
    const menu = await openContextMenu(placement);
    await expectPopoverAt(menu, withoutArrow);
    expect(getTransformOrigin(menu)).toEqual(origin);
  });

  test(`lets the arrow of a context menu point at the pointer at ${placement}`, async () => {
    await showLayout("Context menu");
    await setChecked(page.getByRole("checkbox", { name: "Arrow" }), true);
    const menu = await openContextMenu(placement);
    await expectPopoverAt(menu, withArrow);
    expect(getTransformOrigin(menu)).toEqual(origin);
  });
}

// Inside its 10px border, the outer scroller shows x 110 to 790 and y 50 to
// 530. The inner scroller starts at (50, 60) in it and shows 588 by 588 inside
// its 6px border: x 166 to 754 and y 116 to 704 before the scroll.
function scrollScrollers() {
  const inner = page.getByRole("region", { name: "Inner scroller" });
  const outer = page.getByRole("region", { name: "Outer scroller" });
  inner.element().scrollTo(30, 50);
  outer.element().scrollTo(20, 40);
}

test("stays with the anchor and in view inside nested scrollers", async () => {
  await showLayout("Nested scrollers");
  const anchor = getAnchor("In scroller");
  const popover = getPopover("In scroller");
  await anchor.click();
  // Below the anchor, the popover would end at y 584, past the 522 that the
  // outer scroller leaves. It can cover x 174 to 746 and y 124 to 388.
  await expectAnchorAt(anchor, [366, 396]);
  await expectPopoverAt(popover, [326, 288]);
  await expectAvailableSize(popover, { width: 572, height: 264 });
  scrollScrollers();
  // Now it fits below the anchor. It can cover x 154 to 726 and y 394 to 522.
  await expectAnchorAt(anchor, [316, 306]);
  await expectPopoverAt(popover, [276, 394]);
  await expectAvailableSize(popover, { width: 572, height: 128 });
});

test("stays with the anchor in nested scrollers from a portal", async () => {
  await showLayout("Nested scrollers");
  const anchor = getAnchor("In portal");
  const popover = getPopover("In portal");
  await anchor.click();
  // The scrollers don't clip a popover in a portal, so it can use the viewport.
  await expectAnchorAt(anchor, [566, 396]);
  await expectPopoverAt(popover, [526, 484]);
  await expectAvailableSize(popover, { width: 1264, height: 228 });
  scrollScrollers();
  await expectAnchorAt(anchor, [516, 306]);
  await expectPopoverAt(popover, [476, 394]);
  await expectAvailableSize(popover, { width: 1264, height: 318 });
});

// The anchors are at y 900 in the page.
for (const { name, left } of [
  { name: "Absolute", left: 700 },
  { name: "Fixed", left: 900 },
]) {
  test(`places the ${name.toLowerCase()} popover on a scrolled page`, async () => {
    await showLayout("Scrolled page");
    const anchor = getAnchor(name);
    const popover = getPopover(name);
    window.scrollTo(200, 500);
    await anchor.click();
    await expectAnchorAt(anchor, [left - 200, 900 - 500]);
    await expectPopoverAt(popover, [left - 200 - 40, 488]);
    window.scrollTo(150, 700);
    await expectAnchorAt(anchor, [left - 150, 900 - 700]);
    await expectPopoverAt(popover, [left - 150 - 40, 288]);
  });
}

test("places the popover outside the frame of its anchor", async () => {
  await showLayout("Frame");
  const iframe = page.getByCss("iframe[title='Embedded page']");
  const anchor = page
    .frameLocator(iframe)
    .getByRole("button", { name: "In frame" });
  const popover = getPopover("In frame");
  await anchor.click();
  // The rectangle of the anchor is relative to the frame. The page inside the
  // frame starts at (315, 165), after a 5px border and a 10px padding, and ends
  // at y 385. The popover crosses that edge, because the frame doesn't clip it.
  await expectAnchorAt(anchor, [100, 80]);
  await expectPopoverAt(popover, [415, 333]);
  window.frames[0]?.scrollTo(0, 40);
  await expectAnchorAt(anchor, [100, 40]);
  await expectPopoverAt(popover, [415, 293]);
});

test("flips the popover when its content grows", async () => {
  // The browser reports a resize callback that resizes an observed element as
  // an error on the window.
  const errors: string[] = [];
  const onError = (event: ErrorEvent) => errors.push(event.message);
  window.addEventListener("error", onError);
  onTestFinished(() => window.removeEventListener("error", onError));

  await showLayout("Growing content");
  const anchor = getAnchor("Messages");
  const popover = page.getByRole("dialog", { name: "Messages" });
  const loadMore = page.getByRole("button", { name: "Load more" });
  await anchor.click();
  // The button is 40px high, and each message adds 60px. The popover starts at
  // y 488 below the anchor, which leaves 224px.
  await expectAnchorAt(anchor, [580, 400]);
  await expectRect(popover, { x: 540, y: 488, width: 200, height: 100 });
  await loadMore.click();
  await expectRect(popover, { x: 540, y: 488, width: 200, height: 160 });
  await loadMore.click();
  await expectRect(popover, { x: 540, y: 488, width: 200, height: 220 });
  await expectAvailableSize(popover, { width: 1264, height: 224 });
  await loadMore.click();
  // Above the anchor, the popover ends at y 392 and gets 384px.
  await expectRect(popover, { x: 540, y: 112, width: 200, height: 280 });
  await expectAvailableSize(popover, { width: 1264, height: 384 });
  expect(errors).toEqual([]);
});

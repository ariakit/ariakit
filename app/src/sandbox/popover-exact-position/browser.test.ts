import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { addStyle, flushFrames, setChecked } from "#app/test-utils/browser.ts";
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

/** The side that the popover ended up on, which apps read in CSS. */
async function expectPlacement(popover: Locator, placement: string) {
  await expect.element(popover).toHaveAttribute("data-placement", placement);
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
  const [, placement = ""] = flip.split(" to ");
  test(`flips the popover from ${flip}`, async () => {
    await showLayout("Viewport edges");
    await getAnchor(name).click();
    await expectAnchorAt(getAnchor(name), anchor);
    await expectPopoverAt(getPopover(name), popover);
    await expectAvailableSize(getPopover(name), available);
    await expectPlacement(getPopover(name), placement);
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
function scrollScrollers(innerTop = 50) {
  const inner = page.getByRole("region", { name: "Inner scroller" });
  const outer = page.getByRole("region", { name: "Outer scroller" });
  inner.element().scrollTo(30, innerTop);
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
  // Now it also fits below the anchor, but it stays above while it fits there.
  // It can cover x 154 to 726 and y 84 to 298.
  await expectAnchorAt(anchor, [316, 306]);
  await expectPopoverAt(popover, [276, 198]);
  await expectAvailableSize(popover, { width: 572, height: 214 });
  scrollScrollers(170);
  // Above the anchor, only 94px are left. Below it, the popover can cover y 274
  // to 522.
  await expectAnchorAt(anchor, [316, 186]);
  await expectPopoverAt(popover, [276, 274]);
  await expectAvailableSize(popover, { width: 572, height: 248 });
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
  await expectPlacement(popover, "bottom");
  await loadMore.click();
  // Above the anchor, the popover ends at y 392 and gets 384px.
  await expectRect(popover, { x: 540, y: 112, width: 200, height: 280 });
  await expectAvailableSize(popover, { width: 1264, height: 384 });
  await expectPlacement(popover, "top");
  expect(errors).toEqual([]);
});

// The anchor covers x 400 to 424 and y 300 to 324. A 20px arrow that stays 10px
// off the corners reaches its center at x 412 only from a popover at x 392. The
// arrow adds half of its height to the gutter, so the popover starts at y 342.
// It then gets 370px of its 1000px.
test("keeps the gap for the arrow when the size of the popover is limited", async () => {
  await showLayout("Limited size");
  await getAnchor("Help").click();
  await expectRect(getPopover("Help"), {
    x: 392,
    y: 342,
    width: 200,
    height: 370,
  });
});

// The popover is as wide as its anchor, minus the border on both sides, which
// it reads from a CSS variable. The anchors start at x 200, 500, and 800.
test("tells the popover how wide the border of its anchor is", async () => {
  await showLayout("Anchor borders");
  await getAnchor("Optional border").click();
  const popover = getPopover("Optional border");
  await expectRect(popover, { x: 200, y: 388, width: 120, height: 100 });
  // A theme can also add the border while the popover is open.
  await setChecked(page.getByRole("checkbox", { name: "Border" }), true);
  await expectRect(popover, { x: 203, y: 388, width: 114, height: 100 });
  // With different borders, the larger one counts.
  await getAnchor("One side").click();
  await expectRect(getPopover("One side"), {
    x: 505,
    y: 388,
    width: 110,
    height: 100,
  });
});

test("has no border width for a custom anchor rect", async () => {
  await showLayout("Anchor borders");
  await getAnchor("Custom rect").click();
  await expectRect(getPopover("Custom rect"), {
    x: 800,
    y: 388,
    width: 120,
    height: 100,
  });
});

// The anchor has a 3px border. The popover has a 2px border and its own padding
// on each side, so it reaches past the anchor by 9px at the top, 11px on the
// right, 13px at the bottom, and 15px on the left.
const contentShifts = [
  { placement: "top-start", ltr: [385, 192], rtl: [331, 192] },
  { placement: "top-end", ltr: [331, 192], rtl: [385, 192] },
  { placement: "right-start", ltr: [528, 291], rtl: [528, 291] },
  { placement: "right-end", ltr: [528, 293], rtl: [528, 293] },
  { placement: "bottom", ltr: [360, 388], rtl: [360, 388] },
  { placement: "bottom-start", ltr: [385, 388], rtl: [331, 388] },
  { placement: "bottom-end", ltr: [331, 388], rtl: [385, 388] },
  { placement: "left-start", ltr: [192, 291], rtl: [192, 291] },
  { placement: "left-end", ltr: [192, 293], rtl: [192, 293] },
] as const;

for (const dir of ["ltr", "rtl"] as const) {
  for (const { placement, [dir]: position } of contentShifts) {
    test(`lines up the content of the popover at ${placement} in ${dir} text`, async () => {
      document.documentElement.dir = dir;
      await showLayout("Content shift");
      await page
        .getByRole("combobox", { name: "Placement" })
        .selectOptions(placement);
      await getAnchor("Anchor").click();
      await expectPopoverAt(getPopover("Anchor"), position);
    });
  }
}

// The anchor starts at x 10, so the popover would start at x -5.
test("keeps a popover whose content lines up in view", async () => {
  await showLayout("Content shift");
  await getAnchor("Near the edge").click();
  await expectPopoverAt(getPopover("Near the edge"), [8, 388]);
});

// The anchor covers x 800 to 920. The content gets the 114px inside its border.
test("gives the content the width of its anchor", async () => {
  await showLayout("Content shift");
  await getAnchor("Same width").click();
  await expectRect(getPopover("Same width"), {
    x: 785,
    y: 388,
    width: 146,
    height: 100,
  });
});

// At rest, the anchor covers x 1050 to 1170 and has a 3px border. Its own scale
// makes both smaller, but the popover ignores it.
test("lines up the content with the anchor at rest", async () => {
  await showLayout("Content shift");
  await getAnchor("Shrunk").click();
  await expectRect(getPopover("Shrunk"), {
    x: 1035,
    y: 388,
    width: 146,
    height: 100,
  });
});

// The anchors are twice as large, from y 100 to 260, and so is their 3px
// border. The popover in a portal keeps its size, so it reaches past the anchor
// by 12px on the left and 8px on the right. The one in the canvas is as large
// as the canvas, with the numbers from above.
test.each([
  { label: "Scaled", x: 188, y: 268, width: 260, height: 100 },
  { label: "Zoomed", x: 688, y: 268, width: 260, height: 100 },
  { label: "Inside", x: 970, y: 276, width: 292, height: 200 },
])(
  "lines up the content of a popover on a large canvas: $label",
  async ({ label, ...rect }) => {
    await showLayout("Large canvas");
    await getAnchor(label).click();
    await expectRect(getPopover(label), rect);
  },
);

test.each(["Custom rect", "One side"])(
  "sets the real placement over a value of the app: %s",
  async (label) => {
    await showLayout("Anchor borders");
    await getAnchor(label).click();
    await expect.element(getPopover(label)).toBeVisible();
    await expectPlacement(getPopover(label), "bottom");
  },
);

// The rect of these anchors doesn't tell the scale of their 3px border: it's a
// bit smaller while people press a button, and a quarter turn swaps its sides.
test.each(["Pressed", "Turned"])(
  "keeps the border width of a transformed anchor: %s",
  async (label) => {
    await showLayout("Large canvas");
    await getAnchor(label).click();
    const popover = getPopover(label);
    await expect.element(popover).toBeVisible();
    await expect
      .poll(() => {
        const style = getComputedStyle(popover.element());
        return style.getPropertyValue("--popover-anchor-border-width");
      })
      .toBe("3px");
  },
);

// The window ends 20px below the anchor, so the popover is always above it.
test("keeps the placement attribute right when the placement prop changes", async () => {
  await page.viewport(1280, 400);
  onTestFinished(() => page.viewport(1280, 720));
  const popover = getPopover("Anchor");
  for (const placement of ["bottom", "top", "bottom"]) {
    await page
      .getByRole("combobox", { name: "Placement" })
      .selectOptions(placement);
    await getAnchor("Anchor").click();
    await expectPopoverAt(popover, [360, 192]);
    await expectPlacement(popover, "top");
    await userEvent.keyboard("{Escape}");
    await expect.element(popover).not.toBeInTheDocument();
  }
});

// An inline element has no client size, so it doesn't tell how much space the
// arrow has. The center of the anchor is at x 460.
test("centers the arrow of a popover that renders as an inline element", async () => {
  await showLayout("Inline popover");
  await getAnchor("Anchor").click();
  const arrow = getPopover("Anchor").getByCss(".arrow");
  await expect
    .poll(() => {
      const { x, width } = getBox(arrow);
      return x + width / 2;
    })
    .toBe(460);
});

// The anchor covers x 900 to 1020. With its 400px, the popover fits only on the
// left side, but with the width of its anchor, it also fits below it.
test("uses its placement when it fits with the width of its anchor", async () => {
  await showLayout("Limited size");
  await getAnchor("Same width").click();
  await expectRect(getPopover("Same width"), {
    x: 900,
    y: 388,
    width: 120,
    height: 100,
  });
});

// Site toolbars make room for themselves with this margin.
test("stays with its anchor on a page with a top margin", async () => {
  addStyle("html { margin-top: 32px !important; }");
  await getAnchor("Anchor").click();
  const { y } = getRect(getAnchor("Anchor"));
  await expectAnchorAt(getAnchor("Anchor"), [400, y]);
  await expectPopoverAt(getPopover("Anchor"), [360, y + 88]);
});

// Without these styles, the popover is at (360, 388). It moves by 5% of its
// 200px minus 4px on the x axis, and by 12px and 10px on the y axis.
test("lets the styles of the wrapper move the popover", async () => {
  await showLayout("Moved wrapper");
  await getAnchor("Anchor").click();
  await expectPopoverAt(getPopover("Anchor"), [366, 410]);
});

// At 125%, the anchor covers x 500 to 650 and y 250 to 350. The popover is 250
// by 125 and 10px away from it, also after its wrapper scales in.
test("stays with its anchor in a zoomed page", async () => {
  await showLayout("Zoomed page");
  await getAnchor("Anchor").click();
  await expectRect(getPopover("Anchor"), {
    x: 450,
    y: 360,
    width: 250,
    height: 125,
  });
});

// The browser places the popover in the area inside the border of its
// container. That area starts at (210, 10) and at (605, 305). The fixed popover
// is in the first one, 200px further.
for (const { name, container, x, y } of [
  { name: "Contained", container: "with paint containment", x: 210, y: 10 },
  { name: "Fixed inside", container: "for fixed elements", x: 410, y: 10 },
  { name: "Slotted", container: "in a shadow tree", x: 605, y: 305 },
]) {
  test(`stays with its anchor in a container ${container}`, async () => {
    await showLayout("Containers");
    await getAnchor(name).click();
    await expectAnchorAt(getAnchor(name), [x + 150, y + 60]);
    await expectPopoverAt(getPopover(name), [x + 110, y + 148]);
  });
}

// Dark modes that invert the page set a filter on one of these elements. On the
// root element, it contains nothing, so a fixed popover still starts with the
// window. On the body, it contains the popover, which then scrolls with the
// page.
for (const element of ["html", "body"]) {
  test(`places a fixed popover on a scrolled page with a filter on ${element}`, async () => {
    addStyle(`${element} { filter: invert(1); }`);
    await showLayout("Scrolled page");
    window.scrollTo(200, 500);
    await getAnchor("Fixed").click();
    await expectAnchorAt(getAnchor("Fixed"), [700, 400]);
    await expectPopoverAt(getPopover("Fixed"), [660, 488]);
  });
}

// A cell shares its borders with the table, so its computed size doesn't tell
// its scale. A wrong scale also changes the space to the edge at y 712.
test("stays with its anchor in a table cell with collapsed borders", async () => {
  await showLayout("Row menu");
  const anchor = getAnchor("Cell");
  await anchor.click();
  const { x, y } = getRect(anchor);
  await expectPopoverAt(getPopover("Cell"), [x - 40, y + 88]);
  await expectAvailableSize(getPopover("Cell"), {
    width: 1264,
    height: Math.floor(712 - y - 88),
  });
});

/** Opens the popover of an anchor in a scaled container. */
async function expectScaledPopover(
  name: string,
  [scaleX, scaleY]: readonly [x: number, y: number],
) {
  const anchor = getAnchor(name);
  await anchor.click();
  const { x, y } = getRect(anchor);
  await expectRect(getPopover(name), {
    x: x - 40 * scaleX,
    y: y + 88 * scaleY,
    width: 200 * scaleX,
    height: 100 * scaleY,
  });
}

// The filter makes this text contain fixed elements.
test.each([
  { name: "filtered", scale: [1, 1] },
  { name: "scaled", scale: [1.5, 1.5] },
  { name: "zoomed", scale: [1.25, 1.25] },
] as const)(
  "places a fixed popover inside text with a filter: $name",
  async ({ name, scale }) => {
    await showLayout("Inline text");
    await expectScaledPopover(`In ${name} text`, scale);
  },
);

test.each([
  { name: "relative", scale: [1, 1] },
  { name: "enlarged", scale: [1.25, 1.25] },
] as const)(
  "places a popover inside positioned text: $name",
  async ({ name, scale }) => {
    await showLayout("Inline text");
    await expectScaledPopover(`In ${name} text`, scale);
  },
);

test.each([
  { layout: "Columns", scale: [1, 1] },
  { layout: "Scaled columns", scale: [1.5, 1.5] },
  { layout: "Wide columns", scale: [1.5, 1] },
  { layout: "Tall columns", scale: [1, 1.5] },
  { layout: "Block columns", scale: [1, 1.5] },
] as const)(
  "places a popover inside a block that splits: $layout",
  async ({ layout, scale }) => {
    await showLayout(layout);
    await expectScaledPopover("In columns", scale);
  },
);

test.each(["Without height", "Without width", "Without size"])(
  "places a popover inside overflowing text of a scaled block: %s",
  async (name) => {
    await showLayout("Empty blocks");
    await expectScaledPopover(name, [1.5, 1.5]);
  },
);

test.each([
  { name: "Wide block", scale: [1.5, 1] },
  { name: "Tall block", scale: [1, 1.5] },
] as const)(
  "places a popover inside an empty block that scales one axis: $name",
  async ({ name, scale }) => {
    await showLayout("Stretched blocks");
    await expectScaledPopover(name, scale);
  },
);

test("places a popover inside annotated text that wraps", async () => {
  await showLayout("Ruby");
  await expectScaledPopover("In ruby", [1, 1]);
});

// The perspective draws each point with another scale, so the position is only
// near the expected one.
test("keeps a popover near its anchor in a tilted block", async () => {
  await showLayout("Tilted block");
  const anchor = getAnchor("In tilted block");
  await anchor.click();
  const popover = getPopover("In tilted block");
  await expect.element(popover).toBeVisible();
  const getGap = () => {
    const { y, height } = getRect(anchor);
    return getRect(popover).y - (y + height);
  };
  await expect.poll(getGap).toBeGreaterThan(0);
  // No state tracks the next pass, as in `expectRect`.
  await flushFrames();
  expect(getGap()).toBeGreaterThan(0);
  expect(getGap()).toBeLessThan(16);
});

// WebKit places the popover a few pixels off here, also at the right scale.
test("keeps a popover near its anchor in vertical columns", async () => {
  await showLayout("Vertical columns");
  const anchor = getAnchor("In columns");
  await anchor.click();
  const popover = getPopover("In columns");
  await expect.element(popover).toBeVisible();
  const getOffset = () => {
    const { x, y } = getRect(anchor);
    const popoverRect = getRect(popover);
    return Math.hypot(popoverRect.x - (x - 40), popoverRect.y - (y + 88));
  };
  await expect.poll(getOffset).toBeLessThan(3);
  // No state tracks the next pass, as in `expectRect`.
  await flushFrames();
  expect(getOffset()).toBeLessThan(3);
});

// An anchor that its own scale shrinks counts with its full size, because most
// of them are buttons that shrink while the user presses them.
test.each<{ name: string; anchor: Rect; popover: Rect }>([
  {
    // The full anchor covers x 100 to 220 and y 100 to 180.
    name: "Shrunk",
    anchor: { x: 100, y: 120, width: 60, height: 60 },
    popover: { x: 60, y: 188, width: 200, height: 100 },
  },
  {
    // The full anchor covers x 420 to 540 and y 110 to 190.
    name: "Shrunk by transform",
    anchor: { x: 450, y: 130, width: 60, height: 40 },
    popover: { x: 380, y: 198, width: 200, height: 100 },
  },
  {
    // The block also scales the popover. The full anchor covers x 250 to 430
    // and y 400 to 520.
    name: "Shrunk in enlarged block",
    anchor: { x: 295, y: 430, width: 90, height: 60 },
    popover: { x: 190, y: 532, width: 300, height: 150 },
  },
  {
    // At 125%, the full anchor covers x 100 to 250 and y 250 to 350.
    name: "Shrunk in zoomed block",
    anchor: { x: 137.5, y: 275, width: 75, height: 50 },
    popover: { x: 50, y: 360, width: 250, height: 125 },
  },
  {
    // The `scale` property also halves the translation in `transform`. The full
    // anchor covers x 520 to 640 and y 410 to 490.
    name: "Shrunk with its translation",
    anchor: { x: 540, y: 425, width: 60, height: 40 },
    popover: { x: 480, y: 498, width: 200, height: 100 },
  },
  {
    // The popover doesn't cover the part that grew, which ends at y 200.
    name: "Enlarged",
    anchor: { x: 670, y: 80, width: 180, height: 120 },
    popover: { x: 660, y: 208, width: 200, height: 100 },
  },
  {
    name: "Moved",
    anchor: { x: 1020, y: 110, width: 120, height: 80 },
    popover: { x: 980, y: 198, width: 200, height: 100 },
  },
  {
    // The sides of a turned anchor swap, so its visible rect counts.
    name: "Turned",
    anchor: { x: 740, y: 410, width: 40, height: 60 },
    popover: { x: 660, y: 478, width: 200, height: 100 },
  },
])(
  "places a popover at an anchor with its own transform: $name",
  async ({ name, anchor, popover }) => {
    await showLayout("Transformed anchors");
    await getAnchor(name).click();
    await expectRect(getAnchor(name), anchor);
    await expectRect(getPopover(name), popover);
  },
);

test("ignores a scale that has no effect on an inline anchor", async () => {
  await showLayout("Transformed anchors");
  const anchor = getAnchor("Inline text");
  await anchor.click();
  const { x, y, width, height } = getRect(anchor);
  const popover = getPopover("Inline text");
  await expect.element(popover).toBeVisible();
  // The size of the text depends on the font, and the popover starts at a whole
  // pixel.
  await expect
    .poll(() => getRect(popover).x)
    .toBe(Math.round(x + width / 2 - 100));
  await flushFrames();
  expect(getRect(popover).y).toBe(Math.round(y + height + 8));
});

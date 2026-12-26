import { expect, test } from "vitest";
import type { Locator } from "vitest/browser";
import { commands, page, userEvent } from "vitest/browser";
import { center, movePointer } from "#app/test-utils/browser/pointer.ts";

type Orientation = "vertical" | "horizontal";

function getArea(name: string) {
  return page.getByRole("group", { name, exact: true });
}

/** The scrollbar over the area. It has no role, as the area scrolls itself. */
function getThumb(area: Locator, orientation: Orientation = "vertical") {
  const frame = area.element().parentElement;
  if (!frame) throw new Error("Missing frame");
  return page
    .elementLocator(frame)
    .getByCss(`:scope > .ui-scroller-thumb--${orientation}`);
}

/** The space from each edge of the area to the scrollbar, along its track. */
function getSpace(area: Locator, orientation: Orientation = "vertical") {
  const areaBox = area.element().getBoundingClientRect();
  const box = getThumb(area, orientation).element().getBoundingClientRect();
  const [start, end] =
    orientation === "vertical"
      ? [box.top - areaBox.top, areaBox.bottom - box.bottom]
      : [box.left - areaBox.left, areaBox.right - box.right];
  return { start: Math.round(start), end: Math.round(end) };
}

/** Drags the scrollbar by a distance, and lets it go outside the area. */
async function drag(thumb: Locator, x: number, y: number) {
  const from = center(thumb);
  const to = { x: from.x + x, y: from.y + y };
  await userEvent.pointer({ coords: from });
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: from });
  await movePointer(from, to, 4);
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: to });
}

test("shows over the content while the pointer is in the area", async () => {
  const area = getArea("Overlay");
  const thumb = getThumb(area);
  await expect.element(thumb).not.toBeVisible();
  const element = area.element();
  if (!(element instanceof HTMLElement)) throw new Error("Not an element");
  // The content reaches the edge of the area.
  expect(element.clientWidth).toBe(element.offsetWidth);
  await area.hover();
  await expect.element(thumb).toBeVisible();
  expect(element.clientWidth).toBe(element.offsetWidth);
  await getArea("Auto").hover();
  await expect.element(thumb).not.toBeVisible();
});

test("shows only for the directions in which the area scrolls", async () => {
  const both = getArea("Overlay both ways");
  await both.hover();
  await expect.element(getThumb(both)).toBeVisible();
  await expect.element(getThumb(both, "horizontal")).toBeVisible();
  const vertical = getArea("Overlay");
  await vertical.hover();
  await expect.element(getThumb(vertical)).toBeVisible();
  await expect.element(getThumb(vertical, "horizontal")).not.toBeVisible();
  const fits = getArea("Overlay that fits");
  await fits.hover();
  await expect.element(getThumb(vertical)).not.toBeVisible();
  await expect.element(getThumb(fits)).not.toBeVisible();
});

test("shows while the keyboard focus is in the area", async () => {
  const area = getArea("Overlay");
  const next = getArea("Overlay that fits");
  await next.click();
  await expect.element(next).toHaveFocus();
  await expect.element(getThumb(area)).not.toBeVisible();
  await userEvent.tab({ shift: true });
  await expect.element(area).toHaveFocus();
  await expect.element(getThumb(area)).toBeVisible();
});

for (const name of ["Overlay both ways", "Overlay right to left"]) {
  test(`goes from one end to the other in ${name}`, async () => {
    const area = getArea(name);
    await area.hover();
    await expect.element(getThumb(area)).toBeVisible();
    const node = area.element();
    const isRtl = getComputedStyle(node).direction === "rtl";
    const [first, last] = isRtl
      ? (["end", "start"] as const)
      : (["start", "end"] as const);
    // Half the radius of the frame, which keeps it out of the round corner.
    expect(getSpace(area).start).toBe(6);
    expect(getSpace(area, "horizontal")[first]).toBe(6);
    node.scrollTo(isRtl ? -9999 : 9999, 9999);
    // Each track leaves the corner at its end to the other scrollbar.
    await expect.poll(() => getSpace(area).end).toBe(10);
    await expect.poll(() => getSpace(area, "horizontal")[last]).toBe(10);
  });
}

test("scrolls the area to its end with a drag", async () => {
  const area = getArea("Overlay");
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  const node = area.element();
  const end = node.scrollHeight - node.clientHeight;
  const { start, end: space } = getSpace(area);
  const distance = space - start;
  await drag(thumb, 0, distance / 2);
  await expect.poll(() => node.scrollTop / end).toBeCloseTo(0.5, 1);
  await area.hover();
  // Past the end, and away from the area, as a hand moves.
  await drag(thumb, 60, distance);
  await expect.poll(() => end - node.scrollTop).toBeLessThan(1);
  await movePointer({ x: 0, y: 0 }, center(area), 2);
  expect(end - node.scrollTop).toBeLessThan(1);
});

for (const orientation of ["vertical", "horizontal"] as const) {
  test(`fits and drags in a very small area, ${orientation}`, async () => {
    const area = getArea("Overlay both ways");
    const node = area.element();
    const frame = node.parentElement;
    if (!(node instanceof HTMLElement)) throw new Error("Not an element");
    if (!frame) throw new Error("Missing frame");
    const isVertical = orientation === "vertical";
    // The track is 12px long, so the scrollbar is shorter than it is thick.
    if (isVertical) {
      node.style.height = "28px";
    } else {
      frame.style.width = "28px";
    }
    await area.hover();
    const thumb = getThumb(area, orientation);
    await expect.element(thumb).toBeVisible();
    expect(getSpace(area, orientation)).toEqual({ start: 6, end: 16 });
    await drag(thumb, isVertical ? 0 : 16, isVertical ? 16 : 0);
    await expect
      .poll(() =>
        isVertical
          ? node.scrollHeight - node.clientHeight - node.scrollTop
          : node.scrollWidth - node.clientWidth - node.scrollLeft,
      )
      .toBeLessThan(1);
    await expect.poll(() => getSpace(area, orientation).end).toBe(10);
  });
}

test("stays under the pointer when the content grows during a drag", async () => {
  const area = getArea("Overlay");
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  const from = center(thumb);
  const middle = { x: from.x, y: from.y + 20 };
  const to = { x: from.x, y: from.y + 60 };
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: from });
  await movePointer(from, middle, 2);
  await expect.poll(() => getSpace(area).start).toBe(26);
  // As a list that loads more items does.
  const content = area.element().firstElementChild;
  if (!content) throw new Error("Missing content");
  content.append(...Array.from(content.children, (row) => row.cloneNode(true)));
  await movePointer(middle, to, 4);
  await expect.poll(() => getSpace(area).start).toBe(66);
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: to });
});

test("scrolls sideways with a drag on a right-to-left page", async () => {
  const area = getArea("Overlay right to left");
  await area.hover();
  const thumb = getThumb(area, "horizontal");
  await expect.element(thumb).toBeVisible();
  const node = area.element();
  await drag(thumb, -500, 0);
  await expect
    .poll(() => node.scrollWidth - node.clientWidth + node.scrollLeft)
    .toBeLessThan(1);
});

test("keeps the focus and the selection during a drag", async () => {
  const other = getArea("Overlay both ways");
  await other.click();
  await expect.element(other).toHaveFocus();
  const area = getArea("Overlay");
  await area.hover();
  await drag(getThumb(area), 0, 40);
  await expect.poll(() => area.element().scrollTop).toBeGreaterThan(0);
  await expect.element(other).toHaveFocus();
  expect(getSelection()?.isCollapsed ?? true).toBe(true);
});

test("scrolls by lines and pages of the wheel", async () => {
  const area = getArea("Overlay both ways");
  await area.hover();
  const thumb = getThumb(area).element();
  const node = area.element();
  // Firefox can report these with a mouse, and the tests can't send them.
  const wheel = (init: WheelEventInit) =>
    thumb.dispatchEvent(
      new WheelEvent("wheel", { ...init, bubbles: true, cancelable: true }),
    );
  wheel({ deltaY: 3, deltaMode: WheelEvent.DOM_DELTA_LINE });
  await expect.poll(() => node.scrollTop).toBe(60);
  wheel({ deltaY: -1, deltaMode: WheelEvent.DOM_DELTA_PAGE });
  await expect.poll(() => node.scrollTop).toBe(0);
  wheel({ deltaY: 1, deltaMode: WheelEvent.DOM_DELTA_PAGE });
  await expect.poll(() => node.scrollTop).toBe(node.clientHeight);
});

test("takes the wheel in place of the page", async () => {
  const area = getArea("Overlay");
  await area.hover();
  const thumb = getThumb(area);
  await thumb.hover();
  const pageStart = window.scrollY;
  await commands.wheel(0, 60);
  await expect.poll(() => area.element().scrollTop).toBeGreaterThan(0);
  expect(window.scrollY).toBe(pageStart);
});

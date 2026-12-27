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

test("shows while the keyboard focus is on a button in the area", async () => {
  const area = getArea("Overlay with buttons");
  const thumb = getThumb(area);
  const buttons = area.getByRole("button");
  await buttons.nth(1).click();
  await getArea("Auto").hover();
  await expect.element(thumb).not.toBeVisible();
  await userEvent.tab();
  await expect.element(buttons.nth(2)).toHaveFocus();
  await expect.element(thumb).toBeVisible();
  // The focus is still in the area, but not from the keyboard.
  await buttons.nth(1).click();
  await getArea("Auto").hover();
  await expect.element(thumb).not.toBeVisible();
});

test("shows for a button that has the focus from the start", async () => {
  await getArea("Overlay with buttons").getByRole("button").last().click();
  await getArea("Auto").hover();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Show projects" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  const area = getArea("Opened overlay");
  await expect.element(area.getByRole("button").first()).toHaveFocus();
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
    // At the end of a line, in the direction of the area.
    const areaBox = node.getBoundingClientRect();
    const thumbBox = getThumb(area).element().getBoundingClientRect();
    expect(
      Math.round(
        isRtl ? thumbBox.left - areaBox.left : areaBox.right - thumbBox.right,
      ),
    ).toBe(0);
    // Half the radius of the frame, which keeps it out of the round corner.
    expect(getSpace(area).start).toBe(6);
    expect(getSpace(area, "horizontal")[first]).toBe(6);
    node.scrollTo(isRtl ? -9999 : 9999, 9999);
    // Each track leaves the corner at its end to the other scrollbar.
    await expect.poll(() => getSpace(area).end).toBe(10);
    await expect.poll(() => getSpace(area, "horizontal")[last]).toBe(10);
  });
}

// The rows are wider than the area, and nothing sets the size of their box.
test("is as long as the part of the content that shows", async () => {
  const area = getArea("Overlay both ways");
  await area.hover();
  const thumb = getThumb(area, "horizontal");
  await expect.element(thumb).toBeVisible();
  const node = area.element();
  const getLength = () => thumb.element().getBoundingClientRect().width;
  // The insets are at the two ends of the track.
  const track = node.clientWidth - 6 - 10;
  const length = (node.clientWidth / node.scrollWidth) * track;
  expect(getLength()).toBeCloseTo(length, 0);
  node.scrollLeft = 60;
  await expect
    .poll(() => getSpace(area, "horizontal").start)
    .toBeGreaterThan(6);
  expect(getLength()).toBeCloseTo(length, 0);
});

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

test("goes on from the same place when the content grows during a drag", async () => {
  const area = getArea("Overlay");
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  const node = area.element();
  const { x, y } = center(thumb);
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: { x, y } });
  await movePointer({ x, y }, { x, y: y + 20 }, 2);
  await expect.poll(() => getSpace(area).start).toBe(26);
  const { scrollTop } = node;
  // As a list that loads more items does. The scrollbar moves back, as it's now
  // nearer to the start.
  const content = node.firstElementChild;
  if (!content) throw new Error("Missing content");
  content.append(...Array.from(content.children, (row) => row.cloneNode(true)));
  await expect.poll(() => getSpace(area).start).toBeLessThan(20);
  const { start } = getSpace(area);
  await userEvent.pointer({ coords: { x, y: y + 21 } });
  await expect.poll(() => node.scrollTop).toBeGreaterThan(scrollTop);
  expect(node.scrollTop).toBeLessThan(scrollTop + 10);
  await movePointer({ x, y: y + 21 }, { x, y: y + 60 }, 4);
  // Less than a pixel is missing, as the first move used the size from before.
  await expect
    .poll(() => Math.abs(getSpace(area).start - start - 40))
    .toBeLessThanOrEqual(1);
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: { x, y: y + 60 } });
});

test("doesn't jump when the pointer moves right after the content grows", async () => {
  const area = getArea("Overlay");
  const node = area.element();
  if (!(node instanceof HTMLElement)) throw new Error("Not an element");
  // Only 10px don't fit, so the scrollbar has almost no space to move.
  node.style.height = `${node.scrollHeight - 10}px`;
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  const { x, y } = center(thumb);
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: { x, y } });
  // In the same frame as the move, before the scrollbar gets shorter.
  const grow = () => {
    const rows = Array.from(node.firstElementChild?.children ?? []);
    rows.at(-1)?.after(...rows.map((row) => row.cloneNode(true)));
  };
  window.addEventListener("pointermove", grow, { capture: true, once: true });
  await userEvent.pointer({ coords: { x, y: y + 1 } });
  await expect.poll(() => node.scrollTop).toBeGreaterThan(0);
  expect(node.scrollTop).toBeLessThan(10);
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: { x, y: y + 1 } });
});

test("doesn't jump when the content gets shorter during a drag", async () => {
  const area = getArea("Overlay");
  const node = area.element();
  const content = node.firstElementChild;
  if (!content) throw new Error("Missing content");
  const rows = Array.from(content.children);
  for (let i = 0; i < 20; i++) {
    content.append(...rows.map((row) => row.cloneNode(true)));
  }
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  // The shortest scrollbar, which gets longer below.
  await expect.poll(() => getSpace(area).end).toBe(158);
  const { x, y } = center(thumb);
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: { x, y } });
  await movePointer({ x, y }, { x, y: y + 5 }, 2);
  await expect.poll(() => node.scrollTop).toBeGreaterThan(100);
  // As a list that gets a filter does.
  content.replaceChildren(...rows);
  node.scrollTo(0, 0);
  await expect.poll(() => getSpace(area).end).toBe(114);
  await userEvent.pointer({ coords: { x, y: y + 8 } });
  await expect.poll(() => node.scrollTop).toBeGreaterThan(0);
  expect(node.scrollTop).toBeLessThan(15);
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: { x, y: y + 8 } });
});

test("follows the pointer while the content grows all the time", async () => {
  const area = getArea("Overlay");
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  const node = area.element();
  const content = node.firstElementChild;
  if (!content) throw new Error("Missing content");
  const rows = Array.from(content.children);
  const { x, y } = center(thumb);
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: { x, y } });
  content.replaceChildren(...rows.slice(0, 2));
  await expect.element(thumb).not.toBeVisible();
  await movePointer({ x, y }, { x, y: y + 5 }, 2);
  for (let i = 1; i <= 4; i++) {
    content.append(...rows.map((row) => row.cloneNode(true)));
    await expect.element(thumb).toBeVisible();
    await userEvent.pointer({ coords: { x, y: y + 5 + i * 5 } });
  }
  await expect.poll(() => node.scrollTop).toBeGreaterThan(20);
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: { x, y: y + 25 } });
});

test("starts again from the pointer when the content fit during a drag", async () => {
  const area = getArea("Overlay");
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  const node = area.element();
  const content = node.firstElementChild;
  if (!content) throw new Error("Missing content");
  const { x, y } = center(thumb);
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: { x, y } });
  await movePointer({ x, y }, { x, y: y + 5 }, 1);
  await expect.poll(() => node.scrollTop).toBeGreaterThan(0);
  // As a list that loads again does.
  const rows = Array.from(content.children);
  content.replaceChildren(...rows.slice(0, 2));
  await expect.element(thumb).not.toBeVisible();
  await movePointer({ x, y: y + 5 }, { x, y: y + 50 }, 3);
  content.replaceChildren(...rows);
  await expect.element(thumb).toBeVisible();
  await movePointer({ x, y: y + 50 }, { x, y: y + 52 }, 2);
  await expect.poll(() => node.scrollTop).toBeGreaterThan(0);
  expect(node.scrollTop).toBeLessThan(10);
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: { x, y: y + 52 } });
});

test("waits for the pointer that went past the end", async () => {
  const area = getArea("Overlay");
  await area.hover();
  const thumb = getThumb(area);
  await expect.element(thumb).toBeVisible();
  const { end } = getSpace(area);
  const { x, y } = center(thumb);
  const past = { x, y: y + end + 40 };
  await userEvent.pointer({ keys: "[MouseLeft>]", coords: { x, y } });
  await movePointer({ x, y }, past, 4);
  await expect.poll(() => getSpace(area).end).toBe(6);
  // The way back to the end is 46px, as the track ends 6px before the area.
  await movePointer(past, { x, y: past.y - 56 }, 4);
  await expect.poll(() => getSpace(area).end).toBe(16);
  const back = { x, y: past.y - 56 };
  await userEvent.pointer({ keys: "[/MouseLeft]", coords: back });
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

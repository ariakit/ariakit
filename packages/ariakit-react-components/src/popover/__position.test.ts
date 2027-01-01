import { expect, test, vi } from "vitest";
import type { GetPositionParams, Position, Size } from "./__position.ts";
import {
  getDefaultFallbacks,
  getPosition,
  isFullyClipped,
} from "./__position.ts";
import type { Placement } from "./__utils.ts";

// The anchor covers x from 200 to 300 and y from 200 to 220, so its center is
// at (250, 210).
const anchor = { x: 200, y: 200, width: 100, height: 20 };
const popover = { width: 60, height: 40 };
const clip = { x: 0, y: 0, width: 1000, height: 800 };
const padding = { top: 8, right: 8, bottom: 8, left: 8 };

function getInsets(value: number) {
  return { top: value, right: value, bottom: value, left: value };
}

function getArrow(size: number, arrowPadding = getInsets(4)) {
  return {
    width: size,
    height: size,
    container: () => popover,
    padding: () => arrowPadding,
  };
}

function place(params: Partial<GetPositionParams> = {}) {
  return getPosition({
    placement: "bottom",
    fallbacks: [],
    sizeKey: "",
    anchor,
    popover,
    clip,
    padding,
    rtl: false,
    gutter: 8,
    shift: 0,
    slide: false,
    overlap: false,
    arrow: getArrow(0, getInsets(0)),
    resize: () => params.popover ?? popover,
    ...params,
  });
}

function getAvailableSize(params: Partial<GetPositionParams>) {
  const resize = vi.fn(() => popover);
  place({ ...params, resize });
  return resize.mock.lastCall?.at(0);
}

/**
 * The popover has its full size with the most room, and then it gets another
 * size at its placement.
 */
function resizeTo(size: Size, fullSize = popover) {
  return vi.fn(() => size).mockReturnValueOnce(fullSize);
}

test.each<[Placement, ltr: [number, number], rtl: [number, number]]>([
  ["top", [220, 152], [220, 152]],
  ["top-start", [200, 152], [240, 152]],
  ["top-end", [240, 152], [200, 152]],
  ["bottom", [220, 228], [220, 228]],
  ["bottom-start", [200, 228], [240, 228]],
  ["bottom-end", [240, 228], [200, 228]],
  ["left", [132, 190], [132, 190]],
  ["left-start", [132, 200], [132, 200]],
  ["left-end", [132, 180], [132, 180]],
  ["right", [308, 190], [308, 190]],
  ["right-start", [308, 200], [308, 200]],
  ["right-end", [308, 180], [308, 180]],
])("place the popover at %s", (placement, ltr, rtl) => {
  const [x, y] = ltr;
  const [rtlX, rtlY] = rtl;
  expect(place({ placement })).toMatchObject({ placement, x, y });
  expect(place({ placement, rtl: true })).toMatchObject({
    placement,
    x: rtlX,
    y: rtlY,
  });
});

test.each<[Placement, ltr: [number, number], rtl: [number, number]]>([
  ["bottom", [230, 228], [210, 228]],
  ["bottom-start", [210, 228], [230, 228]],
  ["bottom-end", [230, 228], [210, 228]],
  ["right", [308, 200], [308, 200]],
  ["right-start", [308, 210], [308, 210]],
  ["right-end", [308, 170], [308, 170]],
])("shift away from the aligned edge at %s", (placement, ltr, rtl) => {
  const [x, y] = ltr;
  const [rtlX, rtlY] = rtl;
  expect(place({ placement, shift: 10 })).toMatchObject({ x, y });
  expect(place({ placement, shift: 10, rtl: true })).toMatchObject({
    x: rtlX,
    y: rtlY,
  });
});

test("get the placements that flip tries by default", () => {
  expect(getDefaultFallbacks("top")).toEqual(["bottom"]);
  expect(getDefaultFallbacks("left")).toEqual(["right"]);
  expect(getDefaultFallbacks("bottom-start")).toEqual([
    "bottom-end",
    "top-start",
    "top-end",
  ]);
  expect(getDefaultFallbacks("right-end")).toEqual([
    "right-start",
    "left-end",
    "left-start",
  ]);
});

test("flip only when the popover and its padding don't fit", () => {
  const fallbacks = getDefaultFallbacks("bottom");
  // The popover ends at 268, and the padding takes 8 more.
  const fits = { ...clip, height: 276 };
  const overflows = { ...clip, height: 275 };
  expect(place({ fallbacks, clip: fits })).toMatchObject({
    placement: "bottom",
    y: 228,
  });
  expect(place({ fallbacks, clip: overflows })).toMatchObject({
    placement: "top",
    y: 152,
  });
  expect(place({ clip: overflows })).toMatchObject({
    placement: "bottom",
    y: 228,
  });
});

test("flip the alignment before the side", () => {
  const params = {
    placement: "bottom-start",
    fallbacks: getDefaultFallbacks("bottom-start"),
    // The popover is wider than the anchor, so it would end at 1000.
    anchor: { ...anchor, x: 940, width: 20 },
  } as const;
  expect(place(params)).toMatchObject({ placement: "bottom-end", x: 900 });
  // In right-to-left text, the start is already the right edge.
  expect(place({ ...params, rtl: true })).toMatchObject({
    placement: "bottom-start",
    x: 900,
  });
});

test("try the custom fallbacks in order", () => {
  const params = {
    fallbacks: ["left", "right"],
    clip: { ...clip, height: 260 },
  } satisfies Partial<GetPositionParams>;
  expect(place(params)).toMatchObject({ placement: "left", x: 132, y: 190 });
  // The left side needs 60 + 8 + 8 pixels.
  expect(place({ ...params, anchor: { ...anchor, x: 75 } })).toMatchObject({
    placement: "right",
    x: 183,
    y: 190,
  });
});

test.each([2, 49])(
  "accept custom fallbacks that repeat the placement %i times",
  (count) => {
    const params = {
      fallbacks: [...Array<Placement>(count).fill("bottom"), "top" as const],
      clip: { ...clip, height: 260 },
    };
    expect(place(params)).toMatchObject({ placement: "top", x: 220, y: 152 });
    expect(getAvailableSize(params)).toEqual({ width: 484, height: 184 });
  },
);

test("use the placement that overflows the least when none fits", () => {
  const params = {
    fallbacks: getDefaultFallbacks("bottom"),
    popover: { width: 60, height: 300 },
    clip: { ...clip, height: 400 },
  } as const;
  // Below, 86 pixels don't fit. Above, 166 pixels don't fit.
  const anchorAbove = { ...anchor, y: 150 };
  // Below, 186 pixels don't fit. Above, 66 pixels don't fit.
  const anchorBelow = { ...anchor, y: 250 };
  expect(place({ ...params, anchor: anchorAbove })).toMatchObject({
    placement: "bottom",
    y: 178,
  });
  expect(place({ ...params, anchor: anchorBelow })).toMatchObject({
    placement: "top",
    y: -58,
  });
});

test("prefer a placement that fits on its side when none fits", () => {
  expect(
    place({
      fallbacks: ["top", "right"],
      anchor: { ...anchor, x: 0 },
      // Above, it overflows only the left edge, by 558 pixels. On the right, it
      // overflows less, by 316 pixels, but on the side of the placement.
      popover: { width: 1200, height: 40 },
      clip: { ...clip, height: 260 },
    }),
  ).toMatchObject({ placement: "top", x: -550, y: 152 });
});

test("prefer the alignment that overflows the least when both fit on the side", () => {
  const params = { popover: { width: 1200, height: 40 } };
  const flipFrom = (placement: Placement) => ({
    placement,
    fallbacks: getDefaultFallbacks(placement),
  });
  // From the left edge of the anchor, 408 pixels don't fit. From its right
  // edge, 908 pixels don't fit.
  expect(place({ ...params, ...flipFrom("bottom-end") })).toMatchObject({
    placement: "bottom-start",
    x: 200,
  });
  expect(
    place({ ...params, ...flipFrom("bottom-start"), rtl: true }),
  ).toMatchObject({ placement: "bottom-end", x: 200 });
  // An anchor that is wider than the popover overflows on its aligned edge: 28
  // pixels on the left, and 188 pixels on the right.
  expect(
    place({
      ...flipFrom("bottom-end"),
      anchor: { ...anchor, x: -20, width: 1200 },
    }),
  ).toMatchObject({ placement: "bottom-start", x: -20 });
});

test("keep the gutter while the popover slides", () => {
  expect(place({ placement: "top", slide: true })).toMatchObject({ y: 152 });
  expect(place({ placement: "left", slide: true })).toMatchObject({ x: 132 });
});

test("slide into view while the popover touches the anchor", () => {
  const params = { anchor: { ...anchor, x: 0, width: 20 } };
  expect(place(params)).toMatchObject({ x: -20, y: 228 });
  expect(place({ ...params, slide: true })).toMatchObject({ x: 8, y: 228 });
  // The anchor ends at -80, and the popover stops there.
  expect(
    place({ slide: true, anchor: { ...anchor, x: -100, width: 20 } }),
  ).toMatchObject({ x: -80, y: 228 });
});

test("overlap the anchor to stay in view", () => {
  const params = { clip: { ...clip, height: 250 } };
  expect(place(params)).toMatchObject({ x: 220, y: 228 });
  expect(place({ ...params, overlap: true })).toMatchObject({ x: 220, y: 202 });
});

test("apply each side of the padding", () => {
  const params = {
    slide: true,
    overlap: true,
    padding: { top: 1, right: 2, bottom: 3, left: 4 },
    popover: { width: 60, height: 40 },
  };
  const corner = { ...anchor, x: 0, y: 0, width: 0, height: 0 };
  expect(
    place({ ...params, placement: "top-end", anchor: corner }),
  ).toMatchObject({ x: 0, y: 0 });
  expect(
    place({
      ...params,
      placement: "top-end",
      anchor: { ...corner, x: 10, y: 10 },
    }),
  ).toMatchObject({ x: 4, y: 1 });
  expect(
    place({
      ...params,
      placement: "bottom-start",
      anchor: { ...corner, x: 990, y: 790 },
    }),
  ).toMatchObject({ x: 938, y: 757 });
});

test.each<[string, Partial<GetPositionParams>, Size]>([
  // The popover grows on both sides of the anchor center, up to the left edge.
  ["centered", {}, { width: 484, height: 564 }],
  ["start", { placement: "bottom-start" }, { width: 792, height: 564 }],
  ["end", { placement: "bottom-end" }, { width: 292, height: 564 }],
  [
    "start in right-to-left text",
    { placement: "bottom-start", rtl: true },
    { width: 292, height: 564 },
  ],
  ["on the left", { placement: "left-start" }, { width: 184, height: 592 }],
  [
    "with the anchor above the visible area",
    { anchor: { ...anchor, y: -100 } },
    { width: 484, height: 784 },
  ],
  [
    "with the anchor before the visible area",
    { placement: "bottom-start", anchor: { ...anchor, x: -100 } },
    { width: 984, height: 564 },
  ],
  ["sliding", { slide: true }, { width: 984, height: 564 }],
  ["overlapping", { overlap: true }, { width: 772, height: 784 }],
  [
    "sliding and overlapping",
    { slide: true, overlap: true },
    { width: 984, height: 784 },
  ],
])("get the available size: %s", (_, params, size) => {
  expect(getAvailableSize(params)).toEqual(size);
});

test("place the popover again when the available size changes it", () => {
  const resize = vi.fn(() => ({ width: 20, height: 30 }));
  expect(place({ placement: "top-end", resize })).toMatchObject({
    x: 280,
    y: 162,
  });
  expect(resize).toHaveBeenCalledTimes(2);
});

test("place the popover again when its size changes after many fallbacks", () => {
  expect(
    place({
      fallbacks: [...Array<Placement>(49).fill("bottom"), "top"],
      clip: { ...clip, height: 260 },
      // The space above the anchor is 184 pixels high.
      resize: resizeTo({ width: 60, height: 184 }, { width: 60, height: 300 }),
    }),
  ).toMatchObject({ placement: "top", y: 8 });
});

test("flip when the available size makes the popover grow", () => {
  expect(
    place({
      fallbacks: getDefaultFallbacks("bottom"),
      clip: { ...clip, height: 300 },
      // Such as content that wraps in the available width.
      resize: resizeTo({ width: 60, height: 100 }),
    }),
  ).toMatchObject({ placement: "top", y: 92 });
});

test("stop when the size never settles", () => {
  let height = 0;
  const resize = vi.fn(() => ({ width: 60, height: (height += 1) }));
  expect(place({ resize })).toMatchObject({ x: 220, y: 228 });
  // The first call measures the full size, and then 50 rounds follow.
  expect(resize).toHaveBeenCalledTimes(51);
});

test("keep the last placement while the popover fits there", () => {
  const params = {
    fallbacks: getDefaultFallbacks("bottom"),
    lastPosition: place({ placement: "top" }),
  };
  expect(place(params)).toMatchObject({ placement: "top", y: 152 });
  // Above the anchor, 40 + 8 + 8 pixels don't fit.
  const anchorAbove = { ...anchor, y: 50 };
  expect(place({ ...params, anchor: anchorAbove })).toMatchObject({
    placement: "bottom",
    y: 78,
  });
});

test("measure a popover with the values that it keeps at its placement", () => {
  // Each other value would restyle the content once more.
  const resize = vi.fn(() => popover);
  const params = {
    fallbacks: getDefaultFallbacks("bottom"),
    arrow: getArrow(10),
    resize,
  };
  const size = { width: 484, height: 564 };
  const first = place(params);
  const firstValues = [size, "bottom", first.arrowOffset];
  expect(resize.mock.calls).toEqual([firstValues, firstValues]);
  // An open popover can be at another placement, and its content can change.
  const lastPosition: Position = { ...first, placement: "top" };
  resize.mockClear();
  const changed = { width: 80, height: 40 };
  resize.mockReturnValue(changed);
  const next = place({ ...params, lastPosition, popover: changed });
  expect(next.placement).toBe("top");
  expect(resize.mock.calls).toEqual([
    [size, "top", next.arrowOffset],
    [{ width: 484, height: 184 }, "top", next.arrowOffset],
  ]);
});

test("change the alignment of an open popover before its side", () => {
  // The popover is too wide to start at this anchor.
  const params = {
    placement: "bottom-start",
    anchor: { ...anchor, x: 850 },
    popover: { width: 200, height: 40 },
  } as const;
  const fallbacks = getDefaultFallbacks("bottom-start");
  const lastPosition = place({ placement: "top-start" });
  expect(place({ ...params, fallbacks, lastPosition })).toMatchObject({
    placement: "top-end",
  });
  // At its own placement, the popover follows the order of the fallbacks.
  expect(
    place({
      ...params,
      fallbacks: ["top-end", "bottom-end"],
      lastPosition: place({ placement: "bottom-start" }),
    }),
  ).toMatchObject({ placement: "top-end" });
});

/**
 * Places a popover again and again, like the component. The popover can use 484
 * pixels above the anchor and 184 pixels below it.
 */
function trackPosition(getSize: (available: Size) => Size) {
  let available = { width: 484, height: 720 };
  let position: Position | undefined;
  const resize = vi.fn((nextAvailable: Size) => {
    available = nextAvailable;
    return getSize(available);
  });
  return {
    /**
     * Returns the first available size of the last update. It's the one of the
     * selected side when the update doesn't measure the content again.
     */
    getFirstAvailableSize: () => resize.mock.calls[0]?.[0],
    update: (params: Partial<GetPositionParams> = {}) => {
      resize.mockClear();
      position = place({
        fallbacks: getDefaultFallbacks("bottom"),
        anchor: { ...anchor, y: 500 },
        clip: { ...clip, height: 720 },
        popover: getSize(available),
        lastPosition: position,
        resize,
        ...params,
      });
      return position;
    },
  };
}

test("measure the content with the most room of all placements", () => {
  let content = 100;
  const { update, getFirstAvailableSize } = trackPosition(({ height }) => ({
    width: 60,
    height: Math.min(content, height),
  }));
  expect(update()).toMatchObject({ placement: "bottom", y: 528 });
  // Below the anchor, the available size hides a part of the content.
  content = 300;
  expect(update()).toMatchObject({ placement: "top", y: 192 });
  expect(getFirstAvailableSize()).toEqual({ width: 484, height: 484 });
});

for (const { name, height, placement } of [
  { name: "a maximum height that fits", height: 150, placement: "bottom" },
  { name: "a height that doesn't fit", height: 320, placement: "top" },
]) {
  test(`select the same placement the next time it opens with ${name}`, () => {
    const { update } = trackPosition((available) => ({
      width: 60,
      height: Math.min(height, available.height),
    }));
    for (let i = 0; i < 2; i += 1) {
      expect(update({ lastPosition: null })).toMatchObject({
        placement,
        measurement: { size: { height } },
      });
    }
  });
}

test("open on the side with the most room when the popover fills it", () => {
  const { update } = trackPosition(({ height }) => ({ width: 60, height }));
  expect(update()).toMatchObject({
    placement: "top",
    measurement: { size: { height: 484 } },
  });
});

test("leave a side that is too small when another side gets enough room", () => {
  const { update } = trackPosition(({ height }) => ({
    width: 60,
    height: Math.min(300, height),
  }));
  const params = { anchor: { ...anchor, y: 250 } };
  // The sides have 234 and 214 pixels. Only the one below the anchor grows.
  const smallClip = { ...clip, height: 500 };
  expect(update({ ...params, clip: smallClip })).toMatchObject({
    placement: "top",
    measurement: { size: { height: 234 } },
  });
  expect(update(params)).toMatchObject({
    placement: "bottom",
    measurement: { size: { height: 300 } },
  });
});

test("leave a side that is too small after the content wraps", () => {
  const { update } = trackPosition(({ width, height }) => ({
    width: Math.min(400, width),
    height: Math.min(width < 400 ? 240 : 100, height),
  }));
  const params = { slide: true };
  expect(update(params)).toMatchObject({ placement: "bottom" });
  const narrowClip = { ...clip, width: 320, height: 720 };
  expect(update({ ...params, clip: narrowClip })).toMatchObject({
    placement: "top",
    measurement: { size: { width: 304, height: 240 } },
  });
});

test("don't measure the content again when its size is known", () => {
  let content = 100;
  const { update, getFirstAvailableSize } = trackPosition(({ height }) => ({
    width: 60,
    height: Math.min(content, height),
  }));
  update();
  expect(getFirstAvailableSize()).toEqual({ width: 484, height: 484 });
  update();
  expect(getFirstAvailableSize()).toEqual({ width: 484, height: 184 });
  // More room makes no difference, because nothing limits the content.
  update({ anchor: { ...anchor, y: 550 } });
  expect(getFirstAvailableSize()).toEqual({ width: 484, height: 134 });
  // Nobody can tell if this content grew, because it just fits.
  content = 184;
  update();
  update();
  expect(getFirstAvailableSize()).toEqual({ width: 484, height: 484 });
  // The anchor can change the content, such as how its text wraps.
  content = 100;
  update();
  update();
  expect(getFirstAvailableSize()).toEqual({ width: 484, height: 184 });
  update({ sizeKey: "another anchor width" });
  expect(getFirstAvailableSize()).toEqual({ width: 484, height: 484 });
});

test("don't measure the content again when the side with the most room is too narrow", () => {
  let width = 400;
  const { update, getFirstAvailableSize } = trackPosition(({ height }) => ({
    width,
    height: Math.min(1000, height),
  }));
  const params: Partial<GetPositionParams> = {
    placement: "right-start",
    fallbacks: ["bottom-start"],
    slide: true,
    clip: { ...clip, width: 620, height: 720 },
  };
  // Next to the anchor, the popover can be 704 pixels high. Below the anchor,
  // it can be 184 pixels high.
  const position = { placement: "bottom-start", y: 528 };
  expect(update(params)).toMatchObject(position);
  expect(getFirstAvailableSize()).toEqual({ width: 604, height: 704 });
  expect(update(params)).toMatchObject(position);
  expect(getFirstAvailableSize()).toEqual({ width: 604, height: 184 });
  // The content can also use the new room.
  update({ ...params, clip: { ...clip, width: 620, height: 920 } });
  expect(getFirstAvailableSize()).toEqual({ width: 604, height: 904 });
  // Narrower content fits next to the anchor.
  expect(update(params)).toMatchObject(position);
  width = 300;
  expect(update(params)).toMatchObject({
    placement: "right-start",
    measurement: { size: { width: 300, height: 704 } },
  });
});

for (const { name, getWidth } of [
  { name: "no side is wide enough", getWidth: () => 400 },
  {
    name: "it fills the width",
    getWidth: (available: Size) => available.width,
  },
]) {
  test(`don't measure the content again when ${name}`, () => {
    const { update, getFirstAvailableSize } = trackPosition((available) => ({
      width: getWidth(available),
      height: 40,
    }));
    const params = { slide: true, clip: { ...clip, width: 360, height: 720 } };
    update(params);
    expect(getFirstAvailableSize()).toEqual({ width: 344, height: 484 });
    update(params);
    expect(getFirstAvailableSize()).toEqual({ width: 344, height: 184 });
  });
}

test("point the arrow at the anchor center", () => {
  const arrow = getArrow(10);
  // The anchor center minus the popover edge and half of the arrow.
  expect(place({ arrow }).arrowOffset).toEqual({ x: 25 });
  expect(place({ arrow, placement: "bottom-start" }).arrowOffset).toEqual({
    x: 45,
  });
  expect(place({ arrow, placement: "right-end" }).arrowOffset).toEqual({
    y: 25,
  });
});

test("place the arrow in a container that is smaller than the popover", () => {
  const arrow = {
    ...getArrow(10),
    container: () => ({ width: 40, height: 20 }),
  };
  expect(place({ arrow }).arrowOffset).toEqual({ x: 15 });
  // The container ends at 40, and the padding takes 4 pixels.
  expect(place({ arrow, placement: "bottom-start" }).arrowOffset).toEqual({
    x: 26,
  });
});

test("apply the arrow padding of each corner", () => {
  const arrow = getArrow(10, { top: 2, right: 12, bottom: 12, left: 2 });
  expect(place({ arrow, placement: "bottom-start" })).toMatchObject({
    x: 200,
    arrowOffset: { x: 38 },
  });
  expect(place({ arrow, placement: "bottom-end" })).toMatchObject({
    x: 240,
    arrowOffset: { x: 5 },
  });
  // Only the right corner is too large for the arrow to reach this anchor.
  const smallAnchor = { ...anchor, width: 20 };
  expect(
    place({ arrow, placement: "bottom-start", anchor: smallAnchor }),
  ).toMatchObject({ x: 200, arrowOffset: { x: 5 } });
  expect(
    place({ arrow, placement: "bottom-end", anchor: smallAnchor }),
  ).toMatchObject({ x: 167, arrowOffset: { x: 38 } });
});

test("keep the arrow off the corners", () => {
  const params = {
    arrow: getArrow(10, getInsets(8)),
    placement: "bottom-start",
  } as const;
  // The arrow still points at the anchor, so the popover doesn't move.
  expect(place(params)).toMatchObject({ x: 200, arrowOffset: { x: 42 } });
  // The padding of a small popover can't push the arrow past the center.
  const small = { width: 20, height: 20 };
  expect(
    place({
      ...params,
      popover: small,
      anchor: { ...anchor, width: 400 },
      arrow: { ...params.arrow, container: () => small },
    }),
  ).toMatchObject({ x: 200, arrowOffset: { x: 6 } });
});

test("move the popover when the arrow can't reach a small anchor", () => {
  const params = {
    anchor: { x: 300, y: 200, width: 0, height: 0 },
    arrow: getArrow(10),
  };
  // The arrow center must be at 300, and it's 9 pixels from the edge.
  expect(place({ ...params, placement: "bottom-start" })).toMatchObject({
    x: 291,
    y: 208,
    arrowOffset: { x: 4 },
  });
  expect(place({ ...params, placement: "bottom-end" })).toMatchObject({
    x: 249,
    y: 208,
    arrowOffset: { x: 46 },
  });
  expect(place({ ...params, placement: "bottom" })).toMatchObject({
    x: 270,
    y: 208,
    arrowOffset: { x: 25 },
  });
  // Only an aligned popover moves, even if a shift puts the arrow out of reach.
  expect(place({ ...params, placement: "bottom", shift: 40 })).toMatchObject({
    x: 310,
    arrowOffset: { x: 4 },
  });
});

test("keep a popover that moved for the arrow in place when it has less room than content", () => {
  let size = { width: 300, height: 40 };
  const { update } = trackPosition(({ width }) => {
    size = { width: Math.min(300, width), height: 40 };
    return size;
  });
  const params: Partial<GetPositionParams> = {
    placement: "bottom-start",
    fallbacks: [],
    anchor: { x: 100, y: 200, width: 0, height: 20 },
    clip: { ...clip, width: 320 },
    // The popover has a border of 2 pixels.
    arrow: {
      ...getArrow(10, getInsets(18)),
      container: () => ({ width: size.width - 4, height: size.height - 4 }),
    },
  };
  // The arrow center must be at 100, and it's 25 pixels from the edge. The
  // padding of the visible area starts at 312.
  const position = {
    x: 75,
    arrowOffset: { x: 18 },
    measurement: { size: { width: 237 } },
  };
  expect(update(params)).toMatchObject(position);
  // The next update starts from another size than the one on the page, because
  // it remembers how wide the popover was before it moved for the arrow.
  expect(update(params)).toMatchObject(position);
  expect(update(params)).toMatchObject(position);
});

test("point the arrow at the anchor at once when the popover gets its full size back", () => {
  let size = { width: 400, height: 180 };
  const { update } = trackPosition(({ width }) => {
    size = { width: Math.min(400, width), height: 180 };
    return size;
  });
  const params: Partial<GetPositionParams> = {
    placement: "bottom-start",
    fallbacks: ["top-end"],
    clip: { ...clip, height: 320 },
    arrow: { ...getArrow(10), container: () => size },
  };
  const position = { placement: "bottom-start", arrowOffset: { x: 45 } };
  // The popover only fits below the anchor, where it has 292 pixels from the
  // left edge of the anchor. Above the anchor, it would be wide enough.
  expect(
    update({ ...params, anchor: { ...anchor, x: 700, y: 100 } }),
  ).toMatchObject({ ...position, measurement: { size: { width: 292 } } });
  expect(
    update({ ...params, anchor: { ...anchor, x: 560, y: 100 } }),
  ).toMatchObject({ ...position, measurement: { size: { width: 400 } } });
});

test("slide back into view after the popover moves for the arrow", () => {
  // The arrow needs the popover at 3, but the padding ends at 8.
  expect(
    place({
      placement: "bottom-start",
      slide: true,
      anchor: { ...anchor, x: 12, width: 0 },
      arrow: getArrow(10),
    }),
  ).toMatchObject({ x: 8, arrowOffset: { x: 4 } });
});

test("keep the gutter when the popover moves for the arrow and resizes", () => {
  expect(
    place({
      placement: "bottom-start",
      anchor: { x: 300, y: 200, width: 0, height: 0 },
      arrow: getArrow(10),
      resize: resizeTo({ width: 80, height: 90 }),
    }),
  ).toMatchObject({ x: 291, y: 208, arrowOffset: { x: 4 } });
});

test("keep the placement after the popover moves for the arrow", () => {
  const params = {
    placement: "bottom-start",
    fallbacks: getDefaultFallbacks("bottom-start"),
    anchor: { x: 300, y: 200, width: 0, height: 0 },
    clip: { ...clip, height: 300 },
  } satisfies Partial<GetPositionParams>;
  // At this height, the popover only fits above the anchor.
  const size = { width: 60, height: 100 };
  expect(place({ ...params, resize: resizeTo(size) })).toMatchObject({
    placement: "top-start",
    x: 300,
    y: 92,
  });
  // Another placement could need the popover to move the other way.
  expect(
    place({ ...params, arrow: getArrow(10), resize: resizeTo(size) }),
  ).toMatchObject({ placement: "bottom-start", x: 291, y: 208 });
});

test("don't move the popover without an arrow", () => {
  const params = {
    anchor: { x: 300, y: 200, width: 0, height: 0 },
    arrow: getArrow(0, getInsets(0)),
  };
  expect(place({ ...params, placement: "bottom-start" })).toMatchObject({
    x: 300,
    y: 208,
    arrowOffset: { x: 0 },
  });
  expect(place({ ...params, placement: "right-end" })).toMatchObject({
    x: 308,
    y: 160,
    arrowOffset: { y: 40 },
  });
});

test("check if the visible area leaves out all of the anchor", () => {
  const area = { x: 0, y: 0, width: 100, height: 100 };
  const isClipped = (x: number, y: number) =>
    isFullyClipped({ x, y, width: 10, height: 10 }, area);
  expect(isClipped(45, 45)).toBe(false);
  expect(isClipped(-9, 45)).toBe(false);
  expect(isClipped(-10, 45)).toBe(true);
  expect(isClipped(99, 45)).toBe(false);
  expect(isClipped(100, 45)).toBe(true);
  expect(isClipped(45, -9)).toBe(false);
  expect(isClipped(45, -10)).toBe(true);
  expect(isClipped(45, 99)).toBe(false);
  expect(isClipped(45, 100)).toBe(true);
});

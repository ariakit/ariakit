/**
 * @license
 * The placement rules are adapted from Floating UI.
 * Copyright (c) 2021-present Floating UI contributors
 * Released under the MIT License.
 * https://github.com/floating-ui/floating-ui/blob/master/LICENSE
 */
import type { BasePlacement, Placement } from "./__utils.ts";
import { getBasePlacement } from "./__utils.ts";

type Alignment = "start" | "end";
type Axis = "x" | "y";

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** The arrow offset on the axis that the placement aligns. */
export interface ArrowOffset {
  x?: number;
  y?: number;
}

/**
 * Without an arrow element, the size and the padding must be 0. The offset then
 * only places the transform origin, and it never moves the popover.
 */
export interface ArrowGeometry extends Size {
  /** Returns the client size of the element that contains the arrow. */
  container: () => Size;
  /** Returns the space between the arrow and the edges of its container. */
  padding: (placement: Placement) => Partial<Insets>;
}

export interface GetPositionParams {
  placement: Placement;
  /** The placements to try, in order, when the popover overflows. */
  fallbacks: Placement[];
  anchor: Rect;
  popover: Size;
  /** The visible area. */
  clip: Rect;
  /** The minimum space between the popover and the edges of `clip`. */
  padding: Insets;
  rtl: boolean;
  gutter: number;
  /**
   * How far the popover moves away from its aligned edge. With a value for each
   * side, only the one of the aligned edge counts, and a centered popover stays
   * where it is.
   */
  shift: number | Insets;
  slide: boolean;
  overlap: boolean;
  arrow: ArrowGeometry;
  /** Applies the available size and returns the size that the popover gets. */
  resize: (
    available: Size,
    placement: Placement,
    arrowOffset: ArrowOffset,
  ) => Size;
}

export interface Position extends Point {
  placement: Placement;
  arrowOffset: ArrowOffset;
}

interface Attempt {
  placement: Placement;
  /**
   * The overflow on the placement side, then on both sides of the other axis.
   */
  overflows: [number, number, number];
}

const opposites = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
} as const;

// A new popover size starts another round. Real layouts settle in one or two,
// so this only stops a size that never settles.
const maxRounds = 50;

function getAlignment(placement: Placement) {
  // Every Placement union member ends with its alignment, if it has one.
  return placement.split("-")[1] as Alignment | undefined;
}

function withAlignment(side: BasePlacement, alignment: Alignment) {
  return `${side}-${alignment}` as const;
}

/** Returns the axis between the anchor and the popover. */
function getSideAxis(placement: Placement): Axis {
  const side = getBasePlacement(placement);
  return side === "top" || side === "bottom" ? "y" : "x";
}

/** Returns the axis that `start` and `end` refer to. */
function getAlignAxis(placement: Placement): Axis {
  return getSideAxis(placement) === "x" ? "y" : "x";
}

/** Whether the popover comes before the anchor on the side axis. */
function isBeforeAnchor(placement: Placement) {
  const side = getBasePlacement(placement);
  return side === "top" || side === "left";
}

function getLength(axis: Axis) {
  return axis === "x" ? "width" : "height";
}

function getMinSide(axis: Axis) {
  return axis === "x" ? "left" : "top";
}

function getMaxSide(axis: Axis) {
  return axis === "x" ? "right" : "bottom";
}

function clamp(min: number, value: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

/** Returns the placements to try when the `flip` prop is `true`, in order. */
export function getDefaultFallbacks(placement: Placement): Placement[] {
  const side = getBasePlacement(placement);
  const oppositeSide = opposites[side];
  const alignment = getAlignment(placement);
  if (!alignment) return [oppositeSide];
  const oppositeAlignment = alignment === "start" ? "end" : "start";
  return [
    withAlignment(side, oppositeAlignment),
    withAlignment(oppositeSide, alignment),
    withAlignment(oppositeSide, oppositeAlignment),
  ];
}

/** Whether the visible area leaves out all of the anchor. */
export function isFullyClipped(anchor: Rect, clip: Rect) {
  if (anchor.y + anchor.height <= clip.y) return true;
  if (anchor.y >= clip.y + clip.height) return true;
  if (anchor.x + anchor.width <= clip.x) return true;
  if (anchor.x >= clip.x + clip.width) return true;
  return false;
}

/**
 * Returns where the popover goes. It reads no layout, so all rects must be in
 * the coordinate space of the popover.
 */
export function getPosition({
  placement,
  fallbacks,
  anchor,
  popover,
  clip,
  padding,
  rtl,
  gutter,
  shift,
  slide,
  overlap,
  arrow,
  resize,
}: GetPositionParams): Position {
  const placements = [placement, ...fallbacks];
  let placementIndex = 0;
  let attempts: Attempt[] = [];
  // How far the popover moved so that the arrow reaches the anchor. The
  // placement is final once the popover moved.
  let arrowShift = 0;

  /** Returns the side of the aligned edge. */
  const getAlignedSide = () => {
    const alignAxis = getAlignAxis(placement);
    const minAlignment = alignAxis === "x" && rtl ? "end" : "start";
    return getAlignment(placement) === minAlignment
      ? getMinSide(alignAxis)
      : getMaxSide(alignAxis);
  };

  const getShift = () => {
    if (typeof shift === "number") return shift;
    if (!getAlignment(placement)) return 0;
    return shift[getAlignedSide()];
  };

  const getBaseCoords = (): Point => {
    const sideAxis = getSideAxis(placement);
    const alignAxis = getAlignAxis(placement);
    const sideLength = getLength(sideAxis);
    const alignLength = getLength(alignAxis);
    const alignment = getAlignment(placement);
    const direction = alignAxis === "x" && rtl ? -1 : 1;
    const centerOffset = (anchor[alignLength] - popover[alignLength]) / 2;
    // The shift moves away from the aligned edge.
    let alignOffset = getShift();
    if (alignment === "start") {
      alignOffset -= centerOffset;
    } else if (alignment === "end") {
      alignOffset = centerOffset - alignOffset;
    }
    const coords = { x: 0, y: 0 };
    coords[sideAxis] = isBeforeAnchor(placement)
      ? anchor[sideAxis] - popover[sideLength] - gutter
      : anchor[sideAxis] + anchor[sideLength] + gutter;
    coords[alignAxis] =
      anchor[alignAxis] + centerOffset + alignOffset * direction + arrowShift;
    return coords;
  };

  /** Returns how far each side is outside of the visible area. */
  const getOverflow = ({ x, y }: Point): Insets => ({
    top: clip.y - y + padding.top,
    right: x + popover.width - (clip.x + clip.width) + padding.right,
    bottom: y + popover.height - (clip.y + clip.height) + padding.bottom,
    left: clip.x - x + padding.left,
  });

  const getAttempt = (coords: Point): Attempt => {
    const overflow = getOverflow(coords);
    const alignAxis = getAlignAxis(placement);
    const alignLength = getLength(alignAxis);
    // The side that another alignment can free: the one opposite to the aligned
    // edge, or the aligned edge itself when the anchor is the larger one.
    let mainSide: BasePlacement = opposites[getAlignedSide()];
    if (anchor[alignLength] > popover[alignLength]) {
      mainSide = opposites[mainSide];
    }
    return {
      placement,
      overflows: [
        overflow[getBasePlacement(placement)],
        overflow[mainSide],
        overflow[opposites[mainSide]],
      ],
    };
  };

  /**
   * Changes the placement and returns `true` if the current one doesn't fit.
   */
  const tryNextPlacement = (coords: Point) => {
    const attempt = getAttempt(coords);
    if (attempt.overflows.every((value) => value <= 0)) return false;
    const candidates = [...attempts, attempt];
    const nextPlacement = placements[placementIndex + 1];
    if (nextPlacement) {
      attempts = candidates;
      placementIndex += 1;
      placement = nextPlacement;
      return true;
    }
    // No placement fits. Prefer the ones that fit on their side, then the one
    // that overflows the least.
    const getMainOverflow = ({ overflows }: Attempt) => overflows[1];
    const getTotalOverflow = ({ overflows }: Attempt) =>
      overflows.reduce((total, value) => total + Math.max(value, 0), 0);
    const fitsOnSide = candidates.filter(({ overflows }) => overflows[0] <= 0);
    const [best] = fitsOnSide.length
      ? fitsOnSide.sort((a, b) => getMainOverflow(a) - getMainOverflow(b))
      : candidates.sort((a, b) => getTotalOverflow(a) - getTotalOverflow(b));
    if (!best) return false;
    if (best.placement === placement) return false;
    placement = best.placement;
    return true;
  };

  /** Moves the popover into the visible area while it touches the anchor. */
  const keepInView = (coords: Point): Point => {
    if (!slide && !overlap) return coords;
    const overflow = getOverflow(coords);
    const sideAxis = getSideAxis(placement);
    const before = isBeforeAnchor(placement);
    const moveAxis = (axis: Axis) => {
      const enabled = axis === sideAxis ? overlap : slide;
      const value = enabled
        ? clamp(
            coords[axis] + overflow[getMinSide(axis)],
            coords[axis],
            coords[axis] - overflow[getMaxSide(axis)],
          )
        : coords[axis];
      const length = getLength(axis);
      const axisGutter = axis === sideAxis ? gutter : 0;
      return clamp(
        anchor[axis] - popover[length] - (before ? axisGutter : 0),
        value,
        anchor[axis] + anchor[length] + (before ? 0 : axisGutter),
      );
    };
    return { x: moveAxis("x"), y: moveAxis("y") };
  };

  const getArrow = (coords: Point) => {
    const axis = getAlignAxis(placement);
    const length = getLength(axis);
    const arrowPadding = arrow.padding(placement);
    const containerLength = arrow.container()[length];
    const center = (containerLength - arrow[length]) / 2;
    // The padding can't push the arrow off the center of the popover.
    const maxPadding = center - 1;
    const minSidePadding = Math.min(
      arrowPadding[getMinSide(axis)] ?? 0,
      maxPadding,
    );
    const maxSidePadding = Math.min(
      arrowPadding[getMaxSide(axis)] ?? 0,
      maxPadding,
    );
    const anchorCenter =
      center +
      anchor[axis] -
      coords[axis] +
      (anchor[length] - popover[length]) / 2;
    const offset = clamp(
      minSidePadding,
      anchorCenter,
      containerLength - arrow[length] - maxSidePadding,
    );
    const usedPadding =
      anchorCenter < minSidePadding ? minSidePadding : maxSidePadding;
    // The arrow can't reach a small anchor next to an aligned popover, so the
    // popover must move.
    const outOfReach =
      !!getAlignment(placement) &&
      anchor[length] / 2 - usedPadding - arrow[length] / 2 < 0;
    return { axis, offset, missing: outOfReach ? anchorCenter - offset : 0 };
  };

  const getAvailableSize = (coords: Point): Size => {
    const overflow = getOverflow(coords);
    const sideAxis = getSideAxis(placement);
    const alignAxis = getAlignAxis(placement);
    const sideLength = getLength(sideAxis);
    const alignLength = getLength(alignAxis);
    const alignment = getAlignment(placement);
    const getMaximum = (axis: Axis) =>
      popover[getLength(axis)] -
      overflow[getMinSide(axis)] -
      overflow[getMaxSide(axis)];

    const available = {
      width: getMaximum("x"),
      height: getMaximum("y"),
    };
    // The anchor limits an axis on which the popover can't move.
    if (!overlap) {
      available[sideLength] = Math.min(
        popover[sideLength] - overflow[getBasePlacement(placement)],
        available[sideLength],
      );
    }
    if (slide) return available;
    if (!overlap && !alignment) {
      // A centered popover grows on both sides.
      const largestOverflow = Math.max(
        overflow[getMinSide(alignAxis)],
        overflow[getMaxSide(alignAxis)],
      );
      available[alignLength] = popover[alignLength] - 2 * largestOverflow;
      return available;
    }
    const maxAlignment = alignAxis === "x" && rtl ? "start" : "end";
    const growSide =
      alignment === maxAlignment
        ? getMinSide(alignAxis)
        : getMaxSide(alignAxis);
    available[alignLength] = Math.min(
      popover[alignLength] - overflow[growSide],
      available[alignLength],
    );
    return available;
  };

  let coords = getBaseCoords();
  let arrowOffset: ArrowOffset = {};

  for (let round = 0; round < maxRounds; round += 1) {
    coords = getBaseCoords();
    if (placements.length > 1 && !arrowShift) {
      // Each placement gets a try, and then the best one is selected. The limit
      // is for invalid numbers, such as `NaN`, which have no best placement.
      for (let i = 0; i < placements.length; i += 1) {
        if (!tryNextPlacement(coords)) break;
        coords = getBaseCoords();
      }
    }
    coords = keepInView(coords);
    let nextArrow = getArrow(coords);
    if (!arrowShift && nextArrow.missing) {
      arrowShift = nextArrow.missing;
      coords[nextArrow.axis] += arrowShift;
      coords = keepInView(coords);
      nextArrow = getArrow(coords);
    }
    arrowOffset = { [nextArrow.axis]: nextArrow.offset };
    const nextPopover = resize(
      getAvailableSize(coords),
      placement,
      arrowOffset,
    );
    const sameSize =
      nextPopover.width === popover.width &&
      nextPopover.height === popover.height;
    if (sameSize) break;
    popover = nextPopover;
  }

  return { ...coords, placement, arrowOffset };
}

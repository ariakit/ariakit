import { useStoreState } from "@ariakit/react-store";
import {
  useBooleanEvent,
  useEvent,
  usePortalRef,
  useSafeLayoutEffect,
  useWrapElement,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Props } from "@ariakit/react-utils";
import { sync } from "@ariakit/store";
import {
  contains,
  getActiveElement,
  getWindow,
  hasFocusWithin,
  invariant,
} from "@ariakit/utils";
import type { ElementType, HTMLAttributes } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { DialogOptions } from "../dialog/dialog.tsx";
import { createDialogComponent, useDialog } from "../dialog/dialog.tsx";
import { isElementInside } from "../dialog/utils/tree-cleanup.ts";
import { isHidden } from "../disclosure/disclosure-content.tsx";
import { getTreeActiveElement } from "../focusable/__utils.ts";
import type { Layout, PositionAnchor } from "./__position-dom.ts";
import {
  getInsets,
  getRestingRect,
  getSize,
  isAnchorHidden,
  readLayout,
  roundByDPR,
  roundMeasure,
  watchLayout,
} from "./__position-dom.ts";
import type {
  ArrowGeometry,
  ArrowOffset,
  Insets,
  Position,
  Rect,
  Size,
} from "./__position.ts";
import { getDefaultFallbacks, getPosition } from "./__position.ts";
import type { Placement } from "./__utils.ts";
import { getBasePlacement } from "./__utils.ts";
import {
  PopoverScopedContextProvider,
  usePopoverProviderContext,
} from "./popover-context.tsx";
import type { PopoverStore } from "./popover-store.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;

/**
 * How many mounted popovers are currently asserting `unstable_placing` on each
 * store. The state belongs to the store, so a StrictMode pair, a remount, a
 * keyed replacement and a store swap are all answered by the same question:
 * does anyone still own it once the deferred reset runs?
 */
const placingWriters = new WeakMap<PopoverStore, number>();

// The arrow padding next to corners that aren't rounded.
const minArrowPadding = 4;

interface EffectsRequest {
  resolve: () => void;
}

/**
 * Returns a function that renders the component again and resolves after React
 * runs the effects of that render. React runs the effects of the descendants
 * first, so the work that they do there is done by then.
 */
function useRenderWithEffects() {
  const [request, setRequest] = useState<EffectsRequest | null>(null);

  useEffect(() => {
    request?.resolve();
  }, [request]);

  return useCallback(() => {
    return new Promise<void>((resolve) => {
      // React would otherwise render in a later task, and the browser could
      // paint a frame in between.
      flushSync(() => setRequest({ resolve }));
    });
  }, []);
}

interface AnchorRect {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

interface OverflowPaddingObject {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

type OverflowPadding = number | OverflowPaddingObject;

function getDOMRect(anchorRect?: AnchorRect | null) {
  if (!anchorRect) return new DOMRect();
  const { x, y, width, height } = anchorRect;
  return new DOMRect(x, y, width, height);
}

function getAnchorElement(
  popoverElement: HTMLElement,
  anchorElement: HTMLElement | null,
  getAnchorRect?: (anchor: HTMLElement | null) => AnchorRect | null,
) {
  const getRect = (getElementRect: (anchor: HTMLElement) => Rect) => {
    const anchorRect = getAnchorRect?.(anchorElement);
    positionAnchor.hasCustomRect = !!anchorRect;
    if (anchorRect || !anchorElement) {
      return getDOMRect(anchorRect);
    }
    return getElementRect(anchorElement);
  };
  const positionAnchor: PositionAnchor = {
    contextElement: anchorElement || undefined,
    hasCustomRect: false,
    getBoundingClientRect: () =>
      getRect((anchor) => anchor.getBoundingClientRect()),
    getRestingRect: () =>
      getRect((anchor) => getRestingRect(anchor, popoverElement)),
  };
  return positionAnchor;
}

/**
 * Returns the shift at each side that lines up the content of the popover with
 * what's inside the border of its anchor.
 */
function getContentShift(
  contentElement: HTMLElement | null | undefined,
  anchorBorder: Insets,
): Insets {
  const inset = getInsets(contentElement, true);
  return {
    top: anchorBorder.top - inset.top,
    right: anchorBorder.right - inset.right,
    bottom: anchorBorder.bottom - inset.bottom,
    left: anchorBorder.left - inset.left,
  };
}

function isValidPlacement(flip: string): flip is Placement {
  return /^(?:top|bottom|left|right)(?:-(?:start|end))?$/.test(flip);
}

function getOverflowPaddingValue(padding: OverflowPadding) {
  if (typeof padding === "number") return padding;
  return Math.max(padding.left ?? 0, padding.right ?? 0);
}

function getFallbackPlacements(
  placement: Placement,
  flip: PopoverOptions["flip"],
) {
  if (flip === false) return [];
  if (typeof flip !== "string") return getDefaultFallbacks(placement);
  const fallbackPlacements = flip.split(" ");
  invariant(
    fallbackPlacements.every(isValidPlacement),
    process.env.NODE_ENV !== "production" &&
      "`flip` expects a spaced-delimited list of placements",
  );
  return fallbackPlacements;
}

interface GetTransformOriginParams {
  arrowSize: Size;
  placement: Placement;
  arrowOffset: ArrowOffset;
}

function getTransformOrigin({
  arrowSize,
  placement,
  arrowOffset: { x, y },
}: GetTransformOriginParams) {
  const centerX = arrowSize.width / 2;
  const centerY = arrowSize.height / 2;
  const originX = x != null ? x + centerX : -centerX;
  const originY = y != null ? y + centerY : -centerY;
  switch (getBasePlacement(placement)) {
    case "top":
      return `${originX}px calc(100% + ${centerY}px)`;
    case "bottom":
      return `${originX}px ${-centerY}px`;
    case "left":
      return `calc(100% + ${centerX}px) ${originY}px`;
    case "right":
      return `${-centerX}px ${originY}px`;
  }
}

/** Sets an inline style and returns whether its value changed. */
function setStyle(element: HTMLElement, property: string, value: string) {
  if (element.style.getPropertyValue(property) === value) return false;
  element.style.setProperty(property, value);
  return true;
}

interface SetSizeStylesParams {
  popover: HTMLElement;
  anchorWidth: number;
  anchorBorderWidth: number;
  available: Size;
  /** The width of a popover that follows the one of its anchor. */
  popoverWidth?: number;
  fitViewport: boolean;
}

/** Sets the styles that can resize the popover. Returns whether any changed. */
function setSizeStyles({
  popover,
  anchorWidth,
  anchorBorderWidth,
  available,
  popoverWidth,
  fitViewport,
}: SetSizeStylesParams) {
  const width = `${available.width}px`;
  const height = `${available.height}px`;
  const changes = [
    setStyle(popover, "--popover-anchor-width", `${anchorWidth}px`),
    setStyle(
      popover,
      "--popover-anchor-border-width",
      `${anchorBorderWidth}px`,
    ),
    setStyle(popover, "--popover-available-width", width),
    setStyle(popover, "--popover-available-height", height),
    popoverWidth != null && setStyle(popover, "width", `${popoverWidth}px`),
    fitViewport && setStyle(popover, "max-width", width),
    fitViewport && setStyle(popover, "max-height", height),
  ];
  return changes.includes(true);
}

interface CornerRadius {
  x: number;
  y: number;
}

function getRadiusLength(value: string, reference: number) {
  const length = Number.parseFloat(value);
  // Values that don't resolve to a single length or percentage, such as a
  // calc() that mixes both, count as square corners.
  if (Number.isNaN(length)) return 0;
  if (value.endsWith("%")) return (length * reference) / 100;
  return length;
}

function getCornerRadius(
  value: string,
  width: number,
  height: number,
): CornerRadius {
  // A computed corner radius is either one value for both axes or a horizontal
  // value followed by a vertical value.
  const [x = "", y = x] = value.split(" ");
  return { x: getRadiusLength(x, width), y: getRadiusLength(y, height) };
}

function getRadiusScale(length: number, start: number, end: number) {
  const sum = start + end;
  if (sum <= length) return 1;
  return length / sum;
}

/**
 * Returns the arrow padding that keeps the arrow off the rounded corners of the
 * element on the side where the arrow renders. Each end of that side gets its
 * own padding of at least 4px.
 */
function getCornerArrowPadding(element: HTMLElement, placement: Placement) {
  const style = getWindow(element).getComputedStyle(element);
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const getRadius = (property: string) =>
    getCornerRadius(style.getPropertyValue(property), width, height);
  const topLeft = getRadius("border-top-left-radius");
  const topRight = getRadius("border-top-right-radius");
  const bottomRight = getRadius("border-bottom-right-radius");
  const bottomLeft = getRadius("border-bottom-left-radius");
  // When the radii on a side add up to more than its length, browsers scale all
  // radii down by the same factor. That's how a 9999px radius draws a pill
  // whose ends span half of its height.
  // https://drafts.csswg.org/css-backgrounds/#corner-overlap
  const scale = Math.min(
    getRadiusScale(width, topLeft.x, topRight.x),
    getRadiusScale(width, bottomLeft.x, bottomRight.x),
    getRadiusScale(height, topLeft.y, bottomLeft.y),
    getRadiusScale(height, topRight.y, bottomRight.y),
  );
  const getPadding = (radius: number) =>
    Math.max(minArrowPadding, radius * scale);
  // The arrow renders on the side that faces the anchor, which is opposite to
  // the placement.
  switch (getBasePlacement(placement)) {
    case "top":
      return {
        left: getPadding(bottomLeft.x),
        right: getPadding(bottomRight.x),
      };
    case "bottom":
      return { left: getPadding(topLeft.x), right: getPadding(topRight.x) };
    case "left":
      return {
        top: getPadding(topRight.y),
        bottom: getPadding(bottomRight.y),
      };
    case "right":
      return { top: getPadding(topLeft.y), bottom: getPadding(bottomLeft.y) };
  }
}

interface GetArrowGeometryParams {
  arrowElement: HTMLElement;
  popover: HTMLElement;
  arrowPadding: number | undefined;
  /** The element whose rounded corners the arrow must stay off. */
  cornerElement: HTMLElement | null | undefined;
}

function getArrowGeometry({
  arrowElement,
  popover,
  arrowPadding,
  cornerElement,
}: GetArrowGeometryParams): ArrowGeometry {
  const container = arrowElement.offsetParent ?? popover;
  return {
    ...getSize(arrowElement),
    // Inline elements have no client size.
    container: () => ({
      width: container.clientWidth || popover.clientWidth,
      height: container.clientHeight || popover.clientHeight,
    }),
    padding: (placement) => {
      if (arrowPadding == null && cornerElement) {
        return getCornerArrowPadding(cornerElement, placement);
      }
      const value = arrowPadding ?? minArrowPadding;
      return { top: value, right: value, bottom: value, left: value };
    },
  };
}

/**
 * Returns props to create a `Popover` component.
 * @see https://ariakit.com/components/popover
 * @example
 * ```jsx
 * const store = usePopoverStore();
 * const props = usePopover({ store });
 * <Role {...props}>Popover</Role>
 * ```
 */
export const usePopover = createHook<TagName, PopoverOptions>(
  function usePopover({
    store,
    modal = false,
    portal = modal,
    preserveTabOrder = true,
    autoFocusOnShow = true,
    wrapperProps,
    fixed = false,
    flip = true,
    shift = 0,
    slide = true,
    overlap = false,
    sameWidth = false,
    fitViewport = false,
    gutter,
    arrowPadding,
    overflowPadding = 8,
    getAnchorRect,
    updatePosition,
    hideWhenAnchorHidden = false,
    ...props
  }) {
    const context = usePopoverProviderContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Popover must receive a `store` prop or be wrapped in a PopoverProvider component.",
    );

    const arrowElement = useStoreState(store, "arrowElement");
    const anchorElement = useStoreState(store, "anchorElement");
    // The portal calls this while it renders to read its document from the
    // anchor element.
    const getContextElement = useCallback(
      () => store?.getState().anchorElement,
      [store],
    );
    // The disclosure element is only used as the preserveTabOrder anchor, which
    // takes effect only on portals and is disabled by the dialog for modal
    // dialogs, so don't subscribe to it unless the feature can take effect.
    const shouldPreserveTabOrder = preserveTabOrder && portal && !modal;
    const disclosureElement = useStoreState(
      store,
      shouldPreserveTabOrder ? ["disclosureElement"] : [],
      (state) => (shouldPreserveTabOrder ? state.disclosureElement : null),
    );
    const popoverElement = useStoreState(store, "popoverElement");
    const placing = useStoreState(store, "unstable_placing");
    const contentElement = useStoreState(store, "contentElement");
    const placement = useStoreState(store, "placement");
    const mounted = useStoreState(store, "mounted");
    const rendered = useStoreState(store, "rendered");

    // The popover element that the dialog already asked the initial focus for
    // since `open` last changed.
    const requestedElementRef = useRef<HTMLElement | null>(null);

    // Focus can only move into the popover once it has been positioned,
    // otherwise there may be scroll jumps. See the menu-placing-pass sandbox.
    // That's the question `unstable_placing` answers, but only for the initial
    // focus: once the dialog asked for it, the popover must not wait again for
    // a later pass, or the dialog would ask a second time when the pass ends.
    // The ref is safe to read here: it's set while `placing` is false, and it's
    // reset when `open` changes, which renders again.
    // https://github.com/ariakit/ariakit/issues/7625
    const requestedInitialFocus =
      !!popoverElement && requestedElementRef.current === popoverElement;
    const positioned = !placing || requestedInitialFocus;

    const autoFocusOnShowProp = useBooleanEvent(autoFocusOnShow);

    // The dialog calls this right before it takes its initial focus.
    const shouldAutoFocusOnShow = useEvent((element: HTMLElement | null) => {
      const shouldFocus = autoFocusOnShowProp(element);
      // The gate can still be open in the render that starts a pass, before a
      // request has counted. The gate then closes, and the dialog asks again
      // when that pass ends, so this request doesn't count. Outside a pass, it
      // counts whatever the callback answers, because an app can take the focus
      // in the callback and return `false`.
      // https://github.com/ariakit/ariakit/pull/7762#discussion_r4204210733
      if (!store?.getState().unstable_placing) {
        requestedElementRef.current = popoverElement;
      }
      return shouldFocus;
    });

    // The initial focus counts for one open. A ref takes effect in the same
    // step as the store update, where React 18 can apply state in a later
    // render, after the dialog already asked for the focus again.
    useSafeLayoutEffect(() => {
      return sync(store, ["open"], () => {
        requestedElementRef.current = null;
      });
    }, [store]);

    const { portalRef, domReady } = usePortalRef(portal, props.portalRef);

    const getAnchorRectProp = useEvent(getAnchorRect);
    const updatePositionProp = useEvent(updatePosition);
    const renderWithEffects = useRenderWithEffects();
    const hasCustomUpdatePosition = !!updatePosition;
    const overflowPaddingTop =
      typeof overflowPadding === "number"
        ? overflowPadding
        : (overflowPadding.top ?? 0);
    const overflowPaddingRight =
      typeof overflowPadding === "number"
        ? overflowPadding
        : (overflowPadding.right ?? 0);
    const overflowPaddingBottom =
      typeof overflowPadding === "number"
        ? overflowPadding
        : (overflowPadding.bottom ?? 0);
    const overflowPaddingLeft =
      typeof overflowPadding === "number"
        ? overflowPadding
        : (overflowPadding.left ?? 0);

    // Whether the popover is unmounted (closed and not animating) while its
    // element stays both connected to the DOM and hidden. The alwaysVisible and
    // hidden props can keep the element visible while closed, in which case the
    // positioning effect below must keep running.
    const hiddenWhileUnmounted =
      !mounted && isHidden(mounted, props.hidden, props.alwaysVisible);

    // PopoverArrow reads this from the store, not from a context. A context
    // change that reaches a Suspense boundary before it hydrates makes React
    // replace the HTML from the server with the fallback.
    useSafeLayoutEffect(() => {
      if (mounted) return;
      store?.setState("unstable_visibleWhileUnmounted", !hiddenWhileUnmounted);
    }, [store, mounted, hiddenWhileUnmounted]);

    // An open popover stays where it is while it fits there. It starts from the
    // `placement` state again when one of these values changes and when it
    // opens, also when a context menu closes and opens in the same event, which
    // React doesn't render. A popover that closes with an animation stays.
    const lastPositionRef = useRef<Position | null>(null);
    useSafeLayoutEffect(() => {
      return sync(store, ["open"], (state) => {
        if (!state.open) return;
        lastPositionRef.current = null;
      });
    }, [store, popoverElement, anchorElement, placement, flip]);

    useSafeLayoutEffect(() => {
      // Every pass starts unplaced, not just the one that follows the popup
      // being shown, so a popup that is re-anchored while open stops counting
      // as placed until the new position has been written. Asserted before the
      // guards below, because a pass that can't start hasn't placed anything
      // either. Only while mounted: a popup with nothing to position, such as
      // an `alwaysVisible` menu that is closed, must never be left waiting.
      if (mounted) {
        store?.setState("unstable_placing", true);
      }

      if (!popoverElement?.isConnected) return;

      const positioningPadding = {
        top: overflowPaddingTop,
        right: overflowPaddingRight,
        bottom: overflowPaddingBottom,
        left: overflowPaddingLeft,
      };

      // The overflow padding CSS variable is public API, so it's written even
      // while the popover is hidden.
      popoverElement.style.setProperty(
        "--popover-overflow-padding",
        `${getOverflowPaddingValue(positioningPadding)}px`,
      );

      // The popover element stays connected to the DOM when it's closed but not
      // unmounted. The default updatePosition function bails out while
      // unmounted, so watching the layout would only keep scroll/resize
      // listeners and observers running for a hidden element. Skip all of it
      // and set everything up again once the popover is shown. Custom
      // updatePosition callbacks still run while hidden since they may position
      // the popover in ways that don't depend on the open state.
      if (hiddenWhileUnmounted && !hasCustomUpdatePosition) return;

      const anchor = getAnchorElement(
        popoverElement,
        anchorElement,
        getAnchorRectProp,
      );

      // Each effect run owns this flag. Cleanup marks stale runs so in-flight
      // async positioning work can skip state and style writes.
      let canceled = false;
      // Whether this effect run has written a position, which is what makes the
      // popover somewhere real rather than at its pre-placement origin.
      let placed = false;
      // Whether a position update of this effect run found the anchor visible.
      // Some anchors read as hidden from the start, such as one with `display:
      // contents`, so only a change from visible to hidden closes the popover.
      let anchorWasVisible = false;

      const shouldCancelUpdate = () => {
        if (canceled) return true;
        if (!popoverElement.isConnected) return true;
        return false;
      };

      // Focus can also be in a nested popup that renders in its own portal, or
      // in a persistent element. The dialog marks both as inside.
      const hasFocusInside = () => {
        if (hasFocusWithin(popoverElement)) return true;
        const contentElement = store?.getState().contentElement;
        const isInside = (element: Element) => {
          if (contains(popoverElement, element)) return true;
          if (!contentElement) return false;
          return isElementInside(element, contentElement);
        };
        // With focus inside a same-origin frame, the frame element is the
        // active element of the popover's document, while the element with
        // focus is in the frame's document.
        const documentActiveElement = getActiveElement(popoverElement, {
          frame: false,
        });
        if (documentActiveElement && isInside(documentActiveElement)) {
          return true;
        }
        // A tree sees focus inside a shadow root as focus on its host. So the
        // check starts in the tree of the popover and goes down through each
        // open shadow root that has focus, such as the one of a web component,
        // or of an overlay that a nested popup renders in.
        let activeElement: Element | null =
          getTreeActiveElement(popoverElement);
        while (activeElement) {
          if (isInside(activeElement)) return true;
          activeElement = activeElement.shadowRoot?.activeElement ?? null;
        }
        return false;
      };

      const hideIfAnchorHidden = (anchorHidden = false) => {
        if (!anchorHidden) {
          anchorWasVisible = true;
          return;
        }
        if (!anchorWasVisible) return;
        // An anchor that left the DOM has an empty rect, so it reads as hidden,
        // but nothing clipped it. The popover stays open as before.
        if (anchorElement && !anchorElement.isConnected) return;
        if (!store?.getState().open) return;
        if (hasFocusInside()) return;
        // A controlled open state may ignore the request. Ask again only after
        // the anchor shows and hides again.
        anchorWasVisible = false;
        store.hide();
      };

      const setPosition = (layout: Layout, arrowSize: Size) => {
        const anchorWidth = roundMeasure(layout.anchor.width);
        const { anchorBorder } = layout;
        const anchorBorderWidth = Math.max(
          anchorBorder.left,
          anchorBorder.right,
        );
        const content = store?.getState().contentElement;
        const positionShift =
          shift === "content" ? getContentShift(content, anchorBorder) : shift;
        // When the content is what lines up, it also gets the width.
        const extraWidth =
          typeof positionShift === "number"
            ? 0
            : -positionShift.left - positionShift.right;
        const popoverWidth = sameWidth ? anchorWidth + extraWidth : undefined;
        // A `max-height` of `calc(var(--popover-available-height) - 16px)` also
        // limits the popover when it's smaller than the available size. So the
        // popover is measured again when the window gets another size. The size
        // of `layout.clip` would also change while the page scrolls.
        const { visualViewport } = getWindow(popoverElement);
        const sizeKey = [
          anchorWidth,
          anchorBorderWidth,
          popoverWidth,
          visualViewport?.width,
          visualViewport?.height,
        ].join(" ");
        let popoverSize = layout.popover;
        // Without an arrow, the arrow offset only places the transform origin,
        // so this geometry must not move the popover.
        const noArrow: ArrowGeometry = {
          width: 0,
          height: 0,
          container: () => popoverSize,
          padding: () => ({}),
        };

        const next = getPosition({
          ...layout,
          placement,
          fallbacks: getFallbackPlacements(placement, flip),
          lastPosition: lastPositionRef.current,
          sizeKey,
          gutter: (gutter ?? 0) + arrowSize.height / 2,
          shift: positionShift,
          slide,
          overlap,
          arrow: arrowElement
            ? getArrowGeometry({
                arrowElement,
                popover: popoverElement,
                arrowPadding,
                cornerElement: content,
              })
            : noArrow,
          // The last call has the final values.
          resize: (available, nextPlacement, arrowOffset) => {
            // Set with the sizes, because the popover is measured next, and
            // each change of an inherited property restyles all of its content.
            setStyle(
              popoverElement,
              "--popover-transform-origin",
              getTransformOrigin({
                arrowSize,
                placement: nextPlacement,
                arrowOffset,
              }),
            );
            const resized = setSizeStyles({
              popover: popoverElement,
              anchorWidth,
              anchorBorderWidth,
              available,
              popoverWidth,
              fitViewport,
            });
            if (resized) {
              popoverSize = getSize(popoverElement);
            }
            return popoverSize;
          },
        });
        lastPositionRef.current = next;
        store?.setState("currentPlacement", next.placement);

        const x = roundByDPR(next.x);
        const y = roundByDPR(next.y);
        popoverElement.style.transform = `translate3d(${x}px,${y}px,0)`;
        placed = true;

        if (!arrowElement) return;
        const { x: arrowX, y: arrowY } = next.arrowOffset;
        Object.assign(arrowElement.style, {
          left: arrowX != null ? `${arrowX}px` : "",
          top: arrowY != null ? `${arrowY}px` : "",
          // Clear a previous static side. In RTL, a stale `right` can override
          // the new `left` and detach the arrow.
          right: "",
          bottom: "",
          [getBasePlacement(next.placement)]: "100%",
        });
      };

      const updatePosition = () => {
        if (shouldCancelUpdate()) return;
        if (!mounted) return;
        // The transform moves the popover from the start of its containing
        // block.
        setStyle(popoverElement, "top", "0px");
        setStyle(popoverElement, "left", "0px");
        const layout = readLayout({
          anchor,
          popover: popoverElement,
          padding: positioningPadding,
        });
        const arrowSize = {
          width: arrowElement?.clientWidth ?? 0,
          height: arrowElement?.clientHeight ?? 0,
        };
        // Read this before the styles change, so the browser computes the
        // layout once.
        const anchorHidden =
          hideWhenAnchorHidden && isAnchorHidden(anchor, popoverElement);
        setPosition(layout, arrowSize);
        if (hideWhenAnchorHidden) {
          hideIfAnchorHidden(anchorHidden);
        }
      };

      // Items don't scroll into view and the popover doesn't take the initial
      // focus while `unstable_placing` is true.
      const releaseWaiters = async () => {
        if (!store?.getState().unstable_placing) return;
        // An app can send the event that led here in an effect, where React
        // can't render at once.
        await Promise.resolve();
        if (shouldCancelUpdate()) return;
        // A custom callback can finish at once, before a virtualized list
        // measures its items in an effect. A waiter would then scroll to where
        // an item was before the measurement.
        await renderWithEffects();
        if (shouldCancelUpdate()) return;
        store.setState("unstable_placing", false);
      };

      const updateCustomPosition = async () => {
        if (shouldCancelUpdate()) return;

        try {
          await updatePositionProp({
            // The callback may change styles right after this call, without
            // `await`, so read the layout later.
            updatePosition: () => Promise.resolve().then(updatePosition),
          });
        } catch (error) {
          // A failed positioning pass releases waiters if it wrote a position;
          // otherwise there is nowhere safe to focus or scroll.
          // https://github.com/ariakit/ariakit/pull/7032#discussion_r3703343800
          if (placed) {
            void releaseWaiters();
          }
          throw error;
        }

        // Keep readiness with the outer pass: a custom callback may call the
        // default positioner and then continue changing the result.
        await releaseWaiters();
      };

      const update = () => {
        if (hasCustomUpdatePosition) {
          void updateCustomPosition();
          return;
        }
        updatePosition();
        void releaseWaiters();
      };

      let stopWatching: (() => void) | undefined;

      const start = () => {
        if (canceled) return;
        stopWatching = watchLayout({
          anchor,
          popover: popoverElement,
          onChange: update,
        });
        update();
      };

      if (hasCustomUpdatePosition) {
        start();
      } else {
        // Let the other effects of this commit write to the DOM first, so that
        // the browser computes the layout once for all of them.
        queueMicrotask(start);
      }

      return () => {
        canceled = true;
        stopWatching?.();
      };
    }, [
      store,
      rendered,
      popoverElement,
      arrowElement,
      anchorElement,
      placement,
      mounted,
      hiddenWhileUnmounted,
      domReady,
      fixed,
      flip,
      shift,
      slide,
      overlap,
      sameWidth,
      fitViewport,
      gutter,
      arrowPadding,
      overflowPaddingTop,
      overflowPaddingRight,
      overflowPaddingBottom,
      overflowPaddingLeft,
      getAnchorRectProp,
      hasCustomUpdatePosition,
      updatePositionProp,
      renderWithEffects,
      hideWhenAnchorHidden,
    ]);

    // The popover often flips right after it opens. Update the attribute here,
    // because another render of the popover would make a long list open slower.
    // This also runs when the `placement` changes, because React then writes
    // that value.
    useSafeLayoutEffect(() => {
      if (!contentElement) return;
      return sync(store, ["currentPlacement"], (state) => {
        contentElement.setAttribute("data-placement", state.currentPlacement);
      });
    }, [store, contentElement, placement]);

    // Makes sure the wrapper element has the same z-index as the popover
    // element so users only need to set the z-index once.
    useSafeLayoutEffect(() => {
      if (!mounted) return;
      if (!domReady) return;
      if (!popoverElement?.isConnected) return;
      if (!contentElement?.isConnected) return;
      const applyZIndex = () => {
        popoverElement.style.zIndex = getComputedStyle(contentElement).zIndex;
      };
      applyZIndex();
      // It's possible that the zIndex value changes after the popover is
      // mounted, so we need to keep checking.
      let raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(applyZIndex);
      });
      return () => cancelAnimationFrame(raf);
    }, [mounted, domReady, popoverElement, contentElement]);

    // Subscribe to `mounted` so the show transition publishes `placing` before
    // descendant layout effects observe it; the positioning effect is too late
    // because layout effects run child-first. Only a mounted Popover asserts
    // this, so popups with nothing to position never wait. Count writers per
    // store and defer the final reset by a microtask so StrictMode replay,
    // keyed replacement, and store swaps cannot briefly clear or strand
    // ancestor-owned state.
    // https://github.com/ariakit/ariakit/pull/7009#discussion_r3699800772
    useSafeLayoutEffect(() => {
      if (!store) return;
      const currentStore = store;
      placingWriters.set(
        currentStore,
        (placingWriters.get(currentStore) ?? 0) + 1,
      );
      const desync = sync(currentStore, ["mounted"], (state) => {
        currentStore.setState("unstable_placing", state.mounted);
      });
      return () => {
        desync();
        placingWriters.set(
          currentStore,
          (placingWriters.get(currentStore) ?? 1) - 1,
        );
        queueMicrotask(() => {
          if (placingWriters.get(currentStore)) return;
          currentStore.setState("unstable_placing", false);
        });
      };
    }, [store]);

    const position = fixed ? "fixed" : "absolute";

    // Wrap our element in a div that will be used to position the popover. This
    // way the user doesn't need to override the popover's position to create
    // animations.
    props = useWrapElement(
      props,
      (element) => (
        <div
          {...wrapperProps}
          style={{
            // Without these styles, the first measured width would depend on
            // where the element renders.
            position,
            top: 0,
            left: 0,
            width: "max-content",
            ...wrapperProps?.style,
          }}
          ref={store?.setPopoverElement}
        >
          {element}
        </div>
      ),
      [store, position, wrapperProps],
    );

    props = useWrapElement(
      props,
      (element) => (
        <PopoverScopedContextProvider value={store}>
          {element}
        </PopoverScopedContextProvider>
      ),
      [store],
    );

    props = {
      // data-placing is not part of the public API. It mirrors the store state
      // of the same name so the two can't disagree.
      "data-placing": placing || undefined,
      ...props,
      // Ariakit owns this attribute, so it comes after the props of the app.
      // The layout effect above updates it when the popover flips.
      "data-placement": placement,
      style: {
        position: "relative",
        ...props.style,
      },
    };

    props = useDialog({
      store,
      modal,
      portal,
      preserveTabOrder,
      preserveTabOrderAnchor: disclosureElement || anchorElement,
      autoFocusOnShow: positioned && !!autoFocusOnShow && shouldAutoFocusOnShow,
      unstable_getContextElement: getContextElement,
      ...props,
      portalRef,
      // The dialog element renders in the wrapper element, and React creates a
      // new wrapper when the popover moves out of a portal. The popups that
      // opened after this one find the popover through that wrapper.
      // https://github.com/ariakit/ariakit/issues/7751
      unstable_wrapperElement: popoverElement,
    });

    return props;
  },
);

/**
 * Renders a popover element that's automatically positioned relative to an
 * anchor element.
 * @see https://ariakit.com/components/popover
 * @example
 * ```jsx {3}
 * <PopoverProvider>
 *   <PopoverDisclosure>Disclosure</PopoverDisclosure>
 *   <Popover>Popover</Popover>
 * </PopoverProvider>
 * ```
 */
export const Popover = createDialogComponent(
  forwardRef(function Popover(props: PopoverProps) {
    const htmlProps = usePopover(props);
    return createElement(TagName, htmlProps);
  }),
  usePopoverProviderContext,
);

export interface PopoverOptions<
  T extends ElementType = TagName,
> extends DialogOptions<T> {
  /**
   * Object returned by the
   * [`usePopoverStore`](https://ariakit.com/reference/use-popover-store) hook.
   * If not provided, the closest
   * [`PopoverProvider`](https://ariakit.com/reference/popover-provider)
   * component's context will be used.
   */
  store?: PopoverStore;
  /**
   * Props that will be passed to the popover wrapper element. This element will
   * be used to position the popover.
   *
   * Live examples:
   * - [Navigation Menubar](https://ariakit.com/examples/menubar-navigation)
   * - [Sliding Menu](https://ariakit.com/examples/menu-slide)
   */
  wrapperProps?: HTMLAttributes<HTMLDivElement>;
  /**
   * Whether the popover has `position: fixed` or not.
   * @default false
   */
  fixed?: boolean;
  /**
   * @default false
   */
  modal?: DialogOptions<T>["modal"];
  /**
   * @default false
   */
  portal?: DialogOptions<T>["portal"];
  /** @default true */
  preserveTabOrder?: DialogOptions<T>["preserveTabOrder"];
  /**
   * The distance, in pixels, between the popover and the anchor element.
   *
   * Live examples:
   * - [Combobox filtering](https://ariakit.com/examples/combobox-filtering)
   * - [Form with Select](https://ariakit.com/examples/form-select)
   * - [Hovercard with keyboard support](https://ariakit.com/examples/hovercard-disclosure)
   * - [MenuItemRadio](https://ariakit.com/examples/menu-item-radio)
   * - [Submenu](https://ariakit.com/examples/menu-nested)
   * - [Toolbar with Select](https://ariakit.com/examples/toolbar-select)
   * @default 0
   */
  gutter?: number;
  /**
   * The skidding, in pixels, of the popover along the anchor element. Can be
   * set to negative values to make the popover shift to the opposite side.
   *
   * Set it to `"content"` to line up the content of the popover with what's
   * inside the border of the anchor element. The popover then reaches past the
   * anchor by its own padding and border, so the first item of a submenu is
   * right next to the item that opens it, for example. With
   * [`sameWidth`](https://ariakit.com/reference/popover#samewidth), the content
   * gets the width inside the border of the anchor. A popover without an
   * aligned edge, such as with `placement="bottom"`, stays centered.
   *
   * Live examples:
   * - [Combobox with Tabs](https://ariakit.com/examples/combobox-tabs)
   * - [Navigation Menubar](https://ariakit.com/examples/menubar-navigation)
   * - [Submenu](https://ariakit.com/examples/menu-nested)
   * - [Menubar](https://ariakit.com/components/menubar)
   * - [Select with Combobox and
   *   Tabs](https://ariakit.com/examples/select-combobox-tab)
   * @default 0
   */
  shift?: number | "content";
  /**
   * Controls the behavior of the popover when it overflows the viewport:
   * - If a `boolean`, specifies whether the popover should flip to the opposite
   *   side when it overflows.
   * - If a `string`, indicates the preferred fallback placements when it
   *   overflows. The placements must be spaced-delimited, e.g. "top left".
   *
   * Live examples:
   * - [Sliding Menu](https://ariakit.com/examples/menu-slide)
   * - [Menubar](https://ariakit.com/components/menubar)
   * @default true
   */
  flip?: boolean | string;
  /**
   * Whether the popover should slide when it overflows.
   * @default true
   */
  slide?: boolean;
  /**
   * Whether the popover can overlap the anchor element when it overflows.
   *
   * Live examples:
   * - [Menubar](https://ariakit.com/components/menubar)
   * - [Submenu with
   *   Combobox](https://ariakit.com/examples/menu-nested-combobox)
   * @default false
   */
  overlap?: boolean;
  /**
   * Whether the popover should have the same width as the anchor element. This
   * will be exposed to CSS as
   * [`--popover-anchor-width`](https://ariakit.com/guide/styling#--popover-anchor-width).
   * @default false
   */
  sameWidth?: boolean;
  /**
   * Whether the popover should fit the viewport. If this is set to true, the
   * popover wrapper will have `maxWidth` and `maxHeight` set to the viewport
   * size. This will be exposed to CSS as
   * [`--popover-available-width`](https://ariakit.com/guide/styling#--popover-available-width)
   * and
   * [`--popover-available-height`](https://ariakit.com/guide/styling#--popover-available-height).
   *
   * Live examples:
   * - [Textarea with inline
   *   Combobox](https://ariakit.com/examples/combobox-textarea)
   * - [Menubar](https://ariakit.com/components/menubar)
   * @default false
   */
  fitViewport?: boolean;
  /**
   * The minimum padding, in pixels, between the arrow and the popover corner.
   *
   * By default, the padding matches the popover's corner radius on the side
   * where the arrow renders, so the arrow stays on the straight part of that
   * side. The default is never less than 4 pixels.
   */
  arrowPadding?: number;
  /**
   * The minimum padding, in pixels, between the popover and the viewport edge.
   * Pass a number to use the same padding on every side, or an object to define
   * each side separately. This will be exposed to CSS as
   * [`--popover-overflow-padding`](https://ariakit.com/guide/styling#--popover-overflow-padding).
   * When passing an object, the CSS variable is the maximum of the horizontal
   * `left` and `right` values, with omitted sides treated as `0`.
   *
   * Live examples:
   * - [Sliding Menu](https://ariakit.com/examples/menu-slide)
   * @default 8
   */
  overflowPadding?: OverflowPadding;
  /**
   * Function that returns the anchor element's DOMRect. If this is explicitly
   * passed, it will override the anchor `getBoundingClientRect` method.
   *
   * By default, the popover ignores a CSS scale that makes the anchor itself
   * smaller, so it stays in place when a button shrinks while it's pressed. To
   * follow that scale, return the result of `getBoundingClientRect`.
   *
   * Live examples:
   *  - [Textarea with inline combobox](https://ariakit.com/examples/combobox-textarea)
   *  - [Standalone Popover](https://ariakit.com/examples/popover-standalone)
   *  - [Context menu](https://ariakit.com/examples/menu-context-menu)
   *  - [Selection Popover](https://ariakit.com/examples/popover-selection)
   */
  getAnchorRect?: (anchor: HTMLElement | null) => AnchorRect | null;
  /**
   * A callback that will be called when the popover needs to calculate its
   * position. This will override the internal `updatePosition` function. The
   * original `updatePosition` function will be passed as an argument, so it can
   * be called inside the callback to apply the default behavior.
   *
   * Live examples:
   *  - [Responsive Popover](https://ariakit.com/examples/popover-responsive)
   */
  updatePosition?: (props: {
    updatePosition: () => Promise<void>;
  }) => void | Promise<void>;
  /**
   * Whether the popover hides when its anchor goes from visible to fully hidden
   * while the popover is open. The anchor is hidden when the scroll containers
   * and other elements that clip it hide all of it, on either axis. A page
   * scroll that moves the anchor out of the browser window doesn't count. When
   * [`getAnchorRect`](https://ariakit.com/reference/popover#getanchorrect)
   * returns a rect, that rect is the anchor.
   *
   * The popover stays open while focus is inside it or in a popup nested in it,
   * and an anchor that's hidden when the popover opens doesn't close it. The
   * default `updatePosition` function runs this check, so a custom
   * [`updatePosition`](https://ariakit.com/reference/popover#updateposition)
   * callback that doesn't call it skips the check.
   * @default false
   */
  hideWhenAnchorHidden?: boolean;
}

export type PopoverProps<T extends ElementType = TagName> = Props<
  T,
  PopoverOptions<T>
>;

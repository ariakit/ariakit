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
import {
  arrow,
  autoUpdate,
  computePosition,
  flip,
  hide,
  limitShift,
  offset,
  shift,
  size,
} from "@floating-ui/dom";
import type { Middleware } from "@floating-ui/dom";
import type { ElementType, HTMLAttributes } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { DialogOptions } from "../dialog/dialog.tsx";
import { createDialogComponent, useDialog } from "../dialog/dialog.tsx";
import { isElementInside } from "../dialog/utils/tree-cleanup.ts";
import { isHidden } from "../disclosure/disclosure-content.tsx";
import { getTreeActiveElement } from "../focusable/__utils.ts";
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

function createDOMRect(x = 0, y = 0, width = 0, height = 0) {
  if (typeof DOMRect === "function") {
    return new DOMRect(x, y, width, height);
  }
  // JSDOM doesn't support DOMRect constructor.
  const rect = {
    x,
    y,
    width,
    height,
    top: y,
    right: x + width,
    bottom: y + height,
    left: x,
  };
  return { ...rect, toJSON: () => rect };
}

function getDOMRect(anchorRect?: AnchorRect | null) {
  if (!anchorRect) return createDOMRect();
  const { x, y, width, height } = anchorRect;
  return createDOMRect(x, y, width, height);
}

function getAnchorElement(
  anchorElement: HTMLElement | null,
  getAnchorRect?: (anchor: HTMLElement | null) => AnchorRect | null,
) {
  // https://floating-ui.com/docs/virtual-elements
  const contextElement = anchorElement || undefined;
  return {
    contextElement,
    getBoundingClientRect: () => {
      const anchor = anchorElement;
      const anchorRect = getAnchorRect?.(anchor);
      if (anchorRect || !anchor) {
        return getDOMRect(anchorRect);
      }
      return anchor.getBoundingClientRect();
    },
  };
}

function isValidPlacement(flip: string): flip is Placement {
  return /^(?:top|bottom|left|right)(?:-(?:start|end))?$/.test(flip);
}

// https://floating-ui.com/docs/misc#subpixel-and-accelerated-positioning
function roundByDPR(value: number) {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(value * dpr) / dpr;
}

function getOverflowPaddingValue(padding: OverflowPadding) {
  if (typeof padding === "number") return padding;
  return Math.max(padding.left ?? 0, padding.right ?? 0);
}

function getOffsetMiddleware(
  arrowElement: HTMLElement | null,
  props: Pick<PopoverOptions, "gutter" | "shift">,
) {
  // https://floating-ui.com/docs/offset
  return offset(({ placement }: { placement: Placement }) => {
    const arrowOffset = (arrowElement?.clientHeight || 0) / 2;
    const finalGutter =
      typeof props.gutter === "number"
        ? props.gutter + arrowOffset
        : (props.gutter ?? arrowOffset);
    // If there's no placement alignment (*-start or *-end), we'll fallback to
    // the crossAxis offset as it also works for center-aligned placements.
    const hasAlignment = !!placement.split("-")[1];
    return {
      crossAxis: !hasAlignment ? props.shift : undefined,
      mainAxis: finalGutter,
      alignmentAxis: props.shift,
    };
  });
}

function getFlipMiddleware(
  props: Pick<PopoverOptions, "flip" | "overflowPadding">,
) {
  if (props.flip === false) return;
  const fallbackPlacements =
    typeof props.flip === "string" ? props.flip.split(" ") : undefined;

  invariant(
    !fallbackPlacements || fallbackPlacements.every(isValidPlacement),
    process.env.NODE_ENV !== "production" &&
      "`flip` expects a spaced-delimited list of placements",
  );

  // https://floating-ui.com/docs/flip
  return flip({
    padding: props.overflowPadding,
    fallbackPlacements,
  });
}

function getShiftMiddleware(
  props: Pick<
    PopoverOptions,
    "slide" | "shift" | "overlap" | "overflowPadding"
  >,
) {
  if (!props.slide && !props.overlap) return;
  // https://floating-ui.com/docs/shift
  return shift({
    mainAxis: props.slide,
    crossAxis: props.overlap,
    padding: props.overflowPadding,
    limiter: limitShift(),
  });
}

interface GetTransformOriginParams {
  arrowElement: HTMLElement | null;
  placement: Placement;
  x?: number;
  y?: number;
}

function getTransformOrigin({
  arrowElement,
  placement,
  x,
  y,
}: GetTransformOriginParams) {
  const centerX = (arrowElement?.clientWidth || 0) / 2;
  const centerY = (arrowElement?.clientHeight || 0) / 2;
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

function getSizeMiddleware(
  props: Pick<PopoverOptions, "sameWidth" | "fitViewport" | "overflowPadding">,
  arrowElement: HTMLElement | null,
  shouldCancel?: () => boolean,
) {
  // https://floating-ui.com/docs/size
  return size({
    padding: props.overflowPadding,
    apply({
      elements,
      availableWidth,
      availableHeight,
      rects,
      placement,
      middlewareData,
    }) {
      // The size middleware runs during computePosition, before the awaited
      // call resolves. Ignore stale runs before mutating sizing styles.
      if (shouldCancel?.()) return;

      const wrapper = elements.floating;
      const referenceWidth = Math.round(rects.reference.width);

      availableWidth = Math.floor(availableWidth);
      availableHeight = Math.floor(availableHeight);

      // Set with the sizes, because Floating UI measures the popover next, and
      // each change of an inherited property restyles all of its content. Any
      // later placement change runs this function again, so the value is final.
      if (middlewareData.arrow) {
        wrapper.style.setProperty(
          "--popover-transform-origin",
          getTransformOrigin({
            arrowElement,
            placement,
            x: middlewareData.arrow.x,
            y: middlewareData.arrow.y,
          }),
        );
      }

      wrapper.style.setProperty(
        "--popover-anchor-width",
        `${referenceWidth}px`,
      );
      wrapper.style.setProperty(
        "--popover-available-width",
        `${availableWidth}px`,
      );
      wrapper.style.setProperty(
        "--popover-available-height",
        `${availableHeight}px`,
      );

      if (props.sameWidth) {
        wrapper.style.width = `${referenceWidth}px`;
      }

      if (props.fitViewport) {
        wrapper.style.maxWidth = `${availableWidth}px`;
        wrapper.style.maxHeight = `${availableHeight}px`;
      }
    },
  });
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

/**
 * Finds where the anchor's center is on the popover, for the transform origin.
 * The arrow middleware also finds it, but it moves an aligned popover so that
 * the arrow reaches a small anchor, which is wrong without an arrow.
 */
function getOriginMiddleware(): Middleware {
  return {
    // The transform origin reads this data in the same place with an arrow.
    name: "arrow",
    fn({ x, y, rects, placement }) {
      const side = getBasePlacement(placement);
      const vertical = side === "top" || side === "bottom";
      const axis = vertical ? "x" : "y";
      const length = vertical ? "width" : "height";
      const { reference, floating } = rects;
      const center = reference[axis] + reference[length] / 2 - { x, y }[axis];
      const offset = Math.max(0, Math.min(center, floating[length]));
      return { data: { [axis]: offset } };
    },
  };
}

function getArrowMiddleware(
  arrowElement: HTMLElement,
  props: Pick<PopoverOptions, "arrowPadding">,
  // The element whose rounded corners the arrow must stay off.
  cornerElement?: HTMLElement | null,
) {
  // https://floating-ui.com/docs/arrow
  if (props.arrowPadding != null || !cornerElement) {
    return arrow({
      element: arrowElement,
      padding: props.arrowPadding ?? minArrowPadding,
    });
  }
  // The corners depend on the final placement, which is only known once the
  // middleware runs, after flip.
  return arrow(({ placement }) => ({
    element: arrowElement,
    padding: getCornerArrowPadding(cornerElement, placement),
  }));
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
      // unmounted, so autoUpdate would only keep ancestor scroll/resize
      // listeners and observers running for a hidden element. Skip all of it
      // and set everything up again once the popover is shown. Custom
      // updatePosition callbacks still run while hidden since they may position
      // the popover in ways that don't depend on the open state.
      if (hiddenWhileUnmounted && !hasCustomUpdatePosition) return;

      const anchor = getAnchorElement(anchorElement, getAnchorRectProp);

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

      const updatePosition = async () => {
        if (shouldCancelUpdate()) return;
        if (!mounted) return;

        const middleware = [
          getOffsetMiddleware(arrowElement, { gutter, shift }),
          getFlipMiddleware({
            flip,
            overflowPadding: positioningPadding,
          }),
          getShiftMiddleware({
            slide,
            shift,
            overlap,
            overflowPadding: positioningPadding,
          }),
          arrowElement
            ? getArrowMiddleware(
                arrowElement,
                { arrowPadding },
                store?.getState().contentElement,
              )
            : getOriginMiddleware(),
          getSizeMiddleware(
            {
              sameWidth,
              fitViewport,
              overflowPadding: positioningPadding,
            },
            arrowElement,
            shouldCancelUpdate,
          ),
          // https://floating-ui.com/docs/hide
          // The document root boundary leaves out the browser window, so only
          // scroll containers and other clipping elements hide the anchor.
          hideWhenAnchorHidden &&
            hide({ strategy: "referenceHidden", rootBoundary: "document" }),
        ];

        // https://floating-ui.com/docs/computePosition
        const pos = await computePosition(anchor, popoverElement, {
          placement,
          strategy: fixed ? "fixed" : "absolute",
          middleware,
        });

        // autoUpdate cleanup doesn't abort an in-flight computePosition call.
        // Check again before writing state or styles from an obsolete run.
        if (shouldCancelUpdate()) return;

        store?.setState("currentPlacement", pos.placement);

        const x = roundByDPR(pos.x);
        const y = roundByDPR(pos.y);

        // https://floating-ui.com/docs/misc#subpixel-and-accelerated-positioning
        Object.assign(popoverElement.style, {
          top: "0",
          left: "0",
          transform: `translate3d(${x}px,${y}px,0)`,
        });

        placed = true;

        // https://floating-ui.com/docs/arrow#usage
        if (arrowElement && pos.middlewareData.arrow) {
          const { x: arrowX, y: arrowY } = pos.middlewareData.arrow;

          const side = getBasePlacement(pos.placement);

          Object.assign(arrowElement.style, {
            left: arrowX != null ? `${arrowX}px` : "",
            top: arrowY != null ? `${arrowY}px` : "",
            // Clear a previous static side. In RTL, a stale `right` can
            // override the new `left` and detach the arrow.
            right: "",
            bottom: "",
            [side]: "100%",
          });
        }

        if (hideWhenAnchorHidden) {
          hideIfAnchorHidden(pos.middlewareData.hide?.referenceHidden);
        }
      };

      // Items don't scroll into view and the popover doesn't take the initial
      // focus while `unstable_placing` is true.
      const releaseWaiters = async () => {
        if (shouldCancelUpdate()) return;
        if (!store?.getState().unstable_placing) return;
        // A custom callback can finish at once, before a virtualized list
        // measures its items in an effect. A waiter would then scroll to where
        // an item was before the measurement.
        await renderWithEffects();
        if (shouldCancelUpdate()) return;
        store.setState("unstable_placing", false);
      };

      const update = async () => {
        if (shouldCancelUpdate()) return;

        try {
          if (hasCustomUpdatePosition) {
            await updatePositionProp({ updatePosition });
          } else {
            await updatePosition();
          }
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

      // https://floating-ui.com/docs/autoUpdate
      const cancelAutoUpdate = autoUpdate(anchor, popoverElement, update, {
        // JSDOM doesn't support ResizeObserver
        elementResize: typeof ResizeObserver === "function",
      });

      return () => {
        canceled = true;
        cancelAutoUpdate();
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

    // Makes sure the wrapper element that's passed to floating UI has the same
    // z-index as the popover element so users only need to set the z-index
    // once.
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
    // way the user doesn't need to override the popper's position to create
    // animations.
    props = useWrapElement(
      props,
      (element) => (
        <div
          {...wrapperProps}
          style={{
            // https://floating-ui.com/docs/computeposition#initial-layout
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
   * Live examples:
   * - [Combobox with Tabs](https://ariakit.com/examples/combobox-tabs)
   * - [Navigation Menubar](https://ariakit.com/examples/menubar-navigation)
   * - [Submenu](https://ariakit.com/examples/menu-nested)
   * - [Menubar](https://ariakit.com/components/menubar)
   * - [Select with Combobox and
   *   Tabs](https://ariakit.com/examples/select-combobox-tab)
   * @default 0
   */
  shift?: number;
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

import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { HTMLProps, Props, WrapInstance } from "@ariakit/solid-utils";
import { sync } from "@ariakit/store";
import {
  contains,
  getActiveElement,
  getWindow,
  hasFocusWithin,
  invariant,
  isFalsyBooleanCallback,
  shallowEqual,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createMemo,
  createRenderEffect,
  flush,
  merge,
  omit,
  onCleanup,
  untrack,
} from "solid-js";
import type { DialogOptions } from "../dialog/dialog.tsx";
import { createDialogComponent, useDialog } from "../dialog/dialog.tsx";
import { isElementInside } from "../dialog/utils/tree-cleanup.ts";
import { isHidden } from "../disclosure/disclosure-content.tsx";
import type { Layout, PositionAnchor } from "./__position-dom.ts";
import {
  getSize,
  isAnchorHidden,
  readLayout,
  watchLayout,
} from "./__position-dom.ts";
import type { ArrowGeometry, ArrowOffset, Size } from "./__position.ts";
import { getDefaultFallbacks, getPosition } from "./__position.ts";
import type { Placement } from "./__utils.ts";
import { getBasePlacement } from "./__utils.ts";
import {
  PopoverScopedContextProvider,
  usePopoverProviderContext,
} from "./popover-context.tsx";
import type { PopoverStore } from "./popover-store.ts";

const TagName = "div";
type TagName = typeof TagName;

// A keyed replacement or store swap can hand placement off before cleanup.
const placingWriters = new WeakMap<PopoverStore, number>();
const minArrowPadding = 4;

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
  if (!anchorRect) {
    return new DOMRect();
  }

  const { x, y, width, height } = anchorRect;
  return new DOMRect(x, y, width, height);
}

function getAnchorElement(
  anchorElement: HTMLElement | null,
  getAnchorRect?: (anchor: HTMLElement | null) => AnchorRect | null,
): PositionAnchor {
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

/** Rounds to a whole device pixel, so the browser draws sharp text. */
function roundByDPR(value: number) {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(value * dpr) / dpr;
}

function getOverflowPaddingValue(padding: OverflowPadding) {
  if (typeof padding === "number") {
    return padding;
  }
  return Math.max(padding.left ?? 0, padding.right ?? 0);
}

function getFallbackPlacements(
  placement: Placement,
  flip: PopoverOptions["flip"],
) {
  if (flip === false) return [];
  if (typeof flip !== "string") {
    return getDefaultFallbacks(placement);
  }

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
  available: Size;
  sameWidth: boolean;
  fitViewport: boolean;
}

/** Sets the styles that can resize the popover. Returns whether any changed. */
function setSizeStyles({
  popover,
  anchorWidth,
  available,
  sameWidth,
  fitViewport,
}: SetSizeStylesParams) {
  // The coordinates have tiny errors, so 99.9999 pixels are 100 pixels.
  const width = `${Math.floor(available.width + 0.001)}px`;
  const height = `${Math.floor(available.height + 0.001)}px`;
  const changes = [
    setStyle(popover, "--popover-anchor-width", `${anchorWidth}px`),
    setStyle(popover, "--popover-available-width", width),
    setStyle(popover, "--popover-available-height", height),
    sameWidth && setStyle(popover, "width", `${anchorWidth}px`),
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

  if (value.endsWith("%")) {
    return (length * reference) / 100;
  }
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
 * Returns props for a dialog positioned relative to its popover anchor.
 */
export function usePopover<T extends ValidComponent = TagName>(
  props?: PopoverProps<T>,
): Props<T>;
export function usePopover(props: PopoverProps = {}) {
  const context = usePopoverProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Popover must receive a `store` prop or be wrapped in a PopoverProvider component.",
    );

    return store;
  });

  const modal = () => props.modal ?? false;
  const portal = () => props.portal ?? modal();
  const preserveTabOrder = () => props.preserveTabOrder ?? true;
  const arrowElement = useStoreState(store, "arrowElement");
  const anchorElement = useStoreState(store, "anchorElement");
  const disclosureElement = useStoreState(
    () => (preserveTabOrder() && portal() && !modal() ? store() : undefined),
    "disclosureElement",
  );
  const popoverElement = useStoreState(store, "popoverElement");
  const placing = useStoreState(store, "unstable_placing");
  const contentElement = useStoreState(store, "contentElement");
  const placement = useStoreState(store, "placement");
  const mounted = useStoreState(store, "mounted");
  const rendered = useStoreState(store, "rendered");

  // The initial focus waits for the first positioning pass. Once Dialog has
  // asked for focus, a later re-anchor must not cause another request.
  let requestedElement: HTMLElement | null = null;

  const shouldAutoFocusOnShow = (element: HTMLElement | null) => {
    const state = untrack(store).getState();
    if (state.unstable_placing) return false;
    if (!state.popoverElement) return false;

    requestedElement = state.popoverElement;

    return untrack(
      () => !isFalsyBooleanCallback(props.autoFocusOnShow, element),
    );
  };

  const autoFocusOnShow = createMemo(() => {
    const wrapper = popoverElement();
    if (!wrapper) return false;
    if (props.autoFocusOnShow === false) return false;
    if (placing() && requestedElement !== wrapper) return false;
    return shouldAutoFocusOnShow;
  });

  // Publish placing synchronously on show, before descendants can scroll.
  createRenderEffect(store, (store) => {
    placingWriters.set(store, (placingWriters.get(store) ?? 0) + 1);
    const resetFocus = sync(store, ["open"], () => {
      requestedElement = null;
    });
    const watchMounted = sync(store, ["mounted"], (state) => {
      store.setState("unstable_placing", state.mounted);
    });

    return () => {
      resetFocus();
      watchMounted();
      placingWriters.set(store, (placingWriters.get(store) ?? 1) - 1);

      queueMicrotask(() => {
        if (!placingWriters.get(store)) {
          store.setState("unstable_placing", false);
        }
      });
    };
  });

  const hiddenWhileUnmounted = () =>
    !mounted() && isHidden(false, props.hidden, props.alwaysVisible);

  createRenderEffect(
    () => ({
      store: store(),
      mounted: mounted(),
      hidden: hiddenWhileUnmounted(),
    }),
    ({ store, mounted, hidden }) => {
      if (!mounted) {
        store.setState("unstable_visibleWhileUnmounted", !hidden);
      }
    },
  );

  // Restore the wrapper's own constraints when sizing options are disabled.
  createRenderEffect(
    () => props.sameWidth && popoverElement(),
    (wrapper) => {
      if (!wrapper) return;
      const { width } = wrapper.style;

      return () => {
        wrapper.style.width = width;
      };
    },
  );

  createRenderEffect(
    () => props.fitViewport && popoverElement(),
    (wrapper) => {
      if (!wrapper) return;
      const { maxWidth, maxHeight } = wrapper.style;

      return () => {
        wrapper.style.maxWidth = maxWidth;
        wrapper.style.maxHeight = maxHeight;
      };
    },
  );

  // Match the four independent positioning inputs, even if callers reconstruct
  // a padding object whenever unrelated state changes.
  const padding = createMemo(
    () => {
      const value = props.overflowPadding ?? 8;
      const side = (key: keyof OverflowPaddingObject) =>
        typeof value === "number" ? value : (value[key] ?? 0);

      return {
        top: side("top"),
        right: side("right"),
        bottom: side("bottom"),
        left: side("left"),
      };
    },
    { equals: shallowEqual },
  );

  // Only the real wrapper is registered. A portal placeholder never starts
  // layout watchers or releases focus while the content is still moving.
  createEffect(
    () => ({
      store: store(),
      rendered: rendered(),
      popoverElement: popoverElement(),
      arrowElement: arrowElement(),
      anchorElement: anchorElement(),
      placement: placement(),
      mounted: mounted(),
      hiddenWhileUnmounted: hiddenWhileUnmounted(),
      fixed: props.fixed,
      flip: props.flip,
      shift: props.shift ?? 0,
      slide: props.slide ?? true,
      overlap: props.overlap ?? false,
      sameWidth: props.sameWidth ?? false,
      fitViewport: props.fitViewport ?? false,
      gutter: props.gutter,
      arrowPadding: props.arrowPadding,
      positioningPadding: padding(),
      getAnchorRectProp: props.getAnchorRect,
      updatePositionProp: props.updatePosition,
      hideWhenAnchorHidden: props.hideWhenAnchorHidden ?? false,
    }),
    ({
      store,
      popoverElement,
      arrowElement,
      anchorElement,
      placement,
      mounted,
      hiddenWhileUnmounted,
      flip,
      shift,
      slide,
      overlap,
      sameWidth,
      fitViewport,
      gutter,
      arrowPadding,
      positioningPadding,
      getAnchorRectProp,
      updatePositionProp,
      hideWhenAnchorHidden,
    }) => {
      if (mounted) {
        store.setState("unstable_placing", true);
      }
      if (!popoverElement?.isConnected) return;

      const hasCustomUpdatePosition = !!updatePositionProp;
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
        const contentElement = store.getState().contentElement;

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
        const root = popoverElement.getRootNode();
        let activeElement: Element | null =
          ("host" in root && (root as ShadowRoot).activeElement) ||
          getActiveElement(popoverElement);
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
        if (!store.getState().open) return;
        if (hasFocusInside()) return;

        // A controlled open state may ignore the request. Ask again only after
        // the anchor shows and hides again.
        anchorWasVisible = false;
        store.hide();
      };

      const setPosition = (layout: Layout, arrowSize: Size) => {
        const anchorWidth = Math.round(layout.anchor.width);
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
          gutter: (gutter ?? 0) + arrowSize.height / 2,
          shift,
          slide,
          overlap,
          arrow: arrowElement
            ? getArrowGeometry({
                arrowElement,
                popover: popoverElement,
                arrowPadding,
                cornerElement: store.getState().contentElement,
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
              available,
              sameWidth,
              fitViewport,
            });

            if (resized) {
              popoverSize = getSize(popoverElement);
            }
            return popoverSize;
          },
        });

        store.setState("currentPlacement", next.placement);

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
        if (!store.getState().unstable_placing) return;
        // A custom positioner can finish before descendants measure items. Let
        // Solid finish their effects before allowing focus or scrolling.
        await Promise.resolve();
        if (shouldCancelUpdate()) return;

        flush();
        if (shouldCancelUpdate()) return;
        store.setState("unstable_placing", false);
      };

      const updateCustomPosition = async () => {
        if (shouldCancelUpdate()) return;

        try {
          await updatePositionProp?.({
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
        untrack(start);
      } else {
        // Let the other effects of this commit write to the DOM first, so that
        // the browser computes the layout once for all of them.
        queueMicrotask(start);
      }

      return () => {
        canceled = true;
        stopWatching?.();
      };
    },
  );

  // Copy the content z-index to its positioning wrapper, including styles
  // applied as the enter transition starts.
  createEffect(
    () => ({
      mounted: mounted(),
      wrapper: popoverElement(),
      content: contentElement(),
    }),
    ({ mounted, wrapper, content }) => {
      if (!mounted) return;
      if (!wrapper?.isConnected) return;
      if (!content?.isConnected) return;

      const win = getWindow(content);

      const applyZIndex = () => {
        wrapper.style.zIndex = win.getComputedStyle(content).zIndex;
      };

      applyZIndex();
      let frame = win.requestAnimationFrame(() => {
        frame = win.requestAnimationFrame(applyZIndex);
      });
      return () => win.cancelAnimationFrame(frame);
    },
  );

  const wrapperStyle = (): HTMLProps<"div">["style"] => {
    const position = props.fixed ? "fixed" : "absolute";
    const style = props.wrapperProps?.style;
    if (typeof style === "string") {
      return `position:${position};top:0;left:0;width:max-content;${style}`;
    }

    return { position, top: 0, left: 0, width: "max-content", ...style };
  };

  const Wrapper = (wrapper: { children: JSX.Element }) => {
    // The scoped provider keys this component by store. Dispose only the node
    // that this instance registered, even during a portal move.
    const owner = untrack(store);
    let element: HTMLDivElement | undefined;

    onCleanup(() => {
      if (owner.getState().popoverElement === element) {
        owner.setPopoverElement(null);
      }
    });

    return (
      <div
        {...props.wrapperProps}
        style={wrapperStyle()}
        ref={(node) => {
          element = node;
          owner.setPopoverElement(node);
        }}
      >
        {wrapper.children}
      </div>
    );
  };

  const wrapInstance: WrapInstance = (render) => (
    <PopoverScopedContextProvider value={store()}>
      <Wrapper>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </Wrapper>
    </PopoverScopedContextProvider>
  );

  return useDialog(
    merge(
      omit(
        props,
        "wrapperProps",
        "fixed",
        "flip",
        "shift",
        "slide",
        "overlap",
        "sameWidth",
        "fitViewport",
        "gutter",
        "arrowPadding",
        "overflowPadding",
        "getAnchorRect",
        "updatePosition",
        "hideWhenAnchorHidden",
      ),
      {
        get store() {
          return store();
        },
        get modal() {
          return modal();
        },
        get portal() {
          return portal();
        },
        get preserveTabOrder() {
          return preserveTabOrder();
        },
        get preserveTabOrderAnchor() {
          return (
            props.preserveTabOrderAnchor ??
            disclosureElement() ??
            anchorElement()
          );
        },
        get autoFocusOnShow() {
          return autoFocusOnShow();
        },
        unstable_getContextElement: () => store().getState().anchorElement,
        get unstable_wrapperElement() {
          return popoverElement();
        },
        get "data-placing"() {
          return props["data-placing"] ?? (placing() ? "true" : undefined);
        },
        get style(): PopoverProps["style"] {
          const style = props.style;
          if (typeof style === "string") {
            return `position:relative;${style}`;
          }
          return { position: "relative", ...style };
        },
        wrapInstance,
      },
    ),
  );
}

const PopoverImpl = createDialogComponent(
  (props: PopoverProps) => createInstance(TagName, usePopover(props)),
  usePopoverProviderContext,
);

/** Renders a dialog automatically positioned relative to its anchor. */
export function Popover<T extends ValidComponent = TagName>(
  props: PopoverProps<T>,
) {
  return <PopoverImpl {...(props as PopoverProps)} />;
}

export interface PopoverOptions<
  T extends ValidComponent = TagName,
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
  wrapperProps?: Omit<HTMLProps<"div">, "ref" | "children">;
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

export type PopoverProps<T extends ValidComponent = TagName> = Props<
  T,
  PopoverOptions<T>
>;

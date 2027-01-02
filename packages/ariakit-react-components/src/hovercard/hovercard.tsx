import { useStoreState } from "@ariakit/react-store";
import {
  useBooleanEvent,
  useEvent,
  useIsMouseMoving,
  useLiveRef,
  useMergeRefs,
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
  addGlobalEventListener,
  contains,
  getActiveElement,
  getDocument,
  getWindow,
  hasFocusWithin,
  isElement,
  isFalsyBooleanCallback,
  chain,
  invariant,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { ElementType, FocusEvent, RefObject } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createDialogComponent } from "../dialog/dialog.tsx";
import { useEscapeClose } from "../dialog/utils/__use-escape-close.ts";
import { subscribeToFocusCallbacks } from "../focusable/__focus-callbacks.ts";
import { getTreeActiveElement } from "../focusable/__utils.ts";
import type { PopoverOptions } from "../popover/popover.tsx";
import { usePopover } from "../popover/popover.tsx";
import { getOpenProp } from "./__open-prop.ts";
import type { ScrollHoverListener } from "./__scroll-hover.ts";
import {
  addScrollHoverListener,
  getScrollHoverAnchor,
} from "./__scroll-hover.ts";
import {
  HovercardScopedContextProvider,
  useHovercardProviderContext,
} from "./hovercard-context.tsx";
import type { HovercardStore } from "./hovercard-store.ts";
import type { Point } from "./utils/polygon.ts";
import {
  getElementPolygon,
  getEventPoint,
  isPointInPolygon,
} from "./utils/polygon.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

// The safe area between the anchor and the hovercard is valid only while the
// mouse moves through it. A mouse that moves fires mousemove about once per
// frame, so a gap of three frames at 60Hz means that the mouse stopped.
const TRANSIT_REST_DELAY = 50;

// Whether the window is the one of a frame inside the element, or of a frame
// nested in one. A page can hide its own frameElement, so this finds the frame
// by its window.
function isFrameWindowInside(element: Element, view: Window) {
  const elementWindow = getWindow(element);
  if (view === elementWindow) return false;
  // The window of the frame in the element's document that holds the view.
  let frameWindow = view;
  let parent = frameWindow.parent;
  while (parent !== elementWindow) {
    // A removed frame's window has no parent, and the top window is its own.
    if (!parent) return false;
    if (parent === frameWindow) return false;
    frameWindow = parent;
    parent = frameWindow.parent;
  }
  for (const frame of element.querySelectorAll("iframe")) {
    if (frame.contentWindow === frameWindow) return true;
  }
  return false;
}

// The focused element of a frame is in the frame's document, so a focused frame
// inside a hovercard, which is the active element of the hovercard's document,
// counts as focus within the hovercard.
function hasFocusInHovercard(card: HTMLElement) {
  if (hasFocusWithin(card)) return true;
  const activeElement = getActiveElement(card, { frame: false });
  if (activeElement && contains(card, activeElement)) return true;
  // A document sees focus inside a shadow root as focus on its host, so a
  // hovercard in a shadow root reads the focused element of its own tree.
  // https://github.com/ariakit/ariakit/issues/8366
  const treeActiveElement = getTreeActiveElement(card);
  if (!treeActiveElement) return false;
  return contains(card, treeActiveElement);
}

/** Where the mouse is. */
interface MouseTarget {
  /** The element under the mouse and its ancestors. */
  path: EventTarget[];
  /** The window of the document under the mouse. */
  view: Window | null;
}

// The path of a mouse event in a frame stays in the frame's document, so a
// frame inside a hovercard counts as the hovercard.
function isOnHovercard(card: HTMLElement, { path, view }: MouseTarget) {
  if (path.includes(card)) return true;
  if (!view) return false;
  return isFrameWindowInside(card, view);
}

interface IsMovingOnHovercardParams {
  target: MouseTarget;
  card: HTMLElement;
  hoverElements: Array<HTMLElement | null>;
  nested?: HTMLElement[];
}

function isMovingOnHovercard({
  target,
  card,
  hoverElements,
  nested,
}: IsMovingOnHovercardParams) {
  // The hovercard element has focus so we should keep it visible.
  if (hasFocusInHovercard(card)) return true;
  // The mouse is moving on an element inside the hovercard.
  if (isOnHovercard(card, target)) return true;
  // The mouse is moving on an element inside an anchor or disclosure element.
  if (
    hoverElements.some((element) => element && target.path.includes(element))
  ) {
    return true;
  }
  // The mouse is moving on an element inside a nested hovercard.
  if (
    nested?.some(
      (card) => hasFocusInHovercard(card) || isOnHovercard(card, target),
    )
  ) {
    return true;
  }
  return false;
}

// Whether the element is in the tree of its document, outside shadow roots.
function isInDocumentTree(element: Element) {
  return element.getRootNode() === getDocument(element);
}

interface DisableEventOnTransitParams {
  event: MouseEvent;
  element: Element;
  enterPointRef: RefObject<Point | null>;
  disablePointerEvents: (event: MouseEvent) => boolean;
  refreshEnterPoint?: boolean;
}

// The mouse isn't moving toward the hovercard (null), or it is, and the safe
// area stopped the event from reaching the elements under the mouse (blocked)
// or let it through (passed).
type TransitState = "blocked" | "passed" | null;

// These events can trigger focus on other elements and close the hovercard
// while the mouse is still moving toward it.
function disableEventOnTransit({
  event,
  element,
  enterPointRef,
  disablePointerEvents,
  refreshEnterPoint = false,
}: DisableEventOnTransitParams): TransitState {
  const enterPoint = enterPointRef.current;
  if (!enterPoint) return null;

  const currentPoint = getEventPoint(event);
  const polygon = getElementPolygon(element, enterPoint);
  if (!isPointInPolygon(currentPoint, polygon)) return null;

  if (refreshEnterPoint) {
    enterPointRef.current = currentPoint;
  }

  if (!disablePointerEvents(event)) return "passed";
  event.preventDefault();
  event.stopPropagation();
  return "blocked";
}

// Calls the callback on each of the next two frames, and tells it if it's the
// last one. Returns a function that cancels the remaining calls.
function onNextTwoFrames(callback: (last: boolean) => void) {
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => callback(true));
    callback(false);
  });
  return () => cancelAnimationFrame(frame);
}

// When the hovercard element has focus, we should move focus back to the anchor
// element when the hovercard gets hidden (or unmounted).
function useAutoFocusOnHide({
  store,
  ...props
}: HovercardProps & { store: HovercardStore }) {
  const [autoFocusOnHide, setAutoFocusOnHide] = useState(false);
  const mounted = useStoreState(store, "mounted");

  useEffect(() => {
    // Synchronize focus history with the external hovercard store.
    if (!mounted) {
      // oxlint-disable-next-line react/set-state-in-effect
      setAutoFocusOnHide(false);
      return;
    }
    // Focus is already inside when the hovercard mounts again after the app
    // refuses a close, so there's no focus event.
    const { contentElement } = store.getState();
    const activeElement = getTreeActiveElement(contentElement);
    if (!contentElement || !activeElement) return;
    if (!contains(contentElement, activeElement)) return;
    setAutoFocusOnHide(true);
  }, [store, mounted]);

  const onFocusProp = props.onFocus;

  const onFocus = useEvent((event: FocusEvent<HTMLType>) => {
    onFocusProp?.(event);
    if (event.defaultPrevented) return;
    setAutoFocusOnHide(true);
  });

  // TODO: Consider reading state.anchorElement directly.
  const finalFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    return sync(store, ["anchorElement"], (state) => {
      finalFocusRef.current = state.anchorElement;
    });
  }, [store]);

  props = {
    autoFocusOnHide,
    finalFocus: finalFocusRef,
    ...props,
    onFocus,
  };

  return props;
}

const NestedHovercardContext = createContext<
  ((element: HTMLElement) => () => void) | null
>(null);

/**
 * Returns props to create a `Hovercard` component.
 * @see https://ariakit.com/components/hovercard
 * @example
 * ```jsx
 * const store = useHovercardStore();
 * const props = useHovercard({ store });
 * <HovercardAnchor store={store}>@username</HovercardAnchor>
 * <Role {...props}>Details</Role>
 * ```
 */
export const useHovercard = createHook<TagName, HovercardOptions>(
  function useHovercard({
    store,
    modal = false,
    portal = modal,
    hideOnEscape = true,
    hideOnHoverOutside = true,
    disablePointerEventsOnApproach = !!hideOnHoverOutside,
    hideWhenAnchorHidden = true,
    ...props
  }) {
    const context = useHovercardProviderContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Hovercard must receive a `store` prop or be wrapped in a HovercardProvider component.",
    );

    const ref = useRef<HTMLType>(null);
    const nestedHovercardsRef = useRef<HTMLElement[]>([]);
    const hideTimeoutRef = useRef(0);
    const enterPointRef = useRef<Point | null>(null);
    const { portalRef, domReady } = usePortalRef(portal, props.portalRef);

    const isMouseMoving = useIsMouseMoving();

    const mayHideOnHoverOutside = !!hideOnHoverOutside;
    const hideOnHoverOutsideProp = useBooleanEvent(hideOnHoverOutside);
    const mayDisablePointerEvents = !!disablePointerEventsOnApproach;
    const disablePointerEventsProp = useBooleanEvent(
      disablePointerEventsOnApproach,
    );

    const open = useStoreState(store, "open");
    const mounted = useStoreState(store, "mounted");

    const clearHideTimeout = useCallback(() => {
      window.clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = 0;
    }, []);

    // A hovercard stays mounted while its exit transition runs, so the pointer
    // can schedule a hide while it's closed. If something else opens it before
    // that hide runs, such as focus on a tooltip anchor, the hide is stale.
    useEffect(() => {
      return sync(store, ["open"], (state) => {
        if (!state.open) return;
        clearHideTimeout();
      });
    }, [store, clearHideTimeout]);

    // Checks whether the mouse is moving toward the hovercard. If not, hide the
    // card after a short delay (hideTimeout).
    useEffect(() => {
      if (!domReady) return;
      if (!mounted) return;
      if (!mayHideOnHoverOutside && !mayDisablePointerEvents) return;
      const element = ref.current;
      if (!element) return;
      let lastPath: EventTarget[] = [];
      let pressedOnHovercard = false;
      const onPointerDown = (event: PointerEvent) => {
        const target = { path: event.composedPath(), view: event.view };
        const cards = [element, ...nestedHovercardsRef.current];
        pressedOnHovercard = cards.some((card) => isOnHovercard(card, target));
      };
      const cardWindow = getWindow(element);
      let restFrame = 0;
      let lastTransitTime = 0;
      let lastTransitEvent: MouseEvent | null = null;
      let lastTransitPath: EventTarget[] = [];
      let lastTransitBlocked = false;
      const stopRestCheck = () => {
        cardWindow.cancelAnimationFrame(restFrame);
        restFrame = 0;
      };
      // Hides the hovercard after a short delay (hideTimeout). A pending hide
      // ends the transit, so later moves don't count as a stop in it.
      const scheduleHide = () => {
        if (!store) return;
        stopRestCheck();
        const { hideTimeout, timeout } = store.getState();
        hideTimeoutRef.current = window.setTimeout(() => {
          hideTimeoutRef.current = 0;
          if (!store) return;
          // Another trigger can take over the store while the hide is pending,
          // such as the next item in a menubar sharing one menu. The pointer
          // may rest on that trigger without firing another mousemove that
          // would clear the hide, so skip it if the last mousemove was on the
          // store's current anchor or disclosure element.
          // https://github.com/ariakit/ariakit/issues/8086
          const { anchorElement, disclosureElement } = store.getState();
          if (anchorElement && lastPath.includes(anchorElement)) return;
          if (disclosureElement && lastPath.includes(disclosureElement)) return;
          // The hide was scheduled while focus was outside the hovercard. If
          // focus entered it or a nested hovercard since then, it stays open,
          // and a mouse move outside after focus leaves schedules a new hide.
          // https://github.com/ariakit/ariakit/issues/8490
          if (hasFocusInHovercard(element)) return;
          if (nestedHovercardsRef.current.some(hasFocusInHovercard)) return;
          store.hide();
        }, hideTimeout ?? timeout);
      };
      // Dispatches the mouse move again at the same position.
      const replayMove = (event: MouseEvent, target: Element) => {
        const view = getWindow(target);
        const move = new view.MouseEvent("mousemove", {
          bubbles: true,
          cancelable: true,
          composed: true,
          view,
          clientX: event.clientX,
          clientY: event.clientY,
          screenX: event.screenX,
          screenY: event.screenY,
          buttons: event.buttons,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
        });
        target.dispatchEvent(move);
        return move;
      };
      // When the mouse stops on its way to the hovercard, the safe area ends,
      // and the hovercard hides as when the mouse leaves the safe area: after
      // the hide timeout, unless the mouse reaches it or its anchor first. The
      // check runs in a frame. Browsers that align mouse moves with frames,
      // such as Chrome and Firefox, dispatch pending moves before it, so a busy
      // main thread doesn't look like a stop there.
      const checkTransitRest = () => {
        if (
          cardWindow.performance.now() - lastTransitTime <
          TRANSIT_REST_DELAY
        ) {
          restFrame = cardWindow.requestAnimationFrame(checkTransitRest);
          return;
        }
        restFrame = 0;
        enterPointRef.current = null;
        const event = lastTransitEvent;
        const path = lastTransitPath;
        lastTransitEvent = null;
        lastTransitPath = [];
        if (!event) return;
        if (!store) return;
        // The safe area stopped the last move from reaching the elements under
        // the mouse, such as another anchor on the way to the hovercard. They
        // get it now as an ordinary move, which also runs the hide check in
        // onMouseMove.
        const target = path[0];
        let move: MouseEvent | null = null;
        if (lastTransitBlocked && isElement(target) && target.isConnected) {
          move = replayMove(event, target);
        }
        // onMouseMove ignores moves while the mouse doesn't count as moving,
        // such as after a key press, so the hide check runs here then.
        if (move && isMouseMoving()) return;
        if (hideTimeoutRef.current) return;
        const { anchorElement, disclosureElement } = store.getState();
        if (
          isMovingOnHovercard({
            target: { path, view: event.view },
            card: element,
            hoverElements: [anchorElement, disclosureElement],
            nested: nestedHovercardsRef.current,
          })
        ) {
          return;
        }
        if (!hideOnHoverOutsideProp(move ?? event)) return;
        scheduleHide();
      };
      const trackTransit = (
        event: MouseEvent,
        path: EventTarget[],
        blocked: boolean,
      ) => {
        lastTransitTime = cardWindow.performance.now();
        lastTransitEvent = event;
        lastTransitPath = path;
        lastTransitBlocked = blocked;
        if (restFrame) return;
        restFrame = cardWindow.requestAnimationFrame(checkTransitRest);
      };
      const onMouseMove = (event: MouseEvent) => {
        if (!store) return;
        const path = event.composedPath();
        lastPath = path;
        if (!isMouseMoving()) return;
        // A press on the hovercard keeps it open until the release, even if the
        // press doesn't move focus, such as a drag on a resize grip that goes
        // past the hovercard's edge.
        if (pressedOnHovercard && event.buttons) {
          stopRestCheck();
          clearHideTimeout();
          return;
        }
        const { anchorElement, disclosureElement } = store.getState();
        const hoverElements = [anchorElement, disclosureElement];
        const hoveredElement = hoverElements.find(
          (element) => element && path.includes(element),
        );
        // Checks whether the hovercard element has focus or the mouse is moving
        // through valid hovercard elements.
        if (
          isMovingOnHovercard({
            target: { path, view: event.view },
            card: element,
            hoverElements,
            nested: nestedHovercardsRef.current,
          })
        ) {
          // While the mouse is moving over an anchor or disclosure while the
          // hovercard is open, keep track of the mouse position so we can use
          // the last point before the mouse leaves it.
          enterPointRef.current = hoveredElement ? getEventPoint(event) : null;
          stopRestCheck();
          clearHideTimeout();
          return;
        }
        // If there's already a scheduled timeout to hide the hovercard, we do
        // nothing.
        if (hideTimeoutRef.current) return;
        // Enter point will be null when the user hovers over the hovercard
        // element. Skip the hide timeout while the mouse is moving toward the
        // hovercard, even when disabling pointer events isn't allowed.
        const transit = disableEventOnTransit({
          event,
          element,
          enterPointRef,
          disablePointerEvents: disablePointerEventsProp,
          refreshEnterPoint: true,
        });
        if (transit) {
          trackTransit(event, path, transit === "blocked");
          return;
        }
        stopRestCheck();
        if (!hideOnHoverOutsideProp(event)) return;
        scheduleHide();
      };
      // A scroll that counts as hover for the current anchor runs the same
      // check as a mouse move, at the resting mouse position. The pointer isn't
      // moving toward the hovercard, so there's no transit check. A press stops
      // scrolls from counting as hover until the next mouse move without one,
      // so there's no press check either.
      const onScrollHover: ScrollHoverListener = (event, path, point) => {
        if (!store) return;
        const { anchorElement, disclosureElement } = store.getState();
        if (!anchorElement) return;
        const anchor = getScrollHoverAnchor(anchorElement, store);
        if (!anchor?.canHover(event)) return;
        const hoverElements = [anchorElement, disclosureElement];
        const nested = nestedHovercardsRef.current;
        // The path starts from the element at the mouse position, which is the
        // shadow host for anything in a shadow root. So it can't tell if the
        // mouse is still on an anchor or a hovercard there.
        for (const hoverElement of [...hoverElements, element, ...nested]) {
          if (!hoverElement) continue;
          if (!isInDocumentTree(hoverElement)) return;
        }
        lastPath = path;
        const view = getWindow(point.document);
        const target = { path, view };
        if (
          isMovingOnHovercard({ target, card: element, hoverElements, nested })
        ) {
          const onHoverElement = hoverElements.some(
            (element) => element && path.includes(element),
          );
          enterPointRef.current = onHoverElement ? [point.x, point.y] : null;
          stopRestCheck();
          clearHideTimeout();
          return;
        }
        if (hideTimeoutRef.current) return;
        // The callback takes a mouse event, so it gets one at the resting mouse
        // position. It's never dispatched.
        const mouseEvent = new view.MouseEvent("mousemove", {
          clientX: point.x,
          clientY: point.y,
        });
        if (!hideOnHoverOutsideProp(mouseEvent)) return;
        scheduleHide();
      };
      return chain(
        addGlobalEventListener("pointerdown", onPointerDown, true),
        addGlobalEventListener("mousemove", onMouseMove, true),
        addScrollHoverListener(onScrollHover),
        stopRestCheck,
        clearHideTimeout,
      );
    }, [
      store,
      isMouseMoving,
      domReady,
      mounted,
      mayHideOnHoverOutside,
      mayDisablePointerEvents,
      nestedHovercardsRef,
      clearHideTimeout,
      disablePointerEventsProp,
      hideOnHoverOutsideProp,
    ]);

    // Disable mouse events while the mouse is moving toward the hovercard. This
    // is necessary because these events may trigger focus on other elements and
    // close the hovercard while the user is moving the mouse toward it.
    useEffect(() => {
      if (!domReady) return;
      if (!mounted) return;
      if (!mayDisablePointerEvents) return;
      const disableEvent = (event: MouseEvent) => {
        const element = ref.current;
        if (!element) return;
        disableEventOnTransit({
          event,
          element,
          enterPointRef,
          disablePointerEvents: disablePointerEventsProp,
        });
      };
      return chain(
        // Note: we may need to add pointer events here in the future.
        addGlobalEventListener("mouseenter", disableEvent, true),
        addGlobalEventListener("mouseover", disableEvent, true),
        addGlobalEventListener("mouseout", disableEvent, true),
        addGlobalEventListener("mouseleave", disableEvent, true),
      );
    }, [domReady, mounted, mayDisablePointerEvents, disablePointerEventsProp]);

    // The autoFocusOnShow state will be set to true when the hovercard
    // disclosure element is clicked. We have to reset it to false when the
    // hovercard element gets hidden.
    useEffect(() => {
      if (!domReady) return;
      if (open) return;
      store?.setAutoFocusOnShow(false);
    }, [store, domReady, open]);

    // On unmount as well.
    const openRef = useLiveRef(open);
    useEffect(() => {
      if (!domReady) return;
      return () => {
        // oxlint-disable-next-line exhaustive-deps
        if (!openRef.current) {
          store?.setAutoFocusOnShow(false);
        }
      };
      // This cleanup intentionally reads the live ref so it can observe the
      // latest open state at unmount time.
      // oxlint-disable-next-line exhaustive-deps
    }, [store, domReady]);

    const registerOnParent = useContext(NestedHovercardContext);

    // Register the hovercard as a nested hovercard on the parent hovercard if
    // it's not a modal, is portal and is mounted. We don't need to register
    // non-portal hovercards because they will be captured by the composed path
    // check in the isMovingOnHovercard function above. This must be a layout
    // effect so we don't lose mouse move events right after the nested
    // hovercard has been mounted (for example, a submenu that's overlapping its
    // menu button and we keep moving the mouse while the submenu is due to
    // open).
    useSafeLayoutEffect(() => {
      if (modal) return;
      if (!portal) return;
      if (!mounted) return;
      if (!domReady) return;
      const element = ref.current;
      if (!element) return;
      return registerOnParent?.(element);
    }, [modal, portal, mounted, domReady, registerOnParent]);

    const registerNestedHovercard = useCallback(
      (element: HTMLElement) => {
        clearHideTimeout();
        nestedHovercardsRef.current = [...nestedHovercardsRef.current, element];
        const parentUnregister = registerOnParent?.(element);
        return () => {
          clearHideTimeout();
          nestedHovercardsRef.current = nestedHovercardsRef.current.filter(
            (item) => item !== element,
          );
          parentUnregister?.();
        };
      },
      [clearHideTimeout, registerOnParent],
    );

    props = useWrapElement(
      props,
      (element) => (
        <HovercardScopedContextProvider value={store}>
          <NestedHovercardContext.Provider value={registerNestedHovercard}>
            {element}
          </NestedHovercardContext.Provider>
        </HovercardScopedContextProvider>
      ),
      [store, registerNestedHovercard],
    );

    props = {
      ...props,
      ref: useMergeRefs(ref, props.ref),
    };

    props = useAutoFocusOnHide({ store, ...props });

    // If the hovercard is modal, we should always autoFocus on show.
    const autoFocusOnShow = useStoreState(
      store,
      ["autoFocusOnShow"],
      (state) => modal || state.autoFocusOnShow,
    );

    const unsubscribeRef = useRef<(() => void) | null>(null);
    // Escape sets this, and the focus that returns when it closes the hovercard
    // resets it, so each key press can only hide the hovercard again twice.
    const escapingRef = useRef(false);

    // An anchor can show the hovercard from an onFocus or onFocusVisible
    // callback of the app, such as a menubar item. Focus that returns to the
    // anchor, or Escape while the anchor has focus, must not open the hovercard
    // again. This hides it only if one of these callbacks runs in the next two
    // frames, so it stays open when the app opens it for another reason.
    // https://github.com/ariakit/ariakit/issues/8991
    const hideOnAnchorFocus = useEvent((finalElement?: HTMLElement | null) => {
      unsubscribeRef.current?.();
      let cancelHide: (() => void) | undefined;
      const unsubscribe = subscribeToFocusCallbacks((element) => {
        const { open, anchorElement, disclosureElement } = store.getState();
        // The hovercard is already open, such as when the app refuses the
        // close, so the callback isn't what opens it.
        if (open) return;
        const anchors = [finalElement, anchorElement, disclosureElement];
        if (!anchors.some((anchor) => anchor && contains(anchor, element))) {
          return;
        }
        cancelHide?.();
        // A controlled open prop can change one frame after the callback.
        cancelHide = onNextTwoFrames(() => {
          const { open, contentElement } = store.getState();
          if (!open) return;
          cancelHide?.();
          unsubscribe();
          // The hovercard takes focus when the user opens it with the keyboard.
          const activeElement = getTreeActiveElement(contentElement);
          if (contentElement && activeElement) {
            if (contains(contentElement, activeElement)) return;
          }
          store.hide();
        });
      });
      unsubscribeRef.current = unsubscribe;
      onNextTwoFrames((last) => {
        if (!last) return;
        unsubscribe();
      });
    });

    const escapeClose = useEscapeClose({
      hideOnEscape,
      onClose: props.onClose,
      onEscapeClose: () => {
        escapingRef.current = true;
        hideOnAnchorFocus();
      },
    });

    const { autoFocusOnHide = true } = props;

    // Dialog calls this while React commits the closed state, one frame later
    // if the element isn't focusable yet, or when the hovercard unmounts, even
    // if it's open.
    const returnFocus = useEvent((element: HTMLElement | null) => {
      // Only Escape hides the hovercard again. Every other close returns focus
      // right away.
      if (!escapingRef.current) {
        return !isFalsyBooleanCallback(autoFocusOnHide, element);
      }
      const { open } = store.getState();
      const dialog = ref.current;
      // The app refuses the close, or accepts it later. Then, this runs again
      // on the real close.
      const staysMounted = dialog && (open || getOpenProp(store));
      if (staysMounted) {
        // Focus stays inside, unless it's in a nested popup that closes at the
        // same time, where it would be lost.
        const activeElement = getTreeActiveElement(dialog);
        if (activeElement?.closest("[data-dialog]") === dialog) return false;
      }
      // This comes first because autoFocusOnHide can move focus itself.
      if (!staysMounted) {
        escapingRef.current = false;
        hideOnAnchorFocus(element);
      }
      return !isFalsyBooleanCallback(autoFocusOnHide, element);
    });

    props = usePopover({
      store,
      modal,
      portal,
      autoFocusOnShow,
      hideWhenAnchorHidden,
      ...props,
      portalRef,
      autoFocusOnHide: autoFocusOnHide && returnFocus,
      hideOnEscape: escapeClose.hideOnEscape,
      onClose: escapeClose.onClose,
    });

    return props;
  },
);

/**
 * Renders a hovercard element, which is a popover that's usually made visible
 * by hovering the mouse cursor over a
 * [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor).
 * @see https://ariakit.com/components/hovercard
 * @example
 * ```jsx {3}
 * <HovercardProvider>
 *   <HovercardAnchor>@username</HovercardAnchor>
 *   <Hovercard>Details</Hovercard>
 * </HovercardProvider>
 * ```
 */
export const Hovercard = createDialogComponent(
  forwardRef(function Hovercard(props: HovercardProps) {
    const htmlProps = useHovercard(props);
    return createElement(TagName, htmlProps);
  }),
  useHovercardProviderContext,
);

export interface HovercardOptions<
  T extends ElementType = TagName,
> extends PopoverOptions<T> {
  /**
   * Object returned by the
   * [`useHovercardStore`](https://ariakit.com/reference/use-hovercard-store)
   * hook. If not provided, the closest
   * [`HovercardProvider`](https://ariakit.com/reference/hovercard-provider)
   * component's context will be used.
   */
  store?: HovercardStore;
  /**
   * Determines whether the popover should hide when the mouse leaves the
   * popover or the anchor element and there's no _hover intent_, meaning, the
   * mouse isn't moving toward the popover.
   *
   * This can be either a boolean or a callback receiving the mouse move event
   * that initiated the behavior. The callback should return a boolean. When a
   * scroll counts as hover because of the
   * [`hoverOnScroll`](https://ariakit.com/reference/hovercard-anchor#hoveronscroll)
   * prop, the callback receives a `mousemove` event that isn't dispatched. It
   * has only the `clientX` and `clientY` of the resting mouse pointer, so use
   * `document.elementFromPoint` to find the element under it.
   *
   * **Note**: This behavior won't be triggered when the popover or any of its
   * descendants are in focus, or while a press that started on the popover
   * lasts.
   * @default true
   */
  hideOnHoverOutside?: BooleanOrCallback<MouseEvent>;
  /**
   * Determines if the pointer events outside of the popover and its anchor
   * element should be disabled during _hover intent_, that is, when the mouse
   * is moving toward the popover.
   *
   * This is required as these external events may trigger focus on other
   * elements and close the popover while the user is attempting to hover over
   * it.
   *
   * This can be either a boolean or a callback receiving the mouse event
   * happening during hover intent. The callback should return a boolean.
   * @default true
   */
  disablePointerEventsOnApproach?: BooleanOrCallback<MouseEvent>;
  /**
   * @default false
   */
  modal?: PopoverOptions<T>["modal"];
  /**
   * @default true
   */
  hideWhenAnchorHidden?: PopoverOptions<T>["hideWhenAnchorHidden"];
}

export type HovercardProps<T extends ElementType = TagName> = Props<
  T,
  HovercardOptions<T>
>;

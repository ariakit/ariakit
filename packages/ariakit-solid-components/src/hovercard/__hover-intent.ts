import { useIsMouseMoving } from "@ariakit/solid-utils";
import {
  addGlobalEventListener,
  contains,
  getActiveElement,
  getDocument,
  getWindow,
  hasFocusWithin,
  isElement,
  chain,
  isFalsyBooleanCallback,
} from "@ariakit/utils";
import { createRenderEffect } from "solid-js";
import { getTreeActiveElement } from "../composite/utils.ts";
import type { ScrollHoverListener } from "./__scroll-hover.ts";
import {
  addScrollHoverListener,
  getScrollHoverAnchor,
} from "./__scroll-hover.ts";
import type { HovercardStore } from "./hovercard-store.ts";
import type { HovercardProps } from "./hovercard.tsx";
import type { Point } from "./utils/polygon.ts";
import {
  getElementPolygon,
  getEventPoint,
  isPointInPolygon,
} from "./utils/polygon.ts";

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

export function useHoverIntent(
  props: HovercardProps,
  source: () => HovercardStore,
  content: () => HTMLElement | null,
  nested: HTMLElement[],
) {
  const isMouseMoving = useIsMouseMoving();
  let hideTimer = 0;

  const clearHideTimeout = () => {
    if (hideTimer) {
      window.clearTimeout(hideTimer);
    }
    hideTimer = 0;
  };

  const disableEvents = () =>
    props.disablePointerEventsOnApproach ?? props.hideOnHoverOutside !== false;
  const hideOnHoverOutsideProp = (event: MouseEvent) =>
    !isFalsyBooleanCallback(props.hideOnHoverOutside, event);
  const disablePointerEventsProp = (event: MouseEvent) =>
    !isFalsyBooleanCallback(disableEvents(), event);

  createRenderEffect(
    () => ({
      store: source(),
      element: content(),
      mayHide: props.hideOnHoverOutside !== false,
      mayDisablePointerEvents: !!disableEvents(),
    }),
    ({ store, element, mayHide, mayDisablePointerEvents }) => {
      if (!element) return;
      if (!mayHide && !mayDisablePointerEvents) return;

      let enterPoint: Point | null = null;

      // Guard the path from the last anchor position to the card. Only moves
      // advance the starting point. Other mouse events can transfer focus to
      // elements in the gap, so block them there too.
      const transitState = (event: MouseEvent, moving = false) => {
        if (!enterPoint) return null;
        const currentPoint = getEventPoint(event);
        const polygon = getElementPolygon(element, enterPoint);
        if (!isPointInPolygon(currentPoint, polygon)) return null;

        if (moving) {
          enterPoint = currentPoint;
        }
        if (!disablePointerEventsProp(event)) return "passed";

        event.preventDefault();
        event.stopPropagation();
        return "blocked";
      };

      let lastPath: EventTarget[] = [];
      let pressedOnHovercard = false;

      const onPointerDown = (event: PointerEvent) => {
        const target = { path: event.composedPath(), view: event.view };
        const cards = [element, ...nested];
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
        stopRestCheck();
        const { hideTimeout, timeout } = store.getState();
        hideTimer = window.setTimeout(() => {
          hideTimer = 0;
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
          if (nested.some(hasFocusInHovercard)) return;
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
        enterPoint = null;
        const event = lastTransitEvent;
        const path = lastTransitPath;
        lastTransitEvent = null;
        lastTransitPath = [];
        if (!event) return;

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
        if (hideTimer) return;

        const { anchorElement, disclosureElement } = store.getState();
        if (
          isMovingOnHovercard({
            target: { path, view: event.view },
            card: element,
            hoverElements: [anchorElement, disclosureElement],
            nested,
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
            nested,
          })
        ) {
          // While the mouse is moving over an anchor or disclosure while the
          // hovercard is open, keep track of the mouse position so we can use
          // the last point before the mouse leaves it.
          enterPoint = hoveredElement ? getEventPoint(event) : null;
          stopRestCheck();
          clearHideTimeout();
          return;
        }

        // If there's already a scheduled timeout to hide the hovercard, we do
        // nothing.
        if (hideTimer) return;
        // Enter point will be null when the user hovers over the hovercard
        // element. Skip the hide timeout while the mouse is moving toward the
        // hovercard, even when disabling pointer events isn't allowed.
        const transit = transitState(event, true);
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
        const { anchorElement, disclosureElement } = store.getState();
        if (!anchorElement) return;

        const anchor = getScrollHoverAnchor(anchorElement, store);
        if (!anchor?.canHover(event)) return;

        const hoverElements = [anchorElement, disclosureElement];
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
          enterPoint = onHoverElement ? [point.x, point.y] : null;
          stopRestCheck();
          clearHideTimeout();
          return;
        }
        if (hideTimer) return;

        // The callback takes a mouse event, so it gets one at the resting mouse
        // position. It's never dispatched.
        const mouseEvent = new view.MouseEvent("mousemove", {
          clientX: point.x,
          clientY: point.y,
        });
        if (!hideOnHoverOutsideProp(mouseEvent)) return;
        scheduleHide();
      };

      const disableEvent = (event: MouseEvent) => {
        transitState(event);
      };

      return chain(
        mayDisablePointerEvents
          ? chain(
              addGlobalEventListener("mouseenter", disableEvent, true),
              addGlobalEventListener("mouseover", disableEvent, true),
              addGlobalEventListener("mouseout", disableEvent, true),
              addGlobalEventListener("mouseleave", disableEvent, true),
            )
          : undefined,
        addGlobalEventListener("pointerdown", onPointerDown, true),
        addGlobalEventListener("mousemove", onMouseMove, true),
        addScrollHoverListener(onScrollHover),
        stopRestCheck,
        clearHideTimeout,
      );
    },
  );

  return clearHideTimeout;
}

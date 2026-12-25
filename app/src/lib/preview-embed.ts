/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** Identifies messages between preview cards and their preview frames. */
export const PREVIEW_MESSAGE_TYPE = "ariakit-preview";

/** A command that a preview card sends to its preview frame. */
export interface PreviewCommandMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "sync" | "back" | "forward" | "reload" | "activate" | "deactivate";
}

/**
 * The stored site theme values that the theme script applies to the root
 * element. A `null` value keeps the stylesheet default.
 */
export interface PreviewTheme {
  mode: string | null;
  brand: string | null;
  radius: string | null;
  canvas: string | null;
}

/**
 * Applies the site theme to a preview frame, which cannot read the site storage
 * when it comes from another origin, such as a Next.js preview.
 */
export interface PreviewThemeMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "theme";
  theme: PreviewTheme;
}

/**
 * Shows a preview page in a small frame, such as the navigation card. The page
 * takes the root font size, so an example that sizes its text and spacing in
 * `rem` or `em` draws smaller. It leaves no room to scroll below a short
 * example, unless it opens a popup, which needs that room below its trigger.
 * Frames deployed before this message, such as a Next.js preview from an older
 * deploy, ignore it.
 */
export interface PreviewCompactMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "compact";
  fontSize: string;
}

/**
 * Tells a preview page that its frame takes a new size in one step, after the
 * frame kept its old size while its card changed size, such as during a sidebar
 * animation of the docs page. The page takes the new size without its
 * transitions, so an example such as an app shell doesn't animate its own
 * sidebars after the docs page did. Frames deployed before this message, such
 * as a Next.js preview from an older deploy, ignore it.
 */
export interface PreviewResizeMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "resize";
}

/** Reports the current location of a preview frame to its card. */
export interface PreviewLocationMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "location";
  href: string;
  loaded: boolean;
  /**
   * Whether the page is still opening its popup. The card keeps the page hidden
   * until then, so the page does not show its trigger and then jump. Frames
   * deployed before this field, such as a Next.js preview from an older deploy,
   * leave it out.
   */
  opening?: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
}

/** Asks the card to scroll the page while the preview frame is inactive. */
export interface PreviewScrollMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "scroll";
  deltaX: number;
  deltaY: number;
  deltaMode: number;
}

/**
 * Asks the card to activate a preview frame after the person scrolled the
 * inactive page horizontally, so the page scrolls vertically too. The card
 * activates the frame as a click on the card does. Frames deployed before this
 * message, such as a Next.js preview from an older deploy, do not send it, and
 * cards deployed before it ignore it.
 */
export interface PreviewActivateMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "activate";
}

/**
 * Reports to the card whether a preview frame scrolls, so the card can show it.
 * Frames deployed before this message, such as a Next.js preview from an older
 * deploy, do not send it.
 */
export interface PreviewActiveMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "active";
  active: boolean;
}

/**
 * Reports the height that a preview frame needs to fit its page. A `null`
 * height means that the page does not fit its content, so the card keeps the
 * fallback height of the frame. Frames deployed before this message, such as a
 * Next.js preview from an older deploy, do not send it.
 */
export interface PreviewSizeMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "size";
  height: number | null;
  /**
   * Whether an open popup scrolls its content. A popup can limit its height to
   * the room in the frame, so it fits even a short frame, but with little of
   * its content in view.
   */
  scrollingPopup: boolean;
  /**
   * Whether the height includes room for an open popup that didn't fit the
   * frame. The card lets the frame grow past its maximum height for it.
   */
  popupRoom: boolean;
}

/**
 * Reports an Escape that a preview page doesn't handle, so the card makes the
 * page inactive, and the docs page closes what it shows over the card, such as
 * the code sidebar. Frames deployed before this message, such as a Next.js
 * preview from an older deploy, do not send it.
 */
export interface PreviewEscapeMessage {
  type: typeof PREVIEW_MESSAGE_TYPE;
  action: "escape";
}

export type PreviewFrameMessage =
  | PreviewLocationMessage
  | PreviewScrollMessage
  | PreviewActivateMessage
  | PreviewActiveMessage
  | PreviewSizeMessage
  | PreviewEscapeMessage;

/**
 * Prepares a preview page that a preview card embeds. It runs before the page
 * renders and does nothing when the page is the top-level document.
 *
 * - The page stays inactive until the person clicks or tabs into it. An
 *   inactive page does not scroll and ignores programmatic focus, so scrolling
 *   the docs page over a preview or hovering a component that moves focus on
 *   hover does not trap the docs page. A touch on the docs page makes the page
 *   inactive again, even when focus stays in it, and so does an Escape that the
 *   page doesn't handle, through the card. The card also lets the page scroll
 *   while the person interacts with the card, such as its top bar or its resize
 *   handle, until they interact with the docs page. The page reports to the
 *   card whether it is active.
 * - Interactions on the docs page do not close popups in the page. A page with
 *   `data-preview-open` on its root opens its popup once it hydrates, so the
 *   card presents the popup and not only its trigger. The value `hover` opens
 *   it with a hover instead of a click, as a tooltip opens.
 * - The page reports its location and history state, and follows navigation
 *   commands from the card.
 * - The page applies the site theme and the viewport radius that the card
 *   sends.
 * - The page takes a new size of its frame without its transitions when the
 *   docs page tells it that the frame catches up with its card.
 * - A page with `data-preview-content` on an element reports the height of the
 *   content of that element, plus the room that its open popups need, so the
 *   card fits the frame to the page.
 *
 * This function is serialized into an inline script, so it must not reference
 * anything outside its own body.
 */
export function setupPreviewEmbed() {
  if (window.self === window.top) return;
  const type = "ariakit-preview";
  const root = document.documentElement;
  // Turns off the transitions of the page while its frame takes a new size.
  const resizingAttribute = "data-preview-resizing";
  let opening = root.hasAttribute("data-preview-open");
  const openOnHover = root.getAttribute("data-preview-open") === "hover";

  // A touch on the docs page can scroll it without taking focus from the page.
  // The card reports it, and the page waits until the person comes back.
  let movedOn = false;
  const hasFocus = () => document.hasFocus() && !movedOn;
  // A click focuses the window after pointerdown handlers run, and some
  // components move focus from those handlers.
  let pointerDown = false;
  const isActive = () => hasFocus() || pointerDown;
  // An interaction with the card lets the page scroll, but focus stays in the
  // card, so programmatic focus still waits for a person in the page.
  let activated = false;
  // An active page scrolls.
  const isScrollable = () => hasFocus() || activated;
  const postActive = () => {
    const active = isScrollable();
    window.parent.postMessage({ type, action: "active", active }, "*");
  };
  // A new document reports its first state, which replaces the state of the
  // previous document in the card.
  let reportedActive: boolean | undefined;
  const updateActive = () => {
    const active = isScrollable();
    root.toggleAttribute("data-preview-active", active);
    if (active === reportedActive) return;
    reportedActive = active;
    postActive();
  };
  updateActive();
  const comeBack = (event: Event) => {
    if (!event.isTrusted) return;
    movedOn = false;
    updateActive();
  };
  window.addEventListener("focus", comeBack);
  window.addEventListener("focusin", comeBack, true);
  // A tap on a focused element clicks without moving focus. A key in the page
  // comes before the focus calls of components that move focus with the arrow
  // keys, which an inactive page would ignore.
  window.addEventListener("click", comeBack, true);
  window.addEventListener("keydown", comeBack, true);
  // The browser closes a modal dialog or a popover with an Escape that the page
  // doesn't prevent, after the keydown event. A browser that doesn't parse a
  // selector counts the Escape as unhandled.
  const matchesAny = (selector: string) => {
    try {
      return !!document.querySelector(selector);
    } catch {
      return false;
    }
  };
  const closesOnEscape = () => {
    if (matchesAny(":modal")) return true;
    return matchesAny(":popover-open:not([popover=manual i])");
  };
  // The browser also clears a search field with such an Escape, after the
  // keydown event. A read-only field keeps its value, and not every browser
  // clears one, so the page checks the value once the browser is done.
  const getSearchValue = (target: EventTarget | null) => {
    if (!(target instanceof HTMLInputElement)) return "";
    if (target.type !== "search") return "";
    return target.value;
  };
  // An Escape that the page doesn't handle goes to the docs page, which makes
  // the page inactive and closes the code sidebar. An Ariakit popup stops the
  // Escape that closes it on the document, so this listener on the window
  // doesn't get that one. Each Escape closes one layer.
  window.addEventListener("keydown", (event) => {
    if (!event.isTrusted) return;
    if (event.key !== "Escape") return;
    if (event.defaultPrevented) return;
    // The Escape cancels the composition of an input method. Safari can send
    // the key after compositionend, with the keyCode of an input method.
    if (event.isComposing) return;
    if (event.keyCode === 229) return;
    if (closesOnEscape()) return;
    const postEscape = () => {
      window.parent.postMessage({ type, action: "escape" }, "*");
    };
    const { target } = event;
    const value = getSearchValue(target);
    if (!value) {
      postEscape();
      return;
    }
    setTimeout(() => {
      if (getSearchValue(target) !== value) return;
      postEscape();
    });
  });
  // Once the page had focus, the person moved on from the card, so focus
  // decides again.
  window.addEventListener("blur", () => {
    pointerDown = false;
    activated = false;
    updateActive();
  });
  // Only a person activates the page, not the click that opens its popup.
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isTrusted) return;
      pointerDown = true;
    },
    true,
  );
  window.addEventListener(
    "pointerup",
    (event) => {
      if (!event.isTrusted) return;
      // Click handlers run in the same task as pointerup.
      setTimeout(() => {
        pointerDown = false;
      });
    },
    true,
  );
  // A touch that scrolls cancels the pointer and does not click.
  window.addEventListener(
    "pointercancel",
    () => {
      pointerDown = false;
    },
    true,
  );

  const patchFocus = (prototype: HTMLElement | SVGElement) => {
    const focus: unknown = Object.getOwnPropertyDescriptor(
      prototype,
      "focus",
    )?.value;
    if (typeof focus !== "function") return;
    prototype.focus = function (options) {
      if (!isActive()) return;
      Reflect.apply(focus, this, [options]);
    };
  };
  patchFocus(HTMLElement.prototype);
  patchFocus(SVGElement.prototype);

  // A link to a heading in the page, such as in a table of contents, scrolls
  // every box around the heading into view, including the docs page and the
  // card around a same-origin frame, which moves the card away. The page
  // follows the link as usual, so the URL and the focus starting point change,
  // and the boxes outside the page go back to where they were.
  const frame = window.frameElement;
  const keepOuterScroll = () => {
    const restores: Array<() => void> = [];
    const windows: Window[] = [];
    for (let element = frame; element; element = element.parentElement) {
      const target = element;
      const { scrollLeft: left, scrollTop: top } = target;
      restores.push(() => {
        // A scroll to the same place would stop a smooth scroll of the person.
        if (target.scrollLeft === left && target.scrollTop === top) return;
        target.scrollTo({ left, top, behavior: "instant" });
      });
    }
    for (let outer: Window = window; outer !== outer.parent;) {
      const parent: Window = outer.parent;
      try {
        const { scrollX: left, scrollY: top } = parent;
        restores.push(() => {
          if (parent.scrollX === left && parent.scrollY === top) return;
          parent.scrollTo({ left, top, behavior: "instant" });
        });
        windows.push(parent);
      } catch {
        // A docs page from another origin can't be read, and a frame can't
        // scroll it with a link either.
        break;
      }
      outer = parent;
    }
    const restore = () => {
      for (const restoreScroll of restores) {
        restoreScroll();
      }
    };
    return { restore, windows };
  };

  // Components also scroll the element that they focus into view, such as a
  // dialog that opens once the page hydrates. An inactive page ignores the
  // focus, so its scroll doesn't move the docs page either. Firefox would
  // scroll it even to an element in a fixed dialog. A smooth scroll would move
  // the docs page after the restore, but examples ask for one only after a
  // click in them, which makes the page active.
  const scrollIntoView: unknown = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "scrollIntoView",
  )?.value;
  if (typeof scrollIntoView === "function") {
    Element.prototype.scrollIntoView = function (options) {
      if (isActive()) {
        Reflect.apply(scrollIntoView, this, [options]);
        return;
      }
      const { restore } = keepOuterScroll();
      Reflect.apply(scrollIntoView, this, [options]);
      restore();
    };
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey) return;
    if (event.ctrlKey) return;
    if (event.shiftKey) return;
    if (event.altKey) return;
    if (!frame) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest("a[href]");
    if (!(link instanceof HTMLAnchorElement)) return;
    if (link.target && link.target !== "_self") return;
    const url = new URL(link.href);
    if (!url.hash) return;
    if (url.href.replace(/#.*$/, "") !== location.href.replace(/#.*$/, "")) {
      return;
    }
    const { restore, windows } = keepOuterScroll();
    // The docs page scrolls a frame after the link, so its scroll events put
    // the boxes back before they paint. Scroll events on elements don't bubble,
    // so the listeners capture them.
    for (const outer of windows) {
      outer.addEventListener("scroll", restore, true);
    }
    let frames = 3;
    const stop = () => {
      if (frames-- > 0) {
        requestAnimationFrame(stop);
        return;
      }
      for (const outer of windows) {
        outer.removeEventListener("scroll", restore, true);
      }
    };
    requestAnimationFrame(stop);
  });

  // Ariakit dialogs and popovers listen for outside interactions in the highest
  // document they can read, which is the docs page for a same-origin preview.
  // Without its frame element, the page is the highest document, as in a
  // preview from another origin, so clicks and focus on the docs page keep
  // popups open.
  Object.defineProperty(window, "frameElement", {
    configurable: true,
    get: () => null,
  });

  // The gap in pixels between the viewport edge and an opened popup and its
  // trigger, the same as the page padding around the example.
  const popupMargin = 32;

  const nextFrame = () => {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  };

  const isFixed = (element: Element) => {
    let current: Element | null = element;
    while (current) {
      if (getComputedStyle(current).position === "fixed") return true;
      current = current.parentElement;
    }
    return false;
  };

  // The trigger and its labels, such as the label above a combobox.
  const getTriggerElements = (trigger: Element) => {
    const elements = [trigger];
    const labels: unknown = Reflect.get(trigger, "labels");
    if (labels instanceof NodeList) {
      for (const label of labels) {
        if (label instanceof Element) {
          elements.push(label);
        }
      }
    }
    const ids = trigger.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
    for (const id of ids) {
      const label = document.getElementById(id);
      if (label) {
        elements.push(label);
      }
    }
    return elements;
  };

  const getBounds = (elements: Element[]) => {
    const rects = elements.map((element) => element.getBoundingClientRect());
    return {
      top: Math.min(...rects.map((rect) => rect.top)),
      bottom: Math.max(...rects.map((rect) => rect.bottom)),
    };
  };

  // Places the trigger at the top of the viewport, so a popup that scrolls with
  // the page opens below it, and then centers both. A fixed popup, such as a
  // modal dialog, does not move with the page, so the page keeps its scroll.
  // The page scrolls to absolute positions. With relative scrolls, frames in
  // iOS Safari were seen scrolled twice as far, past the trigger.
  const scrollToPopup = async (trigger: Element, popup: Element) => {
    if (isFixed(popup)) return;
    const triggerElements = getTriggerElements(trigger);
    const triggerTop = getBounds(triggerElements).top + window.scrollY;
    window.scrollTo({ top: triggerTop - popupMargin, behavior: "instant" });
    // Popups reposition after the scroll event, in the next frame.
    await nextFrame();
    await nextFrame();
    const { top, bottom } = getBounds([...triggerElements, popup]);
    const offset = (window.innerHeight - (bottom - top)) / 2;
    // A popup taller than the viewport keeps the trigger in view.
    if (offset <= popupMargin) return;
    window.scrollTo({
      top: top + window.scrollY - offset,
      behavior: "instant",
    });
  };

  const getPopup = (trigger: Element) => {
    const id = trigger.getAttribute("aria-controls");
    if (!id) return null;
    return document.getElementById(id);
  };

  // A modal dialog usually opens from a button without popup attributes, so the
  // first button is the trigger when no element exposes a closed popup.
  const getTrigger = () => {
    const popupTrigger = document.querySelector(
      "[aria-haspopup]:not([aria-haspopup=false])[aria-expanded=false]",
    );
    return popupTrigger ?? document.querySelector("button");
  };

  // Opens the popup with a click on its trigger, as a person would. The click
  // events are not trusted, so the page stays inactive and its popup does not
  // take focus from the docs page.
  const openPopup = async () => {
    const trigger = getTrigger();
    if (!trigger) return;
    const pointerInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      pointerType: "mouse",
      isPrimary: true,
    };
    const downInit = { ...pointerInit, buttons: 1 };
    // Components open popups on different events, such as Combobox on mousedown
    // and Disclosure on click.
    trigger.dispatchEvent(new PointerEvent("pointerdown", downInit));
    trigger.dispatchEvent(new MouseEvent("mousedown", downInit));
    trigger.dispatchEvent(new PointerEvent("pointerup", pointerInit));
    trigger.dispatchEvent(new MouseEvent("mouseup", pointerInit));
    trigger.dispatchEvent(new MouseEvent("click", pointerInit));
    // Popups render and position themselves in the next frames.
    await nextFrame();
    await nextFrame();
    if (trigger.getAttribute("aria-expanded") !== "true") return;
    const popup = getPopup(trigger);
    if (!popup) return;
    await scrollToPopup(trigger, popup);
  };

  // Hovers the trigger, as a person would, for a popup that opens on hover. The
  // events are not trusted, so the page stays inactive. The popup opens after
  // its own show delay, like after a hover by a person, so the card shows the
  // page without waiting for it.
  const hoverTrigger = () => {
    const trigger = getTrigger();
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const mouseInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    };
    const pointerInit = { ...mouseInit, pointerType: "mouse", isPrimary: true };
    // Enter events don't bubble.
    trigger.dispatchEvent(new PointerEvent("pointerover", pointerInit));
    trigger.dispatchEvent(
      new PointerEvent("pointerenter", { ...pointerInit, bubbles: false }),
    );
    trigger.dispatchEvent(new MouseEvent("mouseover", mouseInit));
    trigger.dispatchEvent(
      new MouseEvent("mouseenter", { ...mouseInit, bubbles: false }),
    );
    // Ariakit opens hover popups only after the mouse moves, which it reads
    // from a change of the screen position.
    const moved = { screenX: 1, screenY: 1 };
    trigger.dispatchEvent(
      new PointerEvent("pointermove", { ...pointerInit, ...moved }),
    );
    trigger.dispatchEvent(
      new MouseEvent("mousemove", { ...mouseInit, ...moved }),
    );
  };

  // The preview island marks the root once the example has mounted, so the
  // trigger handles the click.
  const onHydrated = (callback: () => void) => {
    if (root.hasAttribute("data-preview-hydrated")) {
      callback();
      return;
    }
    const observer = new MutationObserver(() => {
      if (!root.hasAttribute("data-preview-hydrated")) return;
      observer.disconnect();
      callback();
    });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-preview-hydrated"],
    });
    // A page without islands, such as a static preview, has nothing to hydrate.
    document.addEventListener("DOMContentLoaded", () => {
      if (document.querySelector("astro-island")) return;
      observer.disconnect();
      callback();
    });
  };

  // The stylesheet stops the vertical scrolling of the root scroller of an
  // inactive page, so the browser passes its vertical wheel scrolling to the
  // docs page. Inner scroll containers still scroll, so their wheel events go
  // to the card instead. A container with contained overscroll, such as a
  // popover, also keeps the wheel from the docs page when its content fits.
  const isScrollContainer = (element: Element) => {
    const style = getComputedStyle(element);
    const scrollsY =
      /auto|scroll/.test(style.overflowY) &&
      (element.scrollHeight > element.clientHeight ||
        style.overscrollBehaviorY !== "auto");
    const scrollsX =
      /auto|scroll/.test(style.overflowX) &&
      (element.scrollWidth > element.clientWidth ||
        style.overscrollBehaviorX !== "auto");
    return scrollsY || scrollsX;
  };
  const isInScrollContainer = (target: EventTarget | null) => {
    let element = target instanceof Element ? target : null;
    while (element && element !== document.body) {
      if (isScrollContainer(element)) return true;
      element = element.parentElement;
    }
    // An inactive root still scrolls horizontally, and Safari then keeps
    // vertical wheel scrolling in it. Other browsers would pass it on
    // themselves, but the card scrolls the docs page for all of them.
    const { overflowX } = getComputedStyle(root);
    if (!/auto|scroll/.test(overflowX)) return false;
    return root.scrollWidth > root.clientWidth;
  };
  // A horizontal scroll does not move the docs page, so an inactive page lets
  // it through and asks the card to activate the page, as a click on the card
  // does. The page then scrolls vertically too.
  const requestActivation = () => {
    window.parent.postMessage({ type, action: "activate" }, "*");
  };
  // The root takes part too, since an inactive root only stops vertically. A
  // container with contained overscroll, such as a popover, keeps a horizontal
  // scroll from its ancestors.
  const scrollsHorizontally = (target: EventTarget | null) => {
    let element = target instanceof Element ? target : null;
    while (element) {
      const style = getComputedStyle(element);
      if (/auto|scroll/.test(style.overflowX)) {
        if (element.scrollWidth > element.clientWidth) return true;
        if (style.overscrollBehaviorX !== "auto") return false;
      }
      element = element.parentElement;
    }
    return false;
  };
  // A wheel gesture is a run of events close in time, such as a swipe on a
  // trackpad with its momentum. It scrolls horizontally once it moved more
  // sideways than up or down, so a vertical swipe that drifts sideways still
  // scrolls the docs page. Trackpads start a gesture with deltas of a pixel or
  // two, so a gesture that leans sideways stays undecided until it moves
  // further.
  let wheelX = 0;
  let wheelY = 0;
  let wheelTime = Number.NEGATIVE_INFINITY;
  const getWheelDirection = (event: WheelEvent) => {
    if (event.timeStamp - wheelTime > 200) {
      wheelX = 0;
      wheelY = 0;
    }
    wheelTime = event.timeStamp;
    // Browsers on Windows and Linux can report a wheel with Shift, which
    // scrolls horizontally, as a vertical delta.
    const shifted = event.shiftKey && !event.deltaX;
    // Lines and pages are whole steps of a mouse wheel.
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 40;
    wheelX += Math.abs(shifted ? event.deltaY : event.deltaX) * scale;
    wheelY += Math.abs(shifted ? 0 : event.deltaY) * scale;
    if (wheelX <= wheelY) return "vertical";
    if (wheelX < 10) return "undecided";
    return "horizontal";
  };
  window.addEventListener(
    "wheel",
    (event) => {
      if (root.hasAttribute("data-preview-active")) return;
      // Pinch zoom on trackpads sends wheel events with ctrlKey.
      if (event.ctrlKey) return;
      const direction = getWheelDirection(event);
      if (direction !== "vertical" && scrollsHorizontally(event.target)) {
        if (direction === "horizontal") {
          requestActivation();
          return;
        }
        // The first deltas of a horizontal gesture would scroll the docs page a
        // few pixels, so they scroll nothing until the direction is clear.
        // Preventing them, instead of letting them through, keeps the later
        // events of the gesture cancelable.
        event.preventDefault();
        return;
      }
      if (!isInScrollContainer(event.target)) return;
      event.preventDefault();
      window.parent.postMessage(
        {
          type,
          action: "scroll",
          deltaX: event.deltaX,
          deltaY: event.deltaY,
          deltaMode: event.deltaMode,
        },
        "*",
      );
    },
    { capture: true, passive: false },
  );

  // Stopping a container hides its scrollbar. A classic scrollbar takes room,
  // so the content would reflow, as on a laptop with a touch screen. Phones and
  // tablets show overlay scrollbars, which take none.
  const hasClassicScrollbars = () => {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position: fixed; width: 100px; height: 100px; overflow: scroll; visibility: hidden";
    document.body.appendChild(probe);
    const classic = probe.offsetWidth > probe.clientWidth;
    probe.remove();
    return classic;
  };
  const hasScrollOverflow = (element: Element) => {
    const style = getComputedStyle(element);
    return (
      /auto|scroll/.test(style.overflowX) || /auto|scroll/.test(style.overflowY)
    );
  };

  // A touch cannot pass its scrolling to the docs page like the wheel. On a
  // touch screen, an inactive page stops its scroll containers, and the site
  // stylesheet lets their overscroll reach the docs page. The browser then
  // scrolls the docs page, as it does over the stopped root. The browser picks
  // the scroller when a touch starts, and iOS Safari cancels the touch if that
  // scroller stops during it, so the containers stop before any touch. This
  // includes containers whose content fits, since it can overflow later without
  // a DOM change, such as when the viewport rotates.
  const touchScreen = window.matchMedia("(any-pointer: coarse)");
  const scrollLocked = new Set<Element>();
  let lockable = false;
  const updateScrollLock = () => {
    const locked = lockable && !root.hasAttribute("data-preview-active");
    for (const element of scrollLocked) {
      if (locked && element.isConnected) continue;
      element.removeAttribute("data-preview-scroll-lock");
      scrollLocked.delete(element);
    }
    if (!locked) return;
    for (const element of document.body.querySelectorAll("*")) {
      if (scrollLocked.has(element)) continue;
      if (!hasScrollOverflow(element)) continue;
      element.setAttribute("data-preview-scroll-lock", "");
      scrollLocked.add(element);
    }
  };
  // A burst of changes updates the lock once.
  let scrollLockFrame = 0;
  const scheduleScrollLock = () => {
    if (scrollLockFrame) return;
    scrollLockFrame = requestAnimationFrame(() => {
      scrollLockFrame = 0;
      updateScrollLock();
    });
  };
  // The page becomes active or inactive, and scroll containers such as popups
  // appear, with DOM changes. The resizing attribute comes with a resize, which
  // schedules the lock already.
  const scrollLockObserver = new MutationObserver((records) => {
    const changed = records.some(
      (record) =>
        record.attributeName !== "data-preview-scroll-lock" &&
        record.attributeName !== resizingAttribute,
    );
    if (!changed) return;
    scheduleScrollLock();
  });
  const observeScrollLock = () => {
    scrollLockObserver.disconnect();
    lockable = touchScreen.matches && !hasClassicScrollbars();
    if (lockable) {
      scrollLockObserver.observe(root, {
        attributes: true,
        childList: true,
        subtree: true,
      });
    }
    updateScrollLock();
  };
  // A touch that scrolls the page or one of its containers, and moves more
  // sideways than up or down, activates the page. Changing the overflow of the
  // scroller during the touch could cancel it in iOS Safari, as stopping it
  // does, so the page asks for activation once the touch ends.
  let touchStart: { target: Node; x: number; y: number } | null = null;
  let touchScrolled = false;
  window.addEventListener(
    "touchstart",
    (event) => {
      if (!event.isTrusted) return;
      touchScrolled = false;
      touchStart = null;
      // A pinch zoom with more fingers does not scroll a container.
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (!touch) return;
      if (!(event.target instanceof Node)) return;
      touchStart = { target: event.target, x: touch.clientX, y: touch.clientY };
    },
    { capture: true, passive: true },
  );
  // Scroll events on elements don't bubble, so the listener captures them.
  window.addEventListener(
    "scroll",
    (event) => {
      if (!touchStart) return;
      const scroller = event.target === document ? root : event.target;
      if (!(scroller instanceof Element)) return;
      if (!scroller.contains(touchStart.target)) return;
      touchScrolled = true;
    },
    { capture: true, passive: true },
  );
  const onTouchEnd = (event: TouchEvent) => {
    if (event.touches.length) return;
    const start = touchStart;
    const scrolled = touchScrolled;
    touchStart = null;
    touchScrolled = false;
    if (!start || !scrolled) return;
    if (root.hasAttribute("data-preview-active")) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const movedX = Math.abs(touch.clientX - start.x);
    const movedY = Math.abs(touch.clientY - start.y);
    if (movedX <= movedY) return;
    requestActivation();
  };
  window.addEventListener("touchend", onTouchEnd, true);
  window.addEventListener("touchcancel", onTouchEnd, true);

  // Hydration would report the attribute on server-rendered containers as a
  // mismatch, so the lock waits for the preview island to hydrate. Next.js
  // pages don't mark the root, so React can still report it there, but only
  // development builds do.
  onHydrated(() => {
    observeScrollLock();
    touchScreen.addEventListener("change", observeScrollLock);
    // A media query can make an element a scroll container.
    window.addEventListener("resize", scheduleScrollLock);
  });

  // The DOM types do not include the Navigation API yet. Unlike history, it
  // only moves through the entries of this frame, so the back button never
  // moves the docs page.
  interface FrameNavigation extends EventTarget {
    currentEntry: unknown;
    canGoBack: boolean;
    canGoForward: boolean;
    back: () => unknown;
    forward: () => unknown;
  }
  const isFrameNavigation = (value: unknown): value is FrameNavigation => {
    return !!value && typeof value === "object" && "canGoBack" in value;
  };
  // WebKit can expose the API with entries and events disabled in frames, which
  // leaves the current entry empty.
  const navigation =
    "navigation" in window &&
    isFrameNavigation(window.navigation) &&
    window.navigation.currentEntry != null
      ? window.navigation
      : undefined;

  // WebKit adds no session history entries for history.pushState() in frames,
  // so history.back() there moves the docs page. Without the Navigation API,
  // the frame keeps its own entries and restores one the way a back button
  // would: it replaces the current entry and fires popstate, which client-side
  // routers, such as the Next.js App Router, handle. WebKit also keeps
  // history.state empty in frames, so each entry stores the state that the
  // router passed. The entries belong to the current document, so a reload
  // starts them again from the current entry.
  interface FrameEntry {
    url: string;
    state: unknown;
  }
  const pushState = history.pushState.bind(history);
  const replaceState = history.replaceState.bind(history);
  const getCurrentEntry = (state: unknown): FrameEntry => {
    return { url: location.href, state };
  };
  const entries = [getCurrentEntry(history.state)];
  let index = 0;
  const restoreEntry = (nextIndex: number) => {
    const entry = entries[nextIndex];
    if (!entry) return;
    index = nextIndex;
    replaceState(entry.state, "", entry.url);
    window.dispatchEvent(new PopStateEvent("popstate", { state: entry.state }));
  };
  const canGoBack = () => (navigation ? navigation.canGoBack : index > 0);
  const canGoForward = () => {
    return navigation ? navigation.canGoForward : index < entries.length - 1;
  };

  const postLocation = () => {
    window.parent.postMessage(
      {
        type,
        action: "location",
        href: location.href,
        loaded: document.readyState === "complete",
        opening,
        canGoBack: canGoBack(),
        canGoForward: canGoForward(),
      },
      "*",
    );
  };
  // Also reports client-side routing, such as the Next.js App Router.
  if (navigation) {
    navigation.addEventListener("currententrychange", postLocation);
  } else {
    history.pushState = (...args) => {
      pushState(...args);
      entries.splice(index + 1, entries.length, getCurrentEntry(args[0]));
      index += 1;
      postLocation();
    };
    history.replaceState = (...args) => {
      replaceState(...args);
      entries[index] = getCurrentEntry(args[0]);
      postLocation();
    };
    const withoutHash = (url: string) => url.replace(/#.*$/, "");
    window.addEventListener("popstate", (event) => {
      const entry = entries[index];
      if (event.isTrusted && entry) {
        if (withoutHash(entry.url) === withoutHash(location.href)) {
          // Fragment navigations also fire popstate. They stay on the current
          // entry and keep its router state.
          entries[index] = { url: location.href, state: entry.state };
        } else {
          // A native traversal, such as the browser back button, moves to an
          // entry that the list cannot place, so the list starts again from it.
          entries.splice(0, entries.length, getCurrentEntry(event.state));
          index = 0;
        }
      }
      postLocation();
    });
    window.addEventListener("hashchange", postLocation);
  }
  window.addEventListener("load", postLocation);

  const setProperty = (property: string, value: string | null) => {
    if (value) {
      root.style.setProperty(property, value);
    } else {
      root.style.removeProperty(property);
    }
  };

  // Matches the theme script of the site, which reads the same values from
  // storage in same-origin previews.
  const applyTheme = (theme: object) => {
    const read = (key: string) => {
      const value: unknown = Reflect.get(theme, key);
      return typeof value === "string" ? value : null;
    };
    const mode = read("mode");
    if (mode === "light" || mode === "dark") {
      root.dataset.theme = mode;
      root.style.colorScheme = mode;
    } else {
      delete root.dataset.theme;
      root.style.removeProperty("color-scheme");
    }
    setProperty("--color-brand", read("brand"));
    setProperty("--radius", read("radius"));
    const canvas = read("canvas");
    if (canvas) {
      root.dataset.canvas = canvas;
    } else {
      delete root.dataset.canvas;
    }
  };

  // The page that embeds the frame sends the resize message a frame before the
  // frame takes its new size. The page computes its styles for that size before
  // the resize event, or right after it in a frame from another process, so the
  // transitions come back two frames after the event. The rule stays in the
  // page, and an attribute turns it on, because a style sheet that comes or
  // goes lays out the whole page again. An adopted style sheet adds no element
  // that a framework could find while it hydrates the page.
  const resizingSheet = new CSSStyleSheet();
  const resizing = `:root[${resizingAttribute}]`;
  resizingSheet.replaceSync(
    `${resizing} *, ${resizing} *::before, ${resizing} *::after { transition: none !important; }`,
  );
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, resizingSheet];
  let endResizeWithoutTransitions: (() => void) | undefined;
  const resizeWithoutTransitions = () => {
    endResizeWithoutTransitions?.();
    root.toggleAttribute(resizingAttribute, true);
    let frame = 0;
    let timeout = 0;
    const end = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      window.removeEventListener("resize", onResize);
      root.removeAttribute(resizingAttribute);
      endResizeWithoutTransitions = undefined;
    };
    const onResize = () => {
      window.removeEventListener("resize", onResize);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(end);
      });
    };
    window.addEventListener("resize", onResize);
    // The frame can keep its size, such as when its card changes width again
    // before the frame takes the new size.
    timeout = window.setTimeout(end, 500);
    endResizeWithoutTransitions = end;
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    const data: unknown = event.data;
    if (!data || typeof data !== "object") return;
    if (!("type" in data) || data.type !== type) return;
    if (!("action" in data)) return;
    switch (data.action) {
      case "sync":
        postLocation();
        postActive();
        postSize();
        break;
      case "back":
        if (!canGoBack()) break;
        if (navigation) {
          navigation.back();
        } else {
          restoreEntry(index - 1);
        }
        break;
      case "forward":
        if (!canGoForward()) break;
        if (navigation) {
          navigation.forward();
        } else {
          restoreEntry(index + 1);
        }
        break;
      case "reload":
        location.reload();
        break;
      case "activate":
        activated = true;
        updateActive();
        break;
      case "deactivate":
        activated = false;
        movedOn = true;
        updateActive();
        break;
      case "theme":
        if ("theme" in data && data.theme && typeof data.theme === "object") {
          applyTheme(data.theme);
        }
        break;
      case "resize":
        resizeWithoutTransitions();
        break;
      case "compact":
        root.toggleAttribute("data-preview-compact", true);
        if ("fontSize" in data && typeof data.fontSize === "string") {
          setProperty("font-size", data.fontSize);
        }
        break;
    }
  });

  // The content element can be taller than its content, since a page leaves
  // room for popups and centers the example in the viewport. So the box comes
  // from the elements in its flow, which depends on neither the frame nor that
  // room.
  const getContentBox = (content: Element) => {
    let top = Number.POSITIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;
    const visit = (parent: Element) => {
      for (const element of parent.children) {
        const { display, position, marginTop, marginBottom } =
          getComputedStyle(element);
        if (display === "none") continue;
        if (position === "absolute") continue;
        if (position === "fixed") continue;
        // Elements such as framework islands can render no box of their own.
        if (display === "contents") {
          visit(element);
          continue;
        }
        observeSize(element);
        const rect = element.getBoundingClientRect();
        if (!rect.height) continue;
        top = Math.min(top, rect.top - Number.parseFloat(marginTop));
        bottom = Math.max(
          bottom,
          rect.bottom + Number.parseFloat(marginBottom),
        );
      }
    };
    visit(content);
    // Keeps the current height until the page renders its content.
    if (bottom < top) return null;
    const { paddingTop, paddingBottom } = getComputedStyle(content);
    return {
      offset: top - content.getBoundingClientRect().top,
      bottom: bottom + window.scrollY,
      height: Math.ceil(
        bottom -
          top +
          Number.parseFloat(paddingTop) +
          Number.parseFloat(paddingBottom),
      ),
    };
  };

  // The frame height that fits the popups open now. Popups are out of flow, so
  // a short frame would clip them. The room stays until the popups close, since
  // a popup that fits the taller frame would not fit once the frame shrinks.
  let popupRoom = 0;
  // The page centers the example, which would move the trigger away from the
  // room that the frame adds below it.
  let pinnedContent: HTMLElement | undefined;
  const pinContent = (content: HTMLElement, offset: number) => {
    if (pinnedContent) return;
    pinnedContent = content;
    // A column centers the example with justify-content, and a row with
    // align-items.
    const column = getComputedStyle(content).flexDirection.startsWith("column");
    const property = column ? "justify-content" : "align-items";
    content.style.setProperty(property, "flex-start");
    content.style.paddingTop = `${Math.max(0, offset)}px`;
  };
  const getOpenPopups = () => {
    const popups = document.querySelectorAll("[data-dialog]");
    return Array.from(popups, (popup) => {
      return { popup, rect: popup.getBoundingClientRect() };
    }).filter(({ rect }) => rect.height > 0);
  };
  const scrollsContent = (popup: Element) => {
    return [popup, ...popup.querySelectorAll("*")].some((element) => {
      if (element.scrollHeight <= element.clientHeight) return false;
      return /auto|scroll/.test(getComputedStyle(element).overflowY);
    });
  };
  // Like the popup room, this stays until the popups close, since the popup can
  // fit its content once the frame grows.
  let scrollingPopup = false;

  // Removing the pin as the popups close would center the example in the tall
  // frame until the card shrinks it, so the pin stays until the frame takes the
  // reported height. A height that the frame already has resizes nothing.
  let cancelUnpin: (() => void) | undefined;
  const scheduleUnpin = () => {
    if (cancelUnpin) return;
    const unpin = () => {
      cancelUnpin?.();
      pinnedContent?.style.removeProperty("justify-content");
      pinnedContent?.style.removeProperty("align-items");
      pinnedContent?.style.removeProperty("padding-top");
      pinnedContent = undefined;
      // The page measured the pinned content, which can differ from the
      // centered content in a frame taller than its content.
      scheduleSize();
    };
    if (window.innerHeight === reportedHeight) {
      unpin();
      return;
    }
    // The frame may keep its height, such as at its minimum height.
    const timeout = window.setTimeout(unpin, 100);
    window.addEventListener("resize", unpin);
    cancelUnpin = () => {
      cancelUnpin = undefined;
      clearTimeout(timeout);
      window.removeEventListener("resize", unpin);
    };
  };

  let reportedHeight: number | null | undefined;
  let reportedScrollingPopup = false;
  let reportedPopupRoom = false;
  const postSize = () => {
    const height = reportedHeight;
    if (height === undefined) return;
    window.parent.postMessage(
      {
        type,
        action: "size",
        height,
        scrollingPopup: reportedScrollingPopup,
        popupRoom: reportedPopupRoom,
      },
      "*",
    );
  };
  // A classic horizontal scrollbar on a page wider than its frame covers the
  // bottom of the frame. The page adds this height to the bottom padding of its
  // content, so the measured box includes the scrollbar and the example stays
  // centered above it. Viewport units ignore the scrollbar, and its height
  // depends only on the width of the page, so the room doesn't change with the
  // frame height.
  const updateScrollbarRoom = () => {
    const height = Math.max(0, window.innerHeight - root.clientHeight);
    setProperty("--preview-scrollbar-height", height ? `${height}px` : null);
    return height;
  };
  const getFrameHeight = () => {
    const content = document.querySelector("[data-preview-content]");
    if (!(content instanceof HTMLElement)) return null;
    const popups = getOpenPopups();
    if (!popups.length) {
      popupRoom = 0;
      scrollingPopup = false;
    }
    const scrollbarRoom = updateScrollbarRoom();
    const box = getContentBox(content);
    if (!box) return reportedHeight;
    for (const { popup, rect } of popups) {
      observeSize(popup);
      if (!scrollingPopup && scrollsContent(popup)) {
        scrollingPopup = true;
        pinContent(content, box.offset);
      }
      if (rect.top >= 0 && rect.bottom <= root.clientHeight) continue;
      pinContent(content, box.offset);
      // The popup fits below the example wherever it opens from.
      const room = box.bottom + rect.height + popupMargin + scrollbarRoom;
      popupRoom = Math.max(popupRoom, Math.ceil(room));
    }
    return Math.max(box.height, popupRoom);
  };
  const updateSize = () => {
    const height = getFrameHeight();
    const changed =
      height !== reportedHeight ||
      scrollingPopup !== reportedScrollingPopup ||
      !!popupRoom !== reportedPopupRoom;
    if (changed) {
      reportedHeight = height;
      reportedScrollingPopup = scrollingPopup;
      reportedPopupRoom = !!popupRoom;
      postSize();
    }
    if (!pinnedContent) return;
    if (popupRoom || scrollingPopup) {
      cancelUnpin?.();
      return;
    }
    scheduleUnpin();
  };
  const sizeObserver = new ResizeObserver(updateSize);
  const sizeObserved = new WeakSet<Element>();
  const observeSize = (element: Element) => {
    if (sizeObserved.has(element)) return;
    sizeObserved.add(element);
    sizeObserver.observe(element);
  };
  // Popups render and position themselves in the next frames. A burst of
  // changes updates the size once, even in an example that changes on every
  // frame.
  let sizeFrame = 0;
  const scheduleSize = () => {
    if (sizeFrame) return;
    sizeFrame = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        sizeFrame = 0;
        updateSize();
      });
    });
  };
  // Reports before the load event reveals the frame, so the frame changes
  // height behind the loader. A client-side route replaces the elements in the
  // flow, which the size observer can't report.
  document.addEventListener("DOMContentLoaded", () => {
    updateSize();
    if (!document.querySelector("[data-preview-content]")) return;
    const mutationObserver = new MutationObserver(scheduleSize);
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-open", "data-enter", "hidden"],
    });
    window.addEventListener("transitionend", scheduleSize, true);
    window.addEventListener("animationend", scheduleSize, true);
    // A media query can change only a margin or padding that the page measures,
    // which resizes none of the observed boxes.
    window.addEventListener("resize", scheduleSize);
    // A horizontal scrollbar can appear or go away without resizing any of the
    // observed boxes, such as when an element out of the flow moves past the
    // edge of the page. The visual viewport excludes the scrollbar.
    window.visualViewport?.addEventListener("resize", scheduleSize);
  });

  const finishOpening = () => {
    if (!opening) return;
    opening = false;
    postLocation();
  };

  if (opening) {
    onHydrated(async () => {
      if (openOnHover) {
        hoverTrigger();
      } else {
        await openPopup();
      }
      finishOpening();
    });
    // A page that fails to hydrate, such as one whose example throws, stops
    // waiting so the card shows it. A timer would also show a page that
    // hydrates slowly, which happens long after it loads on a slow network.
    window.addEventListener("astro:hydration-error", finishOpening);
    // Errors after hydration, such as a ResizeObserver loop while the popup
    // opens, do not end the wait before the page scrolls to the popup.
    window.addEventListener("error", () => {
      if (root.hasAttribute("data-preview-hydrated")) return;
      finishOpening();
    });
  }

  // The card waits for the reports of a page with this marker instead of the
  // load event of its frame. It falls back to the load event for a page whose
  // setup stopped before this point.
  root.dataset.previewEmbedded = "";
  // Reports while the page still parses, so the card sends the theme before the
  // frame renders and before the page reports its load.
  postLocation();
}

function hasTypes(
  data: object,
  types: Record<string, "string" | "number" | "boolean">,
) {
  return Object.entries(types).every(([key, type]) => {
    return typeof Reflect.get(data, key) === type;
  });
}

/**
 * Checks whether a message comes from a preview frame. The frame can navigate
 * to any document, so the card checks every field it reads.
 */
export function isPreviewFrameMessage(
  data: unknown,
): data is PreviewFrameMessage {
  if (!data || typeof data !== "object") return false;
  if (!("type" in data) || data.type !== PREVIEW_MESSAGE_TYPE) return false;
  if (!("action" in data)) return false;
  if (data.action === "location") {
    const opening: unknown = Reflect.get(data, "opening");
    if (opening !== undefined && typeof opening !== "boolean") return false;
    return hasTypes(data, {
      href: "string",
      loaded: "boolean",
      canGoBack: "boolean",
      canGoForward: "boolean",
    });
  }
  if (data.action === "scroll") {
    return hasTypes(data, {
      deltaX: "number",
      deltaY: "number",
      deltaMode: "number",
    });
  }
  if (data.action === "activate") return true;
  if (data.action === "escape") return true;
  if (data.action === "active") {
    return hasTypes(data, { active: "boolean" });
  }
  if (data.action === "size") {
    const height: unknown = Reflect.get(data, "height");
    if (height !== null && !Number.isFinite(height)) return false;
    return hasTypes(data, { scrollingPopup: "boolean", popupRoom: "boolean" });
  }
  return false;
}

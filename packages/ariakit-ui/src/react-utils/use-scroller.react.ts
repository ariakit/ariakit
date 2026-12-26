import * as ak from "@ariakit/react";
import { useMergeRefs, useSafeLayoutEffect } from "@ariakit/react-utils";
import {
  getActiveElement,
  getAllTabbableIn,
  getDocument,
  getFirstTabbableIn,
  getWindow,
  isTabbable,
} from "@ariakit/utils";
import * as React from "react";

// Bundlers replace `process.env.NODE_ENV`, so projects need no Node.js types.
declare const process: { env: { NODE_ENV?: string } };

// Firefox keeps a scroll timeline inactive while the content overflows by less
// than a pixel, which the rounded sizes report as 1px.
const MIN_OVERFLOW = 1;

// The attributes that can make an element in the area a tab stop or not. A
// class or a style can hide it.
const TAB_STOP_ATTRIBUTES = [
  "class",
  "contenteditable",
  "disabled",
  "hidden",
  "href",
  "inert",
  "open",
  "style",
  "tabindex",
];

type ScrollerNameProps = Pick<
  React.AriaAttributes,
  "aria-label" | "aria-labelledby"
>;

interface ScrollerElementProps extends ScrollerNameProps {
  ref?: React.Ref<HTMLElement>;
  role?: React.AriaRole;
  tabIndex?: number;
}

interface ScrollerState {
  /** The axes on which the content overflows, such as `"x y"`. */
  overflow: string;
  /** Whether the area overflows and holds no tab stop. */
  stop: boolean;
  /** Whether the element has no role of its own, so it can't have a name. */
  generic: boolean;
}

function canScroll(overflow: string) {
  return overflow === "auto" || overflow === "scroll";
}

function getScrollOverflow(element: HTMLElement, style: CSSStyleDeclaration) {
  const { scrollWidth, clientWidth, scrollHeight, clientHeight } = element;
  const axes: string[] = [];
  if (canScroll(style.overflowX) && scrollWidth - clientWidth > MIN_OVERFLOW) {
    axes.push("x");
  }
  if (
    canScroll(style.overflowY) &&
    scrollHeight - clientHeight > MIN_OVERFLOW
  ) {
    axes.push("y");
  }
  return axes.join(" ");
}

function isPainted(element: Element) {
  return element.checkVisibility({ visibilityProperty: true });
}

function getTabStopIn(area: HTMLElement) {
  const first = getFirstTabbableIn(area);
  if (!first) return null;
  if (isPainted(first)) return first;
  // The content of an area that is invisible itself says nothing about what
  // people can reach once the area shows.
  if (!isPainted(area)) return first;
  // Only an invisible first element needs the search through all of them.
  return getAllTabbableIn(area).find(isPainted) ?? null;
}

function isSameName(a: ScrollerNameProps, b: ScrollerNameProps) {
  if (a["aria-label"] !== b["aria-label"]) return false;
  return a["aria-labelledby"] === b["aria-labelledby"];
}

/** Returns the name of the dialog or popup around the element. */
function useDialogName(element: HTMLElement | null, enabled: boolean) {
  const [name, setName] = React.useState<ScrollerNameProps>({});
  useSafeLayoutEffect(() => {
    if (!enabled) return;
    const dialog = element?.closest("[data-dialog]");
    if (!dialog) return;
    const update = () => {
      const next: ScrollerNameProps = {
        "aria-label": dialog.getAttribute("aria-label") ?? undefined,
        "aria-labelledby": dialog.getAttribute("aria-labelledby") ?? undefined,
      };
      setName((current) => (isSameName(current, next) ? current : next));
    };
    update();
    const observer = new (getWindow(dialog).MutationObserver)(update);
    // The heading can mount after the popup.
    observer.observe(dialog, {
      attributeFilter: ["aria-label", "aria-labelledby"],
    });
    return () => observer.disconnect();
  }, [element, enabled]);
  return name;
}

/** Publishes the space of classic scrollbars, which the fades leave alone. */
function setScrollbarGutter(element: HTMLElement, style: CSSStyleDeclaration) {
  const getBorder = (side: "Left" | "Right" | "Bottom" | "Top") =>
    Number.parseFloat(style[`border${side}Width`]) || 0;
  const setLength = (side: string, length: number) => {
    const property = `--scroller-gutter-${side}`;
    // Borders can be fractional, and overlay scrollbars take no space.
    const value = length >= 1 ? `${Math.round(length)}px` : "";
    if (element.style.getPropertyValue(property) === value) return;
    element.style.setProperty(property, value);
  };
  const { offsetWidth, clientWidth, clientLeft } = element;
  const { offsetHeight, clientHeight } = element;
  // Browsers can put the vertical scrollbar on the left in right-to-left text.
  const left = clientLeft - getBorder("Left");
  const bars = offsetWidth - clientWidth - getBorder("Left");
  setLength("left", left);
  setLength("right", bars - getBorder("Right") - left);
  setLength(
    "bottom",
    offsetHeight - clientHeight - getBorder("Top") - getBorder("Bottom"),
  );
}

function isSameState(a: ScrollerState | null, b: ScrollerState) {
  if (!a) return false;
  if (a.overflow !== b.overflow) return false;
  return a.stop === b.stop && a.generic === b.generic;
}

/**
 * Calls `onChange` when the size or the content of a scroll area can have
 * changed, before the browser paints. Returns a function that stops it.
 */
export function observeScroller(
  element: HTMLElement,
  onChange: () => void,
  attributes?: string[],
) {
  const win = getWindow(element);
  // The content changes the scroll size, but not the size of the area.
  const resizeObserver = new win.ResizeObserver(onChange);
  resizeObserver.observe(element);
  for (const child of element.children) {
    resizeObserver.observe(child);
  }
  const mutationObserver = new win.MutationObserver((records) => {
    for (const record of records) {
      if (record.target !== element) continue;
      for (const node of record.removedNodes) {
        if (!(node instanceof win.Element)) continue;
        resizeObserver.unobserve(node);
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof win.Element)) continue;
        resizeObserver.observe(node);
      }
    }
    onChange();
  });
  mutationObserver.observe(element, {
    childList: true,
    subtree: true,
    characterData: true,
    ...(attributes && { attributeFilter: attributes }),
  });
  return () => {
    resizeObserver.disconnect();
    mutationObserver.disconnect();
  };
}

export interface UseScrollerOptions {
  /** Whether the element can scroll. Defaults to `true`. */
  enabled?: boolean;
  /**
   * The name of the area when its props have none. `dialog` is the name of the
   * dialog or popup around the area.
   */
  name?: ScrollerNameProps | "dialog";
}

/**
 * Adds the behavior that every scroll area needs to its props. While the area
 * overflows and holds no tab stop, it's a tab stop itself, as in Chrome, so
 * keyboard users can scroll it in every browser. It then needs a name, which it
 * exposes with the `group` role. Otherwise, it leaves the tab order, also in
 * Firefox, which adds a stop to every area that overflows. An explicit
 * `tabIndex` or `role` wins.
 *
 * It also marks the axes that overflow with `data-scroller-overflow`, and
 * measures the space of the scrollbars, which the CSS of the scroller style
 * recipe reads.
 */
export function useScroller<P extends ScrollerElementProps>(
  props: P,
  { enabled = true, name }: UseScrollerOptions = {},
) {
  const [element, setElement] = React.useState<HTMLElement | null>(null);
  const [measured, setMeasured] = React.useState<ScrollerState | null>(null);
  const state = enabled ? measured : null;
  const updateRef = React.useRef<() => void>(undefined);
  // Whether this hook, and not the caller, sets the attribute now.
  const ownsRoleRef = React.useRef(false);
  const ownsTabIndexRef = React.useRef(false);
  const ref = useMergeRefs(setElement, props.ref);

  useSafeLayoutEffect(() => {
    if (!element) return;
    if (!enabled) return;
    const win = getWindow(element);
    const tagName = element.tagName.toLowerCase();
    const generic =
      (tagName === "div" || tagName === "span") &&
      (ownsRoleRef.current || !element.hasAttribute("role"));
    let current: ScrollerState | null = null;
    // Remember a tab stop inside, so most checks don't search the content.
    let stopInside: Element | null = null;
    let frame = 0;
    let pressTimer = 0;

    const holdsStop = () => {
      const keepsStop =
        !!stopInside &&
        element.contains(stopInside) &&
        isTabbable(stopInside) &&
        (isPainted(stopInside) || !isPainted(element));
      if (!keepsStop) {
        stopInside = getTabStopIn(element);
      }
      return !!stopInside;
    };

    const update = () => {
      // A hidden area has no sizes and no tab stops. It keeps its state until
      // it shows.
      if (!element.getClientRects().length) return;
      // Nothing in an inert area is a tab stop, such as in a page behind a
      // modal dialog. It keeps its state until it's active again.
      const inertElement = element.closest("[inert]");
      if (inertElement) {
        inertObserver.observe(inertElement, { attributeFilter: ["inert"] });
        return;
      }
      inertObserver.disconnect();
      const style = win.getComputedStyle(element);
      setScrollbarGutter(element, style);
      const overflow = getScrollOverflow(element, style);
      // An area that has focus keeps its tab stop, so focus isn't lost. The
      // items of a composite widget can also leave the tab order while the
      // widget itself has focus.
      const focused = getActiveElement(element) === element;
      const stop =
        focused && current ? current.stop : !!overflow && !holdsStop();
      const next = { overflow, stop, generic };
      if (isSameState(current, next)) return;
      current = next;
      setMeasured(next);
      // A dialog that opens looks for its first tab stop before React renders
      // the new state, so the attribute can't wait for it.
      if (stop && !element.hasAttribute("tabindex")) {
        element.setAttribute("tabindex", "0");
      }
    };

    // Keep the frame that waits, so content that changes in every frame can't
    // put it off.
    const schedule = () => {
      if (frame) return;
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };

    const inertObserver = new win.MutationObserver(schedule);

    // A press on content that can't take focus, such as text or the space
    // between items, would focus the area because of its tabindex. Without the
    // attribute, the press does what it does in any scroll area. The browser
    // moves focus right after the event, before a timer can run.
    const onMouseDown = () => {
      if (!ownsTabIndexRef.current) return;
      if (element.getAttribute("tabindex") !== "-1") return;
      if (getActiveElement(element) === element) return;
      element.removeAttribute("tabindex");
      win.clearTimeout(pressTimer);
      pressTimer = win.setTimeout(() => {
        // A new state can have set or removed the attribute in between.
        if (!ownsTabIndexRef.current) return;
        if (element.hasAttribute("tabindex")) return;
        if (!current?.overflow || current.stop) return;
        element.setAttribute("tabindex", "-1");
      });
    };

    updateRef.current = update;
    // Measure before the first paint, and before a dialog looks for its first
    // tab stop.
    update();
    const stopObserver = observeScroller(
      element,
      schedule,
      TAB_STOP_ATTRIBUTES,
    );
    element.addEventListener("blur", schedule);
    element.addEventListener("mousedown", onMouseDown, true);
    return () => {
      win.cancelAnimationFrame(frame);
      win.clearTimeout(pressTimer);
      inertObserver.disconnect();
      stopObserver();
      element.removeEventListener("blur", schedule);
      element.removeEventListener("mousedown", onMouseDown, true);
      updateRef.current = undefined;
    };
  }, [element, enabled]);

  // An area in a dialog that opens shows without a change of its own.
  const dialogMounted = ak.useStoreState(ak.useDialogContext(), "mounted");
  useSafeLayoutEffect(() => {
    updateRef.current?.();
  }, [dialogMounted]);

  const { role, tabIndex } = props;
  const stop = tabIndex != null ? tabIndex >= 0 : !!state?.stop;
  const generic = !!state?.generic && role == null;
  // ARIA doesn't let an element without a role have a name.
  const named = !generic || stop;
  const hasName = !!(props["aria-label"] || props["aria-labelledby"]);
  const dialogName = useDialogName(element, name === "dialog" && !hasName);
  const defaultName = name === "dialog" ? dialogName : name;
  // The caller's own name stays in server HTML, because a role can come from
  // the render prop.
  const nameProps = hasName ? props : state ? defaultName : undefined;
  const ownsRole = generic && stop;
  const ownsTabIndex = tabIndex == null && !!state?.overflow;
  const label = nameProps?.["aria-label"];
  const labelledBy = nameProps?.["aria-labelledby"];

  useSafeLayoutEffect(() => {
    ownsRoleRef.current = ownsRole;
    ownsTabIndexRef.current = ownsTabIndex;
  }, [ownsRole, ownsTabIndex]);

  React.useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (!element) return;
    if (!stop) return;
    if (!generic) return;
    if (label) return;
    const ids = labelledBy?.split(/\s+/).filter(Boolean) ?? [];
    const doc = getDocument(element);
    if (ids.some((id) => doc.getElementById(id))) return;
    console.warn(
      "A scroll area with only text inside is a tab stop for keyboard users, so it needs a name. Pass `aria-label` or `aria-labelledby`.",
      element,
    );
  }, [element, stop, generic, label, labelledBy]);

  const scrollerProps: P & { "data-scroller-overflow"?: string } = {
    ...props,
    ref,
    role: role ?? (ownsRole ? "group" : undefined),
    tabIndex: tabIndex ?? (state?.stop ? 0 : state?.overflow ? -1 : undefined),
    "aria-label": named ? label : undefined,
    "aria-labelledby": named ? labelledBy : undefined,
    "data-scroller-overflow": state?.overflow,
  };
  return scrollerProps;
}

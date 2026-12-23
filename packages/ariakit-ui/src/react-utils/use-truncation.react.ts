import { useSafeLayoutEffect } from "@ariakit/react-utils";
import { getDocument, getWindow } from "@ariakit/utils";
import * as React from "react";
import { isDocumentOrShadowRoot } from "../utils/is-document-or-shadow-root.ts";
import {
  canPlayMarquee,
  cancelMarquee,
  playMarquee,
  settleMarquee,
  stopMarquee,
} from "../utils/marquee.ts";

/** What text reports to a `TruncationContext` about how its element cuts it. */
export interface TruncationReport {
  /** Whether the element cuts the text off. */
  truncated: boolean;
  /**
   * How far a marquee can move the text toward its start to show its end, in
   * pixels. It's 0 when the text can't move.
   */
  distance: number;
}

/** How the element cuts its text off. */
export interface Truncation extends TruncationReport {
  /**
   * How far the text goes past the end of the line, in pixels. It's 0 unless
   * the element is measured with `measure`, so other text doesn't render again
   * each time its overflow changes by a pixel.
   */
  overflow: number;
}

interface TruncationContextValue {
  setTruncation: (id: string, report: TruncationReport | null) => void;
  /**
   * Whether the text that can move moves now, such as while the tooltip around
   * it would show.
   */
  moving: boolean;
  /** How fast the text moves, in pixels per second. */
  speed: number;
}

/**
 * Lets text report how its element cuts it off, so an element around it, such
 * as the anchor of a tooltip, can react to it and move it.
 */
export const TruncationContext =
  React.createContext<TruncationContextValue | null>(null);

const REST: Truncation = { truncated: false, overflow: 0, distance: 0 };

function isSameReport(a: TruncationReport, b: TruncationReport) {
  return a.truncated === b.truncated && a.distance === b.distance;
}

function isSameTruncation(a: Truncation, b: Truncation) {
  return isSameReport(a, b) && a.overflow === b.overflow;
}

/**
 * Tracks the text that reports through a `TruncationContext` provider with the
 * returned `setTruncation`. `truncated` is `undefined` while no text reports,
 * and otherwise tells whether any of the text is cut off. `moves` tells whether
 * all the text that is cut off can move to show its end, and `distance` is the
 * longest distance that a text can move, in pixels.
 */
export function useTruncationRegistry() {
  const [entries, setEntries] = React.useState<
    ReadonlyMap<string, TruncationReport>
  >(() => new Map());

  const setTruncation = React.useCallback(
    (id: string, report: TruncationReport | null) => {
      setEntries((current) => {
        const previous = current.get(id);
        if (!report && !previous) return current;
        if (report && previous && isSameReport(report, previous)) {
          return current;
        }
        const next = new Map(current);
        if (report) {
          next.set(id, report);
        } else {
          next.delete(id);
        }
        return next;
      });
    },
    [],
  );

  const values = Array.from(entries.values());
  const truncated = entries.size
    ? values.some((entry) => entry.truncated)
    : undefined;
  const moves =
    !!truncated &&
    values.every((entry) => !entry.truncated || entry.distance > 0);
  const distance = Math.max(0, ...values.map((entry) => entry.distance));

  return { truncated, moves, distance, setTruncation };
}

interface Overflow {
  /** How far the content goes past the end of the line, in pixels. */
  inline: number;
  /** Whether the element hides a line of the content. */
  block: boolean;
}

/**
 * How far an element cuts off its content, such as with `truncate`,
 * `line-clamp-*`, or a `$truncate` variant. A marquee moves the content with a
 * transform, which doesn't change the line box, so the scroll width stays the
 * same while the content moves.
 */
function getOverflow(element: HTMLElement): Overflow {
  const inline = Math.max(0, element.scrollWidth - element.clientWidth);
  const overflowY = element.scrollHeight - element.clientHeight;
  if (overflowY <= 0) return { inline, block: false };
  // Glyphs taller than a short line overflow below it by less than half a line,
  // while a hidden line overflows by a whole line.
  const style = getWindow(element).getComputedStyle(element);
  const fontSize = Number.parseFloat(style.fontSize);
  // A line height of "normal" depends on the font and is close to 1.2.
  const lineHeight = Number.parseFloat(style.lineHeight) || fontSize * 1.2;
  return { inline, block: overflowY > lineHeight / 2 };
}

function getReducedMotionQuery(element: HTMLElement) {
  // Some DOM environments lack matchMedia.
  const win: Partial<typeof globalThis> = getWindow(element);
  return win.matchMedia?.("(prefers-reduced-motion: reduce)");
}

/**
 * Aligns the fade and marquee with the computed CSS direction because `:dir()`
 * only follows HTML direction. Positive values move text to the right.
 */
function setTextDirection(element: HTMLElement) {
  const property = "--truncated-text-direction";
  const style = getWindow(element).getComputedStyle(element);
  const value = style.direction === "rtl" ? 1 : -1;
  // A style that changes restyles the element and measures the text again.
  if (Number(style.getPropertyValue(property)) === value) return;
  // Remove stale corrections so they don't mask later changes to HTML
  // direction.
  element.style.removeProperty(property);
  if (Number(style.getPropertyValue(property)) === value) return;
  element.style.setProperty(property, `${value}`);
}

/** Follows style inheritance through assigned slots and shadow hosts. */
function getStyleParent(element: Element): Element | null {
  const { assignedSlot, parentElement, parentNode } = element;
  if (assignedSlot) return assignedSlot;
  if (parentElement) return parentElement;
  if (!parentNode) return null;
  if (!isDocumentOrShadowRoot(parentNode)) return null;
  return "host" in parentNode ? parentNode.host : null;
}

interface DirectionObserver {
  callbacks: Set<() => void>;
  stop: () => void;
}

const directionObservers = new WeakMap<Element, DirectionObserver>();

/**
 * Calls `callback` when an attribute that can change the direction of the text
 * changes on an element that is now around `element`. It doesn't see a CSS
 * direction that changes in another way, such as with a media query, or on an
 * element that comes around it later. The next measure reads the direction that
 * the text has then. Each element around it has one observer, which all the
 * text in it shares. Returns a function that stops it.
 */
function observeDirection(element: Element, callback: () => void): () => void {
  const parent = getStyleParent(element);
  // Some DOM environments lack MutationObserver.
  const win: Partial<typeof globalThis> = getWindow(element);
  if (!parent || !win.MutationObserver) return () => {};
  let entry = directionObservers.get(parent);
  if (!entry) {
    const callbacks = new Set<() => void>();
    const notify = () => {
      for (const callback of callbacks) {
        callback();
      }
    };
    const observer = new win.MutationObserver(notify);
    observer.observe(parent, { attributeFilter: ["dir", "class", "style"] });
    const stopParent = observeDirection(parent, notify);
    const stop = () => {
      observer.disconnect();
      stopParent();
      directionObservers.delete(parent);
    };
    entry = { callbacks, stop };
    directionObservers.set(parent, entry);
  }
  const { callbacks, stop } = entry;
  callbacks.add(callback);
  return () => {
    callbacks.delete(callback);
    if (callbacks.size) return;
    stop();
  };
}

export interface UseTruncationOptions {
  /**
   * Measures the element also outside a `TruncationContext`, and returns how
   * far the text goes past the end of the line in `overflow`, such as for
   * styles that apply only while the text is cut off and follow the part that
   * is cut off.
   */
  measure?: boolean;
  /**
   * An inline element in the element that holds all its text. In a
   * `TruncationContext` that moves its text, such as the anchor of a tooltip
   * that would show, it moves the text toward its start so that its end shows.
   * The CSS of the truncated text style recipe moves it. Text that hides a
   * line, such as with a line clamp, doesn't move, and nothing moves with
   * reduced motion.
   */
  marquee?: HTMLElement | null;
}

/**
 * Measures whether the element cuts off its content and reports it to the
 * nearest `TruncationContext`. Returns how the element cuts the content off. It
 * measures only in a `TruncationContext` or with `measure`, and returns a
 * truncation at rest otherwise. It measures again when the element resizes,
 * when its text or attributes change, and when a font loads. New text, a class,
 * a style, or a font can change the size of the text and keep the size of an
 * element that cuts it off. An element without layout boxes, such as one with
 * `display: none`, counts as if it weren't rendered. An element with
 * `visibility: hidden` keeps its boxes and still counts: its visibility can
 * change through an element around it or a state such as hover, and nothing
 * here would measure it again.
 */
export function useTruncation(
  element: HTMLElement | null,
  { measure = false, marquee = null }: UseTruncationOptions = {},
) {
  const context = React.useContext(TruncationContext);
  const setTruncation = context?.setTruncation;
  const id = React.useId();
  const [truncation, setTruncationState] = React.useState(REST);
  const [cancelCount, setCancelCount] = React.useState(0);

  useSafeLayoutEffect(() => {
    if (!element) return;
    if (!setTruncation && !measure) return;
    // Observers and font events aren't available in every DOM environment.
    const win: Partial<typeof globalThis> = getWindow(element);
    const doc: Partial<Document> = getDocument(element);
    const reducedMotion = marquee ? getReducedMotionQuery(element) : undefined;
    // Only a fade and a marquee follow the direction of the text.
    const hasDirection = measure || !!marquee;

    const update = () => {
      if (!element.getClientRects().length) {
        if (element.hasAttribute("data-marquee")) {
          // Cancel dropped animations so they don't restart when the element
          // reappears.
          cancelMarquee(element);
          // If the element reappears before React renders, the text still moves
          // as far as React knows. Only this count then plays it again.
          setCancelCount((count) => count + 1);
        }
        setTruncationState(REST);
        setTruncation?.(id, null);
        return;
      }
      // Text that moves or goes back stops at once when reduced motion turns
      // on.
      if (reducedMotion?.matches) {
        cancelMarquee(element);
      }
      if (hasDirection) {
        setTextDirection(element);
      }
      const overflow = getOverflow(element);
      // A marquee can't reveal hidden lines. Fall back to the tooltip for those
      // and when motion is unsupported or reduced.
      const moves =
        !!marquee &&
        canPlayMarquee(marquee) &&
        !overflow.block &&
        !reducedMotion?.matches;
      const report: TruncationReport = {
        truncated: overflow.inline > 0 || overflow.block,
        distance: moves ? overflow.inline : 0,
      };
      const next: Truncation = {
        ...report,
        overflow: measure ? overflow.inline : 0,
      };
      setTruncationState((current) =>
        isSameTruncation(current, next) ? current : next,
      );
      setTruncation?.(id, report);
    };

    // Measure before first paint so truncation is known immediately.
    update();
    const resizeObserver = win.ResizeObserver && new win.ResizeObserver(update);
    resizeObserver?.observe(element);
    // Descendant text or styles can change overflow without resizing the
    // element.
    const mutationObserver =
      win.MutationObserver && new win.MutationObserver(update);
    mutationObserver?.observe(element, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    const stopDirection = hasDirection
      ? observeDirection(element, () => setTextDirection(element))
      : undefined;
    doc.fonts?.addEventListener("loadingdone", update);
    reducedMotion?.addEventListener("change", update);
    return () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      stopDirection?.();
      element.style.removeProperty("--truncated-text-direction");
      doc.fonts?.removeEventListener("loadingdone", update);
      reducedMotion?.removeEventListener("change", update);
      setTruncationState(REST);
      setTruncation?.(id, null);
    };
  }, [element, marquee, setTruncation, id, measure]);

  const moving = !!context?.moving && truncation.distance > 0;
  // Keep distance and speed stable while returning so changes don't restart the
  // return.
  const distance = moving ? truncation.distance : 0;
  const speed = moving ? context.speed : 0;

  useSafeLayoutEffect(() => {
    if (!element) return;
    if (!marquee) return;
    if (moving) {
      playMarquee({
        element,
        wrapper: marquee,
        distance,
        speed,
      });
    } else {
      stopMarquee(element, marquee);
    }
    // If a fade appears mid-motion, restart the text at its current position to
    // sync both animations.
  }, [element, marquee, moving, distance, speed, measure, cancelCount]);

  useSafeLayoutEffect(() => {
    if (!element) return;
    if (!marquee) return;
    const removeListener = settleMarquee(element, marquee);
    return () => {
      removeListener();
      cancelMarquee(element);
    };
  }, [element, marquee]);

  return truncation;
}

import { getWindow } from "@ariakit/utils";

// The text moves this many pixels each second. Every text in one anchor moves
// at one speed, so a text with less to show stops first.
const SPEED = 75;
// The longest time from when the pointer or the focus arrives to the end of the
// move, in milliseconds. A longer move goes faster to end in time.
const MAX_TIME = 5000;
// The shortest move with that faster speed, for a show delay close to MAX_TIME,
// so the text doesn't jump to its end.
const MIN_MOVE_TIME = 1000;

// How far the marquee has moved the text in the wrapper toward its start, in
// pixels.
function getMarqueeOffset(wrapper: HTMLElement) {
  const { translate } = getWindow(wrapper).getComputedStyle(wrapper);
  return Math.abs(Number.parseFloat(translate)) || 0;
}

/**
 * Whether the CSS of the truncated text style recipe can move text. It gets the
 * time that a fade changes from its width with these functions.
 */
export function canPlayMarquee(element: Element) {
  // Some environments, such as jsdom, don't implement it.
  const win: Partial<typeof globalThis> = getWindow(element);
  return !!win.CSS?.supports?.(
    "animation-duration",
    "calc(tan(atan2(1em, 1px)) * 1s)",
  );
}

/**
 * The speed of the marquee for the texts of one anchor, in pixels per second.
 * It's 75, or faster when the longest text, which moves by `distance` pixels,
 * would take longer than 5 seconds minus `delay`, so that the delay and the
 * move end within 5 seconds. The faster speed still gives the move at least a
 * second, so with a delay longer than 4 seconds, the delay and the move can end
 * later. `delay` is the time before the texts start to move, such as the show
 * delay of a tooltip, in milliseconds.
 */
export function getMarqueeSpeed(distance: number, delay = 0) {
  const time = Math.max(MAX_TIME - delay, MIN_MOVE_TIME);
  return Math.max(SPEED, (distance / time) * 1000);
}

export interface PlayMarqueeParams {
  /** The element that cuts the text off. */
  element: HTMLElement;
  /** An inline element in `element` that holds all its text. */
  wrapper: HTMLElement;
  /** How far the text moves toward its start, in pixels. */
  distance: number;
  /** How fast the text moves, in pixels per second. */
  speed: number;
}

/**
 * Moves the text in `wrapper` toward its start at `speed` pixels per second,
 * until it has moved by `distance` pixels. Then the text stays there. The text
 * goes on from where it is, or from `distance` if it has moved further. The CSS
 * of the truncated text style recipe owns the animations.
 */
export function playMarquee({
  element,
  wrapper,
  distance,
  speed,
}: PlayMarqueeParams) {
  // When the text goes past the line by less than before, such as on a wider
  // line or with new text, its end shows at once instead of after a move back.
  const from = Math.min(getMarqueeOffset(wrapper), distance);
  resetMarquee(element, wrapper);
  element.style.setProperty("--truncated-text-distance", `${distance}`);
  element.style.setProperty("--truncated-text-speed", `${speed}`);
  startMarquee(element, "move", from);
}

/** Takes the text in `wrapper` back to its start from where it is. */
export function stopMarquee(element: HTMLElement, wrapper: HTMLElement) {
  const from = getMarqueeOffset(wrapper);
  resetMarquee(element, wrapper);
  if (!from) return;
  startMarquee(element, "return", from);
}

/** Puts the text back at its start at once. */
export function cancelMarquee(element: HTMLElement) {
  // Only an attribute that changes adds a mutation, which measures the text
  // again.
  if (!element.hasAttribute("data-marquee")) return;
  element.removeAttribute("data-marquee");
  element.style.removeProperty("--truncated-text-direction");
  element.style.removeProperty("--truncated-text-from");
  element.style.removeProperty("--truncated-text-distance");
  element.style.removeProperty("--truncated-text-speed");
}

function startMarquee(
  element: HTMLElement,
  state: "move" | "return",
  from: number,
) {
  // The text moves toward its start, which is on the right in right-to-left
  // text. CSS can't read the direction property, and :dir() matches only the
  // direction that the HTML sets.
  const { direction } = getWindow(element).getComputedStyle(element);
  element.style.setProperty(
    "--truncated-text-direction",
    direction === "rtl" ? "1" : "-1",
  );
  element.style.setProperty("--truncated-text-from", `${from}`);
  element.setAttribute("data-marquee", state);
}

// Puts the text back at its start, so that its animations start again with the
// next state. CSS keeps an animation with the same name unless the browser
// computes a style without it in between.
function resetMarquee(element: HTMLElement, wrapper: HTMLElement) {
  if (!element.hasAttribute("data-marquee")) return;
  cancelMarquee(element);
  for (const animated of [element, wrapper]) {
    const style = getWindow(animated).getComputedStyle(animated);
    style.getPropertyValue("animation-name");
  }
}

/**
 * Settles the marquee when the text in `wrapper` gets to its end or back to its
 * start. Returns a function that stops it.
 */
export function settleMarquee(element: HTMLElement, wrapper: HTMLElement) {
  const onAnimationEnd = (event: AnimationEvent) => {
    // The text can have animations of its own.
    if (event.target !== wrapper) return;
    if (event.animationName === "ui-truncated-text-return") {
      // At rest, an ellipsis can cut the text off again.
      cancelMarquee(element);
    }
    if (event.animationName === "ui-truncated-text-move") {
      // The browser starts the animations again when the element moves in the
      // document. They then start where the text is, at its end.
      const { style } = element;
      const distance = style.getPropertyValue("--truncated-text-distance");
      style.setProperty("--truncated-text-from", distance);
    }
  };
  wrapper.addEventListener("animationend", onAnimationEnd);
  return () => wrapper.removeEventListener("animationend", onAnimationEnd);
}

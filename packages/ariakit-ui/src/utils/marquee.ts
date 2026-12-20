import { getWindow } from "@ariakit/utils";

// All text in an anchor moves at one speed in pixels per second, so shorter
// runs finish first.
const SPEED = 75;
// Speed up longer runs to fit the delay and movement within this many
// milliseconds when possible.
const MAX_TIME = 5000;
// Reserve at least this many milliseconds for movement so a long delay doesn't
// cause a jump.
const MIN_MOVE_TIME = 1000;

/**
 * Returns how far the marquee has moved the text in the wrapper toward its
 * start, in pixels.
 */
function getMarqueeOffset(wrapper: HTMLElement) {
  const { translate } = getWindow(wrapper).getComputedStyle(wrapper);
  return Math.abs(Number.parseFloat(translate)) || 0;
}

const FADE_ID = "ui-truncated-text-fade";

/** Converts a computed CSS time, which is in seconds, to milliseconds. */
function getMilliseconds(time: string) {
  return (Number.parseFloat(time) || 0) * 1000;
}

function getFades(element: HTMLElement) {
  return element
    .getAnimations()
    .filter((animation) => animation.id === FADE_ID);
}

/**
 * Uses Web Animations to synchronize the fades with the moving text without
 * replacing the element's CSS animations.
 */
function playFades(element: HTMLElement, wrapper: HTMLElement) {
  // Chromium omits detached elements' animations, so cancelMarquee may have
  // missed fades that would now hide the overflow cue.
  for (const fade of getFades(element)) {
    fade.cancel();
  }
  const style = getWindow(wrapper).getComputedStyle(wrapper);
  const textTime = getMilliseconds(style.animationDuration);
  const play = (part: "start" | "end") => {
    const duration = getMilliseconds(
      style.getPropertyValue(`--truncated-text-${part}-time`),
    );
    // Without a fade, nothing restyles the element on each frame.
    if (!duration) return;
    element.animate(
      { [`--truncated-text-${part}-progress`]: [0, 1] },
      {
        id: FADE_ID,
        duration,
        delay: part === "end" ? textTime - duration : 0,
        easing: style.animationTimingFunction,
        fill: "forwards",
      },
    );
  };
  play("start");
  play("end");
}

/**
 * Whether the CSS of the truncated text style recipe can move text. It gets the
 * time that a fade changes from its width with these functions.
 */
export function canPlayMarquee(element: Element) {
  // Some DOM environments lack animation or CSS feature detection.
  const win: Partial<typeof globalThis> = getWindow(element);
  if (!element.animate) return false;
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
  // Clamp to the new end if the text or container changed. Moving back would
  // delay showing it.
  const from = Math.min(getMarqueeOffset(wrapper), distance);
  resetMarquee(element, wrapper);
  element.style.setProperty("--truncated-text-distance", `${distance}`);
  element.style.setProperty("--truncated-text-speed", `${speed}`);
  startMarquee(element, "move", from);
  playFades(element, wrapper);
}

/** Takes the text in `wrapper` back to its start from where it is. */
export function stopMarquee(element: HTMLElement, wrapper: HTMLElement) {
  const from = getMarqueeOffset(wrapper);
  resetMarquee(element, wrapper);
  if (!from) return;
  startMarquee(element, "return", from);
  playFades(element, wrapper);
}

/** Puts the text back at its start at once. */
export function cancelMarquee(element: HTMLElement) {
  // Skip redundant mutations that would remeasure the text.
  if (!element.hasAttribute("data-marquee")) return;
  for (const fade of getFades(element)) {
    fade.cancel();
  }
  element.removeAttribute("data-marquee");
  element.style.removeProperty("--truncated-text-from");
  element.style.removeProperty("--truncated-text-distance");
  element.style.removeProperty("--truncated-text-speed");
}

function startMarquee(
  element: HTMLElement,
  state: "move" | "return",
  from: number,
) {
  element.style.setProperty("--truncated-text-from", `${from}`);
  element.setAttribute("data-marquee", state);
}

/**
 * Forces a style calculation with the animation off so it can restart even when
 * its name stays the same.
 */
function resetMarquee(element: HTMLElement, wrapper: HTMLElement) {
  if (!element.hasAttribute("data-marquee")) return;
  cancelMarquee(element);
  const style = getWindow(wrapper).getComputedStyle(wrapper);
  style.getPropertyValue("animation-name");
}

/**
 * Settles the marquee when the text in `wrapper` gets to its end or back to its
 * start, and keeps the fades with the text when the browser starts it again.
 * Returns a function that stops it.
 */
export function settleMarquee(element: HTMLElement, wrapper: HTMLElement) {
  const onAnimationEnd = (event: AnimationEvent) => {
    // The text can have animations of its own.
    if (event.target !== wrapper) return;
    const state = element.getAttribute("data-marquee");
    // An ancestor listener may already have started the opposite animation.
    if (event.animationName !== `ui-truncated-text-${state}`) return;
    if (state === "return") {
      // At rest, an ellipsis can cut the text off again.
      cancelMarquee(element);
    }
    if (state === "move") {
      // Keep the text at the end if moving the element in the DOM restarts its
      // animation.
      const { style } = element;
      const distance = style.getPropertyValue("--truncated-text-distance");
      style.setProperty("--truncated-text-from", distance);
    }
  };
  const onAnimationCancel = (event: AnimationEvent) => {
    if (event.target !== wrapper) return;
    // Moving the element in the DOM restarts the text's CSS animation but
    // leaves the fades running.
    const [textAnimation] = wrapper.getAnimations();
    if (!textAnimation) return;
    for (const fade of getFades(element)) {
      fade.currentTime = textAnimation.currentTime ?? 0;
    }
  };
  wrapper.addEventListener("animationend", onAnimationEnd);
  wrapper.addEventListener("animationcancel", onAnimationCancel);
  return () => {
    wrapper.removeEventListener("animationend", onAnimationEnd);
    wrapper.removeEventListener("animationcancel", onAnimationCancel);
  };
}

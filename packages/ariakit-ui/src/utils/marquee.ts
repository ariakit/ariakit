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

const FADE_ID = "ui-truncated-text-fade";

// The CSS times of the marquee are in seconds.
function getMilliseconds(time: string) {
  return (Number.parseFloat(time) || 0) * 1000;
}

function getFades(element: HTMLElement) {
  return element
    .getAnimations()
    .filter((animation) => animation.id === FADE_ID);
}

// Plays the fades of the element with the animation that the CSS gives to the
// text. They are Web Animations, because a CSS animation on the element would
// replace an animation that the element already has.
function playFades(element: HTMLElement, wrapper: HTMLElement) {
  // Chromium doesn't list the animations of an element that is out of the
  // document, so cancelMarquee can leave the last fades on it. Their end would
  // hide that the text has more to show.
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
  // Some environments, such as jsdom, don't implement it.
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
  // When the text goes past the line by less than before, such as on a wider
  // line or with new text, its end shows at once instead of after a move back.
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
  // Only an attribute that changes adds a mutation, which measures the text
  // again.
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

// Puts the text back at its start, so that its animations start again with the
// next state. CSS keeps an animation with the same name unless the browser
// computes a style without it in between.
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
    // A listener on an element around the text gets the event first, and can
    // start the other animation before this one. That one goes on.
    if (event.animationName !== `ui-truncated-text-${state}`) return;
    if (state === "return") {
      // At rest, an ellipsis can cut the text off again.
      cancelMarquee(element);
    }
    if (state === "move") {
      // The browser starts the animations again when the element moves in the
      // document. They then start where the text is, at its end.
      const { style } = element;
      const distance = style.getPropertyValue("--truncated-text-distance");
      style.setProperty("--truncated-text-from", distance);
    }
  };
  const onAnimationCancel = (event: AnimationEvent) => {
    if (event.target !== wrapper) return;
    // When the element moves in the document while the text moves, the browser
    // starts the CSS animation of the text again, but not the fades.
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

import { getWindow } from "@ariakit/utils";

const MARQUEE_ID = "ui-truncated-text-marquee";
// The text moves this many pixels each second. Every text in one anchor moves
// at one speed, so a text with less to show stops first.
const SPEED = 75;
// The longest time from when the pointer or the focus arrives to the end of the
// move, in milliseconds. A longer move goes faster to end in time.
const MAX_TIME = 5000;
// The shortest move with that faster speed, for a show delay close to MAX_TIME,
// so the text doesn't jump to its end.
const MIN_MOVE_TIME = 1000;
// How long the text takes to go back to its start.
const RETURN_TIME = 200;

interface Move {
  /** The offset at the start of the move, in pixels. */
  from: number;
  /** The offset at the end of the move, in pixels. */
  to: number;
  /** The speed of a move to the end, in pixels per second. */
  speed?: number;
  /** Whether `--truncated-text-offset` on the element follows the text. */
  trackOffset: boolean;
}

// The moves of the marquee animations on the wrappers.
const moves = new WeakMap<Animation, Move>();

function getMarquee(element: Element) {
  // Some environments, such as jsdom, don't implement Web Animations.
  if (!element.getAnimations) return;
  return element
    .getAnimations()
    .find((animation) => animation.id === MARQUEE_ID);
}

function startMove(element: HTMLElement, wrapper: HTMLElement, move: Move) {
  const rtl = getWindow(element).getComputedStyle(element).direction === "rtl";
  // The text moves toward its start, which is on the right in right-to-left
  // text.
  const translate = (offset: number) =>
    `translateX(${rtl ? offset : -offset}px)`;
  const timing: KeyframeAnimationOptions =
    move.speed == null
      ? { duration: RETURN_TIME, easing: "ease-out" }
      : { duration: (Math.abs(move.to - move.from) / move.speed) * 1000 };
  const options = { ...timing, id: MARQUEE_ID, fill: "forwards" as const };
  // A transform doesn't apply to an inline box, so the wrapper is an inline
  // block while it moves. At rest it stays inline, so an ellipsis can still cut
  // its text off.
  wrapper.style.display = "inline-block";
  const animation = wrapper.animate(
    [{ transform: translate(move.from) }, { transform: translate(move.to) }],
    options,
  );
  // An ellipsis would hide the whole inline block.
  const clip = { textOverflow: "clip" };
  if (move.trackOffset) {
    element.animate(
      [
        { ...clip, "--truncated-text-offset": `${move.from}px` },
        { ...clip, "--truncated-text-offset": `${move.to}px` },
      ],
      options,
    );
  } else {
    // An animation that runs on the element restyles it on each frame, while
    // the compositor moves the wrapper on its own. Without a duration, the
    // animation ends at once and only holds the clip.
    element.animate([clip, clip], { ...options, duration: 0 });
  }
  moves.set(animation, move);
  return animation;
}

// How far a marquee has moved the text in the wrapper toward its start, in
// pixels.
function getMarqueeOffset(wrapper: HTMLElement) {
  const animation = getMarquee(wrapper);
  if (!animation) return 0;
  const move = moves.get(animation);
  // The progress includes the easing of the animation.
  const progress = animation.effect?.getComputedTiming().progress;
  if (!move || progress == null) return 0;
  return move.from + (move.to - move.from) * progress;
}

/**
 * Whether a marquee can move the text in `wrapper` and take it back. Some
 * environments, such as jsdom, don't implement Web Animations.
 */
export function canPlayMarquee(wrapper: HTMLElement) {
  return !!wrapper.animate && !!wrapper.getAnimations;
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
  /**
   * Whether `--truncated-text-offset` on the element follows the text while it
   * moves, such as for a fade at the start of the line. It restyles the element
   * on each frame, so set it only when a style reads the offset.
   * @default false
   */
  trackOffset?: boolean;
}

/**
 * Moves the text in `wrapper` toward its start at `speed` pixels per second,
 * until it has moved by `distance` pixels. Then the text stays there. A marquee
 * that already moves the text with the same parameters keeps going, and another
 * one goes on from where the text is, or from `distance` if the text has moved
 * further.
 */
export function playMarquee({
  element,
  wrapper,
  distance,
  speed,
  trackOffset = false,
}: PlayMarqueeParams) {
  if (!canPlayMarquee(wrapper)) return;
  const current = getMarquee(wrapper);
  const move = current && moves.get(current);
  const sameMove =
    move?.to === distance &&
    move.speed === speed &&
    move.trackOffset === trackOffset;
  if (sameMove) return;
  // When the text goes past the line by less than before, such as on a wider
  // line or with new text, its end shows at once instead of after a move back.
  const from = Math.min(getMarqueeOffset(wrapper), distance);
  cancelMarquee(element, wrapper);
  startMove(element, wrapper, { from, to: distance, speed, trackOffset });
}

/**
 * Takes the text in `wrapper` back to its start. `trackOffset` is the same as
 * in `playMarquee`.
 */
export function stopMarquee(
  element: HTMLElement,
  wrapper: HTMLElement,
  trackOffset = false,
) {
  const current = getMarquee(wrapper);
  if (!current) return;
  const move = moves.get(current);
  // The text already goes back.
  if (move?.to === 0 && move.trackOffset === trackOffset) return;
  const from = getMarqueeOffset(wrapper);
  cancelMarquee(element, wrapper);
  if (!from) return;
  const animation = startMove(element, wrapper, { from, to: 0, trackOffset });
  // A marquee that starts again cancels this animation, so it doesn't finish.
  animation.addEventListener("finish", () => cancelMarquee(element, wrapper));
}

/** Puts the text in `wrapper` back at its start at once. */
export function cancelMarquee(element: HTMLElement, wrapper: HTMLElement) {
  getMarquee(element)?.cancel();
  getMarquee(wrapper)?.cancel();
  // Only a style that changes adds a mutation, which measures the text again.
  if (!wrapper.style.display) return;
  wrapper.style.removeProperty("display");
}

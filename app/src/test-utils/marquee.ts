import type { Locator, Page } from "@playwright/test";

// Helpers for tests of the TruncatedText marquee in recipes and sandboxes.

/** How much of a text its line hides, in pixels. */
export interface HiddenText {
  /** The part past the start of the line, where a marquee moves the text. */
  start: number;
  /** The part past the end of the line. */
  end: number;
}

export interface HiddenTextFrame {
  /** The time of the frame, in milliseconds from the first frame. */
  time: number;
  /** How much of each text its line hides on the frame. */
  texts: HiddenText[];
}

/**
 * Records how much of each text its line hides on each frame, for `duration`
 * milliseconds. The line is the closest element around the text that clips it,
 * and the start of the line is on the right in right-to-left text.
 */
export async function recordHiddenText(
  page: Page,
  texts: Locator[],
  duration: number,
) {
  const handles = await Promise.all(texts.map((text) => text.elementHandle()));
  return page.evaluate(
    ([elements, duration]) => {
      const measure = (element: Element) => {
        let line = element;
        while (
          line.parentElement &&
          getComputedStyle(line).overflowX === "visible"
        ) {
          line = line.parentElement;
        }
        const style = getComputedStyle(line);
        const rect = line.getBoundingClientRect();
        const left =
          rect.left + line.clientLeft + Number.parseFloat(style.paddingLeft);
        const right =
          rect.left +
          line.clientLeft +
          line.clientWidth -
          Number.parseFloat(style.paddingRight);
        const range = element.ownerDocument.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        const beforeLeft = left - text.left;
        const afterRight = text.right - right;
        if (style.direction === "rtl") {
          return { start: afterRight, end: beforeLeft };
        }
        return { start: beforeLeft, end: afterRight };
      };
      return new Promise<HiddenTextFrame[]>((resolve) => {
        const frames: HiddenTextFrame[] = [];
        let first: number | undefined;
        // The time of a frame is the time of the animations on it.
        const record = (time: number) => {
          first ??= time;
          frames.push({ time: time - first, texts: elements.map(measure) });
          if (time - first >= duration) {
            resolve(frames);
            return;
          }
          requestAnimationFrame(record);
        };
        requestAnimationFrame(record);
      });
    },
    [handles.filter((handle) => handle != null), duration] as const,
  );
}

/** How much of the text its line hides now. */
export async function getHiddenText(text: Locator) {
  const [frame] = await recordHiddenText(text.page(), [text], 0);
  const hidden = frame?.texts[0];
  if (!hidden) throw new Error("The text wasn't measured");
  return hidden;
}

/** When the text moves on the frames, in milliseconds, and how fast. */
export interface TextMove {
  /** The first frame where the text has moved. */
  start: number;
  /** The first frame where the end of the text shows. */
  end: number;
  /** How fast the text moves, in pixels per second. */
  speed: number;
}

/**
 * Finds where the text at `index` moves to its end on the recorded frames.
 * Returns `null` if it doesn't move to its end.
 */
export function getTextMove(
  frames: HiddenTextFrame[],
  index: number,
): TextMove | null {
  const hiddenAt = (frame: HiddenTextFrame | undefined) =>
    frame?.texts[index] ?? null;
  // The marquee moves the text by a distance in whole pixels, so its end can
  // stop a fraction of a pixel off.
  const shows = (hidden: HiddenText | null) =>
    !!hidden && Math.abs(hidden.end) < 1;
  const moved = (hidden: HiddenText | null) => !!hidden && hidden.start > 0.5;
  const startFrame = frames.find((frame) => moved(hiddenAt(frame)));
  const endFrame = frames.find((frame) => shows(hiddenAt(frame)));
  if (!startFrame || !endFrame) return null;
  // The speed comes from the frames where the text still moves, as the move can
  // end between two frames.
  const movingFrames = frames.filter((frame) => {
    const hidden = hiddenAt(frame);
    return moved(hidden) && !shows(hidden);
  });
  const first = movingFrames[0];
  const last = movingFrames.at(-1);
  const from = hiddenAt(first);
  const to = hiddenAt(last);
  if (!first || !last || !from || !to) return null;
  if (last.time <= first.time) return null;
  const speed = ((to.start - from.start) / (last.time - first.time)) * 1000;
  return { start: startFrame.time, end: endFrame.time, speed };
}

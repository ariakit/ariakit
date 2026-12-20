import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import type { HiddenTextFrame } from "#app/test-utils/browser/marquee.ts";
import {
  getHiddenText,
  getTextMove,
  recordHiddenText,
} from "#app/test-utils/browser/marquee.ts";
import {
  SHOW_TIMEOUT,
  hoverPastShowTimeout,
} from "#app/test-utils/browser/tooltip.ts";

const LONG_TITLE = "Everything We Left Behind in the Summer House by the Lake";
const LONG_ARTIST = "Lantern Coast and the Evening Choir";

// How fast the texts move, in pixels per second.
const SPEED = 75;
// The longest time from when the pointer arrives to the end of the move, in
// milliseconds.
const MAX_TIME = 5000;
// How far a measured speed can be from the speed of the animation, in pixels
// per second. The frames measure positions that a layout can round.
const SPEED_TOLERANCE = 2;
// Long enough to record the show delay, the longest move, which takes up to 4.5
// seconds, and the frames after it.
const RECORD_TIME = 6000;
// A fade mask whose last opaque stop is at the end of the element.
const END_WITHOUT_FADE = / 100%, rgba\(0, 0, 0, 0\)\)$/;

/** How far the text has moved toward its start, in pixels. */
async function getMoved(text: Locator) {
  return (await getHiddenText(text)).start;
}

/** The mask of the element that fades the text. */
function getFadeMask(text: Locator) {
  const element = text.element();
  let current: Element | null = element;
  while (current) {
    const mask = getComputedStyle(current).maskImage;
    if (mask !== "none") return mask;
    current = current.parentElement;
  }
  return "none";
}

/** The fades of a line and the parts of its text that it hides, in pixels. */
interface FadeFrame {
  mask: string;
  /** The full width of a fade. */
  size: number;
  start: number;
  end: number;
  /** When the text was measured, in milliseconds. */
  measuredAt: number;
  /** How long after the time of the frame the text was measured. */
  lag: number;
}

/**
 * Records the fades of the lines around the texts on each frame. Returns a
 * function that stops the recording and resolves to its frames.
 */
function recordFades(text: Locator) {
  const element = text.element();
  const frames: FadeFrame[] = [];
  let frame: number;
  const record = (time: number) => {
    const line = element.parentElement;
    if (!line) return;
    if (!element.isConnected) return;
    // Measure the text and note the time at once, because WebKit places it at
    // the time of the read. The fades keep the time of the frame.
    const lineRect = line.getBoundingClientRect();
    const textRect = element.getBoundingClientRect();
    const measuredAt = performance.now();
    const style = getComputedStyle(line);
    frames.push({
      mask: style.maskImage,
      size: Number.parseFloat(style.fontSize) * 2,
      start: lineRect.left - textRect.left,
      end: textRect.right - lineRect.right,
      measuredAt,
      lag: Math.max(0, measuredAt - time),
    });
    frame = requestAnimationFrame(record);
  };
  frame = requestAnimationFrame(record);
  return () => {
    cancelAnimationFrame(frame);
    return frames;
  };
}

/**
 * The widths that a fade can have for the part of the text that one end of the
 * line hides on `frame`. WebKit measures the moving text at the time of the
 * read, but sets the fades at the time of the frame, which can be milliseconds
 * earlier. Then the text was on its way from where `previous` measured it.
 */
function getFadeWidths(
  frame: FadeFrame,
  previous: FadeFrame | undefined,
  side: "start" | "end",
) {
  const measured = frame[side];
  let atFrame = measured;
  const interval = previous ? frame.measuredAt - previous.measuredAt : 0;
  if (previous && interval > 0) {
    const share = Math.min(1, frame.lag / interval);
    atFrame = measured + (previous[side] - measured) * share;
  }
  const getWidth = (hidden: number) =>
    Math.min(frame.size, Math.max(0, hidden));
  const min = getWidth(Math.min(measured, atFrame));
  const max = getWidth(Math.max(measured, atFrame));
  return { min, max };
}

/**
 * Whether each fade is as wide as the part of the text that its end of the line
 * hides, up to its full width.
 */
function fadesHiddenParts(frame: FadeFrame, previous?: FadeFrame) {
  const stops = frame.mask.match(
    /rgb\(0, 0, 0\) ([-\d.e]+)px, rgb\(0, 0, 0\) (?:100%|calc\(100% ([-+]) ([-\d.e]+)px\))/,
  );
  if (!stops) return false;
  const isWidth = (fade: number, side: "start" | "end") => {
    const { min, max } = getFadeWidths(frame, previous, side);
    // The marquee moves the text by a distance in whole pixels.
    return fade > min - 1.5 && fade < max + 1.5;
  };
  const [, startFade, endSign, endFade = 0] = stops;
  // A browser can write a width close to 0 with the other sign.
  const endWidth = Number(endFade) * (endSign === "+" ? -1 : 1);
  return isWidth(Number(startFade), "start") && isWidth(endWidth, "end");
}

/** Whether the text at `index` shows its end on every frame from `time`. */
function staysAtEnd(frames: HiddenTextFrame[], index: number, time: number) {
  return frames
    .filter((frame) => frame.time >= time)
    .every((frame) => Math.abs(frame.texts[index]?.end ?? Infinity) < 1);
}

test("moves a cut-off title and artist once to their end at one speed while the tooltip would show", async () => {
  const queue = page.getByRole("region", { name: "Up next" });
  await hoverPastShowTimeout(page.getByRole("button", { name: /^Low Tide/ }));
  expect(await getMoved(queue.getByText("Low Tide"))).toBeCloseTo(0, 0);
  const title = queue.getByText(LONG_TITLE);
  const artist = queue.getByText(LONG_ARTIST);
  const titleAtRest = await getHiddenText(title);
  const artistAtRest = await getHiddenText(artist);
  expect(artistAtRest.end).toBeGreaterThan(0);
  expect(titleAtRest.end).toBeGreaterThan(artistAtRest.end);
  const button = page.getByRole("button", {
    name: new RegExp(`^${LONG_TITLE}`),
  });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  button.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const recording = recordHiddenText([title, artist], RECORD_TIME);
  await button.hover();
  const frames = await recording;
  const titleMove = getTextMove(frames, 0);
  const artistMove = getTextMove(frames, 1);
  if (!titleMove || !artistMove) {
    throw new Error("The title and the artist didn't move to their end");
  }
  // Both texts start together and move at one speed, so the artist, which has
  // less to show, shows its end first.
  expect(artistMove.start).toBe(titleMove.start);
  expect(Math.abs(titleMove.speed - SPEED)).toBeLessThan(SPEED_TOLERANCE);
  expect(Math.abs(artistMove.speed - SPEED)).toBeLessThan(SPEED_TOLERANCE);
  expect(artistMove.end).toBeLessThan(titleMove.end);
  // Each text moves once and then stays at its end.
  expect(staysAtEnd(frames, 0, titleMove.end)).toBe(true);
  expect(staysAtEnd(frames, 1, artistMove.end)).toBe(true);
  // The fade at the end goes away as the end of the text arrives.
  expect(getFadeMask(title)).toMatch(END_WITHOUT_FADE);
  expect(getFadeMask(artist)).toMatch(END_WITHOUT_FADE);
  // The texts that move show all there is, so the tooltip shows no popup.
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await page.getByRole("heading", { name: "Up next" }).hover();
  await expect.poll(() => getMoved(title)).toBeCloseTo(0, 0);
  await expect.poll(() => getMoved(artist)).toBeCloseTo(0, 0);
});

test("fades only as much as the title and the artist hide on each frame, also when the pointer leaves and comes back", async () => {
  const queue = page.getByRole("region", { name: "Up next" });
  const title = queue.getByText(LONG_TITLE);
  const button = page.getByRole("button", {
    name: new RegExp(`^${LONG_TITLE}`),
  });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  button.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const stopTitle = recordFades(title);
  const stopArtist = recordFades(queue.getByText(LONG_ARTIST));
  const waitForEnd = () =>
    expect
      .poll(async () => Math.abs((await getHiddenText(title)).end), {
        timeout: 10_000,
      })
      .toBeLessThan(1);
  await button.hover();
  await waitForEnd();
  const atEnd = await getMoved(title);
  await page.getByRole("heading", { name: "Up next" }).hover();
  await expect.poll(() => getMoved(title)).toBeLessThan(atEnd - 1);
  await button.hover();
  await waitForEnd();
  const titleFrames = stopTitle();
  const artistFrames = stopArtist();
  // The title is long enough for both of its fades to have their full width.
  expect(
    titleFrames.some(
      ({ size, start, end }) => start > size * 2 && end > size * 2,
    ),
  ).toBe(true);
  const getWrongFrames = (frames: FadeFrame[]) =>
    frames.filter((frame, i) => !fadesHiddenParts(frame, frames[i - 1]));
  expect(getWrongFrames(titleFrames)).toEqual([]);
  expect(getWrongFrames(artistFrames)).toEqual([]);
});

test(
  "moves the title to its end, not past it, when the pointer comes back while it goes back",
  { timeout: 10_000 + RECORD_TIME },
  async () => {
    const title = page
      .getByRole("region", { name: "Up next" })
      .getByText(LONG_TITLE);
    const button = page.getByRole("button", {
      name: new RegExp(`^${LONG_TITLE}`),
    });
    await hoverOver(button);
    await expect
      .poll(async () => Math.abs((await getHiddenText(title)).end), {
        timeout: 10_000,
      })
      .toBeLessThan(1);
    // The pointer slips off the button and comes back before the title is back
    // at its start, and the tooltip shows again at once in its skip delay.
    await page.getByRole("heading", { name: "Up next" }).hover();
    await button.hover();
    const frames = await recordHiddenText([title], RECORD_TIME);
    const last = frames.at(-1)?.texts[0];
    if (!last) throw new Error("The title wasn't measured");
    // A title past its end would leave blank space after it.
    expect(Math.abs(last.end)).toBeLessThan(1);
  },
);

test("shows the new end of the title at once when the panel widens while the title shows its end", async () => {
  const region = page.getByRole("region", { name: "Up next" });
  const title = region.getByText(LONG_TITLE);
  const button = page.getByRole("button", {
    name: new RegExp(`^${LONG_TITLE}`),
  });
  await hoverOver(button);
  await expect
    .poll(async () => Math.abs((await getHiddenText(title)).end), {
      timeout: 10_000,
    })
    .toBeLessThan(1);
  const atEnd = await getHiddenText(title);
  // The resize handle is native, so the test sets the width that dragging the
  // handle sets: one where the title goes past its line by only 40 pixels. The
  // button fills the row, so it stays under the pointer.
  const element = region.element();
  const width = element.getBoundingClientRect().width;
  element.style.width = `${width + atEnd.start - 40}px`;
  // A move back to the new end at the usual speed would take 3 seconds, with
  // blank space after the title. The new end shows long before that.
  const frames = await recordHiddenText([title], 500);
  const last = frames.at(-1)?.texts[0];
  if (!last) throw new Error("The title wasn't measured");
  expect(Math.abs(last.end)).toBeLessThan(1);
  expect(Math.abs(last.start - 40)).toBeLessThan(2);
});

test("moves the texts faster to end within 5 seconds of the hover", async () => {
  // The resize handle is native, so the test sets the width that dragging the
  // handle sets: the narrowest one.
  const queue = page.getByRole("region", { name: "Up next" });
  queue.element().style.width = "10rem";
  const title = queue.getByText(LONG_TITLE);
  const artist = queue.getByText(LONG_ARTIST);
  const titleAtRest = await getHiddenText(title);
  // At the usual speed, the title would end its move after 5 seconds.
  expect(SHOW_TIMEOUT + (titleAtRest.end / SPEED) * 1000).toBeGreaterThan(
    MAX_TIME,
  );
  const button = page.getByRole("button", {
    name: new RegExp(`^${LONG_TITLE}`),
  });
  // Ariakit resets hover intent on scroll, so the anchor must be in view before
  // the pointer moves over it.
  button.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const recording = recordHiddenText([title, artist], RECORD_TIME);
  await button.hover();
  const frames = await recording;
  const titleMove = getTextMove(frames, 0);
  const artistMove = getTextMove(frames, 1);
  if (!titleMove || !artistMove) {
    throw new Error("The title and the artist didn't move to their end");
  }
  // The speed takes the title to its end 5 seconds after the pointer arrives,
  // which is the show delay and the move.
  const moveTime = (titleAtRest.end / titleMove.speed) * 1000;
  expect(titleMove.speed).toBeGreaterThan(SPEED + SPEED_TOLERANCE);
  expect(Math.abs(SHOW_TIMEOUT + moveTime - MAX_TIME)).toBeLessThan(
    MAX_TIME * 0.02,
  );
  // The artist moves at the faster speed too.
  expect(Math.abs(artistMove.speed - titleMove.speed)).toBeLessThan(
    SPEED_TOLERANCE,
  );
  expect(staysAtEnd(frames, 0, titleMove.end)).toBe(true);
});

test("moves the cut-off texts on keyboard focus until the focus leaves or Escape", async () => {
  const queue = page.getByRole("region", { name: "Up next" });
  const title = queue.getByText(LONG_TITLE);
  const artist = queue.getByText(LONG_ARTIST);
  const button = page.getByRole("button", {
    name: new RegExp(`^${LONG_TITLE}`),
  });
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await expect.poll(() => getMoved(title)).toBeGreaterThan(0);
  await expect.poll(() => getMoved(artist)).toBeGreaterThan(0);
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: /^Northbound/ }))
    .toHaveFocus();
  await expect.poll(() => getMoved(title)).toBeCloseTo(0, 0);
  await expect.poll(() => getMoved(artist)).toBeCloseTo(0, 0);
  await userEvent.tab({ shift: true });
  await expect.element(button).toHaveFocus();
  await expect.poll(() => getMoved(title)).toBeGreaterThan(0);
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => getMoved(title)).toBeCloseTo(0, 0);
});

test("shows the tooltip instead with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  // The tooltip repeats the title, so the query looks only in the queue.
  const title = page
    .getByRole("region", { name: "Up next" })
    .getByText(LONG_TITLE);
  const button = page.getByRole("button", {
    name: new RegExp(`^${LONG_TITLE}`),
  });
  await hoverOver(button);
  await expect
    .element(
      page.getByRole("tooltip", {
        name: new RegExp(`^${LONG_TITLE}.+${LONG_ARTIST}$`),
      }),
    )
    .toBeVisible();
  // Without reduced motion, the title would start to move as the tooltip opens.
  // No state tracks text that doesn't move, so cross the frames after it.
  await flushFrames();
  expect(await getMoved(title)).toBeCloseTo(0, 0);
});

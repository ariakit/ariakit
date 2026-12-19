import type { Locator } from "@playwright/test";
import type { HiddenTextFrame } from "#app/test-utils/marquee.ts";
import {
  getHiddenText,
  getTextMove,
  recordHiddenText,
} from "#app/test-utils/marquee.ts";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";
import { hoverPastShowTimeout, SHOW_TIMEOUT } from "#app/test-utils/tooltip.ts";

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
  return text.evaluate((element) => {
    let current: Element | null = element;
    while (current) {
      const mask = getComputedStyle(current).maskImage;
      if (mask !== "none") return mask;
      current = current.parentElement;
    }
    return "none";
  });
}

/** The fades of a line and the parts of its text that it hides, in pixels. */
interface FadeFrame {
  mask: string;
  /** The full width of a fade. */
  size: number;
  start: number;
  end: number;
}

/**
 * Records the fades of the lines around the texts on each frame. Returns a
 * function that stops the recording and resolves to its frames.
 */
async function recordFades(text: Locator) {
  const recording = await text.evaluateHandle((element) => {
    const recording = { frames: [] as FadeFrame[], running: true };
    const record = () => {
      const line = element.parentElement;
      if (!line || !recording.running) return;
      const style = getComputedStyle(line);
      const lineRect = line.getBoundingClientRect();
      const textRect = element.getBoundingClientRect();
      recording.frames.push({
        mask: style.maskImage,
        size: Number.parseFloat(style.fontSize) * 2,
        start: lineRect.left - textRect.left,
        end: textRect.right - lineRect.right,
      });
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
    return recording;
  });
  return () =>
    recording.evaluate((recording) => {
      recording.running = false;
      return recording.frames;
    });
}

/**
 * Whether each fade is as wide as the part of the text that its end of the line
 * hides, up to its full width.
 */
function fadesHiddenParts({ mask, size, start, end }: FadeFrame) {
  const stops = mask.match(
    /rgb\(0, 0, 0\) ([-\d.e]+)px, rgb\(0, 0, 0\) (?:100%|calc\(100% ([-+]) ([-\d.e]+)px\))/,
  );
  if (!stops) return false;
  const isWidth = (fade: number, hidden: number) => {
    const width = Math.min(size, Math.max(0, hidden));
    // The marquee moves the text by a distance in whole pixels.
    return Math.abs(fade - width) < 1.5;
  };
  const [, startFade, endSign, endFade = 0] = stops;
  // A browser can write a width close to 0 with the other sign.
  const endWidth = Number(endFade) * (endSign === "+" ? -1 : 1);
  return isWidth(Number(startFade), start) && isWidth(endWidth, end);
}

/** Whether the text at `index` shows its end on every frame from `time`. */
function staysAtEnd(frames: HiddenTextFrame[], index: number, time: number) {
  return frames
    .filter((frame) => frame.time >= time)
    .every((frame) => Math.abs(frame.texts[index]?.end ?? Infinity) < 1);
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("moves a cut-off title and artist once to their end at one speed while the tooltip would show", async ({
    page,
    q,
  }) => {
    const queue = query(q.region("Up next"));
    await hoverPastShowTimeout(page, q.button(/^Low Tide/));
    test.expect(await getMoved(queue.text("Low Tide"))).toBeCloseTo(0, 0);
    const title = queue.text(LONG_TITLE);
    const artist = queue.text(LONG_ARTIST);
    const titleAtRest = await getHiddenText(title);
    const artistAtRest = await getHiddenText(artist);
    test.expect(artistAtRest.end).toBeGreaterThan(0);
    test.expect(titleAtRest.end).toBeGreaterThan(artistAtRest.end);
    const button = q.button(new RegExp(`^${LONG_TITLE}`));
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    const recording = recordHiddenText(page, [title, artist], RECORD_TIME);
    await button.hover();
    const frames = await recording;
    const titleMove = getTextMove(frames, 0);
    const artistMove = getTextMove(frames, 1);
    if (!titleMove || !artistMove) {
      throw new Error("The title and the artist didn't move to their end");
    }
    // Both texts start together and move at one speed, so the artist, which has
    // less to show, shows its end first.
    test.expect(artistMove.start).toBe(titleMove.start);
    test
      .expect(Math.abs(titleMove.speed - SPEED))
      .toBeLessThan(SPEED_TOLERANCE);
    test
      .expect(Math.abs(artistMove.speed - SPEED))
      .toBeLessThan(SPEED_TOLERANCE);
    test.expect(artistMove.end).toBeLessThan(titleMove.end);
    // Each text moves once and then stays at its end.
    test.expect(staysAtEnd(frames, 0, titleMove.end)).toBe(true);
    test.expect(staysAtEnd(frames, 1, artistMove.end)).toBe(true);
    // The fade at the end goes away as the end of the text arrives.
    test.expect(await getFadeMask(title)).toMatch(END_WITHOUT_FADE);
    test.expect(await getFadeMask(artist)).toMatch(END_WITHOUT_FADE);
    // The texts that move show all there is, so the tooltip shows no popup.
    await test.expect(q.tooltip()).toHaveCount(0);
    await q.heading("Up next").hover();
    await test.expect.poll(() => getMoved(title)).toBeCloseTo(0, 0);
    await test.expect.poll(() => getMoved(artist)).toBeCloseTo(0, 0);
  });

  test("fades only as much as the title and the artist hide on each frame, also when the pointer leaves and comes back", async ({
    q,
  }) => {
    const queue = query(q.region("Up next"));
    const title = queue.text(LONG_TITLE);
    const button = q.button(new RegExp(`^${LONG_TITLE}`));
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    const stopTitle = await recordFades(title);
    const stopArtist = await recordFades(queue.text(LONG_ARTIST));
    const waitForEnd = () =>
      test.expect
        .poll(async () => Math.abs((await getHiddenText(title)).end), {
          timeout: 10_000,
        })
        .toBeLessThan(1);
    await button.hover();
    await waitForEnd();
    const atEnd = await getMoved(title);
    await q.heading("Up next").hover();
    await test.expect.poll(() => getMoved(title)).toBeLessThan(atEnd - 1);
    await button.hover();
    await waitForEnd();
    const titleFrames = await stopTitle();
    const artistFrames = await stopArtist();
    // The title is long enough for both of its fades to have their full width.
    test
      .expect(
        titleFrames.some(
          ({ size, start, end }) => start > size * 2 && end > size * 2,
        ),
      )
      .toBe(true);
    const isWrong = (frame: FadeFrame) => !fadesHiddenParts(frame);
    test.expect(titleFrames.filter(isWrong)).toEqual([]);
    test.expect(artistFrames.filter(isWrong)).toEqual([]);
  });

  test("moves the title to its end, not past it, when the pointer comes back while it goes back", async ({
    page,
    q,
  }) => {
    const title = query(q.region("Up next")).text(LONG_TITLE);
    const button = q.button(new RegExp(`^${LONG_TITLE}`));
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(title)).end), {
        timeout: 10_000,
      })
      .toBeLessThan(1);
    // The pointer slips off the button and comes back before the title is back
    // at its start, and the tooltip shows again at once in its skip delay.
    await q.heading("Up next").hover();
    await button.hover();
    const frames = await recordHiddenText(page, [title], RECORD_TIME);
    const last = frames.at(-1)?.texts[0];
    if (!last) throw new Error("The title wasn't measured");
    // A title past its end would leave blank space after it.
    test.expect(Math.abs(last.end)).toBeLessThan(1);
  });

  test("shows the new end of the title at once when the panel widens while the title shows its end", async ({
    page,
    q,
  }) => {
    const region = q.region("Up next");
    const title = query(region).text(LONG_TITLE);
    const button = q.button(new RegExp(`^${LONG_TITLE}`));
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(title)).end), {
        timeout: 10_000,
      })
      .toBeLessThan(1);
    const atEnd = await getHiddenText(title);
    // The resize handle is native, so the test sets the width that dragging the
    // handle sets: one where the title goes past its line by only 40 pixels.
    // The button fills the row, so it stays under the pointer.
    await region.evaluate((element, moved) => {
      const width = element.getBoundingClientRect().width;
      element.style.width = `${width + moved - 40}px`;
    }, atEnd.start);
    // A move back to the new end at the usual speed would take 3 seconds, with
    // blank space after the title. The new end shows long before that.
    const frames = await recordHiddenText(page, [title], 500);
    const last = frames.at(-1)?.texts[0];
    if (!last) throw new Error("The title wasn't measured");
    test.expect(Math.abs(last.end)).toBeLessThan(1);
    test.expect(Math.abs(last.start - 40)).toBeLessThan(2);
  });

  test("moves the texts faster to end within 5 seconds of the hover", async ({
    page,
    q,
  }) => {
    // The resize handle is native, so the test sets the width that dragging the
    // handle sets: the narrowest one.
    await q.region("Up next").evaluate((element) => {
      element.style.width = "10rem";
    });
    const queue = query(q.region("Up next"));
    const title = queue.text(LONG_TITLE);
    const artist = queue.text(LONG_ARTIST);
    const titleAtRest = await getHiddenText(title);
    // At the usual speed, the title would end its move after 5 seconds.
    test
      .expect(SHOW_TIMEOUT + (titleAtRest.end / SPEED) * 1000)
      .toBeGreaterThan(MAX_TIME);
    const button = q.button(new RegExp(`^${LONG_TITLE}`));
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    const recording = recordHiddenText(page, [title, artist], RECORD_TIME);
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
    test.expect(titleMove.speed).toBeGreaterThan(SPEED + SPEED_TOLERANCE);
    test
      .expect(Math.abs(SHOW_TIMEOUT + moveTime - MAX_TIME))
      .toBeLessThan(MAX_TIME * 0.02);
    // The artist moves at the faster speed too.
    test
      .expect(Math.abs(artistMove.speed - titleMove.speed))
      .toBeLessThan(SPEED_TOLERANCE);
    test.expect(staysAtEnd(frames, 0, titleMove.end)).toBe(true);
  });

  test("moves the cut-off texts on keyboard focus until the focus leaves or Escape", async ({
    page,
    q,
  }) => {
    const queue = query(q.region("Up next"));
    const title = queue.text(LONG_TITLE);
    const artist = queue.text(LONG_ARTIST);
    const button = q.button(new RegExp(`^${LONG_TITLE}`));
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await test.expect(button).toBeFocused();
    await test.expect.poll(() => getMoved(title)).toBeGreaterThan(0);
    await test.expect.poll(() => getMoved(artist)).toBeGreaterThan(0);
    await test.expect(q.tooltip()).toHaveCount(0);
    await page.keyboard.press("Tab");
    await test.expect(q.button(/^Northbound/)).toBeFocused();
    await test.expect.poll(() => getMoved(title)).toBeCloseTo(0, 0);
    await test.expect.poll(() => getMoved(artist)).toBeCloseTo(0, 0);
    await page.keyboard.press("Shift+Tab");
    await test.expect(button).toBeFocused();
    await test.expect.poll(() => getMoved(title)).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await test.expect.poll(() => getMoved(title)).toBeCloseTo(0, 0);
  });

  test("shows the tooltip instead with reduced motion", async ({ page, q }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    // The tooltip repeats the title, so the query looks only in the queue.
    const title = query(q.region("Up next")).text(LONG_TITLE);
    const button = q.button(new RegExp(`^${LONG_TITLE}`));
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test
      .expect(q.tooltip(new RegExp(`^${LONG_TITLE}.+${LONG_ARTIST}$`)))
      .toBeVisible();
    // Without reduced motion, the title would start to move as the tooltip
    // opens. No state tracks text that doesn't move, so cross the frames after
    // it.
    await flushFrames(page);
    test.expect(await getMoved(title)).toBeCloseTo(0, 0);
  });
});

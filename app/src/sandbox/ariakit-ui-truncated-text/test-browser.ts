import type { Locator } from "@playwright/test";
import { getHiddenText } from "#app/test-utils/marquee.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import { hoverPastShowTimeout } from "#app/test-utils/tooltip.ts";

const ARCHIVED_NAME = "Archived project files from last year";
const CONTRACTS_NAME = "Signed contracts waiting for approval";
const SHIPPING_NAME = "Shipping labels for the spring orders";
const AGENDA_NAME = "Agenda of the weekly design review";
const FILE_PATH = "projects/website/src/components/navigation-menu.tsx";
// "Notes from the quarterly planning meeting of the team", in Arabic.
const RTL_NAME = "ملاحظات اجتماع التخطيط الفصلي للفريق";
// A fade mask whose first opaque stop is at the start of the element.
const START_WITHOUT_FADE = /rgb\(0, 0, 0\) 0px/;

/**
 * Watches the label around the text, and returns a function that resolves to
 * the first frame where the label has a fade mask, and how far the text has
 * moved on it. The text takes only 200 milliseconds to go back, so the page
 * itself reads the frame.
 */
async function watchFirstFade(text: Locator) {
  const recording = await text.evaluateHandle((element) => {
    const promise = new Promise<{ mask: string; moved: number }>((resolve) => {
      const record = () => {
        const line = element.parentElement;
        const mask = line ? getComputedStyle(line).maskImage : "none";
        if (!line || mask === "none") {
          requestAnimationFrame(record);
          return;
        }
        const lineLeft = line.getBoundingClientRect().left;
        const moved = lineLeft - element.getBoundingClientRect().left;
        resolve({ mask, moved });
      };
      requestAnimationFrame(record);
    });
    // An object keeps evaluateHandle from waiting for the promise.
    return { promise };
  });
  return () => recording.evaluate(({ promise }) => promise);
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("keeps the text of a marquee still without a tooltip", async ({
    page,
    q,
  }) => {
    const button = q.button(ARCHIVED_NAME);
    const text = query(button).text(ARCHIVED_NAME);
    test.expect((await getHiddenText(text)).end).toBeGreaterThan(0);
    // A tooltip would start the text after its show timeout, which this
    // crosses.
    await hoverPastShowTimeout(page, button);
    test.expect((await getHiddenText(text)).start).toBeCloseTo(0, 0);
  });

  test("moves right-to-left text toward its start on the right", async ({
    page,
    q,
  }) => {
    const button = q.button(RTL_NAME);
    const text = query(button).text(RTL_NAME);
    const atRest = await getHiddenText(text);
    test.expect(atRest.start).toBeCloseTo(0, 0);
    test.expect(atRest.end).toBeGreaterThan(0);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    // The text moves to the right by the part that was hidden at its end. The
    // move is in whole pixels, and the text can rest a fraction of a pixel
    // inside its line, so the move counts from where the text rested.
    const atEnd = await getHiddenText(text);
    const moved = atEnd.start - atRest.start;
    test.expect(Math.abs(moved - atRest.end)).toBeLessThan(1);
    await test.expect(q.tooltip()).toHaveCount(0);
    await page.mouse.move(0, 0);
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(0, 0);
  });

  test("replaces the ellipsis with the end of the text while a marquee without a fade shows it", async ({
    page,
    q,
  }) => {
    const button = q.button(CONTRACTS_NAME);
    const text = query(button).text(CONTRACTS_NAME);
    // The text moves in a span, and the label around it cuts it off.
    const label = text.locator("xpath=..");
    const atRest = await getHiddenText(text);
    test.expect(atRest.end).toBeGreaterThan(0);
    await test.expect(label).toHaveCSS("text-overflow", "ellipsis");
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    // An ellipsis would hide the text, which moves as one inline block.
    await test.expect(label).toHaveCSS("text-overflow", "clip");
    await test.expect(q.tooltip()).toHaveCount(0);
    await page.mouse.move(0, 0);
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(0, 0);
    await test.expect(label).toHaveCSS("text-overflow", "ellipsis");
  });

  test("fades the start of the text while it goes back when the fade comes back with it", async ({
    page,
    q,
  }) => {
    const button = q.button(SHIPPING_NAME);
    const text = query(button).text(SHIPPING_NAME);
    // The text moves in a span, and the label around it fades it.
    const label = text.locator("xpath=..");
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    await test.expect(label).toHaveCSS("mask-image", "none");
    const getFirstFade = await watchFirstFade(text);
    await page.mouse.move(0, 0);
    const frame = await getFirstFade();
    test.expect(frame.moved).toBeGreaterThan(0);
    test.expect(frame.mask).not.toMatch(START_WITHOUT_FADE);
    // At its start, the text hides nothing there, so only its end fades.
    await test.expect(label).toHaveCSS("mask-image", START_WITHOUT_FADE);
    test.expect((await getHiddenText(text)).start).toBeCloseTo(0, 0);
  });

  test("fades the start of the text when the fade comes while the text goes back", async ({
    page,
    q,
  }) => {
    const button = q.button(AGENDA_NAME);
    const text = query(button).text(AGENDA_NAME);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    const getFirstFade = await watchFirstFade(text);
    // A click from here could arrive after the 200 milliseconds that the text
    // takes to go back, so the page clicks on the first frame where it does.
    const addFade = await q.button("Add the fade").elementHandle();
    await text.evaluate((element, addFade) => {
      const atEnd = element.getBoundingClientRect().left;
      const check = () => {
        const goesBack =
          Math.abs(element.getBoundingClientRect().left - atEnd) > 1;
        if (goesBack && addFade instanceof HTMLElement) {
          addFade.click();
          return;
        }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    }, addFade);
    await page.mouse.move(0, 0);
    const frame = await getFirstFade();
    test.expect(frame.moved).toBeGreaterThan(0);
    test.expect(frame.mask).not.toMatch(START_WITHOUT_FADE);
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(0, 0);
  });

  test("moves a path that a CSS direction cuts off at its start", async ({
    page,
    q,
  }) => {
    const button = q.button(FILE_PATH);
    const text = query(button).text(FILE_PATH);
    // The end of the line is on the left, where it hides the start of the path.
    const atRest = await getHiddenText(text);
    test.expect(atRest.end).toBeGreaterThan(0);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end), {
        timeout: 10_000,
      })
      .toBeLessThan(1);
    await page.mouse.move(0, 0);
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(atRest.start, 0);
  });

  test("puts the text at its start at once when reduced motion turns on while it goes back", async ({
    page,
    q,
  }) => {
    const button = q.button(CONTRACTS_NAME);
    const text = query(button).text(CONTRACTS_NAME);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    const atEnd = (await getHiddenText(text)).start;
    // The text goes back in 200 milliseconds, so the page pauses it on the way.
    // Only a change that doesn't wait for the animation can then move it.
    await text.evaluate((element) => {
      const left = element.getBoundingClientRect().left;
      const check = () => {
        if (Math.abs(element.getBoundingClientRect().left - left) <= 1) {
          requestAnimationFrame(check);
          return;
        }
        for (const animation of element.getAnimations()) {
          animation.pause();
        }
      };
      requestAnimationFrame(check);
    });
    await page.mouse.move(0, 0);
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeLessThan(atEnd - 1);
    test.expect((await getHiddenText(text)).start).toBeGreaterThan(1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(0, 0);
  });
});

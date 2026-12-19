import type { Locator } from "@playwright/test";
import { getHiddenText, recordHiddenText } from "#app/test-utils/marquee.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import { hoverPastShowTimeout } from "#app/test-utils/tooltip.ts";

const ARCHIVED_NAME = "Archived project files from last year";
const CONTRACTS_NAME = "Signed contracts waiting for approval";
const SHIPPING_NAME = "Shipping labels for the spring orders";
const AGENDA_NAME = "Agenda of the weekly design review";
const FILE_PATH = "projects/website/src/components/navigation-menu.tsx";
const MIGRATION_NAME = "Migration status: 128 of 512 records copied";
const PRICING_NAME = "Regional pricing for the autumn catalog";
const CHECKLIST_NAME = "Onboarding checklist for new suppliers";
// "Notes from the quarterly planning meeting of the team", in Arabic.
const RTL_NAME = "ملاحظات اجتماع التخطيط الفصلي للفريق";
// A fade mask whose first opaque stop is at the start of the element.
const START_WITHOUT_FADE = /rgb\(0, 0, 0\) 0px/;

/**
 * Watches the line around the text, and returns a function that resolves to the
 * first frame where the line has a fade mask, and how far the text has moved on
 * it. The text takes only 200 milliseconds to go back, so the page itself reads
 * the frame.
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

/**
 * How wide the fades at both sides of a line with this mask are, in pixels.
 */
function parseFades(mask: string) {
  const stops = mask.match(
    /^linear-gradient\((.+?), .*?rgb\(0, 0, 0\) ([-\d.e]+)px, rgb\(0, 0, 0\) (?:100%|calc\(100% - ([-\d.e]+)px\))/,
  );
  if (!stops) return null;
  const [, angle, start, end = 0] = stops;
  // The gradient runs from the start of the text to its end.
  const startsRight = angle === "-90deg" || angle === "to left";
  const left = Number(startsRight ? end : start);
  const right = Number(startsRight ? start : end);
  return { left, right };
}

/**
 * How wide the fades at both sides of the line around the text are, in pixels.
 */
async function getFades(text: Locator) {
  const mask = await text.evaluate((element) => {
    const line = element.parentElement;
    return line ? getComputedStyle(line).maskImage : "none";
  });
  return parseFades(mask);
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
    const label = button.locator(".ui-button-label");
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
    // The text moves in a span, and the line around it fades it.
    const line = text.locator("xpath=..");
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
    await test.expect(line).toHaveCSS("mask-image", "none");
    const getFirstFade = await watchFirstFade(text);
    await page.mouse.move(0, 0);
    const frame = await getFirstFade();
    test.expect(frame.moved).toBeGreaterThan(0);
    test.expect(frame.mask).not.toMatch(START_WITHOUT_FADE);
    // At its start, the text hides nothing there, so only its end fades.
    await test.expect(line).toHaveCSS("mask-image", START_WITHOUT_FADE);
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
    const fadesAtRest = await getFades(text);
    test.expect(fadesAtRest?.left).toBeGreaterThan(0);
    test.expect(fadesAtRest?.right).toBe(0);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end), {
        timeout: 10_000,
      })
      .toBeLessThan(1);
    const fadesAtEnd = await getFades(text);
    test.expect(fadesAtEnd?.left).toBeCloseTo(0, 0);
    test.expect(fadesAtEnd?.right).toBeGreaterThan(0);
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
    const label = button.locator(".ui-button-label");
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
    await test.expect(label).toHaveCSS("text-overflow", "clip");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeCloseTo(0, 0);
    // The text is at rest, so an ellipsis cuts it off.
    const textOverflow = await label.evaluate(
      (element) => getComputedStyle(element).textOverflow,
    );
    test.expect(textOverflow).toBe("ellipsis");
  });

  test("fades the side that hides text after the direction of the text changes", async ({
    q,
  }) => {
    const pathButton = q.button(FILE_PATH);
    const path = query(pathButton).text(FILE_PATH);
    await test.expect.poll(() => getFades(path)).toMatchObject({ right: 0 });
    // The direction comes from a class of the label.
    await pathButton.locator(".ui-button-label").evaluate((label) => {
      label.classList.remove("[direction:rtl]");
    });
    await test.expect.poll(() => getFades(path)).toMatchObject({ left: 0 });
    const button = q.button(RTL_NAME);
    const text = query(button).text(RTL_NAME);
    await test.expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
    // The direction comes from an element around the button.
    await button.locator("xpath=ancestor::*[@dir][1]").evaluate((element) => {
      element.setAttribute("dir", "ltr");
    });
    await test.expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
  });

  test("fades the side that hides text after the direction changes around a label that keeps its size", async ({
    q,
  }) => {
    const button = q.button(MIGRATION_NAME);
    const text = query(button).text(MIGRATION_NAME);
    await test.expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
    // The direction comes from a class of an element around the label.
    await button.evaluate((element) => {
      element.classList.add("[direction:rtl]");
    });
    await test.expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
    test.expect((await getFades(text))?.left).toBeGreaterThan(0);
    await button.evaluate((element) => {
      element.classList.remove("[direction:rtl]");
    });
    await test.expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
    test.expect((await getFades(text))?.right).toBeGreaterThan(0);
  });

  test("fades the side that hides text after the label moves into right-to-left content", async ({
    q,
  }) => {
    const button = q.button(MIGRATION_NAME);
    const text = query(button).text(MIGRATION_NAME);
    // A CSS direction that comes and goes leaves nothing on the label that
    // could hide the direction of the new content.
    await button.evaluate((element) => {
      element.classList.add("[direction:rtl]");
    });
    await test.expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
    await button.evaluate((element) => {
      element.classList.remove("[direction:rtl]");
    });
    await test.expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
    const content = await q
      .button(RTL_NAME)
      .locator("xpath=ancestor::*[@dir][1]")
      .elementHandle();
    await button.evaluate((element, content) => {
      content?.appendChild(element);
    }, content);
    await test.expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
  });

  test("fades the side that hides text after the direction changes in a shadow root around the label", async ({
    q,
  }) => {
    const text = query(q.button(CHECKLIST_NAME)).text(CHECKLIST_NAME);
    await test.expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
    await q.button("Set the panel to right-to-left").click();
    await test.expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
    await q.button("Set the panel to left-to-right").click();
    await test.expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
  });

  test("keeps the text in its line when the direction changes around the label while the text moves", async ({
    q,
  }) => {
    const button = q.button(MIGRATION_NAME);
    const text = query(button).text(MIGRATION_NAME);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    // The end of the move puts the text in its place in any case, so the page
    // itself changes the direction while the text moves.
    const recording = await text.evaluateHandle((element) => {
      const nextFrame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const record = async () => {
        const label = element.parentElement;
        const button = label?.closest("button");
        if (!label || !button) throw new Error("The text has no button");
        const getHiddenLeft = () =>
          label.getBoundingClientRect().left -
          element.getBoundingClientRect().left;
        const getHiddenRight = () =>
          element.getBoundingClientRect().right -
          label.getBoundingClientRect().right;
        while (getHiddenLeft() < 30) {
          await nextFrame();
        }
        button.classList.add("[direction:rtl]");
        // No state tracks the frames that show the new direction.
        for (let i = 0; i < 3; i++) {
          await nextFrame();
        }
        return { left: getHiddenLeft(), right: getHiddenRight() };
      };
      // An object keeps evaluateHandle from waiting for the promise.
      return { promise: record() };
    });
    await button.hover();
    const hidden = await recording.evaluate(({ promise }) => promise);
    // The text goes on from where it was, now from the right.
    test.expect(hidden.right).toBeGreaterThan(29);
    test.expect(hidden.left).toBeGreaterThan(0);
    await test.expect
      .poll(async () => Math.abs((await getHiddenText(text)).end))
      .toBeLessThan(1);
  });

  test("goes back and forth when the tooltip closes and opens as each animation of the text ends", async ({
    page,
    q,
  }) => {
    const button = q.button(PRICING_NAME);
    const text = query(button).text(PRICING_NAME);
    const distance = (await getHiddenText(text)).end;
    test.expect(distance).toBeGreaterThan(40);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    // The second half of the move takes about a second, which is the time
    // between two polls by default.
    await test.expect
      .poll(async () => (await getHiddenText(text)).start, { intervals: [100] })
      .toBeGreaterThan(distance / 2);
    // The rest of the move, the 200 milliseconds that the text takes to go
    // back, and a part of the next move, at 75 pixels per second.
    const duration = (distance / 2 / 75) * 1000 + 200 + 800;
    const frames = await recordHiddenText(page, [text], duration);
    const starts = frames.map((frame) => frame.texts[0]?.start ?? 0);
    const atEnd = starts.findIndex((start) => start > distance - 1);
    test.expect(atEnd).toBeGreaterThanOrEqual(0);
    const back = starts.slice(atEnd);
    const atStart = back.findIndex((start) => start < 10);
    test.expect(atStart).toBeGreaterThan(0);
    // The text goes back from its end and doesn't jump to its start.
    const between = back
      .slice(0, atStart)
      .filter((start) => start < distance - 10);
    test.expect(between.length).toBeGreaterThan(0);
    test.expect(back.at(-1)).toBeGreaterThan(20);
  });

  test("fades the text while it moves beside an animation and a transition of the label", async ({
    q,
  }) => {
    const button = q.button(MIGRATION_NAME);
    const text = query(button).text(MIGRATION_NAME);
    const label = button.locator(".ui-button-label");
    // The fades also animate the label, but not with CSS.
    const getLabelAnimations = () =>
      label.evaluate((element) =>
        element
          .getAnimations()
          .filter((animation) => animation instanceof CSSAnimation)
          .map((animation) => animation.animationName),
      );
    test.expect(await getLabelAnimations()).toEqual(["pulse"]);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    // The fade is right at the end of the move anyway, so the page itself reads
    // it on a frame where the text moves.
    const recording = await text.evaluateHandle((element) => {
      const promise = new Promise<{ mask: string; moved: number }>(
        (resolve) => {
          const record = () => {
            const line = element.parentElement;
            if (!line) return;
            const lineLeft = line.getBoundingClientRect().left;
            const moved = lineLeft - element.getBoundingClientRect().left;
            if (moved < 10) {
              requestAnimationFrame(record);
              return;
            }
            resolve({ mask: getComputedStyle(line).maskImage, moved });
          };
          requestAnimationFrame(record);
        },
      );
      // An object keeps evaluateHandle from waiting for the promise.
      return { promise };
    });
    await button.hover();
    const frame = await recording.evaluate(({ promise }) => promise);
    test.expect(parseFades(frame.mask)?.left).toBeGreaterThan(0);
    test.expect(await getLabelAnimations()).toEqual(["pulse"]);
  });

  test("keeps the fades with the text when the label moves in the document", async ({
    q,
  }) => {
    const button = q.button(RTL_NAME);
    const text = query(button).text(RTL_NAME);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    // The text stays at its end once it gets there, so the page itself moves
    // the label while the text moves.
    const recording = await text.evaluateHandle((element) => {
      const nextFrame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const getMoved = (label: Element) =>
        element.getBoundingClientRect().right -
        label.getBoundingClientRect().right;
      const record = async () => {
        const label = element.parentElement;
        if (!label) throw new Error("The text has no label");
        // The start fade then has its full width.
        while (getMoved(label) < 40) {
          await nextFrame();
        }
        // The browser starts the text again when its label is inserted again.
        label.parentElement?.insertBefore(label, label.nextSibling);
        // No state tracks the fades, so cross the frames that start them again.
        for (let i = 0; i < 6; i++) {
          await nextFrame();
        }
        const mask = getComputedStyle(label).maskImage;
        const fade = mask.match(/rgb\(0, 0, 0\) ([-\d.e]+)px/)?.[1];
        return { moved: getMoved(label), fade: Number(fade) };
      };
      // An object keeps evaluateHandle from waiting for the promise.
      return { promise: record() };
    });
    await button.hover();
    const frame = await recording.evaluate(({ promise }) => promise);
    test.expect(frame.moved).toBeGreaterThan(0);
    test.expect(frame.moved).toBeLessThan(25);
    // The text and the fades can start again a frame or two apart.
    test.expect(Math.abs(frame.fade - frame.moved)).toBeLessThan(4);
  });

  test("fades the end of the text again after the label leaves the document while the text moves", async ({
    q,
  }) => {
    const button = q.button(FILE_PATH);
    const text = query(button).text(FILE_PATH);
    const fadesAtRest = await getFades(text);
    if (!fadesAtRest) throw new Error("The text has no fades");
    test.expect(fadesAtRest.left).toBeGreaterThan(0);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    // The text stays at its end once it gets there, so the page itself takes
    // the label out of the document while the text moves.
    const recording = await text.evaluateHandle((element) => {
      const nextFrame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const record = async () => {
        const label = element.parentElement;
        const parent = label?.parentElement;
        if (!label || !parent) throw new Error("The text has no label");
        // The end of the line is on the left.
        const getHiddenEnd = () =>
          label.getBoundingClientRect().left -
          element.getBoundingClientRect().left;
        const atRest = getHiddenEnd();
        while (atRest - getHiddenEnd() < 60) {
          await nextFrame();
        }
        const next = label.nextSibling;
        label.remove();
        // The marquee stops once the label has no layout boxes.
        while (label.hasAttribute("data-marquee")) {
          await nextFrame();
        }
        parent.insertBefore(label, next);
        // The text moves again from its start. The first move would be at its
        // end by now, so its fades would hide nothing there.
        while (getHiddenEnd() > 60) {
          await nextFrame();
        }
        const mask = getComputedStyle(label).maskImage;
        return { hiddenEnd: getHiddenEnd(), mask };
      };
      // An object keeps evaluateHandle from waiting for the promise.
      return { promise: record() };
    });
    await button.hover();
    const frame = await recording.evaluate(({ promise }) => promise);
    test.expect(frame.hiddenEnd).toBeGreaterThan(0);
    // The fade is never wider than the part of the text that it hides.
    const fade = Math.min(fadesAtRest.left, frame.hiddenEnd);
    const fades = parseFades(frame.mask);
    test.expect(Math.abs((fades?.left ?? 0) - fade)).toBeLessThan(4);
  });
});

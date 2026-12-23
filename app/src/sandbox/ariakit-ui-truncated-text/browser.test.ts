import { expect, onTestFinished, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  getHiddenText,
  measureHiddenText,
} from "#app/test-utils/browser/marquee.ts";
import { hoverPastShowTimeout } from "#app/test-utils/browser/tooltip.ts";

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

// A marquee can return to its start in 200ms. Check each frame to catch the
// changes that only happen during the move.
function waitForFrame(condition: () => boolean) {
  return new Promise<void>((resolve) => {
    const check = () => {
      if (condition()) {
        resolve();
        return;
      }
      frame = requestAnimationFrame(check);
    };
    let frame = requestAnimationFrame(check);
    onTestFinished(() => cancelAnimationFrame(frame));
  });
}

/**
 * Reads a value in the next event that ends this animation of the text, after
 * the text itself gets the event.
 */
function readOnAnimationEnd<T>(
  element: Element,
  animationName: string,
  read: () => T,
) {
  return new Promise<T>((resolve) => {
    const onAnimationEnd = (event: Event) => {
      if (!("animationName" in event)) return;
      if (event.animationName !== animationName) return;
      element.removeEventListener("animationend", onAnimationEnd);
      resolve(read());
    };
    element.addEventListener("animationend", onAnimationEnd);
  });
}

function getLine(text: Locator) {
  const line = text.element().parentElement;
  if (!line) throw new Error("Missing line");
  return line;
}

function getDirectionRoot(button: Locator) {
  const root = button.element().parentElement?.closest("[dir]");
  if (!root) throw new Error("Missing direction attribute");
  return root;
}

/** Reads the mask and text position on the first frame with a fade. */
async function watchFirstFade(text: Locator) {
  const element = text.element();
  const line = getLine(text);
  await waitForFrame(() => getComputedStyle(line).maskImage !== "none");
  const moved =
    line.getBoundingClientRect().left - element.getBoundingClientRect().left;
  return { mask: getComputedStyle(line).maskImage, moved };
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
function getFades(text: Locator) {
  return parseFades(getComputedStyle(getLine(text)).maskImage);
}

test("keeps the text of a marquee still without a tooltip", async () => {
  const button = page.getByRole("button", { name: ARCHIVED_NAME });
  const text = button.getByText(ARCHIVED_NAME);
  expect((await getHiddenText(text)).end).toBeGreaterThan(0);
  // A tooltip would start the text after its show timeout, which this crosses.
  await hoverPastShowTimeout(button);
  expect((await getHiddenText(text)).start).toBeCloseTo(0, 0);
});

test("moves right-to-left text toward its start on the right", async () => {
  const button = page.getByRole("button", { name: RTL_NAME });
  const text = button.getByText(RTL_NAME);
  const atRest = await getHiddenText(text);
  expect(atRest.start).toBeCloseTo(0, 0);
  expect(atRest.end).toBeGreaterThan(0);
  await hoverOver(button);
  await expect
    .poll(async () => Math.abs((await getHiddenText(text)).end), {
      timeout: 5000,
    })
    .toBeLessThan(1);
  // The text moves to the right by the part that was hidden at its end. The
  // move is in whole pixels, and the text can rest a fraction of a pixel inside
  // its line, so the move counts from where the text rested.
  const atEnd = await getHiddenText(text);
  const moved = atEnd.start - atRest.start;
  expect(Math.abs(moved - atRest.end)).toBeLessThan(1);
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .poll(async () => (await getHiddenText(text)).start)
    .toBeCloseTo(0, 0);
});

test("replaces the ellipsis with the end of the text while a marquee without a fade shows it", async () => {
  const button = page.getByRole("button", { name: CONTRACTS_NAME });
  const text = button.getByText(CONTRACTS_NAME);
  const label = button.getByCss(".ui-button-label");
  const atRest = await getHiddenText(text);
  expect(atRest.end).toBeGreaterThan(0);
  await expect.element(label).toHaveStyle("text-overflow: ellipsis");
  await hoverOver(button);
  await expect
    .poll(async () => Math.abs((await getHiddenText(text)).end), {
      timeout: 5000,
    })
    .toBeLessThan(1);
  // An ellipsis would hide the text, which moves as one inline block.
  await expect.element(label).toHaveStyle("text-overflow: clip");
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .poll(async () => (await getHiddenText(text)).start)
    .toBeCloseTo(0, 0);
  await expect.element(label).toHaveStyle("text-overflow: ellipsis");
});

test("fades the start of the text while it goes back when the fade comes back with it", async () => {
  const button = page.getByRole("button", { name: SHIPPING_NAME });
  const text = button.getByText(SHIPPING_NAME);
  // The text moves in a span, and the line around it fades it.
  const line = getLine(text);
  await hoverOver(button);
  await expect
    .poll(async () => Math.abs((await getHiddenText(text)).end), {
      timeout: 5000,
    })
    .toBeLessThan(1);
  await expect.element(line).toHaveStyle("mask-image: none");
  const firstFade = watchFirstFade(text);
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const frame = await firstFade;
  expect(frame.moved).toBeGreaterThan(0);
  expect(frame.mask).not.toMatch(START_WITHOUT_FADE);
  // At its start, the text hides nothing there, so only its end fades.
  await expect
    .poll(() => getComputedStyle(line).maskImage)
    .toMatch(START_WITHOUT_FADE);
  expect((await getHiddenText(text)).start).toBeCloseTo(0, 0);
});

test("fades the start of the text when the fade comes while the text goes back", async () => {
  const button = page.getByRole("button", { name: AGENDA_NAME });
  const text = button.getByText(AGENDA_NAME);
  await hoverOver(button);
  await expect
    .poll(async () => Math.abs((await getHiddenText(text)).end), {
      timeout: 5000,
    })
    .toBeLessThan(1);
  const firstFade = watchFirstFade(text);
  // A click through Playwright could arrive after the 200ms return trip.
  const addFade = page.getByRole("button", { name: "Add the fade" }).element();
  if (!(addFade instanceof HTMLElement)) {
    throw new Error("Missing Add the fade button");
  }
  const element = text.element();
  const atEnd = element.getBoundingClientRect().left;
  const returning = waitForFrame(
    () => Math.abs(element.getBoundingClientRect().left - atEnd) > 1,
  ).then(() => addFade.click());
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await returning;
  const frame = await firstFade;
  expect(frame.moved).toBeGreaterThan(0);
  expect(frame.mask).not.toMatch(START_WITHOUT_FADE);
  await expect
    .poll(async () => (await getHiddenText(text)).start)
    .toBeCloseTo(0, 0);
});

test("moves a path that a CSS direction cuts off at its start", async () => {
  const button = page.getByRole("button", { name: FILE_PATH });
  const text = button.getByText(FILE_PATH);
  // The end of the line is on the left, where it hides the start of the path.
  const atRest = await getHiddenText(text);
  expect(atRest.end).toBeGreaterThan(0);
  const fadesAtRest = getFades(text);
  expect(fadesAtRest?.left).toBeGreaterThan(0);
  expect(fadesAtRest?.right).toBe(0);
  await hoverOver(button);
  await expect
    .poll(async () => Math.abs((await getHiddenText(text)).end), {
      timeout: 10_000,
    })
    .toBeLessThan(1);
  // The path can be within a pixel of its destination while the last part of
  // the fade still runs. Read the mask after the fade finishes.
  const fades = getLine(text).getAnimations();
  await Promise.all(fades.map((fade) => fade.finished));
  const fadesAtEnd = getFades(text);
  expect(fadesAtEnd?.left).toBeCloseTo(0, 0);
  expect(fadesAtEnd?.right).toBeGreaterThan(0);
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .poll(async () => (await getHiddenText(text)).start)
    .toBeCloseTo(atRest.start, 0);
});

test("puts the text at its start at once when reduced motion turns on while it goes back", async () => {
  const button = page.getByRole("button", { name: CONTRACTS_NAME });
  const text = button.getByText(CONTRACTS_NAME);
  const label = button.getByCss(".ui-button-label");
  await hoverOver(button);
  await expect
    .poll(async () => Math.abs((await getHiddenText(text)).end), {
      timeout: 5000,
    })
    .toBeLessThan(1);
  const atEnd = (await getHiddenText(text)).start;
  // The text goes back in 200 milliseconds, so the page pauses it on the way.
  // Only a change that doesn't wait for the animation can then move it.
  const element = text.element();
  const left = element.getBoundingClientRect().left;
  const paused = waitForFrame(
    () => Math.abs(element.getBoundingClientRect().left - left) > 1,
  ).then(() => {
    for (const animation of element.getAnimations()) {
      animation.pause();
    }
  });
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await paused;
  await expect
    .poll(async () => (await getHiddenText(text)).start)
    .toBeLessThan(atEnd - 1);
  expect((await getHiddenText(text)).start).toBeGreaterThan(1);
  await expect.element(label).toHaveStyle("text-overflow: clip");
  await commands.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(async () => (await getHiddenText(text)).start)
    .toBeCloseTo(0, 0);
  // The text is at rest, so an ellipsis cuts it off.
  const textOverflow = getComputedStyle(label.element()).textOverflow;
  expect(textOverflow).toBe("ellipsis");
});

test("fades the side that hides text after the direction of the text changes", async () => {
  const pathButton = page.getByRole("button", { name: FILE_PATH });
  const path = pathButton.getByText(FILE_PATH);
  await expect.poll(() => getFades(path)).toMatchObject({ right: 0 });
  // The direction comes from a class of the label.
  pathButton
    .getByCss(".ui-button-label")
    .element()
    .classList.remove("[direction:rtl]");
  await expect.poll(() => getFades(path)).toMatchObject({ left: 0 });
  const button = page.getByRole("button", { name: RTL_NAME });
  const text = button.getByText(RTL_NAME);
  await expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
  // The direction comes from an element around the button.
  getDirectionRoot(button).setAttribute("dir", "ltr");
  await expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
});

test("fades the side that hides text after the direction changes around a label that keeps its size", async () => {
  const button = page.getByRole("button", { name: MIGRATION_NAME });
  const text = button.getByText(MIGRATION_NAME);
  await expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
  // The direction comes from a class of an element around the label.
  button.element().classList.add("[direction:rtl]");
  await expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
  expect(getFades(text)?.left).toBeGreaterThan(0);
  button.element().classList.remove("[direction:rtl]");
  await expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
  expect(getFades(text)?.right).toBeGreaterThan(0);
});

test("fades the side that hides text after the label moves into right-to-left content", async () => {
  const button = page.getByRole("button", { name: MIGRATION_NAME });
  const text = button.getByText(MIGRATION_NAME);
  // A CSS direction that comes and goes leaves nothing on the label that could
  // hide the direction of the new content.
  button.element().classList.add("[direction:rtl]");
  await expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
  button.element().classList.remove("[direction:rtl]");
  await expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
  const content = getDirectionRoot(
    page.getByRole("button", { name: RTL_NAME }),
  );
  content.appendChild(button.element());
  await expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
});

test("fades the side that hides text after the direction changes in a shadow root around the label", async () => {
  const text = page
    .getByRole("button", { name: CHECKLIST_NAME })
    .getByText(CHECKLIST_NAME);
  await expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
  await page
    .getByRole("button", { name: "Set the panel to right-to-left" })
    .click();
  await expect.poll(() => getFades(text)).toMatchObject({ right: 0 });
  await page
    .getByRole("button", { name: "Set the panel to left-to-right" })
    .click();
  await expect.poll(() => getFades(text)).toMatchObject({ left: 0 });
});

test("keeps the text in its line when the direction changes around the label while the text moves", async () => {
  const button = page.getByRole("button", { name: MIGRATION_NAME });
  const text = button.getByText(MIGRATION_NAME);
  // The end of the move puts the text in its place in any case, so the page
  // itself changes the direction while the text moves.
  const element = text.element();
  await hoverOver(button);
  const label = getLine(text);
  const getHiddenLeft = () =>
    label.getBoundingClientRect().left - element.getBoundingClientRect().left;
  const getHiddenRight = () =>
    element.getBoundingClientRect().right - label.getBoundingClientRect().right;
  await waitForFrame(() => getHiddenLeft() >= 30);
  button.element().classList.add("[direction:rtl]");
  // No state tracks the frames that show the new direction.
  await flushFrames(3);
  const hidden = { left: getHiddenLeft(), right: getHiddenRight() };
  // The text goes on from where it was, now from the right.
  expect(hidden.right).toBeGreaterThan(29);
  expect(hidden.left).toBeGreaterThan(0);
  await expect
    .poll(async () => Math.abs((await getHiddenText(text)).end), {
      timeout: 5000,
    })
    .toBeLessThan(1);
});

test("goes back and forth when the tooltip closes and opens as each animation of the text ends", async () => {
  const button = page.getByRole("button", { name: PRICING_NAME });
  const text = button.getByText(PRICING_NAME);
  const distance = (await getHiddenText(text)).end;
  expect(distance).toBeGreaterThan(40);
  const element = text.element();
  const getStart = () => measureHiddenText(element).start;
  // The text goes back in 200 milliseconds, which a busy browser can skip
  // between two frames. So the page reads the text in the events instead, and
  // seeks the return to see the text on its way.
  const goesBack = readOnAnimationEnd(element, "ui-truncated-text-move", () => {
    const atEnd = getStart();
    for (const animation of element.getAnimations()) {
      animation.currentTime = 100;
    }
    const onTheWay = getStart();
    for (const animation of element.getAnimations()) {
      animation.currentTime = 0;
    }
    return { atEnd, onTheWay };
  });
  const isBack = readOnAnimationEnd(
    element,
    "ui-truncated-text-return",
    getStart,
  );
  await hoverOver(button);
  const { atEnd, onTheWay } = await goesBack;
  expect(atEnd).toBeGreaterThan(distance - 1);
  // The text goes back from its end and doesn't jump to its start.
  expect(onTheWay).toBeGreaterThan(10);
  expect(onTheWay).toBeLessThan(distance - 10);
  // The next move goes from the start and doesn't jump to the end.
  expect(await isBack).toBeLessThan(1);
  await expect
    .poll(async () => (await getHiddenText(text)).start)
    .toBeGreaterThan(20);
});

test("fades the text while it moves beside an animation and a transition of the label", async () => {
  const button = page.getByRole("button", { name: MIGRATION_NAME });
  const text = button.getByText(MIGRATION_NAME);
  const label = button.getByCss(".ui-button-label");
  // The fades also animate the label, but not with CSS.
  const getLabelAnimations = () =>
    label
      .element()
      .getAnimations()
      .filter((animation) => animation instanceof CSSAnimation)
      .map((animation) => animation.animationName);
  expect(getLabelAnimations()).toEqual(["pulse"]);
  // The fade is right at the end of the move anyway, so the page itself reads
  // it on a frame where the text moves.
  const element = text.element();
  const line = getLine(text);
  await hoverOver(button);
  await waitForFrame(
    () =>
      line.getBoundingClientRect().left -
        element.getBoundingClientRect().left >=
      10,
  );
  expect(getFades(text)?.left).toBeGreaterThan(0);
  expect(getLabelAnimations()).toEqual(["pulse"]);
});

test("keeps the fades with the text when the label moves in the document", async () => {
  const button = page.getByRole("button", { name: RTL_NAME });
  const text = button.getByText(RTL_NAME);
  // The text stays at its end once it gets there, so the page itself moves the
  // label while the text moves.
  const element = text.element();
  await hoverOver(button);
  const getMoved = (label: Element) =>
    element.getBoundingClientRect().right - label.getBoundingClientRect().right;
  const label = getLine(text);

  // The start fade then has its full width.
  await waitForFrame(() => getMoved(label) >= 40);
  // The browser starts the text again when its label is inserted again.
  label.parentElement?.insertBefore(label, label.nextSibling);
  // No state tracks the fades, so cross the frames that start them again.
  await flushFrames(6);
  const mask = getComputedStyle(label).maskImage;
  const fade = mask.match(/rgb\(0, 0, 0\) ([-\d.e]+)px/)?.[1];
  const frame = { moved: getMoved(label), fade: Number(fade) };
  expect(frame.moved).toBeGreaterThan(0);
  expect(frame.moved).toBeLessThan(25);
  // The text and the fades can start again a frame or two apart.
  expect(Math.abs(frame.fade - frame.moved)).toBeLessThan(4);
});

test("fades the end of the text again after the label leaves the document while the text moves", async () => {
  const button = page.getByRole("button", { name: FILE_PATH });
  const text = button.getByText(FILE_PATH);
  const fadesAtRest = getFades(text);
  if (!fadesAtRest) throw new Error("The text has no fades");
  expect(fadesAtRest.left).toBeGreaterThan(0);
  // The text stays at its end once it gets there, so the page itself takes the
  // label out of the document while the text moves.
  const element = text.element();
  const label = getLine(text);
  const parent = label.parentElement;
  if (!parent) throw new Error("Missing label parent");
  // The end of the line is on the left.
  const getHiddenEnd = () =>
    label.getBoundingClientRect().left - element.getBoundingClientRect().left;
  const atRest = getHiddenEnd();
  await hoverOver(button);
  await waitForFrame(() => atRest - getHiddenEnd() >= 60);
  const next = label.nextSibling;
  label.remove();
  // The marquee stops once the label has no layout boxes.
  await waitForFrame(() => !label.hasAttribute("data-marquee"));
  parent.insertBefore(label, next);
  // The text moves again from its start. The first move would be at its end by
  // now, so its fades would hide nothing there.
  await waitForFrame(() => getHiddenEnd() <= 60);
  const mask = getComputedStyle(label).maskImage;
  const frame = { hiddenEnd: getHiddenEnd(), mask };
  expect(frame.hiddenEnd).toBeGreaterThan(0);
  // The fade is never wider than the part of the text that it hides.
  const fade = Math.min(fadesAtRest.left, frame.hiddenEnd);
  const fades = parseFades(frame.mask);
  expect(Math.abs((fades?.left ?? 0) - fade)).toBeLessThan(4);
});

test("moves the text again after the label hides and shows again at once", async () => {
  const button = page.getByRole("button", { name: FILE_PATH });
  const text = button.getByText(FILE_PATH);
  const label = getLine(text);
  const getHiddenEnd = () => measureHiddenText(text.element()).end;
  const atRest = getHiddenEnd();
  await hoverOver(button);
  await expect.poll(getHiddenEnd).toBeLessThan(atRest - 20);
  label.classList.add("hidden");
  // The marquee stops in a microtask. The label then shows again before React
  // renders without it.
  await Promise.resolve();
  expect(label.hasAttribute("data-marquee")).toBe(false);
  label.classList.remove("hidden");
  expect(getHiddenEnd()).toBeCloseTo(atRest, 0);
  await expect.poll(getHiddenEnd).toBeLessThan(atRest - 20);
});

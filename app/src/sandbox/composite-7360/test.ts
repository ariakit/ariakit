import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { recordScrollEvents } from "#app/test-utils/browser/scroll.ts";

/**
 * Moves the active item with the keyboard. The move is what arms the replay: it
 * leaves a move count behind that a fresh effect instance reads as a focus
 * request to carry out when the toolbar comes back, whether it comes back by
 * mounting again or by becoming a composite again.
 */
async function moveToSecondItem() {
  await page.getByRole("button", { name: "Bold" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
}

/** Rests the page at its origin, away from the toolbar at the end. */
async function scrollToTop() {
  window.scrollTo({ top: 0 });
  await expect.poll(() => window.scrollY).toBe(0);
}

function handOffControl() {
  return page.getByRole("checkbox", { name: "Hand off composite behavior" });
}

/** Hands composite behavior over and rests the page at its origin. */
async function handOff() {
  await handOffControl().click();
  await expect.element(handOffControl()).toBeChecked();
  await scrollToTop();
}

/**
 * Takes composite behavior back and settles the point where a focus or scroll
 * request would land.
 */
async function takeBackAndSettle() {
  await handOffControl().click();
  await expect.element(handOffControl()).not.toBeChecked();
  // Same checkpoint as `expandAndSettle`, reached through the `composite` prop
  // instead of a mount.
  await flushFrames();
}

/**
 * Returns to the controls at the top of the document and collapses the toolbar
 * from there, so the page rests at its origin with the toggle holding focus and
 * the toolbar unmounted.
 */
async function collapseFromTop() {
  await scrollToTop();
  await page.getByRole("button", { name: "Collapse toolbar" }).click();
  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .not.toBeInTheDocument();
}

/**
 * Brings the toolbar back and settles the point where a focus or scroll request
 * would land.
 */
async function expandAndSettle() {
  await page.getByRole("button", { name: "Expand toolbar" }).click();
  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .toBeVisible();
  // Focus staying put and the page not moving have no positive state to wait
  // on, and the effect that would disturb either runs a commit after the
  // toolbar appears, once its element reaches the store.
  await flushFrames();
}

/**
 * Asks for a tool that has not loaded yet. The move counts as a request like
 * any other, but nothing can carry it out until the item registers.
 */
async function askForHighlight() {
  await scrollToTop();
  await page.getByRole("button", { name: "Focus highlight tool" }).click();
  await expect
    .element(page.getByRole("button", { name: "Highlight" }))
    .not.toBeInTheDocument();
}

async function loadHighlight() {
  await page.getByRole("button", { name: "Load highlight tool" }).click();
  await expect
    .element(page.getByRole("button", { name: "Highlight" }))
    .toBeVisible();
}

// Pins the harness: with no move behind it, nothing in the library asks for
// focus or a scroll here, so this fails only if mounting the toolbar moves
// focus or the page on its own.
test("keeps focus and page position when an untouched toolbar comes back", async () => {
  await collapseFromTop();
  const scroll = await recordScrollEvents();

  await expandAndSettle();

  await expect
    .element(page.getByRole("button", { name: "Collapse toolbar" }))
    .toHaveFocus();
  expect(window.scrollY).toBe(0);
  expect(await scroll.events()).not.toContain("document");
});

// https://github.com/ariakit/ariakit/issues/7360
test("keeps focus and page position when the toolbar comes back after a move", async () => {
  await moveToSecondItem();
  await collapseFromTop();
  const scroll = await recordScrollEvents();

  await expandAndSettle();

  await expect
    .element(page.getByRole("button", { name: "Collapse toolbar" }))
    .toHaveFocus();
  expect(window.scrollY).toBe(0);
  expect(await scroll.events()).not.toContain("document");
});

// https://github.com/ariakit/ariakit/issues/7360
test("keeps focus and page position through repeated remounts", async () => {
  await moveToSecondItem();
  await collapseFromTop();
  const scroll = await recordScrollEvents();

  for (let cycle = 0; cycle < 3; cycle += 1) {
    await expandAndSettle();
    await expect
      .element(page.getByRole("button", { name: "Collapse toolbar" }))
      .toHaveFocus();
    await page.getByRole("button", { name: "Collapse toolbar" }).click();
    await expect
      .element(page.getByRole("toolbar", { name: "Formatting" }))
      .not.toBeInTheDocument();
  }

  await expect
    .element(page.getByRole("button", { name: "Expand toolbar" }))
    .toHaveFocus();
  expect(window.scrollY).toBe(0);
  expect(await scroll.events()).not.toContain("document");
});

// The same pin as the control above, for the other way the toolbar comes back:
// whatever the `composite` prop switching off and on does on its own, it isn't
// what the tests below observe.
test("keeps focus and page position when untouched composite behavior comes back", async () => {
  await handOff();
  const scroll = await recordScrollEvents();

  await takeBackAndSettle();

  await expect.element(handOffControl()).toHaveFocus();
  expect(window.scrollY).toBe(0);
  expect(await scroll.events()).not.toContain("document");
});

// The sibling request: with an item still active, what gets replayed presents
// that item instead of the toolbar container. Handing composite behavior over
// and taking it back remounts the effect without replacing the toolbar element,
// so this also covers a remount the element itself survives.
// https://github.com/ariakit/ariakit/issues/7360
test("keeps focus and page position when composite behavior comes back", async () => {
  await moveToSecondItem();
  await handOff();
  const scroll = await recordScrollEvents();

  await takeBackAndSettle();

  await expect.element(handOffControl()).toHaveFocus();
  expect(window.scrollY).toBe(0);
  expect(await scroll.events()).not.toContain("document");
});

test("focuses the toolbar when a focus command runs while it is expanded", async () => {
  // Pins the fixture geometry the two `toBeInViewport` assertions rely on: a
  // shorter document would leave the toolbar on screen from the start and make
  // them pass without the library scrolling anything.
  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .not.toBeInViewport();

  await page.getByRole("button", { name: "Focus toolbar" }).click();

  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .toBeInViewport();
});

// A move that arrives with no composite element to carry it out stays pending,
// so the toolbar takes focus once it is back.
test("focuses the toolbar when a focus command runs while it is collapsed", async () => {
  await moveToSecondItem();
  await collapseFromTop();

  await page.getByRole("button", { name: "Focus toolbar" }).click();
  await page.getByRole("button", { name: "Expand toolbar" }).click();

  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .toBeInViewport();
});

// Pins the third kind of pending move, the one waiting on its item rather than
// on the toolbar: with nothing replacing the toolbar meanwhile, the request is
// carried out when the tool loads.
test("focuses a tool that loads after being asked for", async () => {
  await askForHighlight();

  await loadHighlight();

  await expect
    .element(page.getByRole("button", { name: "Highlight" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Highlight" }))
    .toBeInViewport();
});

// The third thing a pending move can do: be given up on. Picking another tool
// makes the toolbar abandon the request for the one that never arrived, and a
// request it gave up on is spent rather than still waiting, so it is not left
// behind for a later instance to carry out.
// https://github.com/ariakit/ariakit/issues/7360
test("keeps focus and page position when composite behavior comes back after an abandoned request", async () => {
  await askForHighlight();
  await page.getByRole("button", { name: "Bold" }).click();
  await expect
    .element(page.getByRole("button", { name: "Bold" }))
    .toHaveFocus();
  await handOff();
  const scroll = await recordScrollEvents();

  await takeBackAndSettle();

  await expect.element(handOffControl()).toHaveFocus();
  expect(window.scrollY).toBe(0);
  expect(await scroll.events()).not.toContain("document");
});

// The same pending move, across the handoff that replaces what would carry it
// out. Only the handoff is exercised here: collapsing also points the store at
// the toolbar container, which retires the request instead of leaving it
// pending.
test("focuses a tool that loads after composite behavior comes back", async () => {
  await askForHighlight();
  await handOff();
  await takeBackAndSettle();

  await loadHighlight();

  await expect
    .element(page.getByRole("button", { name: "Highlight" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Highlight" }))
    .toBeInViewport();
});

// The other half of that branch: a move recorded while composite behavior is
// handed off has nothing to carry it out, so it stays pending and its item
// takes focus once the toolbar is a composite again. The move comes from the
// arrow key, which still moves the active item meanwhile; only focus stops
// following it. Related: https://github.com/ariakit/ariakit/issues/7363
test("focuses a newly moved item when composite behavior comes back", async () => {
  await moveToSecondItem();
  await handOff();

  await page.getByRole("button", { name: "Italic" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await takeBackAndSettle();

  await expect
    .element(page.getByRole("button", { name: "Underline" }))
    .toHaveFocus();
});

// The same pending move, but with the toolbar mounted the whole time and only
// its `composite` prop switching off and back on.
test("focuses the toolbar when a focus command runs while it is handed off", async () => {
  await handOff();

  await page.getByRole("button", { name: "Focus toolbar" }).click();
  await takeBackAndSettle();

  await expect
    .element(page.getByRole("toolbar", { name: "Formatting" }))
    .toHaveFocus();
});

import { expect, test, vi } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { examples, flushFrames } from "#app/test-utils/browser.ts";
import { getCoveredWidth } from "#app/test-utils/browser/ariakit-ui.ts";

// Scroll-driven animations and snapping differ between engines, so these tests
// run in every desktop browser. The row buttons show through scroll-driven
// animations, so their tests skip a browser without them. Reduced motion makes
// button scrolls instant, so the tests read the scroll position without waiting
// for an animation.
const supportsScrollAnimations = CSS.supports("animation-timeline: scroll()");

function getParent(item: Locator) {
  const parent = item.element().parentElement;
  if (!parent) {
    throw new Error("Missing carousel parent");
  }
  return page.elementLocator(parent);
}

// Firefox reports fractional positions. Compare whole pixels.
function getScrollLeft(viewport: Locator) {
  return Math.round(Math.abs(viewport.element().scrollLeft));
}

function getScrollEnd(viewport: Locator) {
  return viewport.element().scrollWidth - viewport.element().clientWidth;
}

/** The visible width of a row less the fades and buttons at both ends. */
function getViewStep(viewport: Locator) {
  const node = viewport.element();
  const style = getComputedStyle(node);
  const start = Number.parseFloat(style.scrollPaddingInlineStart);
  const end = Number.parseFloat(style.scrollPaddingInlineEnd);
  return node.clientWidth - start - end;
}

/**
 * The scroll position that aligns an item of a row, or a slide, with the start
 * of the row, clear of the fade and the button there.
 */
function getItemOffset(item: Locator) {
  const node = item.element();
  const viewport = node.parentElement;
  if (!viewport) return Number.NaN;
  const style = getComputedStyle(viewport);
  const padding = Number.parseFloat(style.scrollPaddingInlineStart);
  const rect = node.getBoundingClientRect();
  const viewportRect = viewport.getBoundingClientRect();
  // The offset runs from the start of the row in the writing direction.
  const start =
    style.direction === "rtl"
      ? viewportRect.right - rect.right
      : rect.left - viewportRect.left;
  const offset = start + Math.abs(viewport.scrollLeft);
  return Math.round(Math.max(0, offset - padding));
}

async function reduceMotion() {
  await commands.emulateMedia({ reducedMotion: "reduce" });
}

/**
 * Clicks a row button with a still pointer until the row reaches its end, and
 * returns the pointer position. A hovered button hides after a 500ms pause at
 * the end of the row. Keep the last press down so that the test can start the
 * pause by releasing it.
 */
async function pressToEnd(button: Locator) {
  const box = button.element().getBoundingClientRect();
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await userEvent.pointer({ coords: { x, y } });
  await userEvent.pointer("[MouseLeft>]");
  for (let i = 0; i < 12; i++) {
    if (button.element().getAttribute("aria-disabled") === "true") break;
    await userEvent.pointer("[/MouseLeft]");
    await userEvent.pointer("[MouseLeft>]");
  }
  return { x, y };
}

test.skipIf(!supportsScrollAnimations)(
  "scrolls a row by the visible width less the fades and buttons",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Filters" });
    const next = box.getByRole("button", { name: "Scroll forward" });
    const previous = box.getByRole("button", {
      name: "Scroll backward",
      includeHidden: true,
    });
    await expect.element(previous).not.toBeVisible();
    await expect.element(previous).toHaveAttribute("aria-disabled", "true");
    const step = getViewStep(viewport);
    await next.click();
    await expect.poll(() => getScrollLeft(viewport)).toBe(step);
    await expect.element(previous).toBeVisible();
    await expect.element(previous).not.toHaveAttribute("aria-disabled", "true");
  },
);

test.skipIf(!supportsScrollAnimations)(
  "moves a row by at least the part that the fade and button cover",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Filters" });
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    const padding = Number.parseFloat(
      getComputedStyle(viewport.element()).scrollPaddingInlineEnd,
    );
    const end = getScrollEnd(viewport);
    let offset = getScrollLeft(viewport);
    const steps: number[] = [];
    // The button takes aria-disabled a frame after the scroll ends, so the loop
    // follows the scroll position, and the last press doesn't wait for a
    // disabled button.
    while (offset < end - 2) {
      await next.click();
      await expect.poll(() => getScrollLeft(viewport)).not.toBe(offset);
      const nextOffset = getScrollLeft(viewport);
      steps.push(nextOffset - offset);
      offset = nextOffset;
    }
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    // The last press goes on to the end instead of leaving a short step.
    expect(steps.length).toBeGreaterThan(1);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(padding);
  },
);

test.skipIf(!supportsScrollAnimations)(
  "keeps a hovered row button past the end of the row",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    const { x, y } = await pressToEnd(next);
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    // Quick clicks run past the end. They stay on the disabled button and don't
    // reach the last chip under it.
    await userEvent.pointer("[/MouseLeft]");
    await userEvent.pointer({
      coords: { x, y },
      keys: "[MouseLeft][MouseLeft]",
    });
    await expect.element(next).toBeVisible();
    await expect
      .element(box.getByRole("button", { name: "Tooling" }))
      .not.toHaveFocus();
    await userEvent.pointer({ coords: { x, y: y + 200 } });
    await expect.element(next).not.toBeVisible();
  },
);

test.skipIf(!supportsScrollAnimations)(
  "hides a hovered row button after a pause past the end of the row",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    const tooling = box.getByRole("button", { name: "Tooling" });
    const { x, y } = await pressToEnd(next);
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    // The pointer stays still. After the pause, the button hides, and the chip
    // under it takes the hover state, which also sets the cursor.
    await userEvent.pointer("[/MouseLeft]");
    await expect.element(next).not.toBeVisible();
    await expect.poll(() => tooling.element().matches(":hover")).toBe(true);
    await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft]" });
    await expect.element(tooling).toHaveFocus();
  },
);

test.skipIf(!supportsScrollAnimations)(
  "restarts the pause of a hovered row button with each press",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    const tooling = box.getByRole("button", { name: "Tooling" });
    await pressToEnd(next);
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.pointer("[/MouseLeft]");
    // Playwright holds each press for the delay and waits it again before the
    // next press, in its driver, with no round trip to the test. The button is
    // active while a press holds it, so the pause runs only in the 200ms waits
    // between presses. Each wait is shorter than the 500ms pause, while the
    // presses last longer than it, so only a pause that restarts with each
    // press keeps the button under the clicks.
    await next.click({ force: true, clickCount: 4, delay: 200 });
    await expect.element(next).toBeVisible();
    await expect.element(tooling).not.toHaveFocus();
  },
);

test.skipIf(!supportsScrollAnimations)(
  "keeps a focused row button past the end of the row",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    await pressToEnd(next);
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    // With the pointer still pressing the disabled button, the keyboard moves
    // focus from the last chip to the button. The press keeps the button until
    // Tab reaches it, however slow the round trips.
    box.getByRole("button", { name: "Tooling" }).element().focus();
    await userEvent.tab();
    await expect.element(next).toHaveFocus();
    // The release starts the 500ms pause that hides a hovered button. The
    // focused button must stay after it, so the wait crosses it.
    await userEvent.pointer("[/MouseLeft]");
    await new Promise((resolve) => setTimeout(resolve, 600));
    await expect.element(next).toBeVisible();
    await expect.element(next).toHaveFocus();
  },
);

test.skipIf(!supportsScrollAnimations)(
  "keeps focus on an item when a button is pressed",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Filters" });
    const design = box.getByRole("button", { name: "Design" });
    design.element().focus();
    await box.getByRole("button", { name: "Scroll forward" }).click();
    await expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(0);
    await expect.element(design).toHaveFocus();
  },
);

// The buttons lie outside the row, where a wheel would scroll the page.
test.skipIf(!supportsScrollAnimations)(
  "scrolls a row with a sideways wheel over a button",
  examples("Filter row"),
  async () => {
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Filters" });
    await box.getByRole("button", { name: "Scroll forward" }).hover();
    await commands.wheel(40, 0);
    await expect.poll(() => getScrollLeft(viewport)).toBe(40);
    // A vertical wheel still scrolls the page, as it does over the row.
    const pageOffset = window.scrollY;
    await commands.wheel(0, 40);
    await expect.poll(() => window.scrollY).toBeGreaterThan(pageOffset);
    expect(getScrollLeft(viewport)).toBe(40);
  },
);

test.skipIf(!supportsScrollAnimations)(
  "leaves a wheel that a button cancels to the button",
  examples("Filter row"),
  async () => {
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Filters" });
    const next = box.getByRole("button", { name: "Scroll forward" });
    await expect.element(next).toBeVisible();
    // A custom button can handle a wheel itself, such as to step by item, with
    // a listener of its own that cancels the event.
    {
      const element = next.element();
      const cancel = (event: Event) => event.preventDefault();
      element.addEventListener("wheel", cancel, { once: true, passive: false });
    }
    await next.hover();
    await commands.wheel(40, 0);
    // The second wheel scrolls the row, so a row that took the first one too
    // would stop at 80.
    await commands.wheel(40, 0);
    await expect.poll(() => getScrollLeft(viewport)).toBe(40);
  },
);

// A fractional row width makes a link that fills its slide read wider than the
// space between the fades by a fraction of a pixel, and a scroll by that
// fraction would snap to the next slide.
test(
  "keeps the slide of a focused link in view at a fractional width",
  examples("Slides with links"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    box.getByRole("button", { name: "Previous slide" }).element().focus();
    for (const name of [/^Dashboard/, /^Mobile app/]) {
      const link = box.getByRole("link", { name });
      // Firefox focuses the viewport that scrolls before the first slide.
      await vi.waitFor(
        async () => {
          await userEvent.tab();
          await expect.element(link, { timeout: 1000 }).toHaveFocus();
        },
        { timeout: 5000 },
      );
      await expect.element(link).toBeInViewport({ ratio: 1 });
    }
  },
);

// The third link ends a little past the space between the fades and the
// buttons, so a scroll to its nearest edge would stop closer to the snap
// position where the row is, and the row would snap back. The row also scrolls
// smoothly, which the focus scroll must not wait for.
test.skipIf(!supportsScrollAnimations)(
  "scrolls a link that takes keyboard focus to its snap position",
  examples("Row that snaps"),
  async () => {
    const box = page.getByRole("article");
    const viewport = box.getByRole("navigation", { name: "Snapping links" });
    const links = viewport.getByRole("link");
    const buttons = [
      box.getByRole("button", { name: "Scroll backward", includeHidden: true }),
      box.getByRole("button", { name: "Scroll forward", includeHidden: true }),
    ];
    links.first().element().focus();
    for (let index = 1; index < 5; index++) {
      await userEvent.tab();
      const item = links.nth(index);
      await expect.element(item).toHaveFocus();
      await expect
        .poll(() => getCoveredWidth({ viewport, item, buttons }))
        .toBe(0);
    }
  },
);

// Right to left, the scroll position runs from 0 at the start of the row to
// negative values, and a scroll by a physical offset still moves the row the
// right way.
test.skipIf(!supportsScrollAnimations)(
  "scrolls a button that takes keyboard focus in a right to left row",
  examples("Right to left row"),
  async () => {
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", {
      name: "Filters right to left",
    });
    const items = viewport.getByRole("button");
    const buttons = [
      box.getByRole("button", { name: "Scroll backward", includeHidden: true }),
      box.getByRole("button", { name: "Scroll forward", includeHidden: true }),
    ];
    items.first().element().focus();
    for (let index = 1; index < 6; index++) {
      await userEvent.tab();
      const item = items.nth(index);
      await expect.element(item).toHaveFocus();
      await expect
        .poll(() => getCoveredWidth({ viewport, item, buttons }))
        .toBe(0);
    }
    expect(viewport.element().scrollLeft).toBeLessThan(0);
  },
);

// A press focuses a text field before its click, and a text field matches
// :focus-visible then, so a scroll would move it away from the pointer. The
// keyboard focus after the press still scrolls.
test.skipIf(!supportsScrollAnimations)(
  "focuses a field with a press without scrolling the row",
  examples("Row with fields"),
  async () => {
    const box = page.getByRole("article");
    const viewport = box.getByRole("group", { name: "Fields" });
    const buttons = [
      box.getByRole("button", { name: "Scroll backward", includeHidden: true }),
      box.getByRole("button", { name: "Scroll forward", includeHidden: true }),
    ];
    const field = box.getByRole("textbox", { name: "Company" });
    // The start of the field shows before the fade.
    await field.click({ position: { x: 8, y: 8 } });
    await expect.element(field).toHaveFocus();
    expect(getScrollLeft(viewport)).toBe(0);
    await userEvent.tab();
    const next = box.getByRole("textbox", { name: "Role" });
    await expect.element(next).toHaveFocus();
    await expect
      .poll(() => getCoveredWidth({ viewport, item: next, buttons }))
      .toBe(0);
  },
);

// A drag ends the press without a mouseup in every engine. A focus manager can
// then focus a link with a focus ring and preventScroll before any key press,
// so the press that the carousel tracks must end without either.
test.skipIf(!supportsScrollAnimations)(
  "scrolls a link that takes focus after a drag",
  examples("Row that snaps"),
  async () => {
    const box = page.getByRole("article");
    const viewport = box.getByRole("navigation", { name: "Snapping links" });
    const links = viewport.getByRole("link");
    const buttons = [
      box.getByRole("button", { name: "Scroll backward", includeHidden: true }),
      box.getByRole("button", { name: "Scroll forward", includeHidden: true }),
    ];
    await links.first().dropTo(links.nth(1));
    const item = links.nth(2);
    item.element().focus({ preventScroll: true, focusVisible: true });
    await expect.element(item).toHaveFocus();
    await expect
      .poll(() => getCoveredWidth({ viewport, item, buttons }))
      .toBe(0);
    await userEvent.tab();
    const next = links.nth(3);
    await expect.element(next).toHaveFocus();
    await expect
      .poll(() => getCoveredWidth({ viewport, item: next, buttons }))
      .toBe(0);
  },
);

test.skipIf(!supportsScrollAnimations)(
  "moves focus to the other button at the end of a row",
  examples("Filter row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Filters" });
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    const previous = box.getByRole("button", {
      name: "Scroll backward",
      includeHidden: true,
    });
    await expect.element(next).toBeVisible();
    next.element().focus();
    await expect.element(next).toHaveFocus();
    const end = getScrollEnd(viewport);
    while (getScrollLeft(viewport) < end - 2) {
      const left = getScrollLeft(viewport);
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(left);
    }
    await expect.element(previous).toHaveFocus();
    await expect.element(next).not.toBeVisible();
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
  },
);

test.skipIf(!supportsScrollAnimations)(
  "moves focus to the other button at the end of a row in a frame",
  examples("Row in a frame"),
  async () => {
    await reduceMotion();
    const frame = page.frameLocator(
      page.getByCss("iframe[title='Framed filters']"),
    );
    const box = frame.getByCss("body");
    const viewport = box.getByRole("toolbar", { name: "Framed filters" });
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    const previous = box.getByRole("button", {
      name: "Scroll backward",
      includeHidden: true,
    });
    // The button shows through a scroll-driven animation, which the frame can
    // apply after its content mounts, and a hidden button doesn't take focus.
    await expect.element(next).toBeVisible();
    next.element().focus();
    await expect.element(next).toHaveFocus();
    const end = getScrollEnd(viewport);
    while (getScrollLeft(viewport) < end - 2) {
      const left = getScrollLeft(viewport);
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(left);
    }
    await expect.element(previous).toHaveFocus();
  },
);

test.skipIf(!supportsScrollAnimations)(
  "scrolls a row to the next and the previous item",
  examples("Row steps"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const byItem = box.getByRole("toolbar", { name: "Filters by item" });
    // An item step aligns an item with the start of the row, clear of the fade
    // and button there. It skips the items that would move the row less than
    // they cover.
    const itemOffsets = byItem.getByRole("button").all().map(getItemOffset);
    const padding = Number.parseFloat(
      getComputedStyle(byItem.element()).scrollPaddingInlineStart,
    );
    await box.getByRole("button", { name: "Scroll forward" }).click();
    await expect.poll(() => getScrollLeft(byItem)).not.toBe(0);
    const nextItem = itemOffsets.find((offset) => offset >= padding);
    const nextLeft = getScrollLeft(byItem);
    // Safari drops the fraction of a scroll position, so the row can stop 1px
    // before the rounded offset of the item.
    expect(Math.abs(nextLeft - (nextItem ?? Number.NaN))).toBeLessThanOrEqual(
      1,
    );

    // Far enough from the start that a step back does not reach it.
    await box.getByRole("button", { name: "Scroll forward" }).click();
    await expect.poll(() => getScrollLeft(byItem)).not.toBe(nextLeft);
    const left = getScrollLeft(byItem);
    const previousItem = itemOffsets
      .filter((offset) => offset <= left - padding)
      .at(-1);
    expect(previousItem).toBeGreaterThan(padding);
    await box.getByRole("button", { name: "Scroll backward" }).click();
    await expect.poll(() => getScrollLeft(byItem)).not.toBe(left);
    expect(
      Math.abs(getScrollLeft(byItem) - (previousItem ?? Number.NaN)),
    ).toBeLessThanOrEqual(1);
  },
);

test.skipIf(!supportsScrollAnimations)(
  "keeps the view step in a row inside an item-step row",
  examples("Nested rows"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const inner = box.getByRole("toolbar", { name: "Card filters" });
    // A narrow row moves by at least half its width.
    const width = inner.element().clientWidth;
    const step = Math.round(Math.max(getViewStep(inner), width / 2));
    await getParent(inner)
      .getByRole("button", { name: "Scroll forward" })
      .click();
    await expect.poll(() => getScrollLeft(inner)).toBe(step);
  },
);

test.skipIf(!supportsScrollAnimations)(
  "shows the end button once added items overflow",
  examples("Growing row"),
  async () => {
    const box = page.getByRole("article");
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    await expect.element(next).not.toBeVisible();
    await box.getByRole("button", { name: "Show all filters" }).click();
    await expect.element(next).toBeVisible();
    await expect.element(next).not.toHaveAttribute("aria-disabled", "true");
  },
);

test.skipIf(!supportsScrollAnimations)(
  "shows the end button once items grow past the row",
  examples("Growing row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Growing filters" });
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    await expect.element(next).not.toBeVisible();
    // A class widens the filters, without a resize of the row or a change to
    // its items, as when an image or a font loads.
    await box.getByRole("button", { name: "Widen filters" }).click();
    await expect.element(next).toBeVisible();
    await expect.element(next).not.toHaveAttribute("aria-disabled", "true");
    await next.click();
    await expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(0);
  },
);

// https://github.com/ariakit/ariakit/pull/8323#discussion_r4499748237
test.skipIf(!supportsScrollAnimations)(
  "enables the end button once wider gaps grow a row at its end",
  examples("Growing row"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const viewport = box.getByRole("toolbar", { name: "Growing filters" });
    const next = box.getByRole("button", {
      name: "Scroll forward",
      includeHidden: true,
    });
    await box.getByRole("button", { name: "Show all filters" }).click();
    await expect.element(next).toBeVisible();
    {
      const node = viewport.element();
      node.scrollTo({ left: node.scrollWidth, behavior: "instant" });
    }
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    const end = getScrollLeft(viewport);
    // A wider gap adds scroll width past the end, while the row and its items
    // keep their sizes and the scroll position stays.
    await box.getByRole("button", { name: "Widen gaps" }).click();
    await expect.element(next).not.toHaveAttribute("aria-disabled", "true");
    await next.click();
    await expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(end);
  },
);

test("lands the slide buttons on slides", examples("Slides"), async () => {
  await reduceMotion();
  const box = page.getByRole("article");
  const region = box.getByRole("region", { name: "Projects" });
  const next = box.getByRole("button", { name: "Next slide" });
  const previous = box.getByRole("button", { name: "Previous slide" });
  const viewport = page.getByCss(
    `[id="${next.element().getAttribute("aria-controls")}"]`,
  );
  await expect
    .element(region)
    .toHaveAttribute("aria-roledescription", "carousel");
  await expect.element(previous).toBeVisible();
  await expect.element(previous).toHaveAttribute("aria-disabled", "true");
  await next.click();
  const second = box.getByRole("group", { name: "2 of 7" });
  const offset = getItemOffset(second);
  await expect.poll(() => getScrollLeft(viewport)).toBe(offset);
  await expect
    .element(box.getByRole("tab", { name: "Slide 2" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(previous).not.toHaveAttribute("aria-disabled", "true");
  await expect
    .element(region.getByCss("[aria-live]"))
    .toHaveTextContent("Showing slide 2 of 7");
});

// https://github.com/ariakit/ariakit/pull/8375#discussion_r4513341953
test(
  "moves two slides with a second press during the scroll",
  examples("Slides"),
  async () => {
    const box = page.getByRole("article");
    const next = box.getByRole("button", { name: "Next slide" });
    const viewport = page.getByCss(
      `[id="${next.element().getAttribute("aria-controls")}"]`,
    );
    const second = getItemOffset(box.getByRole("group", { name: "2 of 7" }));
    // WebKit runs a smooth scroll off the main thread, and a busy machine can
    // render so few frames that none lands between the middle of the way and
    // slide 2. The second press then comes after the scroll and doesn't cover
    // the case, so the carousel goes back to slide 1 and tries again. The
    // carousel holds the target of a press for 1200ms, its TARGET_TIMEOUT, as a
    // fallback for a scroll that never gets there. A main thread that stalls
    // longer than that during the scroll lets the target expire, and WebKit can
    // then report a stale position short of slide 2. That press doesn't cover
    // the case either, so it tries again too.
    const targetTimeout = 1200;
    let attempts = 0;
    await vi.waitFor(
      async () => {
        if (attempts++) {
          await box.getByRole("tab", { name: "Slide 1" }).click();
          await expect
            .element(box.getByRole("tab", { name: "Slide 1" }))
            .toHaveAttribute("aria-selected", "true");
          await expect.poll(() => getScrollLeft(viewport)).toBe(0);
        }
        // Past the midpoint, slide 2 is the closest slide. Press again on the
        // frame when the carousel updates, before it reaches slide 2.
        const button = next.element() as HTMLButtonElement;
        const row = viewport.element();
        let firstPressTime = 0;
        button.addEventListener(
          "click",
          () => {
            firstPressTime = performance.now();
          },
          { once: true },
        );
        const secondPress = new Promise<{ scrollLeft: number; time: number }>(
          (resolve) => {
            const press = () => {
              const scrollLeft = Math.abs(row.scrollLeft);
              const time = performance.now() - firstPressTime;
              button.click();
              resolve({ scrollLeft, time });
            };
            // The carousel registers its scroll listener on mount, so it
            // requests its update before this listener schedules the press.
            const onScroll = () => {
              if (Math.abs(row.scrollLeft) <= second / 2 + 2) return;
              row.removeEventListener("scroll", onScroll);
              requestAnimationFrame(press);
            };
            row.addEventListener("scroll", onScroll);
          },
        );
        button.focus();
        await userEvent.keyboard("{Enter}");
        const { scrollLeft, time } = await secondPress;
        expect(scrollLeft).toBeLessThan(second - 2);
        expect(time).toBeLessThan(targetTimeout);
      },
      { timeout: 5000 },
    );
    const third = getItemOffset(box.getByRole("group", { name: "3 of 7" }));
    await expect
      .element(box.getByRole("tab", { name: "Slide 3" }))
      .toHaveAttribute("aria-selected", "true");
    await expect.poll(() => getScrollLeft(viewport)).toBe(third);
  },
);

test(
  "takes the pointer beside a button over the row",
  examples("Slides"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const buttonBox = box
      .getByRole("button", { name: "Next slide" })
      .element()
      .getBoundingClientRect();
    const slideBox = box
      .getByRole("group", { name: "1 of 7" })
      .element()
      .getBoundingClientRect();
    // Above the round button and before it, near the top of the row, where a
    // slide would otherwise take the click.
    await userEvent.pointer({
      coords: { x: buttonBox.x - 4, y: slideBox.y + 2 },
      keys: "[MouseLeft]",
    });
    await expect
      .element(box.getByRole("tab", { name: "Slide 2" }))
      .toHaveAttribute("aria-selected", "true");
  },
);

test(
  "moves between slide tabs with the keyboard",
  examples("Slides"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const first = box.getByRole("tab", { name: "Slide 1" });
    await expect.element(first).toHaveAttribute("aria-selected", "true");
    await expect
      .element(first)
      .toHaveAttribute(
        "aria-controls",
        box
          .getByRole("group", { name: "1 of 7" })
          .element()
          .getAttribute("id") ?? "",
      );
    first.element().focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect
      .element(box.getByRole("tab", { name: "Slide 2" }))
      .toHaveFocus();
    await expect
      .element(box.getByRole("tab", { name: "Slide 2" }))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{End}");
    await expect
      .element(box.getByRole("tab", { name: "Slide 7" }))
      .toHaveFocus();
    await expect
      .element(box.getByRole("tab", { name: "Slide 7" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByRole("button", { name: "Next slide" }))
      .toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Home}");
    await expect
      .element(box.getByRole("tab", { name: "Slide 1" }))
      .toHaveAttribute("aria-selected", "true");
  },
);

test(
  "moves through slides in the writing direction",
  examples("Right to left slides"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const second = box.getByRole("group", { name: "2 of 7" });
    await box.getByRole("button", { name: "Next slide" }).click();
    await expect
      .element(box.getByRole("tab", { name: "Slide 2" }))
      .toHaveAttribute("aria-selected", "true");
    const offset = getItemOffset(second);
    const viewport = getParent(second);
    await expect.poll(() => getScrollLeft(viewport)).toBe(offset);
    // The next tab lies to the left.
    box.getByRole("tab", { name: "Slide 2" }).element().focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect
      .element(box.getByRole("tab", { name: "Slide 3" }))
      .toHaveFocus();
    await expect
      .element(box.getByRole("tab", { name: "Slide 3" }))
      .toHaveAttribute("aria-selected", "true");
  },
);

test("starts at the default slide", examples("Default slide"), async () => {
  await reduceMotion();
  const box = page.getByRole("article");
  await expect
    .element(box.getByRole("tab", { name: "Slide 4" }))
    .toHaveAttribute("aria-selected", "true");
  const slide = box.getByRole("group", { name: "4 of 7" });
  const viewport = getParent(slide);
  await expect
    .poll(() => getScrollLeft(viewport) - getItemOffset(slide))
    .toBe(0);
  await expect
    .element(box.getByRole("button", { name: "Previous slide" }))
    .not.toHaveAttribute("aria-disabled", "true");
  // Nobody moved the carousel, so the status stays quiet, also when a resize
  // snaps it back to the same slide. It would speak STATUS_DELAY (300ms) after
  // the scroll that placed or snapped the slide, and no state shows that it
  // won't.
  const status = box.getByRole("region").getByCss("[aria-live]");
  const offset = getScrollLeft(viewport);
  box.getByRole("region").element().style.marginInlineEnd = "15px";
  await expect.poll(() => getScrollLeft(viewport)).not.toBe(offset);
  await new Promise((resolve) => setTimeout(resolve, 500));
  await expect.element(status).toHaveTextContent("");
  await box.getByRole("button", { name: "Next slide" }).click();
  await expect.element(status).toHaveTextContent("Showing slide 5 of 7");
});

test(
  "shows the selected slide of a carousel that mounts hidden",
  examples("Slides in a tab panel"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const text = box.getByText("Selected project: Billing");
    const status = box
      .getByRole("region", { name: "Projects in a tab" })
      .getByCss("[aria-live]");
    await expect.element(text).toBeVisible();
    await box.getByRole("tab", { name: "Slides" }).click();
    await expect
      .element(box.getByRole("tab", { name: "Slide 4" }))
      .toHaveAttribute("aria-selected", "true");
    const slide = box.getByRole("group", { name: "4 of 7" });
    const viewport = getParent(slide);
    await expect
      .poll(() => getScrollLeft(viewport) - getItemOffset(slide))
      .toBe(0);
    // The carousel hides right after the scroll that placed the slide, and
    // stays hidden past STATUS_DELAY (300ms), when the status of that scroll
    // would read the hidden carousel. No state shows that moment.
    await box.getByRole("tab", { name: "Details" }).click();
    await expect.element(slide).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect.element(text).toBeVisible();
    // Showing it again keeps the selection and the quiet status. Another slide
    // would show on the frame after the ResizeObserver callback, and the status
    // would speak STATUS_DELAY later, and no state shows either moment.
    await box.getByRole("tab", { name: "Slides" }).click();
    await expect.element(slide).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect
      .element(box.getByRole("tab", { name: "Slide 4" }))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(text).toBeVisible();
    await expect.element(status).toHaveTextContent("");
  },
);

test(
  "paints the selected slide of a hidden carousel first",
  examples("Slides in a tab panel"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    // The tab is clicked in the page, so the scroll position can be read on the
    // second animation frame after the click, which follows the first paint of
    // the carousel.
    const painted = await new Promise<number>((resolve) => {
      const slide = document.querySelector(
        "[aria-label='Projects in a tab'] [aria-roledescription='slide']",
      );
      const viewport = slide?.parentElement;
      const tab = box.getByRole("tab", { name: "Slides" }).element();
      if (!(tab instanceof HTMLElement) || !viewport) {
        resolve(Number.NaN);
        return;
      }
      tab.click();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve(Math.round(Math.abs(viewport.scrollLeft)));
        });
      });
    });
    const slide = box.getByRole("group", { name: "4 of 7" });
    await expect.element(slide).toBeVisible();
    expect(painted).toBe(getItemOffset(slide));
  },
);

test(
  "follows a controlled selection both ways",
  examples("Selected slide"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const viewport = getParent(box.getByRole("group", { name: "4 of 7" }));
    // The page selects Billing, the fourth slide, so the carousel starts there.
    await expect
      .element(box.getByRole("tab", { name: "Slide 4" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByText("Selected project: Billing"))
      .toBeVisible();
    // The page selects another slide, and the carousel scrolls to it.
    await box.getByRole("button", { name: "Show Search" }).click();
    await expect
      .element(box.getByRole("tab", { name: "Slide 5" }))
      .toHaveAttribute("aria-selected", "true");
    const offset = getItemOffset(box.getByRole("group", { name: "5 of 7" }));
    await expect.poll(() => getScrollLeft(viewport)).toBe(offset);
    // The carousel moves, and the page follows.
    await box.getByRole("button", { name: "Next slide" }).click();
    await expect
      .element(box.getByText("Selected project: Onboarding"))
      .toBeVisible();
    await box.getByRole("tab", { name: "Slide 1" }).click();
    await expect
      .element(box.getByText("Selected project: Dashboard"))
      .toBeVisible();
  },
);

// A shrink past half the width clamps the scroll position to the end of the
// narrow row. WebKit then snaps to the last slide.
test(
  "keeps the selected slide when the carousel shrinks and grows",
  examples("Selected slide"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const region = box.getByRole("region");
    const slide = box.getByRole("group", { name: "4 of 7" });
    const viewport = getParent(slide);
    const width = viewport.element().clientWidth;
    const expectBilling = async () => {
      // The carousel could report another slide on the frames after the resize,
      // and no state shows that it won't.
      await flushFrames(4);
      await expect
        .poll(() => getScrollLeft(viewport) - getItemOffset(slide))
        .toBe(0);
      await expect
        .element(box.getByRole("tab", { name: "Slide 4" }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(box.getByText("Selected project: Billing"))
        .toBeVisible();
    };
    await expectBilling();
    const { style } = region.element();
    style.width = "100px";
    await expect.poll(() => viewport.element().clientWidth).toBe(100);
    await expectBilling();
    style.width = "";
    await expect.poll(() => viewport.element().clientWidth).toBe(width);
    await expectBilling();
    // Nobody moved the carousel, so the status stays quiet. It would speak
    // STATUS_DELAY (300ms) after the last scroll, and no state shows that it
    // won't.
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect.element(region.getByCss("[aria-live]")).toHaveTextContent("");
  },
);

// The last slides share the end of the row while several fit in it, so the
// scroll position alone doesn't tell which one was selected.
test(
  "keeps the selected slide when more slides fit in the row",
  examples("Responsive slides"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const region = box.getByRole("region");
    // The basis of the slides follows the width of the container around the
    // carousel.
    const { style } = getParent(region).element();
    const slide = box.getByRole("group", { name: "1 of 7" });
    const tab = box.getByRole("tab", { name: "Slide 5" });
    const status = region.getByCss("[aria-live]");
    const resize = async (width: string, perView: number) => {
      style.width = width;
      await expect
        .poll(() => {
          const row = getParent(slide).element().clientWidth;
          return Math.round(
            row / slide.element().getBoundingClientRect().width,
          );
        })
        .toBe(perView);
      // The carousel could report another slide on the frames after the resize,
      // and no state shows that it won't.
      await flushFrames(4);
    };
    await resize("300px", 1);
    await tab.click();
    await expect.element(status).toHaveTextContent("Showing slide 5 of 7");
    await resize("1000px", 3);
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    await resize("300px", 1);
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    const selected = box.getByRole("group", { name: "5 of 7" });
    await expect
      .poll(() => getScrollLeft(getParent(selected)) - getItemOffset(selected))
      .toBe(0);
  },
);

test(
  "moves one slide at a time with several per view",
  examples("Slides per view"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    // Every slide keeps its own tab.
    await expect.element(box.getByRole("tab")).toHaveLength(7);
    const next = box.getByRole("button", { name: "Next slide" });
    await next.click();
    await expect
      .element(box.getByRole("tab", { name: "Slide 2" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByRole("region").getByCss("[aria-live]"))
      .toHaveTextContent("Showing slides 2 to 4 of 7");
    // The last three slides fill the row at the end.
    await box.getByRole("tab", { name: "Slide 7" }).click();
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    await expect
      .element(box.getByRole("region").getByCss("[aria-live]"))
      .toHaveTextContent("Showing slides 5 to 7 of 7");
  },
);

test(
  "moves back from the end of several slides per view",
  examples("Slides per view"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const status = box.getByRole("region").getByCss("[aria-live]");
    // A wheel scroll reaches the end, where the last three slides show. Firefox
    // stops a wheel scroll with mandatory snapping at a snap position on the
    // way, so the wheel turns again until the row reaches its end.
    await box.getByRole("group", { name: "1 of 7" }).hover();
    await vi.waitFor(
      async () => {
        await commands.wheel(4000, 0);
        await expect
          .element(box.getByRole("button", { name: "Next slide" }), {
            timeout: 1000,
          })
          .toHaveAttribute("aria-disabled", "true");
      },
      { timeout: 5000 },
    );
    await expect
      .element(status)
      .toHaveTextContent("Showing slides 5 to 7 of 7");
    await box.getByRole("button", { name: "Previous slide" }).click();
    await expect
      .element(status)
      .toHaveTextContent("Showing slides 4 to 6 of 7");
    await expect
      .element(box.getByRole("tab", { name: "Slide 4" }))
      .toHaveAttribute("aria-selected", "true");
  },
);

test(
  "keeps a slide tab of the last view selected",
  examples("Slides per view"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const tab = box.getByRole("tab", { name: "Slide 6" });
    await tab.click();
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByRole("button", { name: "Next slide" }))
      .toHaveAttribute("aria-disabled", "true");
    // Slides 5 to 7 all scroll to the end. The selection must stay after the
    // carousel stops following the target of the tab, 1.2s after the press
    // (TARGET_TIMEOUT), and no state shows when that happens.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    await expect.element(tab).toHaveFocus();
  },
);

test(
  "keeps a slide tab selected when every slide fits",
  examples("Slides that fit"),
  async () => {
    await reduceMotion();
    const box = page.getByRole("article");
    const tab = box.getByRole("tab", { name: "Slide 2" });
    await tab.click();
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    // Both buttons are disabled, so the row is at both ends.
    await expect
      .element(box.getByRole("button", { name: "Previous slide" }))
      .toHaveAttribute("aria-disabled", "true");
    await expect
      .element(box.getByRole("button", { name: "Next slide" }))
      .toHaveAttribute("aria-disabled", "true");
    // The row doesn't scroll, so each slide is at both ends. The selection must
    // stay after the carousel stops following the target of the tab, 1.2s after
    // the press (TARGET_TIMEOUT), and no state shows when that happens.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    await expect.element(tab).toHaveFocus();
  },
);

test(
  "selects the slide tab that a wheel scroll stops on",
  examples("Slides per view"),
  async () => {
    const box = page.getByRole("article");
    const slide = box.getByRole("group", { name: "1 of 7" });
    slide.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    await slide.hover();
    // Mandatory snapping stops on the nearest slide start, so the wheel moves
    // by the width of a slide. Firefox stops a longer wheel scroll at the next
    // slide too, since slides stop every scroll that would pass them.
    const width = slide.element().clientWidth;
    await commands.wheel(width, 0);
    await expect
      .element(box.getByRole("tab", { name: "Slide 2" }))
      .toHaveAttribute("aria-selected", "true");
  },
);

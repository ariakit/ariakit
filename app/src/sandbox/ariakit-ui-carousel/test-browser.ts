import type { Locator, Page } from "@playwright/test";
import {
  capturePage,
  captureInView,
  forEachColorScheme,
  forEachColorSchemeOf,
  getCoveredWidth,
  skipWithoutScrollAnimations,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

// Scroll-driven animations and snapping differ between engines, so these tests
// run in every desktop browser. The row buttons show through scroll-driven
// animations, so their tests skip a browser without them. Reduced motion makes
// button scrolls instant, so the tests read the scroll position without waiting
// for an animation.

// Firefox reports fractional scroll positions, such as 358.67, where the tests
// compare whole pixels.
function getScrollLeft(viewport: Locator) {
  return viewport.evaluate((node) => Math.round(Math.abs(node.scrollLeft)));
}

function getScrollEnd(viewport: Locator) {
  return viewport.evaluate((node) => node.scrollWidth - node.clientWidth);
}

/** The visible width of a row less the fades and buttons at both ends. */
function getViewStep(viewport: Locator) {
  return viewport.evaluate((node) => {
    const style = getComputedStyle(node);
    const start = Number.parseFloat(style.scrollPaddingInlineStart);
    const end = Number.parseFloat(style.scrollPaddingInlineEnd);
    return node.clientWidth - start - end;
  });
}

/**
 * The scroll position that aligns an item of a row, or a slide, with the start
 * of the row, clear of the fade and the button there.
 */
function getItemOffset(item: Locator) {
  return item.evaluate((node) => {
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
  });
}

async function reduceMotion(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
}

/**
 * Clicks a row button with a still pointer until the row reaches its end, and
 * returns the pointer position. The last press stays down, and the test
 * releases it with `page.mouse.up()`. A hovered button at its end hides after a
 * 500ms pause that runs only while it isn't `:active`, so the pause starts at
 * that release, not at a slow round trip after the row reached its end.
 */
async function pressToEnd(page: Page, button: Locator) {
  const box = await button.boundingBox();
  if (!box) throw new Error("The button has no layout");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 0; i < 12; i++) {
    if ((await button.getAttribute("aria-disabled")) === "true") break;
    await page.mouse.up();
    await page.mouse.down();
  }
  return { x, y };
}

withCaptures(import.meta.dirname, async ({ test, query }) => {
  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-carousel/page",
      });
    });
  });

  test("shows the last slides @visual", async ({ page, q, visual }) => {
    await forEachColorSchemeOf(
      page,
      ["Slides per view", "Slides with fades"],
      async (colorScheme) => {
        for (const name of ["Slides per view", "Slides with fades"]) {
          const box = query(q.article(name));
          const tabs = box.tab();
          await tabs.last().click();
          await test
            .expect(tabs.last())
            .toHaveAttribute("aria-selected", "true");
          await test
            .expect(box.button("Next slide"))
            .toHaveAttribute("aria-disabled", "true");
        }
        for (const name of ["Slides per view", "Slides with fades"]) {
          await captureInView({
            visual,
            box: q.article(name),
            colorScheme,
            item: `ariakit-ui-carousel/last-slides-${name === "Slides per view" ? "thirds" : "fades"}`,
          });
        }
      },
    );
  });

  test("scrolls a row by the visible width less the fades and buttons", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const viewport = box.toolbar("Filters");
    const next = box.button("Scroll forward");
    const previous = box.button("Scroll backward", { includeHidden: true });
    await test.expect(previous).toBeHidden();
    await test.expect(previous).toHaveAttribute("aria-disabled", "true");
    const step = await getViewStep(viewport);
    await next.click();
    await test.expect.poll(() => getScrollLeft(viewport)).toBe(step);
    await test.expect(previous).toBeVisible();
    await test.expect(previous).not.toHaveAttribute("aria-disabled", "true");
  });

  test("moves a row by at least the part that the fade and button cover", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const viewport = box.toolbar("Filters");
    const next = box.button("Scroll forward", { includeHidden: true });
    const padding = await viewport.evaluate((node) =>
      Number.parseFloat(getComputedStyle(node).scrollPaddingInlineEnd),
    );
    const end = await getScrollEnd(viewport);
    let offset = await getScrollLeft(viewport);
    const steps: number[] = [];
    // The button takes aria-disabled a frame after the scroll ends, so the loop
    // follows the scroll position, and the last press doesn't wait for a
    // disabled button.
    while (offset < end - 2) {
      await next.click();
      await test.expect.poll(() => getScrollLeft(viewport)).not.toBe(offset);
      const nextOffset = await getScrollLeft(viewport);
      steps.push(nextOffset - offset);
      offset = nextOffset;
    }
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
    // The last press goes on to the end instead of leaving a short step.
    test.expect(steps.length).toBeGreaterThan(1);
    test.expect(Math.min(...steps)).toBeGreaterThanOrEqual(padding);
  });

  test("keeps a hovered row button past the end of the row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const next = box.button("Scroll forward", { includeHidden: true });
    const { x, y } = await pressToEnd(page, next);
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
    // Quick clicks run past the end. They stay on the disabled button and don't
    // reach the last chip under it.
    await page.mouse.up();
    await page.mouse.click(x, y, { clickCount: 2 });
    await test.expect(next).toBeVisible();
    await test.expect(box.button("Tooling")).not.toBeFocused();
    await page.mouse.move(x, y + 200);
    await test.expect(next).toBeHidden();
  });

  test("hides a hovered row button after a pause past the end of the row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const next = box.button("Scroll forward", { includeHidden: true });
    const tooling = box.button("Tooling");
    const { x, y } = await pressToEnd(page, next);
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
    // The pointer stays still. After the pause, the button hides, and the chip
    // under it takes the hover state, which also sets the cursor.
    await page.mouse.up();
    await test.expect(next).toBeHidden();
    await test.expect
      .poll(() => tooling.evaluate((node) => node.matches(":hover")))
      .toBe(true);
    await page.mouse.click(x, y);
    await test.expect(tooling).toBeFocused();
  });

  test("restarts the pause of a hovered row button with each press", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const next = box.button("Scroll forward", { includeHidden: true });
    const tooling = box.button("Tooling");
    const { x, y } = await pressToEnd(page, next);
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
    await page.mouse.up();
    // Playwright holds each press for the delay and waits it again before the
    // next press, in its driver, with no round trip to the test. The button is
    // active while a press holds it, so the pause runs only in the 200ms waits
    // between presses. Each wait is shorter than the 500ms pause, while the
    // presses last longer than it, so only a pause that restarts with each
    // press keeps the button under the clicks.
    await page.mouse.click(x, y, { clickCount: 4, delay: 200 });
    await test.expect(next).toBeVisible();
    await test.expect(tooling).not.toBeFocused();
  });

  test("keeps a focused row button past the end of the row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const next = box.button("Scroll forward", { includeHidden: true });
    await pressToEnd(page, next);
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
    // With the pointer still pressing the disabled button, the keyboard moves
    // focus from the last chip to the button. The press keeps the button until
    // Tab reaches it, however slow the round trips.
    await box.button("Tooling").focus();
    await page.keyboard.press("Tab");
    await test.expect(next).toBeFocused();
    // The release starts the 500ms pause that hides a hovered button. The
    // focused button must stay after it, so the wait crosses it.
    await page.mouse.up();
    await page.waitForTimeout(600);
    await test.expect(next).toBeVisible();
    await test.expect(next).toBeFocused();
  });

  test("keeps focus on an item when a button is pressed", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const viewport = box.toolbar("Filters");
    const design = box.button("Design");
    await design.focus();
    await box.button("Scroll forward").click();
    await test.expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(0);
    await test.expect(design).toBeFocused();
  });

  // The buttons lie outside the row, where a wheel would scroll the page.
  test("scrolls a row with a sideways wheel over a button", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    const box = query(q.article("Filter row"));
    const viewport = box.toolbar("Filters");
    await box.button("Scroll forward").hover();
    await page.mouse.wheel(40, 0);
    await test.expect.poll(() => getScrollLeft(viewport)).toBe(40);
    // A vertical wheel still scrolls the page, as it does over the row.
    const pageOffset = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 40);
    await test.expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(pageOffset);
    test.expect(await getScrollLeft(viewport)).toBe(40);
  });

  test("leaves a wheel that a button cancels to the button", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    const box = query(q.article("Filter row"));
    const viewport = box.toolbar("Filters");
    const next = box.button("Scroll forward");
    // A custom button can handle a wheel itself, such as to step by item, with
    // a listener of its own that cancels the event.
    await next.evaluate((element) => {
      const cancel = (event: Event) => event.preventDefault();
      element.addEventListener("wheel", cancel, { once: true, passive: false });
    });
    await next.hover();
    await page.mouse.wheel(40, 0);
    // The second wheel scrolls the row, so a row that took the first one too
    // would stop at 80.
    await page.mouse.wheel(40, 0);
    await test.expect.poll(() => getScrollLeft(viewport)).toBe(40);
  });

  // A fractional row width makes a link that fills its slide read wider than
  // the space between the fades by a fraction of a pixel, and a scroll by that
  // fraction would snap to the next slide.
  test("keeps the slide of a focused link in view at a fractional width", async ({
    page,
    q,
  }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides with links"));
    await box.button("Previous slide").focus();
    for (const name of [/^Dashboard/, /^Mobile app/]) {
      const link = box.link(name);
      // Firefox focuses the viewport that scrolls before the first slide.
      await test
        .expect(async () => {
          await page.keyboard.press("Tab");
          await test.expect(link).toBeFocused({ timeout: 1000 });
        })
        .toPass();
      await test.expect(link).toBeInViewport({ ratio: 1 });
    }
  });

  // The third link ends a little past the space between the fades and the
  // buttons, so a scroll to its nearest edge would stop closer to the snap
  // position where the row is, and the row would snap back. The row also
  // scrolls smoothly, which the focus scroll must not wait for.
  test("scrolls a link that takes keyboard focus to its snap position", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    const box = query(q.article("Row that snaps"));
    const viewport = box.navigation("Snapping links");
    const links = query(viewport).link();
    const buttons = [
      box.button("Scroll backward", { includeHidden: true }),
      box.button("Scroll forward", { includeHidden: true }),
    ];
    await links.first().focus();
    for (let index = 1; index < 5; index++) {
      await page.keyboard.press("Tab");
      const item = links.nth(index);
      await test.expect(item).toBeFocused();
      await test.expect
        .poll(() => getCoveredWidth({ viewport, item, buttons }))
        .toBe(0);
    }
  });

  // Right to left, the scroll position runs from 0 at the start of the row to
  // negative values, and a scroll by a physical offset still moves the row the
  // right way.
  test("scrolls a button that takes keyboard focus in a right to left row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    const box = query(q.article("Right to left row"));
    const viewport = box.toolbar("Filters right to left");
    const items = query(viewport).button();
    const buttons = [
      box.button("Scroll backward", { includeHidden: true }),
      box.button("Scroll forward", { includeHidden: true }),
    ];
    await items.first().focus();
    for (let index = 1; index < 6; index++) {
      await page.keyboard.press("Tab");
      const item = items.nth(index);
      await test.expect(item).toBeFocused();
      await test.expect
        .poll(() => getCoveredWidth({ viewport, item, buttons }))
        .toBe(0);
    }
    test
      .expect(await viewport.evaluate((node) => node.scrollLeft))
      .toBeLessThan(0);
  });

  // A press focuses a text field before its click, and a text field matches
  // :focus-visible then, so a scroll would move it away from the pointer. The
  // keyboard focus after the press still scrolls.
  test("focuses a field with a press without scrolling the row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    const box = query(q.article("Row with fields"));
    const viewport = box.group("Fields");
    const buttons = [
      box.button("Scroll backward", { includeHidden: true }),
      box.button("Scroll forward", { includeHidden: true }),
    ];
    const field = box.textbox("Company");
    // The start of the field shows before the fade.
    await field.click({ position: { x: 8, y: 8 } });
    await test.expect(field).toBeFocused();
    test.expect(await getScrollLeft(viewport)).toBe(0);
    await page.keyboard.press("Tab");
    const next = box.textbox("Role");
    await test.expect(next).toBeFocused();
    await test.expect
      .poll(() => getCoveredWidth({ viewport, item: next, buttons }))
      .toBe(0);
  });

  // A drag ends the press without a mouseup in every engine. A focus manager
  // can then focus a link with a focus ring and preventScroll before any key
  // press, so the press that the carousel tracks must end without either.
  test("scrolls a link that takes focus after a drag", async ({ page, q }) => {
    await skipWithoutScrollAnimations(page);
    const box = query(q.article("Row that snaps"));
    const viewport = box.navigation("Snapping links");
    const links = query(viewport).link();
    const buttons = [
      box.button("Scroll backward", { includeHidden: true }),
      box.button("Scroll forward", { includeHidden: true }),
    ];
    await links.first().dragTo(links.nth(1));
    const item = links.nth(2);
    await item.evaluate((node) => {
      if (!(node instanceof HTMLElement)) return;
      node.focus({ preventScroll: true, focusVisible: true });
    });
    await test.expect(item).toBeFocused();
    await test.expect
      .poll(() => getCoveredWidth({ viewport, item, buttons }))
      .toBe(0);
    await page.keyboard.press("Tab");
    const next = links.nth(3);
    await test.expect(next).toBeFocused();
    await test.expect
      .poll(() => getCoveredWidth({ viewport, item: next, buttons }))
      .toBe(0);
  });

  test("moves focus to the other button at the end of a row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Filter row"));
    const viewport = box.toolbar("Filters");
    const next = box.button("Scroll forward", { includeHidden: true });
    const previous = box.button("Scroll backward", { includeHidden: true });
    await next.focus();
    const end = await getScrollEnd(viewport);
    while ((await getScrollLeft(viewport)) < end - 2) {
      const left = await getScrollLeft(viewport);
      await page.keyboard.press("Enter");
      await test.expect
        .poll(() => getScrollLeft(viewport))
        .toBeGreaterThan(left);
    }
    await test.expect(previous).toBeFocused();
    await test.expect(next).toBeHidden();
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
  });

  test("moves focus to the other button at the end of a row in a frame", async ({
    page,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const frame = page.frameLocator("iframe[title='Framed filters']");
    const box = query(frame.locator("body"));
    const viewport = box.toolbar("Framed filters");
    const next = box.button("Scroll forward", { includeHidden: true });
    const previous = box.button("Scroll backward", { includeHidden: true });
    // The button shows through a scroll-driven animation, which the frame can
    // apply after its content mounts, and a hidden button doesn't take focus.
    await test.expect(next).toBeVisible();
    await next.focus();
    await test.expect(next).toBeFocused();
    const end = await getScrollEnd(viewport);
    while ((await getScrollLeft(viewport)) < end - 2) {
      const left = await getScrollLeft(viewport);
      await page.keyboard.press("Enter");
      await test.expect
        .poll(() => getScrollLeft(viewport))
        .toBeGreaterThan(left);
    }
    await test.expect(previous).toBeFocused();
  });

  test("scrolls a row to the next item", async ({ page, q }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Row steps"));
    const byItem = box.toolbar("Filters by item");
    // An item step aligns an item with the start of the row, clear of the fade
    // and button there. It skips the items that would move the row less than
    // they cover.
    const itemOffsets = await Promise.all(
      (await query(byItem).button().all()).map(getItemOffset),
    );
    const padding = await byItem.evaluate((node) =>
      Number.parseFloat(getComputedStyle(node).scrollPaddingInlineStart),
    );
    await box.button("Scroll forward").click();
    await test.expect.poll(() => getScrollLeft(byItem)).not.toBe(0);
    const nextItem = itemOffsets.find((offset) => offset >= padding);
    test.expect(await getScrollLeft(byItem)).toBe(nextItem);
  });

  test("keeps the view step in a row inside an item-step row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Nested rows"));
    const inner = box.toolbar("Card filters");
    // A narrow row moves by at least half its width.
    const width = await inner.evaluate((node) => node.clientWidth);
    const step = Math.round(Math.max(await getViewStep(inner), width / 2));
    await query(inner.locator("..")).button("Scroll forward").click();
    await test.expect.poll(() => getScrollLeft(inner)).toBe(step);
  });

  test("shows the end button once added items overflow", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    const box = query(q.article("Growing row"));
    const next = box.button("Scroll forward", { includeHidden: true });
    await test.expect(next).toBeHidden();
    await box.button("Show all filters").click();
    await test.expect(next).toBeVisible();
    await test.expect(next).not.toHaveAttribute("aria-disabled", "true");
  });

  test("shows the end button once items grow past the row", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Growing row"));
    const viewport = box.toolbar("Growing filters");
    const next = box.button("Scroll forward", { includeHidden: true });
    await test.expect(next).toBeHidden();
    // A class widens the filters, without a resize of the row or a change to
    // its items, as when an image or a font loads.
    await box.button("Widen filters").click();
    await test.expect(next).toBeVisible();
    await test.expect(next).not.toHaveAttribute("aria-disabled", "true");
    await next.click();
    await test.expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(0);
  });

  // https://github.com/ariakit/ariakit/pull/8323#discussion_r4499748237
  test("enables the end button once wider gaps grow a row at its end", async ({
    page,
    q,
  }) => {
    await skipWithoutScrollAnimations(page);
    await reduceMotion(page);
    const box = query(q.article("Growing row"));
    const viewport = box.toolbar("Growing filters");
    const next = box.button("Scroll forward", { includeHidden: true });
    await box.button("Show all filters").click();
    await test.expect(next).toBeVisible();
    await viewport.evaluate((node) => {
      node.scrollTo({ left: node.scrollWidth, behavior: "instant" });
    });
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
    const end = await getScrollLeft(viewport);
    // A wider gap adds scroll width past the end, while the row and its items
    // keep their sizes and the scroll position stays.
    await box.button("Widen gaps").click();
    await test.expect(next).not.toHaveAttribute("aria-disabled", "true");
    await next.click();
    await test.expect.poll(() => getScrollLeft(viewport)).toBeGreaterThan(end);
  });

  test("lands the slide buttons on slides", async ({ page, q }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides"));
    const region = box.region("Projects");
    const next = box.button("Next slide");
    const previous = box.button("Previous slide");
    const viewport = page.locator(
      `[id="${await next.getAttribute("aria-controls")}"]`,
    );
    await test
      .expect(region)
      .toHaveAttribute("aria-roledescription", "carousel");
    await test.expect(previous).toBeVisible();
    await test.expect(previous).toHaveAttribute("aria-disabled", "true");
    await next.click();
    const second = box.group("2 of 7");
    const offset = await getItemOffset(second);
    await test.expect.poll(() => getScrollLeft(viewport)).toBe(offset);
    await test
      .expect(box.tab("Slide 2"))
      .toHaveAttribute("aria-selected", "true");
    await test.expect(previous).not.toHaveAttribute("aria-disabled", "true");
    await test
      .expect(region.locator("[aria-live]"))
      .toHaveText("Showing slide 2 of 7");
  });

  // https://github.com/ariakit/ariakit/pull/8375#discussion_r4513341953
  test("moves two slides with a second press during the scroll", async ({
    page,
    q,
  }) => {
    const box = query(q.article("Slides"));
    const next = box.button("Next slide");
    const viewport = page.locator(
      `[id="${await next.getAttribute("aria-controls")}"]`,
    );
    const second = await getItemOffset(box.group("2 of 7"));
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
    await test
      .expect(async () => {
        if (attempts++) {
          await box.tab("Slide 1").click();
          await test
            .expect(box.tab("Slide 1"))
            .toHaveAttribute("aria-selected", "true");
          await test.expect.poll(() => getScrollLeft(viewport)).toBe(0);
        }
        // Past the middle of the way, slide 2 is the closest slide. The page
        // presses again right after the carousel updates there, on the same
        // frame, so no round trip after the first press can let the scroll
        // reach slide 2 first.
        await next.evaluate((button, offset) => {
          const viewport = button.ownerDocument.getElementById(
            button.getAttribute("aria-controls") ?? "",
          );
          if (!viewport) return;
          if (!(button instanceof HTMLElement)) return;
          delete viewport.dataset.testScrollAtPress;
          delete viewport.dataset.testTimeAtPress;
          let firstPressTime = 0;
          button.addEventListener(
            "click",
            () => {
              firstPressTime = performance.now();
            },
            { once: true },
          );
          const press = () => {
            const scrollLeft = Math.abs(viewport.scrollLeft);
            const time = performance.now() - firstPressTime;
            viewport.dataset.testScrollAtPress = `${scrollLeft}`;
            viewport.dataset.testTimeAtPress = `${time}`;
            button.click();
          };
          // The carousel adds its scroll listener once on mount, before this
          // one, so it requests its update first.
          const onScroll = () => {
            if (Math.abs(viewport.scrollLeft) <= offset / 2 + 2) return;
            viewport.removeEventListener("scroll", onScroll);
            requestAnimationFrame(press);
          };
          viewport.addEventListener("scroll", onScroll);
        }, second);
        await next.focus();
        await page.keyboard.press("Enter");
        await test
          .expect(viewport)
          .toHaveAttribute("data-test-scroll-at-press");
        const atPress = Number(
          await viewport.getAttribute("data-test-scroll-at-press"),
        );
        test.expect(atPress).toBeLessThan(second - 2);
        const timeAtPress = Number(
          await viewport.getAttribute("data-test-time-at-press"),
        );
        test.expect(timeAtPress).toBeLessThan(targetTimeout);
      })
      .toPass();
    const third = await getItemOffset(box.group("3 of 7"));
    await test
      .expect(box.tab("Slide 3"))
      .toHaveAttribute("aria-selected", "true");
    await test.expect.poll(() => getScrollLeft(viewport)).toBe(third);
  });

  test("takes the pointer beside a button over the row", async ({
    page,
    q,
  }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides"));
    const buttonBox = await box.button("Next slide").boundingBox();
    const slideBox = await box.group("1 of 7").boundingBox();
    if (!buttonBox || !slideBox) throw new Error("The carousel has no layout");
    // Above the round button and before it, near the top of the row, where a
    // slide would otherwise take the click.
    await page.mouse.click(buttonBox.x - 4, slideBox.y + 2);
    await test
      .expect(box.tab("Slide 2"))
      .toHaveAttribute("aria-selected", "true");
  });

  test("moves between slide tabs with the keyboard", async ({ page, q }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides"));
    const first = box.tab("Slide 1");
    await test.expect(first).toHaveAttribute("aria-selected", "true");
    await test
      .expect(first)
      .toHaveAttribute(
        "aria-controls",
        (await box.group("1 of 7").getAttribute("id")) ?? "",
      );
    await first.focus();
    await page.keyboard.press("ArrowRight");
    await test.expect(box.tab("Slide 2")).toBeFocused();
    await test
      .expect(box.tab("Slide 2"))
      .toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("End");
    await test.expect(box.tab("Slide 7")).toBeFocused();
    await test
      .expect(box.tab("Slide 7"))
      .toHaveAttribute("aria-selected", "true");
    await test
      .expect(box.button("Next slide"))
      .toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Home");
    await test
      .expect(box.tab("Slide 1"))
      .toHaveAttribute("aria-selected", "true");
  });

  test("moves through slides in the writing direction", async ({ page, q }) => {
    await reduceMotion(page);
    const box = query(q.article("Right to left slides"));
    const second = box.group("2 of 7");
    await box.button("Next slide").click();
    await test
      .expect(box.tab("Slide 2"))
      .toHaveAttribute("aria-selected", "true");
    const offset = await getItemOffset(second);
    const viewport = second.locator("..");
    await test.expect.poll(() => getScrollLeft(viewport)).toBe(offset);
    // The next tab lies to the left.
    await box.tab("Slide 2").focus();
    await page.keyboard.press("ArrowLeft");
    await test.expect(box.tab("Slide 3")).toBeFocused();
    await test
      .expect(box.tab("Slide 3"))
      .toHaveAttribute("aria-selected", "true");
  });

  test("starts at the default slide", async ({ page, q }) => {
    await reduceMotion(page);
    const box = query(q.article("Default slide"));
    await test
      .expect(box.tab("Slide 4"))
      .toHaveAttribute("aria-selected", "true");
    const slide = box.group("4 of 7");
    const viewport = slide.locator("..");
    await test.expect
      .poll(
        async () =>
          (await getScrollLeft(viewport)) - (await getItemOffset(slide)),
      )
      .toBe(0);
    await test
      .expect(box.button("Previous slide"))
      .not.toHaveAttribute("aria-disabled", "true");
    // Nobody moved the carousel, so the status stays quiet, also when a resize
    // snaps it back to the same slide. It would speak STATUS_DELAY (300ms)
    // after the scroll that placed or snapped the slide, and no state shows
    // that it won't.
    const status = box.region().locator("[aria-live]");
    const offset = await getScrollLeft(viewport);
    await box.region().evaluate((node) => {
      if (!(node instanceof HTMLElement)) return;
      node.style.marginInlineEnd = "15px";
    });
    await test.expect.poll(() => getScrollLeft(viewport)).not.toBe(offset);
    await page.waitForTimeout(500);
    await test.expect(status).toHaveText("");
    await box.button("Next slide").click();
    await test.expect(status).toHaveText("Showing slide 5 of 7");
  });

  test("shows the selected slide of a carousel that mounts hidden", async ({
    page,
    q,
  }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides in a tab panel"));
    const text = box.text("Selected project: Billing");
    const status = box.region("Projects in a tab").locator("[aria-live]");
    await test.expect(text).toBeVisible();
    await box.tab("Slides").click();
    await test
      .expect(box.tab("Slide 4"))
      .toHaveAttribute("aria-selected", "true");
    const slide = box.group("4 of 7");
    const viewport = slide.locator("..");
    await test.expect
      .poll(
        async () =>
          (await getScrollLeft(viewport)) - (await getItemOffset(slide)),
      )
      .toBe(0);
    // The carousel hides right after the scroll that placed the slide, and
    // stays hidden past STATUS_DELAY (300ms), when the status of that scroll
    // would read the hidden carousel. No state shows that moment.
    await box.tab("Details").click();
    await test.expect(slide).toBeHidden();
    await page.waitForTimeout(500);
    await test.expect(text).toBeVisible();
    // Showing it again keeps the selection and the quiet status. Another slide
    // would show on the frame after the ResizeObserver callback, and the status
    // would speak STATUS_DELAY later, and no state shows either moment.
    await box.tab("Slides").click();
    await test.expect(slide).toBeVisible();
    await page.waitForTimeout(500);
    await test
      .expect(box.tab("Slide 4"))
      .toHaveAttribute("aria-selected", "true");
    await test.expect(text).toBeVisible();
    await test.expect(status).toHaveText("");
  });

  test("paints the selected slide of a hidden carousel first", async ({
    page,
    q,
  }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides in a tab panel"));
    // The tab is clicked in the page, so the scroll position can be read on the
    // second animation frame after the click, which follows the first paint of
    // the carousel.
    const painted = await box.tab("Slides").evaluate(
      (tab) =>
        new Promise<number>((resolve) => {
          const slide = document.querySelector(
            "[aria-label='Projects in a tab'] [aria-roledescription='slide']",
          );
          const viewport = slide?.parentElement;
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
        }),
    );
    const slide = box.group("4 of 7");
    await test.expect(slide).toBeVisible();
    test.expect(painted).toBe(await getItemOffset(slide));
  });

  test("follows a controlled selection both ways", async ({ page, q }) => {
    await reduceMotion(page);
    const box = query(q.article("Selected slide"));
    const viewport = box.group("4 of 7").locator("..");
    // The page selects Billing, the fourth slide, so the carousel starts there.
    await test
      .expect(box.tab("Slide 4"))
      .toHaveAttribute("aria-selected", "true");
    await test.expect(box.text("Selected project: Billing")).toBeVisible();
    // The page selects another slide, and the carousel scrolls to it.
    await box.button("Show Search").click();
    await test
      .expect(box.tab("Slide 5"))
      .toHaveAttribute("aria-selected", "true");
    const offset = await getItemOffset(box.group("5 of 7"));
    await test.expect.poll(() => getScrollLeft(viewport)).toBe(offset);
    // The carousel moves, and the page follows.
    await box.button("Next slide").click();
    await test.expect(box.text("Selected project: Onboarding")).toBeVisible();
    await box.tab("Slide 1").click();
    await test.expect(box.text("Selected project: Dashboard")).toBeVisible();
  });

  test("moves one slide at a time with several per view", async ({
    page,
    q,
  }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides per view"));
    // Every slide keeps its own tab.
    await test.expect(box.tab()).toHaveCount(7);
    const next = box.button("Next slide");
    await next.click();
    await test
      .expect(box.tab("Slide 2"))
      .toHaveAttribute("aria-selected", "true");
    await test
      .expect(box.region().locator("[aria-live]"))
      .toHaveText("Showing slides 2 to 4 of 7");
    // The last three slides fill the row at the end.
    await box.tab("Slide 7").click();
    await test.expect(next).toHaveAttribute("aria-disabled", "true");
    await test
      .expect(box.region().locator("[aria-live]"))
      .toHaveText("Showing slides 5 to 7 of 7");
  });

  test("moves back from the end of several slides per view", async ({
    page,
    q,
  }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides per view"));
    const status = box.region().locator("[aria-live]");
    // A wheel scroll reaches the end, where the last three slides show. Firefox
    // stops a wheel scroll with mandatory snapping at a snap position on the
    // way, so the wheel turns again until the row reaches its end.
    await box.group("1 of 7").hover();
    await test
      .expect(async () => {
        await page.mouse.wheel(4000, 0);
        await test
          .expect(box.button("Next slide"))
          .toHaveAttribute("aria-disabled", "true", { timeout: 1000 });
      })
      .toPass();
    await test.expect(status).toHaveText("Showing slides 5 to 7 of 7");
    await box.button("Previous slide").click();
    await test.expect(status).toHaveText("Showing slides 4 to 6 of 7");
    await test
      .expect(box.tab("Slide 4"))
      .toHaveAttribute("aria-selected", "true");
  });

  test("keeps a slide tab of the last view selected", async ({ page, q }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides per view"));
    const tab = box.tab("Slide 6");
    await tab.click();
    await test.expect(tab).toHaveAttribute("aria-selected", "true");
    await test
      .expect(box.button("Next slide"))
      .toHaveAttribute("aria-disabled", "true");
    // Slides 5 to 7 all scroll to the end. The selection must stay after the
    // carousel stops following the target of the tab, 1.2s after the press
    // (TARGET_TIMEOUT), and no state shows when that happens.
    await page.waitForTimeout(1500);
    await test.expect(tab).toHaveAttribute("aria-selected", "true");
    await test.expect(tab).toBeFocused();
  });

  test("keeps a slide tab selected when every slide fits", async ({
    page,
    q,
  }) => {
    await reduceMotion(page);
    const box = query(q.article("Slides that fit"));
    const tab = box.tab("Slide 2");
    await tab.click();
    await test.expect(tab).toHaveAttribute("aria-selected", "true");
    // Both buttons are disabled, so the row is at both ends.
    await test
      .expect(box.button("Previous slide"))
      .toHaveAttribute("aria-disabled", "true");
    await test
      .expect(box.button("Next slide"))
      .toHaveAttribute("aria-disabled", "true");
    // The row doesn't scroll, so each slide is at both ends. The selection must
    // stay after the carousel stops following the target of the tab, 1.2s after
    // the press (TARGET_TIMEOUT), and no state shows when that happens.
    await page.waitForTimeout(1500);
    await test.expect(tab).toHaveAttribute("aria-selected", "true");
    await test.expect(tab).toBeFocused();
  });

  test("selects the slide tab that a wheel scroll stops on", async ({
    page,
    q,
  }) => {
    const box = query(q.article("Slides per view"));
    const slide = box.group("1 of 7");
    await slide.scrollIntoViewIfNeeded();
    await slide.hover();
    // Mandatory snapping stops on the nearest slide start, so the wheel moves
    // by the width of a slide. Firefox stops a longer wheel scroll at the next
    // slide too, since slides stop every scroll that would pass them.
    const width = await slide.evaluate((node) => node.clientWidth);
    await page.mouse.wheel(width, 0);
    await test
      .expect(box.tab("Slide 2"))
      .toHaveAttribute("aria-selected", "true");
  });
});

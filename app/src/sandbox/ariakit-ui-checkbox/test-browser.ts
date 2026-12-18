import type { Locator } from "@playwright/test";
import {
  captureInView,
  capturePage,
  expectFocusVisible,
  expectMedia,
  forEachColorScheme,
  forEachColorSchemeOf,
  getBadgeHeight,
  getCapsOffset,
  getCapture,
  hoverOver,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

// Toggles in the page and reads the transitions of the card's check in the same
// task, because a slower round trip could outlast them.
function toggleAndGetTransitions(checkbox: Locator) {
  return checkbox.evaluate((input: HTMLInputElement) => {
    input.click();
    const check = input
      .closest("label")
      ?.querySelector(".ui-choice-card-check");
    const animations = check?.getAnimations({ subtree: true }) ?? [];
    const transitions = animations.flatMap((animation) => {
      if (!(animation instanceof CSSTransition)) return [];
      const effect = animation.effect;
      if (!(effect instanceof KeyframeEffect)) return [];
      const { delay, duration } = effect.getComputedTiming();
      const clipPaths = effect.getKeyframes().map((frame) => frame.clipPath);
      const transition = { delay, duration, clipPaths };
      return [[animation.transitionProperty, transition] as const];
    });
    return Object.fromEntries(transitions);
  });
}

// How far the text of a card is from the middle of the card. The label moves
// with translate, so the box of its text includes the slide.
function getTextOffCenter(checkbox: Locator) {
  return checkbox.evaluate((input: HTMLInputElement) => {
    const card = input.closest("label");
    const label = card?.querySelector(".ui-button-label");
    if (!card || !label) return null;
    const range = document.createRange();
    range.selectNodeContents(label);
    const text = range.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    return (text.left - box.left - (box.right - text.right)) / 2;
  });
}

// Toggles in the page and reads the boxes of the cards next to it on each frame
// until the label stops sliding, so a change in any frame shows.
function toggleAndGetCardBoxes(checkbox: Locator) {
  return checkbox.evaluate(async (input: HTMLInputElement) => {
    const card = input.closest("label");
    const cards = [...(card?.parentElement?.children ?? [])];
    const label = card?.querySelector(".ui-button-label");
    const getBoxes = () => {
      const boxes = cards.map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height];
      });
      return JSON.stringify(boxes);
    };
    const boxes = new Set([getBoxes()]);
    input.click();
    let frames = 0;
    do {
      await new Promise(requestAnimationFrame);
      boxes.add(getBoxes());
      frames++;
    } while (label?.getAnimations().length);
    return { frames, boxes: boxes.size };
  });
}

function getCheckEasing(checkbox: Locator) {
  return checkbox.evaluate((input: HTMLInputElement) => {
    const check = input
      .closest("label")
      ?.querySelector(".ui-choice-card-check");
    return check ? getComputedStyle(check).transitionTimingFunction : null;
  });
}

withCaptures(import.meta.dirname, async ({ query, test }) => {
  test("draws the check without a delay and removes it at once", async ({
    q,
  }) => {
    const box = query(q.article("Filter chips"));
    const checkbox = box.checkbox("Docs");
    await test.expect(checkbox).not.toBeChecked();

    const on = await toggleAndGetTransitions(checkbox);
    test.expect(Object.keys(on)).toEqual(["clip-path"]);
    const mark = on["clip-path"];
    test.expect(mark?.delay).toBe(0);
    test.expect(mark?.duration).toBeGreaterThan(0);
    // The mark reveals from its left edge, where the check's line starts.
    test
      .expect(mark?.clipPaths)
      .toEqual(["inset(0px 100% 0px 0px)", "inset(0px)"]);

    // A chip checked from the start has a settled mark. The mark of the chip
    // above hasn't moved yet, so unchecking it couldn't show a transition.
    const settled = box.checkbox("Design");
    await test.expect(settled).toBeChecked();
    test.expect(await toggleAndGetTransitions(settled)).toEqual({});
  });

  test("toggles a card without motion when the user prefers reduced motion", async ({
    page,
    q,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const checkbox = query(q.article("Filter chips")).checkbox("Docs");
    await test.expect(checkbox).not.toBeChecked();
    test.expect(await toggleAndGetTransitions(checkbox)).toEqual({});

    const floating = query(q.article("Floating check"));
    const unchecked = floating.checkbox("Alerts");
    await test.expect(unchecked).not.toBeChecked();
    test.expect(await toggleAndGetTransitions(unchecked)).toEqual({});
    const checked = floating.checkbox("Analytics");
    await test.expect(checked).toBeChecked();
    test.expect(await toggleAndGetTransitions(checked)).toEqual({});
  });

  test("scales a floating check in and out with its mark", async ({ q }) => {
    const box = query(q.article("Floating check"));
    const unchecked = box.checkbox("Alerts");
    await test.expect(unchecked).not.toBeChecked();
    const on = await toggleAndGetTransitions(unchecked);
    test.expect(on["clip-path"]?.delay).toBe(100);
    test.expect(on["background-color"]).toBeUndefined();
    // Engines report a transition's timing function in different places, but
    // they agree on the computed value.
    test.expect(await getCheckEasing(unchecked)).toMatch(/^linear\(/);

    // A card checked from the start has a settled check. The check of the card
    // above is still growing, so unchecking it would reverse a shorter run.
    const checked = box.checkbox("Analytics");
    await test.expect(checked).toBeChecked();
    const off = await toggleAndGetTransitions(checked);
    const duration = off.scale?.duration;
    test.expect(duration).toBeGreaterThan(0);
    test.expect(on.scale?.duration).toBeGreaterThan(Number(duration));
    // The check keeps its fill and mark until it has shrunk.
    test.expect(off["background-color"]?.duration).toBe(duration);
    test.expect(off.color?.duration).toBe(duration);
    test.expect(off["clip-path"]?.delay).toBe(duration);
    // Only the scale eases. The colors hold, then change at the end.
    test
      .expect(await getCheckEasing(checked))
      .toMatch(/^cubic-bezier\(0\.4, 0, 0\.2, 1\)(, steps\(1\)){2}$/);
  });

  test("keeps the dash of a mixed floating check while it shrinks", async ({
    q,
  }) => {
    const checkbox = query(q.article("Floating check")).checkbox("Analytics");
    await test.expect(checkbox).toBeChecked();
    const masks = await checkbox.evaluate((input: HTMLInputElement) => {
      const check = input
        .closest("label")
        ?.querySelector(".ui-choice-card-check");
      if (!check) return null;
      input.indeterminate = true;
      // Reading the mask also flushes the style, so that the click below starts
      // from the mixed state.
      const mixed = getComputedStyle(check, "::after").maskImage;
      // Clicking a checked and indeterminate input unchecks it.
      input.click();
      return { mixed, shrinking: getComputedStyle(check, "::after").maskImage };
    });
    test.expect(masks?.mixed).toContain("M5 12h14");
    test.expect(masks?.shrinking).toBe(masks?.mixed);
  });

  test("moves the thumb of a card's switch both ways", async ({ q }) => {
    const box = query(q.article("Switch cards"));
    const unchecked = box.switch("Off");
    await test.expect(unchecked).not.toBeChecked();
    const on = await toggleAndGetTransitions(unchecked);
    test.expect(on.translate?.duration).toBeGreaterThan(0);
    // The thumb keeps its size, so only its position animates.
    test.expect(on.scale).toBeUndefined();

    // A switch checked from the start has a settled thumb. The thumb of the
    // switch above may not have moved yet, and turning it off then would cancel
    // its transition without starting another one.
    const checked = box.switch("On");
    await test.expect(checked).toBeChecked();
    const off = await toggleAndGetTransitions(checked);
    test.expect(off.translate?.duration).toBeGreaterThan(0);
  });

  test("keeps the card's switch mark when a check gets an undefined mark", async ({
    q,
  }) => {
    const checkbox = query(q.article("Switch cards")).switch("Optional props");
    await test.expect(checkbox).not.toBeChecked();
    const on = await toggleAndGetTransitions(checkbox);
    test.expect(on.translate?.duration).toBeGreaterThan(0);
  });

  test("centers the label of an unchecked chip in the space of its check", async ({
    q,
  }) => {
    const group = query(q.group("Centered tags"));
    // A checked chip has its text after the check, so it is off center.
    const design = group.checkbox("Design");
    await test.expect(design).toBeChecked();
    const offset = Number(await getTextOffCenter(design));
    test.expect(offset).toBeGreaterThan(5);

    // The checks of Marketing and Sales are at the end. A floating badge
    // follows the check of Sales.
    for (const name of ["Docs", "Engineering", "Marketing", /^Sales/]) {
      const checkbox = group.checkbox(name);
      await test.expect(checkbox).not.toBeChecked();
      test.expect(await getTextOffCenter(checkbox)).toBeCloseTo(0, 1);
    }

    // The label slides back next to the check, and no chip moves or changes its
    // size in any frame.
    const docs = group.checkbox("Docs");
    const on = await toggleAndGetCardBoxes(docs);
    test.expect(on.frames).toBeGreaterThan(1);
    test.expect(on.boxes).toBe(1);
    test.expect(await getTextOffCenter(docs)).toBeCloseTo(offset, 1);
    const off = await toggleAndGetCardBoxes(docs);
    test.expect(off.frames).toBeGreaterThan(1);
    test.expect(off.boxes).toBe(1);
    test.expect(await getTextOffCenter(docs)).toBeCloseTo(0, 1);

    // A check at the end moves the text to the other side.
    for (const name of ["Marketing", /^Sales/]) {
      const checkbox = group.checkbox(name);
      test.expect((await toggleAndGetCardBoxes(checkbox)).boxes).toBe(1);
      test.expect(await getTextOffCenter(checkbox)).toBeCloseTo(-offset, 1);
    }
  });

  test("centers the label of an unchecked chip right to left", async ({
    q,
  }) => {
    const group = query(q.group("Centered tags"));
    const offset = Number(await getTextOffCenter(group.checkbox("Design")));
    const rtl = query(q.group("وسوم"));
    const checked = rtl.checkbox("تصميم");
    await test.expect(checked).toBeChecked();
    test.expect(await getTextOffCenter(checked)).toBeCloseTo(-offset, 1);
    const unchecked = rtl.checkbox("مستندات");
    await test.expect(unchecked).not.toBeChecked();
    test.expect(await getTextOffCenter(unchecked)).toBeCloseTo(0, 1);
    test.expect((await toggleAndGetCardBoxes(unchecked)).boxes).toBe(1);
    test.expect(await getTextOffCenter(unchecked)).toBeCloseTo(-offset, 1);
  });

  test("moves the label of a centered chip at once when the user prefers reduced motion", async ({
    page,
    q,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const group = query(q.group("Centered tags"));
    const offset = Number(await getTextOffCenter(group.checkbox("Design")));
    const docs = group.checkbox("Docs");
    await test.expect(docs).not.toBeChecked();
    test.expect(await getTextOffCenter(docs)).toBeCloseTo(0, 1);
    test.expect(await toggleAndGetTransitions(docs)).toEqual({});
    test.expect(await toggleAndGetCardBoxes(docs)).toEqual({
      frames: 1,
      boxes: 1,
    });
    test.expect(await getTextOffCenter(docs)).toBeCloseTo(0, 1);
    await group.text("Docs", { exact: true }).click();
    await test.expect(docs).toBeChecked();
    test.expect(await getTextOffCenter(docs)).toBeCloseTo(offset, 1);
  });

  test("lines up the titles of checked and unchecked cards in a stack", async ({
    q,
  }) => {
    const group = query(q.group("Notifications"));
    const getTitleStart = (name: string) =>
      group.text(name, { exact: true }).evaluate((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect().left;
      });
    await test.expect(group.checkbox(/^Email/)).toBeChecked();
    await test.expect(group.checkbox(/^Push/)).not.toBeChecked();
    const start = await getTitleStart("Email");
    test.expect(await getTitleStart("Push")).toBeCloseTo(start, 1);
    test.expect(await getTitleStart("SMS")).toBeCloseTo(start, 1);
  });

  test("moves the thumb of a switch without motion when the user prefers reduced motion", async ({
    page,
    q,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const checkbox = query(q.article("Switch cards")).switch("Off");
    await test.expect(checkbox).not.toBeChecked();
    test.expect(await toggleAndGetTransitions(checkbox)).toEqual({});
  });

  // A tile's top row is as tall as its largest slot. A badge beside that slot
  // keeps the height it has in the tile's content, with its text centered.
  // https://github.com/ariakit/ariakit/issues/7599
  test("keeps a badge in a tile's top row at its own height", async ({ q }) => {
    const plans = query(q.group("Plans"));
    const popular = plans.text("Popular");
    const recommended = plans.text("Recommended");
    await test.expect(popular).toBeVisible();
    test
      .expect(await getBadgeHeight(popular))
      .toBe(await getBadgeHeight(recommended));
    test.expect(await getCapsOffset(popular)).toBeCloseTo(0, 1);
  });

  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-checkbox/page",
      }),
    );
  });

  // Hover darkens the selected fill. On dark surfaces, the neutral edge keeps
  // the darker fill apart from the surface.
  test("shows hover on a checked box @visual", async ({ page, q, visual }) => {
    await forEachColorSchemeOf(page, ["Default"], async (colorScheme) => {
      const box = q.article("Default");
      await hoverOver(query(box).checkbox("Select row"));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-checkbox/checked-hover",
        }),
      );
    });
  });

  // High contrast raises the edge floor, and hover still darkens the fill.
  test("shows hover on a checked box in high contrast @visual", async ({
    page,
    q,
    visual,
  }) => {
    await page.emulateMedia({ contrast: "more" });
    await forEachColorSchemeOf(page, ["Default"], async (colorScheme) => {
      await expectMedia(page, "(prefers-contrast: more)");
      const box = q.article("Default");
      await hoverOver(query(box).checkbox("Select row"));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-checkbox/checked-hover",
        }),
      );
    });
  });

  // A field row has its own hover rule, so it needs the same result.
  test("shows hover on a checked switch from its row @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(page, ["Switch mark"], async (colorScheme) => {
      const box = q.article("Switch mark");
      await test.expect(query(box).switch("On")).toBeChecked();
      await hoverOver(query(box).text("On"));
      await visual(
        getCapture(box, colorScheme, {
          item: "ariakit-ui-checkbox/checked-switch-hover",
        }),
      );
    });
  });

  test("draws the ring of a focused field on its box @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Checkbox field"],
      async (colorScheme) => {
        const box = q.article("Checkbox field");
        const input = query(box).checkbox("Remember me");
        await tabTo(page, input);
        await expectFocusVisible(input);
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-checkbox/focused-field-ring",
        });
      },
    );
  });

  // The check of an unchecked chip is hidden, so the ring of the card alone
  // shows the focus of its input.
  test("draws the ring of a focused chip whose check is hidden @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Centered filter chips"],
      async (colorScheme) => {
        const box = q.article("Centered filter chips");
        const docs = query(box).checkbox("Docs");
        await test.expect(docs).not.toBeChecked();
        await tabTo(page, docs);
        await expectFocusVisible(docs);
        const card = await docs.evaluate((input) => {
          const label = input.closest("label");
          const check = label?.querySelector(".ui-choice-card-check");
          if (!label || !check) return null;
          const { outlineStyle, outlineWidth } = getComputedStyle(label);
          return {
            outlineStyle,
            outlineWidth,
            scale: getComputedStyle(check).scale,
          };
        });
        test.expect(card).toEqual({
          outlineStyle: "solid",
          outlineWidth: "2px",
          scale: "0",
        });
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-checkbox/centered-chip-focus",
        });
      },
    );
  });

  // The card draws the focus ring of its input, so keyboard focus on the input
  // ranks Italic above the checked Bold in the joined group, also under the
  // pointer, and Bold doesn't cover the ring.
  test("keeps the ring of a focused joined card above a checked neighbor @visual", async ({
    page,
    q,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Joined segmented cards"],
      async (colorScheme) => {
        const group = q.group("Text style");
        const italic = query(group).checkbox("Italic");
        await tabTo(page, italic);
        await expectFocusVisible(italic);
        await hoverOver(italic);
        await visual(
          getCapture(group, colorScheme, {
            item: "ariakit-ui-checkbox/joined-segmented-cards/focus-hover",
          }),
        );
      },
    );
  });
});

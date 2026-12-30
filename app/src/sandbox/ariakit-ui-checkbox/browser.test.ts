import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { examples } from "#app/test-utils/browser.ts";
import {
  getBadgeHeight,
  getCapsOffset,
} from "#app/test-utils/browser/ariakit-ui.ts";

// Toggles in the page and reads the transitions of the card's check in the same
// task, because a slower round trip could outlast them.
function toggleAndGetTransitions(checkbox: Locator) {
  const input = checkbox.element() as HTMLInputElement;
  input.click();
  const check = input.closest("label")?.querySelector(".ui-choice-card-check");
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
}

// How far the text of a card is from the middle of the card. The label moves
// with translate, so the box of its text includes the slide.
function getTextOffCenter(checkbox: Locator) {
  const input = checkbox.element() as HTMLInputElement;
  const card = input.closest("label");
  const label = card?.querySelector(".ui-button-label");
  if (!card || !label) return null;
  const range = document.createRange();
  range.selectNodeContents(label);
  const text = range.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  return (text.left - box.left - (box.right - text.right)) / 2;
}

// Toggles in the page and reads the boxes of the cards next to it on each frame
// until the label stops sliding, so a change in any frame shows.
async function toggleAndGetCardBoxes(checkbox: Locator) {
  const input = checkbox.element() as HTMLInputElement;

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
}

function getCheckEasing(checkbox: Locator) {
  const input = checkbox.element() as HTMLInputElement;
  const check = input.closest("label")?.querySelector(".ui-choice-card-check");
  return check ? getComputedStyle(check).transitionTimingFunction : null;
}

test(
  "draws the check without a delay and removes it at once",
  examples("Filter chips"),
  async () => {
    const box = page.getByRole("article");
    const checkbox = box.getByRole("checkbox", { name: "Docs" });
    await expect.element(checkbox).not.toBeChecked();

    const on = toggleAndGetTransitions(checkbox);
    expect(Object.keys(on)).toEqual(["clip-path"]);
    const mark = on["clip-path"];
    expect(mark?.delay).toBe(0);
    expect(mark?.duration).toBeGreaterThan(0);
    // The mark reveals from its left edge, where the check's line starts.
    expect(mark?.clipPaths).toEqual(["inset(0px 100% 0px 0px)", "inset(0px)"]);

    // A chip checked from the start has a settled mark. The mark of the chip
    // above hasn't moved yet, so unchecking it couldn't show a transition.
    const settled = box.getByRole("checkbox", { name: "Design" });
    await expect.element(settled).toBeChecked();
    expect(toggleAndGetTransitions(settled)).toEqual({});
  },
);

test(
  "toggles a card without motion when the user prefers reduced motion",
  examples("Filter chips", "Floating check"),
  async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const checkbox = page
      .getByRole("article", { name: "Filter chips" })
      .getByRole("checkbox", { name: "Docs" });
    await expect.element(checkbox).not.toBeChecked();
    expect(toggleAndGetTransitions(checkbox)).toEqual({});

    const floating = page.getByRole("article", { name: "Floating check" });
    const unchecked = floating.getByRole("checkbox", { name: "Alerts" });
    await expect.element(unchecked).not.toBeChecked();
    expect(toggleAndGetTransitions(unchecked)).toEqual({});
    const checked = floating.getByRole("checkbox", { name: "Analytics" });
    await expect.element(checked).toBeChecked();
    expect(toggleAndGetTransitions(checked)).toEqual({});
  },
);

test(
  "scales a floating check in and out with its mark",
  examples("Floating check"),
  async () => {
    const box = page.getByRole("article");
    const unchecked = box.getByRole("checkbox", { name: "Alerts" });
    await expect.element(unchecked).not.toBeChecked();
    const on = toggleAndGetTransitions(unchecked);
    expect(on["clip-path"]?.delay).toBe(100);
    expect(on["background-color"]).toBeUndefined();
    // Engines report a transition's timing function in different places, but
    // they agree on the computed value.
    expect(getCheckEasing(unchecked)).toMatch(/^linear\(/);

    // A card checked from the start has a settled check. The check of the card
    // above is still growing, so unchecking it would reverse a shorter run.
    const checked = box.getByRole("checkbox", { name: "Analytics" });
    await expect.element(checked).toBeChecked();
    const off = toggleAndGetTransitions(checked);
    const duration = off.scale?.duration;
    expect(duration).toBeGreaterThan(0);
    expect(on.scale?.duration).toBeGreaterThan(Number(duration));
    // The check keeps its fill and mark until it has shrunk.
    expect(off["background-color"]?.duration).toBe(duration);
    expect(off.color?.duration).toBe(duration);
    expect(off["clip-path"]?.delay).toBe(duration);
    // Only the scale eases. The colors hold, then change at the end.
    expect(getCheckEasing(checked)).toMatch(
      /^cubic-bezier\(0\.4, 0, 0\.2, 1\)(, steps\(1\)){2}$/,
    );
  },
);

test(
  "keeps the dash of a mixed floating check while it shrinks",
  examples("Floating check"),
  async () => {
    const checkbox = page
      .getByRole("article")
      .getByRole("checkbox", { name: "Analytics" });
    await expect.element(checkbox).toBeChecked();
    const input = checkbox.element() as HTMLInputElement;
    const check = input
      .closest("label")
      ?.querySelector(".ui-choice-card-check");
    if (!check) {
      throw new Error("Missing check");
    }
    input.indeterminate = true;
    // Reading the mask flushes the style before the click changes the mixed
    // state.
    const mixed = getComputedStyle(check, "::after").maskImage;
    expect(mixed).toContain("M5 12h14");
    input.click();
    expect(getComputedStyle(check, "::after").maskImage).toBe(mixed);
  },
);

test(
  "moves the thumb of a card's switch both ways",
  examples("Switch cards"),
  async () => {
    const box = page.getByRole("article");
    const unchecked = box.getByRole("switch", { name: "Off" });
    await expect.element(unchecked).not.toBeChecked();
    const on = toggleAndGetTransitions(unchecked);
    expect(on.translate?.duration).toBeGreaterThan(0);
    // The thumb keeps its size, so only its position animates.
    expect(on.scale).toBeUndefined();

    // A switch checked from the start has a settled thumb. The thumb of the
    // switch above may not have moved yet, and turning it off then would cancel
    // its transition without starting another one.
    const checked = box.getByRole("switch", { name: "On" });
    await expect.element(checked).toBeChecked();
    const off = toggleAndGetTransitions(checked);
    expect(off.translate?.duration).toBeGreaterThan(0);
  },
);

test(
  "keeps the card's switch mark when a check gets an undefined mark",
  examples("Switch cards"),
  async () => {
    const checkbox = page
      .getByRole("article")
      .getByRole("switch", { name: "Optional props" });
    await expect.element(checkbox).not.toBeChecked();
    const on = toggleAndGetTransitions(checkbox);
    expect(on.translate?.duration).toBeGreaterThan(0);
  },
);

test(
  "centers the label of an unchecked chip in the space of its check",
  examples("Centered filter chips"),
  async () => {
    const group = page.getByRole("group", { name: "Centered tags" });
    // A checked chip has its text after the check, so it is off center.
    const design = group.getByRole("checkbox", { name: "Design" });
    await expect.element(design).toBeChecked();
    const offset = Number(getTextOffCenter(design));
    expect(offset).toBeGreaterThan(5);

    // The checks of Marketing and Sales are at the end. A floating badge
    // follows the check of Sales. Support has a gap with a length, wider sides,
    // and more space around its check.
    // https://github.com/ariakit/ariakit/pull/9206#discussion_r5062847120
    const names = ["Docs", "Engineering", "Marketing", /^Sales/, "Support"];
    for (const name of names) {
      const checkbox = group.getByRole("checkbox", { name });
      await expect.element(checkbox).not.toBeChecked();
      expect(getTextOffCenter(checkbox)).toBeCloseTo(0, 1);
    }

    // The label slides back next to the check, and no chip moves or changes its
    // size in any frame.
    const docs = group.getByRole("checkbox", { name: "Docs" });
    const on = await toggleAndGetCardBoxes(docs);
    expect(on.frames).toBeGreaterThan(1);
    expect(on.boxes).toBe(1);
    expect(getTextOffCenter(docs)).toBeCloseTo(offset, 1);
    const off = await toggleAndGetCardBoxes(docs);
    expect(off.frames).toBeGreaterThan(1);
    expect(off.boxes).toBe(1);
    expect(getTextOffCenter(docs)).toBeCloseTo(0, 1);

    // A check at the end moves the text to the other side.
    for (const name of ["Marketing", /^Sales/]) {
      const checkbox = group.getByRole("checkbox", { name });
      expect((await toggleAndGetCardBoxes(checkbox)).boxes).toBe(1);
      expect(getTextOffCenter(checkbox)).toBeCloseTo(-offset, 1);
    }
  },
);

test("centers the label of an unchecked chip right to left", async () => {
  const group = page.getByRole("group", { name: "Centered tags" });
  const offset = Number(
    getTextOffCenter(group.getByRole("checkbox", { name: "Design" })),
  );
  const rtl = page.getByRole("group", { name: "وسوم" });
  const checked = rtl.getByRole("checkbox", { name: "تصميم" });
  await expect.element(checked).toBeChecked();
  expect(getTextOffCenter(checked)).toBeCloseTo(-offset, 1);
  const unchecked = rtl.getByRole("checkbox", { name: "مستندات" });
  await expect.element(unchecked).not.toBeChecked();
  expect(getTextOffCenter(unchecked)).toBeCloseTo(0, 1);
  expect((await toggleAndGetCardBoxes(unchecked)).boxes).toBe(1);
  expect(getTextOffCenter(unchecked)).toBeCloseTo(-offset, 1);
});

test("moves the label of a centered chip at once when the user prefers reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const group = page.getByRole("group", { name: "Centered tags" });
  const offset = Number(
    getTextOffCenter(group.getByRole("checkbox", { name: "Design" })),
  );
  const docs = group.getByRole("checkbox", { name: "Docs" });
  await expect.element(docs).not.toBeChecked();
  expect(getTextOffCenter(docs)).toBeCloseTo(0, 1);
  expect(toggleAndGetTransitions(docs)).toEqual({});
  expect(await toggleAndGetCardBoxes(docs)).toEqual({
    frames: 1,
    boxes: 1,
  });
  expect(getTextOffCenter(docs)).toBeCloseTo(0, 1);
  await group.getByText("Docs", { exact: true }).click();
  await expect.element(docs).toBeChecked();
  expect(getTextOffCenter(docs)).toBeCloseTo(offset, 1);
});

test("lines up the titles of checked and unchecked cards in a stack", async () => {
  const group = page.getByRole("group", { name: "Notifications" });
  const getTitleStart = (name: string) => {
    const range = document.createRange();
    range.selectNodeContents(group.getByText(name).element());
    return range.getBoundingClientRect().left;
  };
  await expect
    .element(group.getByRole("checkbox", { name: /^Email/ }))
    .toBeChecked();
  await expect
    .element(group.getByRole("checkbox", { name: /^Push/ }))
    .not.toBeChecked();
  const start = getTitleStart("Email");
  expect(getTitleStart("Push")).toBeCloseTo(start, 1);
  expect(getTitleStart("SMS")).toBeCloseTo(start, 1);
});

test(
  "moves the thumb of a switch without motion when the user prefers reduced motion",
  examples("Switch cards"),
  async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const checkbox = page
      .getByRole("article")
      .getByRole("switch", { name: "Off" });
    await expect.element(checkbox).not.toBeChecked();
    expect(toggleAndGetTransitions(checkbox)).toEqual({});
  },
);

// A tile's top row is as tall as its largest slot. A badge beside that slot
// keeps the height it has in the tile's content, with its text centered.
// https://github.com/ariakit/ariakit/issues/7599
test("keeps a badge in a tile's top row at its own height", async () => {
  const plans = page.getByRole("group", { name: "Plans" });
  const popular = plans.getByText("Popular");
  const recommended = plans.getByText("Recommended");
  await expect.element(popular).toBeVisible();
  expect(getBadgeHeight(popular)).toBe(getBadgeHeight(recommended));
  expect(getCapsOffset(popular)).toBeCloseTo(0, 1);
});

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { getTocAmounts } from "./toc-lines.react.ts";

const height = 900;
const anchor = 100;
// A page that can scroll far, in the middle of it.
const middle = { height, scrollTop: 2000, scrollMax: 5000 };

function getSections(...tops: number[]) {
  return tops.map((top) => ({ top, anchor, level: 0 }));
}

test("a section is the most active while its heading is at the anchor", () => {
  const [before, current, next] = getTocAmounts({
    ...middle,
    sections: getSections(-900, 100, 500),
  });
  expect(before).toBe(0);
  expect(current).toBe(1);
  // It's halfway from the end of the screen to the anchor.
  expect(next).toBe(0.5);
});

test("a section grows on its way to the anchor and shrinks as it leaves", () => {
  const getAmounts = (scroll: number) =>
    getTocAmounts({
      ...middle,
      sections: getSections(100 - scroll, 900 - scroll, 1700 - scroll),
    });
  const steps = [0, 200, 400, 600, 800].map(getAmounts);
  expect(steps.map(([first]) => first)).toEqual([1, 0.75, 0.5, 0.25, 0]);
  expect(steps.map(([, second]) => second)).toEqual([0, 0.25, 0.5, 0.75, 1]);
});

test("a section longer than the screen stays active while it fills it", () => {
  const [current, next] = getTocAmounts({
    ...middle,
    sections: getSections(-1500, 1200),
  });
  expect(current).toBe(1);
  expect(next).toBe(0);
});

test("a section includes the deeper ones in it", () => {
  const [parent, first, second, sibling] = getTocAmounts({
    ...middle,
    sections: [
      { top: -1500, anchor, level: 0 },
      { top: -1400, anchor, level: 1 },
      { top: 100, anchor, level: 1 },
      { top: 2000, anchor, level: 0 },
    ],
  });
  expect(parent).toBe(1);
  expect(first).toBe(0);
  expect(second).toBe(1);
  expect(sibling).toBe(0);
});

test("sections on one row have the same amount", () => {
  const [first, second] = getTocAmounts({
    ...middle,
    sections: getSections(300, 300.4, 700),
  });
  expect(first).toBeCloseTo(second ?? Number.NaN, 2);
  expect(first).toBeGreaterThan(0);
});

test("the last section is the most active at the end of the page", () => {
  const amounts = getTocAmounts({
    height,
    scrollTop: 5000,
    scrollMax: 5000,
    sections: getSections(-600, 400, 600),
  });
  // Neither of the last two headings can reach the anchor.
  expect(amounts.at(-1)).toBe(1);
  expect(amounts.at(-2)).toBeLessThan(1);
  expect(amounts.at(-2)).toBeGreaterThan(amounts.at(-3) ?? Number.NaN);
});

test("the first section is the most active on a page that can't scroll", () => {
  const [first, second] = getTocAmounts({
    height,
    scrollTop: 0,
    scrollMax: 0,
    // The first row leads to the top of the page.
    sections: [{ top: 0, anchor: 0, level: 0 }, ...getSections(500)],
  });
  expect(first).toBe(1);
  expect(second).toBeLessThan(1);
});

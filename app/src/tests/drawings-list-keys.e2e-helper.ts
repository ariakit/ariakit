/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { flushFrames } from "#app/test-utils/preview.ts";
import { expectSameHeightWithoutHeard } from "./drawings-heard-room.e2e-helper.ts";
import { expectBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

/** The key names of a drawing that Playwright has another name for. */
const codes: Record<string, string> = { Up: "ArrowUp", Down: "ArrowDown" };

export function pressKey(page: Page, key: string) {
  return page.keyboard.press(codes[key] ?? key);
}

/** Closes the list of a control, so that the next key can open it again. */
export async function pressEscape(page: Page, control: Locator) {
  await page.keyboard.press("Escape");
  await expect(control).toHaveAttribute("aria-expanded", "false");
  await expect(control).toBeFocused();
  // Two frames after Escape, a menu closes again if it's open by then. No page
  // state reports that it's over.
  // https://github.com/ariakit/ariakit/issues/8991
  await flushFrames(page);
}

/** Reads where the caption of a list drawing says that each key goes. */
export async function getTargets(figure: Locator) {
  const caption = (await figure.getByRole("status").textContent()) ?? "";
  const matches = caption.matchAll(
    /([A-Z][a-z]*) (?:goes )?to (the input|[A-Z][a-z]+)/g,
  );
  return Array.from(matches, ([, key = "", target = ""]) => ({ key, target }));
}

/**
 * Checks each line of a screen reader in a list drawing, in order, and that
 * Chrome gives the same to assistive technologies for its element.
 */
export async function expectHeardLines(
  figure: Locator,
  lines: Array<[element: Locator, heard: string[]]>,
) {
  await expect
    .poll(() => getHeard(figure))
    .toEqual(lines.map(([, heard]) => heard));
  for (const [element, heard] of lines) {
    await expectBrowserHeard(element, heard);
  }
}

/** Checks that an open list covers the place that its drawing measures. */
export async function expectListInPlace(figure: Locator) {
  const getBoxes = (selector: string) =>
    figure.locator(selector).evaluateAll((elements) =>
      elements.map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
      }),
    );
  const places = await getBoxes("[data-list-place], [data-item-place]");
  expect(places).toHaveLength(6);
  // The popup grows while it fades in.
  await expect
    .poll(() =>
      getBoxes("[role=menu], [role=listbox], [role=menuitem], [role=option]"),
    )
    .toEqual(places);
}

export interface ListState {
  /** The keys that lead to the state from the closed list. */
  keys: string[];
  /** The number of labels, which is one for each key. */
  labels: number;
}

/**
 * Checks that the labels have room in each state, and that the drawing keeps
 * its height and the scroll of the page, with and without the name, and also
 * without the lines of the screen reader.
 */
export async function expectRoomInStates(
  page: Page,
  name: string,
  states: ListState[],
) {
  const figure = await showDrawing(page, name);
  const control = figure.locator("[aria-expanded]");
  await expect(control).toHaveAttribute("aria-expanded", "false");
  await control.focus();
  const measure = () =>
    figure.evaluate((element) => [
      element.getBoundingClientRect().height,
      window.scrollY,
      document.documentElement.scrollWidth - window.innerWidth,
    ]);
  const before = await measure();
  expect(before[2]).toBeLessThanOrEqual(0);
  const label = figure.getByRole("switch").first();
  // The line of a screen reader can be longer without the name.
  for (const hasName of [true, false]) {
    await label.setChecked(hasName);
    await control.focus();
    for (const { keys, labels } of states) {
      for (const key of keys) {
        await pressKey(page, key);
      }
      const isOpen = !!keys.length;
      await expect(control).toHaveAttribute("aria-expanded", `${isOpen}`);
      await flushFrames(page);
      await expectReadableLabels(page, figure, labels);
      expect(await measure()).toEqual(before);
      await expectSameHeightWithoutHeard(figure);
      if (!isOpen) continue;
      await expectListInPlace(figure);
      await pressEscape(page, control);
    }
  }
}

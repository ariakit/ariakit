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

/**
 * The names that the drawings use for the keys, with the ones of Playwright.
 */
export const keyCodes = {
  Left: "ArrowLeft",
  Right: "ArrowRight",
  Up: "ArrowUp",
  Down: "ArrowDown",
  Home: "Home",
  End: "End",
  Escape: "Escape",
};

export type DrawnKey = keyof typeof keyCodes;

/** Reads where the caption of a drawing says that each key goes. */
export async function getKeyTargets(figure: Locator) {
  const caption = (await figure.getByRole("status").textContent()) ?? "";
  const key = `(?:${Object.keys(keyCodes).join("|")}|Tab)`;
  const pattern = new RegExp(
    `(${key}(?:(?:, and |, | and )${key})*) (?:go(?:es)? )?to (.+?)(?=(?:,? and |, )${key}\\b|\\.$)`,
    "g",
  );
  const targets = new Map<string, string>();
  for (const [, names = "", target = ""] of caption.matchAll(pattern)) {
    for (const name of names.split(/, and |, | and /)) {
      targets.set(name, target);
    }
  }
  return targets;
}

export interface ExpectKeysParams {
  page: Page;
  figure: Locator;
  /** The name of the item that the keys start from. */
  from: string;
  /** The keys that the drawing shows. */
  keys: DrawnKey[];
  getItem: (name: string) => Locator;
}

/**
 * Presses each key from an item, and checks that it goes where the drawing
 * says. A key without an arrow has to stay on the item.
 */
export async function expectKeys({
  page,
  figure,
  from,
  keys,
  getItem,
}: ExpectKeysParams) {
  await getItem(from).focus();
  await expect(figure.getByRole("status")).toContainText(`From ${from},`);
  const targets = await getKeyTargets(figure);
  for (const key of keys) {
    await getItem(from).focus();
    await page.keyboard.press(keyCodes[key]);
    await expect(
      getItem(targets.get(key) ?? from),
      `${key} from ${from}`,
    ).toBeFocused();
  }
  return targets;
}

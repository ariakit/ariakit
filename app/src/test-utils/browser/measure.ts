/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "./ariakit-ui.ts";

/** The center of the circle of a Radius part, on the screen. */
export function getRadiusCenter(name: string) {
  const dot = page
    .getByRole("figure")
    .getByCss(`svg[data-measure="${name}"] [data-measure-center]`);
  const box = getBox(dot);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Reads a computed length of an element, such as `padding-top`, in pixels. */
export function getComputedLength(element: Element, property: string) {
  const value = getComputedStyle(element).getPropertyValue(property);
  return Number.parseFloat(value);
}

/** The figure rounds lengths to one decimal in the legend. */
export async function expectMeasure(name: string, length: number) {
  const label = page
    .getByRole("figure")
    .getByCss("[data-measure-label]")
    .filter({ hasText: `${name}:` });
  const value = Math.round(length * 10) / 10;
  await expect.element(label).toHaveTextContent(`${name}: ${value}px`);
}

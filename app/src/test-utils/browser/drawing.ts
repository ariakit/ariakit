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
import { flushFrames } from "../browser.ts";

/** The values over the stage of a drawing, in the order of the drawing. */
export function getDrawingValues() {
  const values = page.getByRole("figure").getByCss("[aria-hidden] > .w-max");
  return values.elements().map((value) => value.textContent);
}

interface ExpectCornerParams {
  element: () => Element;
  /** The radius of the corner before the drawing makes it larger. */
  radius: number;
  /** How many times larger the drawing shows the element. */
  scale: number;
  mark: "brand" | "secondary";
}

/** Expects a drawing to mark the center of a top left corner in its color. */
export async function expectCorner({
  element,
  radius,
  scale,
  mark,
}: ExpectCornerParams) {
  const dot = page.getByRole("figure").getByCss(`svg circle.fill-${mark}`);
  await expect
    .poll(() => {
      const box = element().getBoundingClientRect();
      const center = dot.element().getBoundingClientRect();
      return {
        x: center.x + center.width / 2 - box.x,
        y: center.y + center.height / 2 - box.y,
      };
    })
    .toEqual({
      x: expect.closeTo(radius * scale, 0),
      y: expect.closeTo(radius * scale, 0),
    });
}

/** Reads the measured value of each row of a scale, by the name of the row. */
export function getScaleValues(name: string) {
  const rows = page.getByRole("list", { name }).getByRole("listitem");
  return rows.elements().map((row) => {
    const [label, value] = row.firstElementChild?.children ?? [];
    return {
      name: label?.textContent ?? "",
      value: Number.parseFloat(value?.textContent ?? ""),
    };
  });
}

/** Moves a slider of a drawing to a value. */
export async function setSlider(name: string, value: number) {
  const slider = page.getByRole("slider", { name });
  await slider.fill(String(value));
  await expect.element(slider).toHaveProperty("valueAsNumber", value);
  // The drawing measures on the next frame, and renders after it.
  await flushFrames(3);
}

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** Red, green, and blue as the screen gets them, from 0 to 1. */
export type Rgb = [red: number, green: number, blue: number];

let context: CanvasRenderingContext2D | null | undefined;

function getContext() {
  if (context === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    context = canvas.getContext("2d", { willReadFrequently: true });
  }
  return context;
}

/**
 * Paints CSS colors over each other, from back to front, and reads the result.
 * The browser writes a computed color in many formats, and a canvas takes all
 * of them and blends translucent ones as the page does.
 */
export function paint(...colors: string[]): Rgb {
  const context = getContext();
  if (!context) return [0, 0, 0];
  context.clearRect(0, 0, 1, 1);
  for (const color of colors) {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  }
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255];
}

function linearize(value: number) {
  if (value <= 0.04045) return value / 12.92;
  return ((value + 0.055) / 1.055) ** 2.4;
}

function getLuminance([red, green, blue]: Rgb) {
  return (
    0.2126 * linearize(red) +
    0.7152 * linearize(green) +
    0.0722 * linearize(blue)
  );
}

/** Returns the contrast ratio of WCAG, from 1 to 21. */
export function getContrast(a: Rgb, b: Rgb) {
  const [low = 0, high = 0] = [getLuminance(a), getLuminance(b)].toSorted(
    (a, b) => a - b,
  );
  return (high + 0.05) / (low + 0.05);
}

/** Returns the lightness of OKLCH, from 0 for black to 100 for white. */
export function getLightness(color: Rgb) {
  const [red, green, blue] = color.map(linearize) as Rgb;
  // https://bottosson.github.io/posts/oklab/#converting-from-linear-srgb-to-oklab
  const l = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
  );
  const m = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
  );
  const s = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
  );
  return 100 * (0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s);
}

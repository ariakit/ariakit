import type { Locator } from "vitest/browser";

/**
 * Returns the WCAG relative luminance of a gamma-encoded sRGB color with
 * channels from 0 to 1.
 */
function getRelativeLuminance([red, green, blue]: number[]) {
  const linearize = (value = 0) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  return (
    0.2126 * linearize(red) +
    0.7152 * linearize(green) +
    0.0722 * linearize(blue)
  );
}

/**
 * Returns the WCAG contrast ratio between two gamma-encoded sRGB colors.
 */
export function getContrastRatio(color: number[], otherColor: number[]) {
  const luminance = getRelativeLuminance(color);
  const otherLuminance = getRelativeLuminance(otherColor);
  return (
    (Math.max(luminance, otherLuminance) + 0.05) /
    (Math.min(luminance, otherLuminance) + 0.05)
  );
}

function getSurfaceColor(element: Element) {
  let ancestor = element.parentElement;
  while (ancestor) {
    const color = getComputedStyle(ancestor).backgroundColor;
    if (
      color !== "transparent" &&
      color !== "rgba(0, 0, 0, 0)" &&
      !/\/ 0\)$/.test(color)
    ) {
      return color;
    }
    ancestor = ancestor.parentElement;
  }
  throw new Error("Missing surface");
}

/**
 * Paints CSS colors from back to front and reads the resulting sRGB channels
 * from 0 to 1. A canvas blends translucent layers as the browser does.
 */
export function paint(...colors: string[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Missing 2D context");
  for (const color of colors) {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  }
  return [...context.getImageData(0, 0, 1, 1).data]
    .slice(0, 3)
    .map((value) => value / 255);
}

/**
 * Paints an element and its top border over the given surface, or the nearest
 * ancestor with a background.
 */
export function getPaintedBackgrounds(element: Locator, surface?: Locator) {
  const node = element.element();
  const surfaceColor = surface
    ? getComputedStyle(surface.element()).backgroundColor
    : getSurfaceColor(node);
  const style = getComputedStyle(node);
  const color = style.backgroundColor;
  // A background clipped to the padding box leaves the surface under the
  // border.
  const backdrop =
    style.backgroundClip === "border-box"
      ? [surfaceColor, color]
      : [surfaceColor];
  return {
    background: paint(surfaceColor, color),
    edge: paint(...backdrop, style.borderTopColor),
    surface: paint(surfaceColor),
  };
}

/** The contrast between the painted background and the surface behind it. */
export function getBackgroundContrast(element: Locator, surface?: Locator) {
  const painted = getPaintedBackgrounds(element, surface);
  return getContrastRatio(painted.background, painted.surface);
}

/** The contrast between the painted top border and the surface behind it. */
export function getEdgeContrast(element: Locator, surface?: Locator) {
  const painted = getPaintedBackgrounds(element, surface);
  return getContrastRatio(painted.edge, painted.surface);
}

/** Paints the text over its surface, such as a title over a callout. */
export function getTextContrast(element: Locator, surface: Locator) {
  const node = surface.element();
  const colors = [
    getSurfaceColor(node),
    getComputedStyle(node).backgroundColor,
  ];
  const text = paint(...colors, getComputedStyle(element.element()).color);
  return getContrastRatio(text, paint(...colors));
}

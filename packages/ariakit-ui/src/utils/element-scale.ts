import { getWindow } from "@ariakit/utils";

function getRatio(screenSize: number, size: number) {
  // Computed sizes have rounded decimals. Without this, a scale of 1 could come
  // out as 0.9999999, and move an edge to another screen pixel.
  return Math.round((screenSize / size) * 10000) / 10000 || 1;
}

/**
 * How many screen pixels a CSS pixel takes in an element, from CSS zoom or a
 * transform on the element or its ancestors. Divide a distance between two
 * boxes from `getBoundingClientRect()` by it to get a length for CSS.
 */
export function getElementScale(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  // Transforms don't change the computed size. Unlike offsetWidth, it also
  // keeps the fraction of a pixel, which a scale makes visible.
  const style = getWindow(element).getComputedStyle(element);
  // With content-box, the computed size leaves out the padding and the border,
  // so this uses the offset size, which rounds to whole pixels.
  const isBorderBox = style.boxSizing === "border-box";
  const width = isBorderBox
    ? Number.parseFloat(style.width)
    : element.offsetWidth;
  const height = isBorderBox
    ? Number.parseFloat(style.height)
    : element.offsetHeight;
  return {
    x: getRatio(rect.width, width),
    y: getRatio(rect.height, height),
  };
}

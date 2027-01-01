import { getWindow } from "@ariakit/utils";

function getRatio(screenSize: number, size: number) {
  // Computed sizes have rounded decimals. Without this, a scale of 1 could come
  // out as 0.9999999, and move an edge to another screen pixel.
  return Math.round((screenSize / size) * 10000) / 10000 || 1;
}

/**
 * How many screen pixels a CSS pixel takes in an element, from CSS zoom or a
 * transform on the element or its ancestors. Divide a distance between two
 * boxes from `getBoundingClientRect()` by it to get a length for CSS. The
 * element needs `box-sizing: border-box`.
 */
export function getElementScale(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  // Transforms don't change the computed size. Unlike offsetWidth, it also
  // keeps the fraction of a pixel, which a scale makes visible.
  const style = getWindow(element).getComputedStyle(element);
  return {
    x: getRatio(rect.width, Number.parseFloat(style.width)),
    y: getRatio(rect.height, Number.parseFloat(style.height)),
  };
}

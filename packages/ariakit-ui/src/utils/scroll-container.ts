import { getWindow } from "@ariakit/utils";

/**
 * Whether the element has a box. An element with `display: none`, or inside
 * one, has none.
 */
export function isVisible(element: Element) {
  return element.getClientRects().length > 0;
}

/**
 * Whether the element can scroll its content up and down.
 */
export function isScrollContainer(element: Element) {
  const { overflowY } = getWindow(element).getComputedStyle(element);
  if (!/auto|scroll|overlay/.test(overflowY)) return false;
  // A container that clips another axis also computes a scrollable value here,
  // but only one with overflowing content moves it.
  return element.scrollHeight > element.clientHeight + 1;
}

/**
 * Resolves percentage scroll padding against the container height and scales
 * fixed lengths by the element's zoom.
 */
export function getScrollPadding(value: string, height: number, zoom = 1) {
  if (value.endsWith("%")) {
    return (Number.parseFloat(value) / 100) * height;
  }
  return (Number.parseFloat(value) || 0) * zoom;
}

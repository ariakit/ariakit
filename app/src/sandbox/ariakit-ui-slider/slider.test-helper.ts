import type { Locator } from "vitest/browser";

// The drawn thumb is the last part in the track, which follows the input.
export function getThumb(slider: Locator) {
  const thumb = slider.element().nextElementSibling?.lastElementChild;
  if (!(thumb instanceof HTMLElement)) throw new Error("Missing slider thumb");
  return thumb;
}

export function getCenterX(element: Element) {
  const box = element.getBoundingClientRect();
  return box.x + box.width / 2;
}

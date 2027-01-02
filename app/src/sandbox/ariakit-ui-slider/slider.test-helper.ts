import type { Locator } from "vitest/browser";

// The drawn thumbs are the last parts of the slider. In a range, the first
// input moves the first one.
export function getThumb(slider: Locator) {
  const input = slider.element();
  const parts = [...(input.parentElement?.children ?? [])];
  const inputs: Element[] = parts.filter((part) => part.matches("input"));
  const thumb = parts.slice(-inputs.length)[inputs.indexOf(input)];
  if (!(thumb instanceof HTMLElement)) throw new Error("Missing slider thumb");
  return thumb;
}

// The track follows the inputs.
export function getTrack(slider: Locator) {
  const parts = slider.element().parentElement?.children ?? [];
  const track = [...parts].find((part) => !part.matches("input"));
  if (!(track instanceof HTMLElement)) throw new Error("Missing slider track");
  return track;
}

export function getMarks(slider: Locator) {
  const parts = slider.element().parentElement;
  return [...(parts?.querySelectorAll(".ui-slider-mark") ?? [])];
}

export function getCenterX(element: Element) {
  const box = element.getBoundingClientRect();
  return box.x + box.width / 2;
}

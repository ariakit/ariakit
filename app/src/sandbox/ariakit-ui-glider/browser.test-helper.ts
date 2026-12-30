import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// The travel times of the "Very slow (3s)" and "Slow (800ms)" options.
export const VERY_SLOW_TRAVEL = 3000;
export const SLOW_TRAVEL = 800;

export function setTravelTime(duration: number) {
  return page
    .getByRole("combobox", { name: /^Travel time/ })
    .selectOptions(String(duration));
}

// The glider updates in a microtask. Read after the frame callbacks have
// finished and the browser has painted the frame.
export function afterPaint() {
  return new Promise<number>((resolve) => {
    requestAnimationFrame((time) => setTimeout(() => resolve(time)));
  });
}

// The glider is presentation with aria-hidden, so it has no accessible name.
// These probes read its selected box from the DOM and compare it with the box
// of the item that the user selected.
export function getBoxOffset(item: Locator) {
  const element = item.element();
  const control = element.closest(".ui-control");
  const group = control?.closest(".ui-glider-group");
  const box = group?.querySelector('.ui-glider-box[data-selected="true"]');
  if (!control || !box) return Number.POSITIVE_INFINITY;
  const itemRect = control.getBoundingClientRect();
  const boxRect = box.getBoundingClientRect();
  return Math.max(
    Math.abs(itemRect.left - boxRect.left),
    Math.abs(itemRect.top - boxRect.top),
    Math.abs(itemRect.width - boxRect.width),
    Math.abs(itemRect.height - boxRect.height),
  );
}

/**
 * Returns the opacity of the track of the hover box in the group of an item, or
 * null without a hover box. The hover box fades in when the pointer enters the
 * group, and the glider copies the items only under a box that is fully shown.
 */
export function getHoverBoxOpacity(item: Locator) {
  const element = item.element();
  const group = element.closest(".ui-glider-group");
  const box = group?.querySelector(".ui-glider-box.ui-hovered");
  const track = box?.closest(".ui-glider-track");
  if (!track) return null;
  return getComputedStyle(track).opacity;
}

/**
 * Returns the control of an item, such as the label of a radio. The glider
 * masks it while the box travels to it, and copies it into the box.
 */
export function getControl(item: Locator) {
  const control = item.element().closest(".ui-control");
  if (!(control instanceof HTMLElement)) {
    throw new Error("Missing glider control");
  }
  return control;
}

/**
 * Items to select on a scaled page, in groups that place the box in different
 * ways: one in a row, one that scrolls, one that scrolls from right to left,
 * tabs, folder tabs, and a column.
 */
export function getItemsToScale() {
  return [
    page
      .getByRole("article", { name: "Glider" })
      .getByRole("radio", { name: "Grid" }),
    page
      .getByRole("article", { name: "Scrolling" })
      .getByRole("radio", { name: "Board" }),
    page
      .getByRole("article", { name: "Scrolling right to left" })
      .getByRole("radio", { name: "Board" }),
    page
      .getByRole("article", { name: "Tabs" })
      .getByRole("tab", { name: "Quarter" }),
    page
      .getByRole("article", { name: "Folder tabs" })
      .getByRole("tab", { name: "Month" }),
    page
      .getByRole("article", { name: "Vertical navigation" })
      .getByRole("link", { name: "Accessibility" }),
  ];
}

// The easing of the travel in the glider style recipe: cubic-bezier(0.3,0,0,1).
const TRAVEL_EASING = [0.3, 0, 0, 1] as const;

function getBezierPoint(first: number, second: number, time: number) {
  const rest = 1 - time;
  return (
    3 * first * rest * rest * time + 3 * second * rest * time ** 2 + time ** 3
  );
}

/**
 * Returns the part of the distance, from 0 to 1, that a travel of the glider
 * covers in `elapsed` milliseconds of a `duration` travel time. Tests compare
 * the box with it, because the time that a probe takes depends on the frames of
 * the machine.
 */
export function getTravelProgress(elapsed: number, duration: number) {
  const [x1, y1, x2, y2] = TRAVEL_EASING;
  const timeProgress = Math.min(Math.max(elapsed / duration, 0), 1);
  // Find the curve parameter of the time progress, then the travel at it.
  let low = 0;
  let high = 1;
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (getBezierPoint(x1, x2, middle) < timeProgress) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return getBezierPoint(y1, y2, (low + high) / 2);
}

/**
 * Returns the largest part of the distance, from 0 to 1, that a travel of the
 * glider covers in any `span` milliseconds of a `duration` travel time. A probe
 * can then bound how far the box moves between two reads when it can't know
 * when the travel started.
 */
export function getLargestTravel(span: number, duration: number) {
  let largest = 0;
  for (let elapsed = 0; elapsed <= duration; elapsed++) {
    const travel =
      getTravelProgress(elapsed + span, duration) -
      getTravelProgress(elapsed, duration);
    largest = Math.max(largest, travel);
  }
  return largest;
}

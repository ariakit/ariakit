import { expect } from "vitest";
import { userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { scrollBeforeHover } from "../browser.ts";

export function getBox(locator: Locator) {
  const element = locator.element();
  if (!element.getClientRects().length) {
    throw new Error("The element has no box");
  }
  return element.getBoundingClientRect();
}

/**
 * Returns the size of an element and its place in a container. Unlike the box
 * of `getBox`, it stays the same when a click scrolls the page, and `toEqual`
 * compares its values.
 */
export function getPlace(locator: Locator, container: Locator) {
  const { x, y, width, height } = getBox(locator);
  const origin = getBox(container);
  return { x: x - origin.x, y: y - origin.y, width, height };
}

export async function expectHovered(element: Locator) {
  await expect.poll(() => element.element().matches(":hover")).toBe(true);
}

export async function hoverOver(
  element: Locator,
  position?: { x: number; y: number },
) {
  await scrollBeforeHover(element.element());
  await element.hover({ position });
  await expectHovered(element);
}

export function inkAlpha(element: Locator) {
  const color = getComputedStyle(element.element()).color;
  // Modern colors separate alpha with a slash. Legacy rgba uses a comma.
  const modern = /\/\s*([\d.]+)\s*\)$/.exec(color)?.[1];
  const legacy = /^rgba\((?:[^,]+,){3}\s*([\d.]+)\s*\)$/.exec(color)?.[1];
  return Number(modern ?? legacy ?? 1);
}

export function getCapsOffset(text: Locator) {
  const node = text.element();
  const box = node.parentElement;
  if (!box) throw new Error("Missing parent box");
  // A probe as tall as the capitals sits on the text baseline.
  const probe = node.ownerDocument.createElement("span");
  probe.style.display = "inline-block";
  probe.style.height = "1cap";
  node.append(probe);
  const caps = probe.getBoundingClientRect();
  probe.remove();
  const rect = box.getBoundingClientRect();
  return rect.top + rect.height / 2 - (caps.top + caps.height / 2);
}

export function getBadgeHeight(label: Locator) {
  const badge = label.element().parentElement;
  if (!badge) throw new Error("Missing badge");
  return badge.getBoundingClientRect().height;
}

export async function expectFocusVisible(element: Locator) {
  await expect.element(element).toHaveFocus();
  await expect
    .poll(() => element.element().matches(":focus-visible"))
    .toBe(true);
}

export async function expectMedia(mediaQuery: string) {
  await expect.poll(() => matchMedia(mediaQuery).matches).toBe(true);
}

interface MoveToGapParams {
  first: Locator;
  second: Locator;
  position?: number;
}

export async function moveToGap({
  first,
  second,
  position = 0.5,
}: MoveToGapParams) {
  await scrollBeforeHover(second.element());
  const a = first.element().getBoundingClientRect();
  const b = second.element().getBoundingClientRect();
  const columnGap = Math.max(b.top - a.bottom, a.top - b.bottom);
  const rowGap = Math.max(b.left - a.right, a.left - b.right);
  const x = (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2;
  const y = (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2;
  const inColumn = columnGap > rowGap;
  const gap = inColumn ? columnGap : rowGap;
  // Round away from the first item so the pointer stays in the gap.
  expect(gap).toBeGreaterThanOrEqual(2);
  const offset = gap * position;
  const point = inColumn
    ? {
        x,
        y:
          a.y <= b.y
            ? Math.ceil(a.bottom + offset)
            : Math.floor(a.top - offset),
      }
    : {
        x:
          a.x <= b.x
            ? Math.ceil(a.right + offset)
            : Math.floor(a.left - offset),
        y,
      };
  await userEvent.pointer({ coords: point });
  return point;
}

// Tab back and forward to trigger the browser's keyboard focus ring.
export async function tabTo(element: Locator) {
  element.element().focus();
  await userEvent.tab({ shift: true });
  await userEvent.tab();
}

export async function tabInto(box: Locator) {
  box.getByRole("button", { name: "More info" }).element().focus();
  await userEvent.tab();
}

/**
 * Counts animations that end, not the ones that follow a scroll position, such
 * as those of the scroller style recipe, which run as long as their element.
 */
export function countTimedAnimations(animations: Animation[]) {
  return animations.filter(
    (animation) => animation.timeline instanceof DocumentTimeline,
  ).length;
}

export function countAnimations(overlay: Locator, withBackdrop = false) {
  const node = overlay.element();
  const count = countTimedAnimations(node.getAnimations({ subtree: true }));
  if (!withBackdrop) return count;
  const backdrop = node.previousElementSibling;
  if (!backdrop) return Number.NaN;
  return count + countTimedAnimations(backdrop.getAnimations());
}

interface GetCoveredWidthParams {
  viewport: Locator;
  item: Locator;
  buttons: Locator[];
}

/** Width of an item under a visible carousel button or its fade. */
export function getCoveredWidth({
  viewport,
  item,
  buttons,
}: GetCoveredWidthParams) {
  const node = viewport.element();
  const fade = Number.parseFloat(
    getComputedStyle(node).getPropertyValue("--carousel-fade-size"),
  );
  const viewportBox = node.getBoundingClientRect();
  const itemBox = item.element().getBoundingClientRect();
  const center = viewportBox.x + viewportBox.width / 2;
  let covered = 0;
  for (const button of buttons) {
    const element = button.query();
    if (!element?.checkVisibility({ visibilityProperty: true })) continue;
    const box = element.getBoundingClientRect();
    if (box.x + box.width / 2 < center) {
      covered += Math.max(0, box.right + fade - itemBox.left);
    } else {
      covered += Math.max(0, itemBox.right - (box.left - fade));
    }
  }
  // Firefox reports fractional positions.
  return Math.max(0, covered - 1);
}

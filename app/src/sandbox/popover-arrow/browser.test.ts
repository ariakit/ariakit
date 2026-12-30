import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  getArrowLeftInset,
  getPillRadius,
  ringColor,
} from "./browser.test-helper.ts";

function getHorizontalCenter(locator: Locator) {
  const box = getBox(locator);
  return box.x + box.width / 2;
}

function isAbove(locator: Locator, reference: Locator) {
  const box = getBox(locator);
  const referenceBox = getBox(reference);
  return box.y + box.height <= referenceBox.y;
}

/**
 * Returns the distance between the top edge of the popup and the top edge of
 * its arrow.
 */
function getArrowTopInset(popup: Locator) {
  const popupBox = getBox(popup);
  const arrowBox = getBox(popup.getByCss(".arrow"));
  return arrowBox.y - popupBox.y;
}

// See https://github.com/ariakit/ariakit/issues/6320
test("arrow keeps pointing at the anchor after the popover flips on scroll in RTL", async () => {
  const disclosure = page.getByRole("button", { name: "Accept invite" });
  await disclosure.click();

  const popover = page.getByRole("dialog", { name: "Team meeting" });
  await expect.element(popover).toBeVisible();
  const arrow = popover.getByCss(".arrow");

  // Sanity-check the initial `right` placement: the popover opens on the
  // physical right of the anchor with the arrow vertically pointing at it.
  const anchorBox = getBox(disclosure);
  const popoverBox = getBox(popover);
  expect(popoverBox.x).toBeGreaterThanOrEqual(anchorBox.x + anchorBox.width);
  const arrowBox = getBox(arrow);
  const arrowCenterY = arrowBox.y + arrowBox.height / 2;
  expect(arrowCenterY).toBeGreaterThanOrEqual(anchorBox.y);
  expect(arrowCenterY).toBeLessThanOrEqual(anchorBox.y + anchorBox.height);

  // Scroll the container so the anchor lands near its right edge, leaving no
  // room for the popover on the right. The `flip` middleware then moves the
  // popover above the anchor while it stays open. Scroll by the measured
  // distance so the test doesn't depend on RTL scrollLeft coordinates.
  {
    const element = disclosure.element();
    const scroller = element.closest(".scroller");
    if (!scroller) {
      throw new Error("Scroller not found");
    }
    const anchorRect = element.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const distance = scrollerRect.right - 40 - anchorRect.right;
    scroller.scrollBy({ left: -distance });
  }
  await expect.poll(() => isAbove(popover, disclosure)).toBe(true);

  // After the flip, the arrow's horizontal center must fall within the anchor's
  // span. Before the fix, the stale `right: 100%` from the initial placement
  // wins over `left` in RTL and pins the arrow to the popover's left edge,
  // outside the popover and away from the anchor.
  const flippedAnchorBox = getBox(disclosure);
  await expect
    .poll(() => getHorizontalCenter(arrow))
    .toBeGreaterThanOrEqual(flippedAnchorBox.x);
  await expect
    .poll(() => getHorizontalCenter(arrow))
    .toBeLessThanOrEqual(flippedAnchorBox.x + flippedAnchorBox.width);
});

// https://github.com/ariakit/ariakit/issues/6320
test("arrow keeps pointing at the anchor after a placement change in RTL", async () => {
  const disclosure = page.getByRole("button", { name: "Accept invite" });
  await disclosure.click();

  const popover = page.getByRole("dialog", { name: "Team meeting" });
  await expect.element(popover).toBeVisible();
  const arrow = popover.getByCss(".arrow");

  await expect.poll(() => arrow.element().style.right).toBe("100%");
  await page.getByRole("button", { name: "Show above" }).click();
  await expect.poll(() => arrow.element().style.top).toBe("100%");
  expect(arrow.element().style.right).toBe("");
  await expect.poll(() => isAbove(popover, disclosure)).toBe(true);

  const anchorBox = getBox(disclosure);
  await expect
    .poll(() => getHorizontalCenter(arrow))
    .toBeGreaterThanOrEqual(anchorBox.x);
  await expect
    .poll(() => getHorizontalCenter(arrow))
    .toBeLessThanOrEqual(anchorBox.x + anchorBox.width);
});

// See https://github.com/ariakit/ariakit/issues/8090
test("arrow stays clear of the rounded end of a pill tooltip near the viewport side", async () => {
  const anchor = page.getByRole("button", { name: "Star" });
  await anchor.hover();
  const tooltip = page.getByRole("tooltip", { name: "Add to favorites" });
  await expect.element(tooltip).toBeVisible();
  await expect.poll(() => isAbove(tooltip, anchor)).toBe(true);

  // The anchor is too close to the viewport side for the tooltip to center on
  // it, so the arrow moves toward the bottom-left corner. It must stop where
  // the curved end of the pill meets the straight bottom side.
  const radius = getPillRadius(tooltip);
  await expect.poll(() => getArrowLeftInset(tooltip)).toBeCloseTo(radius, 0);
});

// See https://github.com/ariakit/ariakit/issues/8090
test("arrow reaches a square corner next to it when the other corners are rounded", async () => {
  await setChecked(page.getByRole("radio", { name: "Bubble" }), true);
  const anchor = page.getByRole("button", { name: "Star" });
  await anchor.hover();
  const tooltip = page.getByRole("tooltip", { name: "Add to favorites" });
  await expect.element(tooltip).toBeVisible();
  // The bubble rounds every corner but the bottom-left one. The arrow renders
  // on the bottom side, so neither the rounded top corners nor the rounded
  // bottom-right corner keep it from the minimum 4px padding on the left.
  await expect.poll(() => getArrowLeftInset(tooltip)).toBeCloseTo(4, 0);
});

// See https://github.com/ariakit/ariakit/issues/8090
test("explicit arrowPadding takes precedence over the corner radius", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Zero arrow padding" }),
    true,
  );
  const anchor = page.getByRole("button", { name: "Star" });
  await anchor.hover();
  const tooltip = page.getByRole("tooltip", { name: "Add to favorites" });
  await expect.element(tooltip).toBeVisible();
  // With an explicit zero padding, the arrow can move up to the corner of the
  // pill, even under its curved end.
  await expect.poll(() => getArrowLeftInset(tooltip)).toBeCloseTo(0, 0);
});

// See https://github.com/ariakit/ariakit/issues/8090
test("arrow keeps off the vertical extent of the corners on a vertical side", async () => {
  await page.getByRole("button", { name: "Filters" }).click();
  const popover = page.getByRole("dialog", { name: "Filters" });
  await expect.element(popover).toBeVisible();
  // The popover on the right of the anchor slides down to stay inside the
  // viewport, so the arrow moves toward the top-left corner. That corner's
  // elliptical radius is 20px tall, so the arrow stops 20px from the top edge.
  await expect.poll(() => getArrowTopInset(popover)).toBeCloseTo(20, 0);
});

// See https://github.com/ariakit/ariakit/issues/8090
test("arrow keeps off the horizontal extent of the corners on a horizontal side", async () => {
  await setChecked(page.getByRole("radio", { name: "Below" }), true);
  await page.getByRole("button", { name: "Filters" }).click();
  const popover = page.getByRole("dialog", { name: "Filters" });
  await expect.element(popover).toBeVisible();
  // The popover below the anchor slides right to stay inside the viewport, so
  // the arrow moves toward the top-left corner. That corner's elliptical radius
  // is 8px wide, so the arrow stops 8px from the left edge.
  await expect.poll(() => getArrowLeftInset(popover)).toBeCloseTo(8, 0);
});

const cases = [
  // A 1px ring is detected by the current width regex, but the arrow stroke
  // must also match the ring color instead of the inherited text color.
  { label: "Thin ring", strokeWidth: "2px" },
  // Spread widths whose px text contains a 0 digit (10px) are rejected by
  // the current regex, leaving the arrow with no stroke at all.
  { label: "Thick ring", strokeWidth: "20px" },
  // Fractional widths (0.5px) are rejected too, and must round up like the
  // border-width path does (Math.ceil), so 0.5px draws a 1px ring.
  { label: "Fractional ring", strokeWidth: "2px" },
  // Tailwind v3 multi-shadow rings: zero-spread placeholders are skipped and
  // the ring segment provides both the width and the color.
  { label: "Tailwind ring", strokeWidth: "6px" },
  // Inset rings hug the popover edge like a border, and the inset keyword
  // must not leak into the inferred ring color.
  { label: "Inset ring", strokeWidth: "4px" },
  // A ring with an omitted color defaults to currentColor, so the stroke
  // must resolve to the popover's text color, not its border color.
  {
    label: "Current color ring",
    strokeWidth: "4px",
    stroke: "rgb(220, 38, 38)",
  },
];

// See https://github.com/ariakit/ariakit/issues/6321
test("arrow stroke matches the ring box-shadow", async () => {
  for (const { label, strokeWidth, stroke } of cases) {
    await page.getByRole("button", { name: label }).click();
    const dialog = page.getByRole("dialog", { name: label });
    await expect.element(dialog).toBeVisible();
    // The arrow SVG paths inherit the stroke and stroke-width set on the arrow
    // element, so the computed values on the arrow are what the user sees drawn
    // around the arrow notch.
    const arrow = dialog.getByCss(".arrow");
    await expect
      .poll(() => getComputedStyle(arrow.element()).getPropertyValue("stroke"))
      .toBe(stroke ?? ringColor);
    await expect
      .poll(() =>
        getComputedStyle(arrow.element()).getPropertyValue("stroke-width"),
      )
      .toBe(strokeWidth);
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog).not.toBeInTheDocument();
  }
});

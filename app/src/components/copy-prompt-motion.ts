/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

const COPY_ICON =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';

const DURATION = 560;

// The icon goes first, and three smaller dots follow it.
const TRAIL_DELAY = 45;
const TRAIL_SIZES = [28, 11, 8, 5];

export interface PlayCopyPromptMotionParams {
  /** The button in the bar of the card. */
  from: HTMLElement;
  /** The button in the panel, which can still slide to its place. */
  to: HTMLElement;
  signal: AbortSignal;
}

/**
 * Shows where the copied prompt goes: the icon flies from the button in the bar
 * of a card to the one in its panel. Resolves as it arrives.
 */
export async function playCopyPromptMotion({
  from,
  to,
  signal,
}: PlayCopyPromptMotionParams) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = from.closest<HTMLElement>("[data-preview-card]");
  const slide = to.closest<HTMLElement>("[data-panel-slide]");
  if (!card || !slide?.parentElement) return;
  const cardBox = card.getBoundingClientRect();
  const start = from.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  // How far the panel still has to slide.
  const rest =
    slide.getBoundingClientRect().top -
    slide.parentElement.getBoundingClientRect().top;
  // The places of the icons in both buttons, which can have different sizes. An
  // icon is as far from the start of its button as from its top.
  const a = {
    x: start.x - cardBox.x + start.height / 2,
    y: start.y - cardBox.y + start.height / 2,
  };
  const b = {
    x: end.x - cardBox.x + end.height / 2,
    y: end.y - cardBox.y - rest + end.height / 2,
  };
  const top = Math.min(a.y, b.y) - 6;
  const path = `path("M ${a.x} ${a.y} Q ${(a.x + b.x) / 2 - 20} ${top} ${b.x} ${b.y}")`;

  const layer = card.ownerDocument.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:absolute;inset:0;z-index:3;pointer-events:none;overflow:clip;";
  const flights = TRAIL_SIZES.map((size, index) => {
    const dot = card.ownerDocument.createElement("div");
    const opacity = index ? 0.5 - index * 0.1 : 1;
    dot.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;border-radius:99px;display:grid;place-items:center;color:white;background:var(--color-brand);offset-path:${path};offset-rotate:0deg;opacity:${opacity};z-index:${-index};`;
    if (!index) {
      dot.innerHTML = COPY_ICON;
      dot.style.boxShadow = "0 6px 16px rgb(0 0 0 / 0.35)";
    }
    layer.appendChild(dot);
    const timing = {
      duration: DURATION,
      delay: index * TRAIL_DELAY,
      fill: "both",
    } as const;
    // The scale property would scale the path too.
    dot.animate(
      { transform: ["scale(0.4)", "scale(1)", "scale(1)", "scale(0.7)"] },
      timing,
    );
    return dot.animate(
      { offsetDistance: ["0%", "100%"] },
      { ...timing, easing: "cubic-bezier(0.5, 0, 0.35, 1)" },
    );
  });
  card.appendChild(layer);
  signal.addEventListener("abort", () => layer.remove());
  // The dots are close behind the icon, so all of them go as it arrives.
  await flights[0]?.finished.catch(() => {});
  layer.remove();
  if (signal.aborted) return;
  to.animate(
    { scale: ["1", "1.07", "1"] },
    { duration: 260, easing: "ease-out" },
  );
}

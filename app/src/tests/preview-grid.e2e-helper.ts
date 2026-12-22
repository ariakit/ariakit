import type { Page } from "@playwright/test";
import { PREVIEW_FRAME_MARGIN } from "#app/lib/preview-frames.ts";

// Counts the islands and preview frames near the viewport that still load.
// Preview cards hydrate and load their frames within PREVIEW_FRAME_MARGIN of
// the viewport, which restyles the page.
export function countLoadingNearViewport(page: Page) {
  return page.evaluate((margin) => {
    const islands = document.querySelectorAll("astro-island[ssr]");
    const frames = document.querySelectorAll(
      '[data-preview-card] [aria-busy="true"]',
    );
    const elements = [
      ...Array.from(islands, (island) => island.firstElementChild ?? island),
      ...Array.from(frames),
    ];
    return elements.filter((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.bottom < -margin) return false;
      return rect.top < window.innerHeight + margin;
    }).length;
  }, Number.parseFloat(PREVIEW_FRAME_MARGIN));
}

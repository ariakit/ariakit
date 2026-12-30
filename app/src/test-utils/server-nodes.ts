import { test } from "./fixtures.ts";

/**
 * Mark actual server nodes before hydration so replacement can't pass as reuse.
 */
export function markServerNodes(selector: string) {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((selector) => {
      const observer = new MutationObserver(() => {
        if (document.querySelector("html[data-preview-hydrated]")) {
          observer.disconnect();
          return;
        }
        for (const node of document.querySelectorAll(
          `astro-island[ssr] ${selector}`,
        )) {
          Object.assign(node, { serverRendered: true });
        }
      });
      observer.observe(document, { childList: true, subtree: true });
    }, selector);
  });
}

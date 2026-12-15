import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

function getBackgroundColor(layer: Locator) {
  return layer.evaluate((element) => getComputedStyle(element).backgroundColor);
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("moves a bare layer below a contrast change out of the forbidden range", async ({
    q,
  }) => {
    const parentColor = await getBackgroundColor(q.region("Mid gray layer"));
    const sameContrastColor = await getBackgroundColor(
      q.region("Bare layer at the same contrast"),
    );
    const belowChangeColor = await getBackgroundColor(
      q.region("Bare layer below a contrast change"),
    );
    const ownContrastColor = await getBackgroundColor(
      q.region("Bare layer with its own contrast"),
    );

    expect(sameContrastColor).toBe(parentColor);
    expect(belowChangeColor).not.toBe(parentColor);
    expect(ownContrastColor).toBe(belowChangeColor);
  });
});

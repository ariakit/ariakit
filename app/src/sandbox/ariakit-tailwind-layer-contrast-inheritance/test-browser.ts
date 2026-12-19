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

  // https://github.com/ariakit/ariakit/pull/8847#discussion_r4923213742
  test("computes a bare layer below a layer with chroma bounds", async ({
    q,
  }) => {
    const minChromaColor = await getBackgroundColor(
      q.region("Layer with a minimum chroma"),
    );
    const belowMinChromaColor = await getBackgroundColor(
      q.region("Bare layer below a minimum chroma"),
    );
    const maxChromaColor = await getBackgroundColor(
      q.region("Layer with a maximum chroma"),
    );
    const belowMaxChromaColor = await getBackgroundColor(
      q.region("Bare layer below a maximum chroma"),
    );

    expect(belowMinChromaColor).not.toBe(minChromaColor);
    expect(belowMaxChromaColor).not.toBe(maxChromaColor);
  });

  test("keeps the push and bounds when an offset returns to zero", async ({
    q,
  }) => {
    const layer = q.text("Bounded push with offset");
    const color = await getBackgroundColor(q.text("Bounded push"));
    expect(await getBackgroundColor(layer)).toBe(color);
    await layer.evaluate((element) =>
      element.style.setProperty("--offset", "0.2"),
    );
    // A push of 10 plus an offset of 20 reaches the same lightness as a push of 30.
    // Both are below the upper bound.
    const pushed = await getBackgroundColor(q.text("Larger push"));
    expect(pushed).not.toBe(color);
    expect(await getBackgroundColor(layer)).toBe(pushed);
    await layer.evaluate((element) =>
      element.style.setProperty("--offset", "0"),
    );
    expect(await getBackgroundColor(layer)).toBe(color);
  });

  test("keeps the state channel when an offset is unset", async ({ q }) => {
    const layer = q.text("Darker state with optional offset");
    const color = await getBackgroundColor(q.text("Darker state"));
    expect(color).toBe("oklch(0.75 0 0)");
    expect(await getBackgroundColor(layer)).toBe(color);
    await layer.evaluate((element) =>
      element.style.setProperty("--offset", "0.1"),
    );
    expect(await getBackgroundColor(layer)).not.toBe(color);
    await layer.evaluate((element) => element.style.removeProperty("--offset"));
    expect(await getBackgroundColor(layer)).toBe(color);
  });
});

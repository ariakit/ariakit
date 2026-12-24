import { expect, onTestFinished, test } from "vitest";
import { commands, page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getContrastRatio, paint } from "#app/test-utils/browser/contrast.ts";

function getTextColors(texts: Locator) {
  return texts.elements().map((element) => {
    const surface = element.closest("section");
    if (!surface) throw new Error("Missing surface");
    const { backgroundColor } = getComputedStyle(surface);
    return {
      label: `${element.textContent} on ${surface.ariaLabel}`,
      color: paint(backgroundColor, getComputedStyle(element).color),
      background: paint(backgroundColor),
    };
  });
}

async function lowerStyles() {
  for (const style of document.querySelectorAll("style")) {
    const css = style.textContent;
    // The tests share the styles of the page.
    onTestFinished(() => {
      style.textContent = css;
    });
    style.textContent = await commands.lowerCss(css);
  }
  // Without this rule, the colors stay the same because nothing was lowered.
  expect(document.head.textContent).toContain("@supports (color: lab(");
}

async function expectSameColorsWhenLowered(texts: Locator) {
  const originalColors = getTextColors(texts);
  // The colors also stay the same if the conditions never match, but then some
  // of them aren't readable.
  for (const { label, color, background } of originalColors) {
    const contrast = getContrastRatio(color, background);
    expect(contrast, label).toBeGreaterThanOrEqual(4.5);
  }
  await lowerStyles();
  for (const [i, { label, color }] of getTextColors(texts).entries()) {
    for (const [channel, value] of color.entries()) {
      const original = originalColors[i]?.color[channel] ?? NaN;
      // The lowered theme colors have fewer digits.
      expect(value, label).toBeCloseTo(original, 2);
    }
  }
}

// The build of Next.js lowers colors for Firefox 111, which has no lch() and
// oklch(). It also lowered the colors in the conditions of the text utilities,
// so ak-text was white on every surface.
test("text keeps its color in CSS lowered for older browsers", async () => {
  const texts = page.getByText(/^(Back to top|Active|Updated today)$/);
  expect(texts.elements()).toHaveLength(99);
  await expectSameColorsWhenLowered(texts);
});

// The canvas becomes lab(), and the badge needs its hue. Chromium 158 and 159
// drop the hue, so this test fails there.
// https://issues.chromium.org/issues/581485540
test("a badge keeps its text color on a lowered dark canvas", async () => {
  await expect.element(page.getByText("Paid")).toBeVisible();
  await expectSameColorsWhenLowered(page.getByText("Paid"));
});

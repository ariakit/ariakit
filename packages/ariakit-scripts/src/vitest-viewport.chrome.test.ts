import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";

function getPageSize() {
  return { width: window.parent.innerWidth, height: window.parent.innerHeight };
}

// Chromium can stop for good when the page around the test iframe changes size.
// https://github.com/microsoft/playwright/issues/44939
test("page.viewport() resizes the test iframe and not the page around it", async () => {
  const initial = { width: window.innerWidth, height: window.innerHeight };
  onTestFinished(() => page.viewport(initial.width, initial.height));
  const pageSize = getPageSize();
  for (const [width, height] of [
    [900, 500],
    [320, 1200],
    [2000, 800],
  ] as const) {
    await page.viewport(width, height);
    expect([window.innerWidth, window.innerHeight]).toEqual([width, height]);
    expect(getPageSize()).toEqual(pageSize);
  }
});

test("page.viewport() rejects a size that does not fit the page", async () => {
  const { width, height } = getPageSize();
  await expect(page.viewport(width + 1, height)).rejects.toThrow(
    "is larger than the Chromium page",
  );
});

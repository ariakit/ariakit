import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getSize(element: Locator) {
  const box = getBox(element);

  return [box.width, box.height];
}

function getLineHeight(element: Locator) {
  return Number.parseFloat(getComputedStyle(element.element()).lineHeight);
}

test("sizes each avatar from the text around it", async () => {
  const twoLines = getLineHeight(page.getByText("Tom Becker")) * 2;
  await expect
    .poll(() => getSize(page.getByText("TB")))
    .toEqual([expect.closeTo(twoLines, 0), expect.closeTo(twoLines, 0)]);
  // An avatar of one line does not make the line of the sentence taller.
  const sentence = page.getByText(/^Assigned to/);
  const oneLine = getLineHeight(sentence);
  await expect
    .poll(() => getSize(page.getByText("RD")))
    .toEqual([expect.closeTo(oneLine, 0), expect.closeTo(oneLine, 0)]);
  await expect.poll(() => getSize(sentence)[1]).toBeCloseTo(oneLine, 0);
  const [headerSize] = getSize(page.getByText("HK"));
  expect(headerSize).toBeGreaterThan(twoLines);
});

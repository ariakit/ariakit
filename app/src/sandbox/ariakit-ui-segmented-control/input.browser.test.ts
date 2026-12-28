import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import {
  expectHovered,
  moveToGap,
} from "#app/test-utils/browser/ariakit-ui.ts";

function getLabel(radio: Locator) {
  const label = radio.element().closest("label");
  if (!label) throw new Error("Missing segment label");
  return page.elementLocator(label);
}

// The input fills the segment in every engine, so a tooltip and keyboard
// scrolling follow the whole segment. WebKit doesn't stretch an input with
// inset alone.
test("shows a tooltip when the pointer is on an icon-only segment", async () => {
  const segment = page
    .getByRole("radiogroup", { name: "Icon only" })
    .getByRole("radio", { name: "Grid" });
  segment.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await getLabel(segment).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Grid" }))
    .toBeVisible();
});

test("shows the tooltip of the icon-only segment that takes keyboard focus", async () => {
  const segments = page.getByRole("radiogroup", { name: "Icon only" });
  segments.getByRole("radio", { name: "List" }).element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(segments.getByRole("radio", { name: "Grid" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("tooltip", { name: "Grid" }))
    .toBeVisible();
});

test("scrolls a narrow group to the whole focused segment", async () => {
  const segments = page.getByRole("radiogroup", { name: "Narrow" });
  segments.getByRole("radio", { name: "List" }).element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  const board = segments.getByRole("radio", { name: "Board" });
  await expect.element(board).toBeChecked();
  await expect
    .poll(() => {
      const label = board.element().closest("label");
      const parent = label?.parentElement;
      if (!label || !parent) return Number.POSITIVE_INFINITY;
      const labelEnd = label.getBoundingClientRect().right;
      return labelEnd - parent.getBoundingClientRect().right;
    })
    .toBeLessThanOrEqual(0);
});

for (const example of ["Default", "Separators"]) {
  test(`gives the gap between two segments to the next segment in the ${example.toLowerCase()} example`, async () => {
    const segments = page.getByRole("radiogroup", { name: example });
    const board = segments.getByRole("radio", { name: "Board" });
    const point = await moveToGap({
      first: getLabel(segments.getByRole("radio", { name: "Grid" })),
      second: getLabel(board),
    });
    await expectHovered(getLabel(board));
    await userEvent.pointer({
      coords: point,
      keys: "[MouseLeft]",
    });
    await expect.element(board).toBeChecked();
  });
}

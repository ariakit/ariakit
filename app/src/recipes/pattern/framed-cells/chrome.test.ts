import { expect, test } from "vitest";
import { page } from "vitest/browser";

// The visual tests of the previews capture how the bounding boxes look. This
// test covers what a screenshot can't show: they're decoration, hidden from
// assistive technologies, and they let the pointer reach the content.
test("keeps the bounding boxes of the cells out of the way", async () => {
  const section = page.getByRole("region", { name: "Install the components" });
  await expect.element(section).toBeVisible();
  // The bounding boxes have no role, so they're read from the elements that the
  // cells render around their content.
  const boxes = Array.from(
    section.element().querySelectorAll(".ui-pattern-cell > .ui-bounding-box"),
  );
  expect(boxes).toHaveLength(3);
  for (const box of boxes) {
    expect(box.getAttribute("aria-hidden")).toBe("true");
    expect(getComputedStyle(box).pointerEvents).toBe("none");
  }
});

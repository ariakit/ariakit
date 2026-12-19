import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Where the text of a padded box starts: its left edge plus its side padding.
function textStart(box: Locator) {
  const element = box.element();
  const { left } = element.getBoundingClientRect();
  return left + Number.parseFloat(getComputedStyle(element).paddingLeft);
}

// The optical side padding depends on the font metrics of each engine, so the
// alignment is checked in every desktop project.
test("starts its text where a button label starts", () => {
  const box = page.getByRole("article", { name: "Section label" });
  const labelStart = textStart(box.getByText("Workspace"));
  const buttonLabel = box.getByText("Inbox").element().getBoundingClientRect();
  expect(buttonLabel).not.toBeNull();
  expect(Math.abs(labelStart - (buttonLabel?.x ?? 0))).toBeLessThan(0.5);

  // A plain frame with the same padding starts its text at the frame padding
  // alone, which is closer to the edge by the optical extra.
  const frameStart = textStart(box.getByText("Archive"));
  expect(labelStart - frameStart).toBeGreaterThan(1);
});

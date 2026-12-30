import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Firefox can resolve the em of a registered length with the font size of the
// parent, which is larger here than the one of the table of contents.
// https://github.com/ariakit/ariakit/issues/8637
test("indents a tree by its own font size", () => {
  const nav = page.getByRole("navigation", { name: "Tree", exact: true });
  const element = nav.element();
  const getFontSize = (target: Element | null) => {
    if (!target) throw new Error("Missing element");
    return Number.parseFloat(getComputedStyle(target).fontSize);
  };
  const fontSize = getFontSize(element);
  expect(getFontSize(element.parentElement)).toBeGreaterThan(fontSize);
  const list = nav.getByRole("list").nth(1).element();
  const indent = Number.parseFloat(getComputedStyle(list).paddingInlineStart);
  // Five steps of a quarter em.
  expect(indent).toBeCloseTo(fontSize * 1.25, 1);
});

import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the new window icon with the last word inside the column", () => {
  // Text after the link can hide an overflow, so one link has none.
  const links = [
    page
      .getByRole("article", { name: "Opens in a new window" })
      .getByRole("link")
      .filter({ hasText: /^Read the release notes on the Ariakit website$/ }),
    page
      .getByRole("article", {
        name: "Opens in a new window with no text after it",
      })
      .getByRole("link")
      .filter({ hasText: /^Read the full changelog on the Ariakit website$/ }),
  ];
  for (const link of links) {
    // No state tracks where a line breaks, and only a sweep of widths reaches
    // the ones that fit the last word but not the icon. A wrapped icon would
    // add a line to the link that its text does not have. An icon that stays on
    // the line without room for it would pass the column edge. The sweep starts
    // above the longest word, so any overflow comes from the icon.
    const element = link.element();
    const orphanWidths: number[] = [];
    const overflowWidths: number[] = [];
    const parent = element.parentElement;
    const text = element.firstChild;
    if (!parent) {
      throw new Error("The link has no parent.");
    }
    if (!text) {
      throw new Error("The link has no text.");
    }
    const range = element.ownerDocument.createRange();
    range.selectNodeContents(text);
    const countLines = (rects: DOMRectList) =>
      new Set(Array.from(rects, (rect) => Math.round(rect.bottom))).size;
    const columnLeft = parent.getBoundingClientRect().left;
    for (let width = 80; width <= 320; width += 1) {
      parent.style.width = `${width}px`;
      parent.style.maxWidth = `${width}px`;
      const rects = element.getClientRects();
      if (countLines(rects) > countLines(range.getClientRects())) {
        orphanWidths.push(width);
      }
      const right = Math.max(...Array.from(rects, (rect) => rect.right));
      if (right > columnLeft + width + 0.5) {
        overflowWidths.push(width);
      }
    }
    expect(orphanWidths).toEqual([]);
    expect(overflowWidths).toEqual([]);
  }
});

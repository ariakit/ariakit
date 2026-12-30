import { expect, test } from "vitest";
import { page } from "vitest/browser";

const roundCards = [
  "Card",
  "Card with a margin",
  "Card with a negative margin",
] as const;

test("keeps the declared radius of a top-level frame with a margin", async () => {
  // The 0.75rem declared radius. With the margin as a distance, it would be 6px
  // with the margin and 20px with the negative margin.
  for (const name of roundCards) {
    await expect
      .element(page.getByRole("region", { name }))
      .toHaveStyle("border-top-left-radius: 12px");
  }
});

test("keeps a top-level frame without a radius square with a negative margin", async () => {
  // With the negative margin as a distance, it would be 8px.
  await expect
    .element(
      page.getByRole("region", { name: "Square card with a negative margin" }),
    )
    .toHaveStyle("border-top-left-radius: 0px");
});

test("keeps the radius of a frame inside a top-level frame with a margin", async () => {
  // The 0.375rem declared radius, which is half the card radius. In the square
  // card, the item is 0.5em from the edge, where it also takes its declared
  // radius.
  for (const name of [...roundCards, "Square card with a negative margin"]) {
    const item = page.getByRole("region", { name }).getByText(name);
    await expect.element(item).toHaveStyle("border-top-left-radius: 6px");
  }
});

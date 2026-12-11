import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const roundCards = [
  "Card",
  "Card with a margin",
  "Card with a negative margin",
] as const;

withFramework(import.meta.dirname, async ({ test, query }) => {
  test("keeps the declared radius of a top-level frame with a margin", async ({
    q,
  }) => {
    // The 0.75rem declared radius. With the margin as a distance, it would be
    // 6px with the margin and 20px with the negative margin.
    for (const name of roundCards) {
      await expect(q.region(name)).toHaveCSS("border-top-left-radius", "12px");
    }
  });

  test("keeps a top-level frame without a radius square with a negative margin", async ({
    q,
  }) => {
    // With the negative margin as a distance, it would be 8px.
    await expect(q.region("Square card with a negative margin")).toHaveCSS(
      "border-top-left-radius",
      "0px",
    );
  });

  test("keeps the radius of a frame inside a top-level frame with a margin", async ({
    q,
  }) => {
    // The 0.375rem declared radius, which is half the card radius. In the
    // square card, the item is 0.5em from the edge, where it also takes its
    // declared radius.
    for (const name of [...roundCards, "Square card with a negative margin"]) {
      const item = query(q.region(name)).text(name);
      await expect(item).toHaveCSS("border-top-left-radius", "6px");
    }
  });
});

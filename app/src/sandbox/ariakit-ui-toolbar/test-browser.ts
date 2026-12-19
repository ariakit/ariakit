import type { Locator } from "@playwright/test";
import {
  capturePage,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

interface Box {
  start: number;
  end: number;
}

// The edges of an element along the toolbar, so that the distances between
// icons and lines read the same in both orientations.
async function getEdges(element: Locator, vertical: boolean): Promise<Box> {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element has no box");
  if (vertical) return { start: box.y, end: box.y + box.height };
  return { start: box.x, end: box.x + box.width };
}

const sizes = [
  { size: "sm", space: 24 },
  { size: "md", space: 28 },
  { size: "lg", space: 33 },
];

withCaptures(import.meta.dirname, async ({ test, query }) => {
  for (const { size, space } of sizes) {
    test(`puts a separator as far from each icon as two icons in a group at ${size}`, async ({
      q,
    }) => {
      const toolbar = q.toolbar(`Formatting ${size}`);
      const icon = (name: string) =>
        getEdges(query(toolbar).button(name).locator("svg"), false);
      const separator = await getEdges(
        query(toolbar).separator().nth(1),
        false,
      );
      const bold = await icon("Bold");
      const italic = await icon("Italic");
      const underline = await icon("Underline");
      const alignLeft = await getEdges(
        query(toolbar).radio("Align left").locator("svg"),
        false,
      );
      test.expect(italic.start - bold.end).toBeCloseTo(space, 0);
      test.expect(separator.start - underline.end).toBeCloseTo(space, 0);
      test.expect(alignLeft.start - separator.end).toBeCloseTo(space, 0);
    });

    test(`draws a horizontal line with the same space in a vertical toolbar at ${size}`, async ({
      q,
    }) => {
      const toolbar = q.toolbar(`Canvas ${size}`);
      const separator = query(toolbar).separator();
      await test
        .expect(separator)
        .toHaveAttribute("aria-orientation", "horizontal");
      const line = await separator.boundingBox();
      test.expect(line?.height).toBe(1);
      test.expect(line?.width).toBeGreaterThan(1);
      const icon = (element: Locator) => getEdges(element.locator("svg"), true);
      const move = await icon(query(toolbar).radio("Move"));
      const hand = await icon(query(toolbar).radio("Hand"));
      const zoomIn = await icon(query(toolbar).button("Zoom in"));
      const edges = await getEdges(separator, true);
      test.expect(hand.start - move.end).toBeCloseTo(space, 0);
      test.expect(edges.start - hand.end).toBeCloseTo(space, 0);
      test.expect(zoomIn.start - edges.end).toBeCloseTo(space, 0);
    });
  }

  test("moves through a vertical toolbar with the Up and Down keys", async ({
    page,
    q,
  }) => {
    const toolbar = q.toolbar("Canvas md");
    await query(toolbar).radio("Move").focus();
    await page.keyboard.press("ArrowDown");
    await test.expect(query(toolbar).radio("Hand")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await test.expect(query(toolbar).button("Zoom in")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await test.expect(query(toolbar).radio("Hand")).toBeFocused();
    await test
      .expect(query(toolbar).radio("Hand"))
      .toHaveAttribute("aria-checked", "false");
  });

  test("stacks the items when a provider sets the vertical orientation", async ({
    page,
    q,
  }) => {
    const toolbar = q.toolbar("Canvas from a provider");
    const hand = query(toolbar).radio("Hand");
    const zoomIn = query(toolbar).button("Zoom in");
    // Zoom in is outside the radio group, so only the toolbar layout puts it
    // under Hand.
    const handEdges = await getEdges(hand, true);
    const zoomInEdges = await getEdges(zoomIn, true);
    test.expect(zoomInEdges.start).toBeGreaterThan(handEdges.end);
    const separator = await query(toolbar).separator().boundingBox();
    test.expect(separator?.height).toBe(1);
    await hand.focus();
    await page.keyboard.press("ArrowDown");
    await test.expect(zoomIn).toBeFocused();
  });

  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({
        page,
        visual,
        colorScheme,
        item: "ariakit-ui-toolbar/page",
      }),
    );
  });
});

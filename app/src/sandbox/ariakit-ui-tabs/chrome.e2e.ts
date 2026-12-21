import type { Page } from "@playwright/test";
import { PNG } from "pngjs";
import { examples, withFramework } from "#app/test-utils/preview.ts";

interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Reads the red channel of each pixel in a page region, row by row. The Chrome
// project renders one device pixel per CSS pixel, and the tabs are gray, so red
// follows lightness.
async function getRedRows(page: Page, clip: Clip) {
  const buffer = await page.screenshot({ clip });
  const { data } = PNG.sync.read(buffer);
  return Array.from({ length: clip.height }, (_, row) =>
    Array.from(
      { length: clip.width },
      (_, column) => data[(row * clip.width + column) * 4] ?? 0,
    ),
  );
}

withFramework(import.meta.dirname, async ({ test }) => {
  test(
    "leaves no line above a selected folder on a hidden root edge",
    examples("Adaptive root edge"),
    async ({ page }) => {
      // Light surfaces draw the root edge as a ring. Without padding, the top
      // border of the selected folder lies on that ring, outside the root.
      await page.emulateMedia({ colorScheme: "light" });
      const tab = page
        .getByRole("article", { name: "Adaptive root edge", exact: true })
        .getByRole("tab", { name: "Code", exact: true });
      await test.expect(tab).toHaveAttribute("aria-selected", "true");
      await tab.scrollIntoViewIfNeeded();
      const box = await tab.boundingBox();
      if (!box) {
        throw new Error("Missing tab box");
      }
      // Read a column of pixels across the top edge, from the page above the
      // root to the folder fill.
      const rows = await getRedRows(page, {
        x: Math.floor(box.x + box.width / 2),
        y: Math.floor(box.y) - 3,
        width: 1,
        height: 7,
      });
      const reds = rows.flat();
      const pageRed = reds[0] ?? 0;
      const fillRed = reds[6] ?? 0;
      // Each pixel is the page, the folder fill, or a blend of the two. The
      // strip color is darker than both.
      for (const red of reds) {
        test.expect(red).toBeGreaterThanOrEqual(Math.min(pageRed, fillRed) - 1);
      }
    },
  );

  test(
    "keeps one edge color where a folder curve meets the straight edges on a hidden root edge",
    examples("Adaptive root edge with padding"),
    async ({ page }) => {
      // A root edge hidden by its weight shows with more contrast. The bottom
      // curve of the selected folder overlaps its side border and the panel's
      // top border.
      await page.emulateMedia({ colorScheme: "light", contrast: "more" });
      const tab = page
        .getByRole("article", {
          name: "Adaptive root edge with padding",
          exact: true,
        })
        .getByRole("tab", { name: "Code", exact: true });
      await test.expect(tab).toHaveAttribute("aria-selected", "true");
      await tab.scrollIntoViewIfNeeded();
      const box = await tab.boundingBox();
      if (!box) {
        throw new Error("Missing tab box");
      }
      // Read rows across the start side, from the middle of the folder down
      // past the seam, and keep the edge, which is the darkest pixel of each
      // row.
      const top = Math.floor(box.y + box.height / 2);
      const rows = await getRedRows(page, {
        x: Math.floor(box.x) - 3,
        y: top,
        width: 7,
        height: Math.ceil(box.y + box.height) - top + 2,
      });
      const edges = rows.map((row) => Math.min(...row));
      const side = edges[0] ?? 0;
      // The edge shows with more contrast, so the rows below measure it.
      test.expect(side).toBeLessThan(Math.max(...(rows[0] ?? [])) - 20);
      // A translucent edge that paints twice is darker than the straight side.
      for (const edge of edges) {
        test.expect(edge).toBeGreaterThanOrEqual(side - 3);
      }
    },
  );
});

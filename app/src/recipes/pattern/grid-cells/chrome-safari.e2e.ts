import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { PNG } from "pngjs";
import { withFramework } from "#app/test-utils/preview.ts";

// A cell rounds its size to whole modules with calc-size(). Chrome has it, and
// so does the WebKit build of the Safari project, though Safari releases don't
// have it yet. Without it, as in Firefox, cells hug their content, so these
// tests run only in Chrome and Safari.

// The lines are too faint for the threshold of a visual diff, and a cell can
// leave the modules while its text stays in place, so screenshots can't show
// these defects. The tests read the boxes and the pixels of the lines instead.

interface Geometry {
  module: number;
  gutter: number;
  left: number;
  top: number;
  width: number;
  height: number;
  gridLeft: number;
  gridTop: number;
}

function getGeometry(section: Locator) {
  return section.evaluate((node): Geometry => {
    const grid = node.querySelector(".ui-pattern-cells");
    if (!grid) throw new Error("The section has no grid of cells");
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    const start = grid.getBoundingClientRect();
    return {
      module: Number.parseFloat(style.getPropertyValue("--pattern-size")),
      gutter: Number.parseFloat(style.getPropertyValue("--pattern-gutter")),
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      gridLeft: start.left,
      gridTop: start.top,
    };
  });
}

// The boxes of the cells, in modules from the start of the grid. A cell starts
// on a module and ends one gutter before the next one.
async function expectWholeModules(section: Locator) {
  const cells = await section.evaluate((node) => {
    const grid = node.querySelector(".ui-pattern-cells");
    if (!grid) throw new Error("The section has no grid of cells");
    const style = getComputedStyle(node);
    const module = Number.parseFloat(style.getPropertyValue("--pattern-size"));
    const gutter = Number.parseFloat(
      style.getPropertyValue("--pattern-gutter"),
    );
    const start = grid.getBoundingClientRect();
    return Array.from(node.querySelectorAll(".ui-pattern-cell"), (cell) => {
      const box = cell.getBoundingClientRect();
      return {
        text: cell.textContent,
        x: (box.left - start.left) / module,
        y: (box.top - start.top) / module,
        columns: (box.width + gutter) / module,
        rows: (box.height + gutter) / module,
      };
    });
  });
  for (const cell of cells) {
    for (const value of [cell.x, cell.y, cell.columns, cell.rows]) {
      // Allow for subpixel layout. A cell off the lines is off by at least one
      // pixel, which is a twenty-fourth of a module.
      if (Math.abs(value - Math.round(value)) < 0.01) continue;
      throw new Error(
        `${cell.text} is off the modules: ${JSON.stringify(cell)}`,
      );
    }
  }
  return cells;
}

// Paints the lines in opaque red, with no fade and no surface, so that each
// line shows as red pixels.
const SOLID_LINES = `
  .ui-pattern {
    --pattern-color: rgb(255 0 0) !important;
    --pattern-opacity: 1 !important;
  }
  .ui-pattern::before {
    mask-image: var(--pattern-tile) !important;
    mask-size: var(--pattern-tile-size) !important;
    mask-position: var(--pattern-tile-position) !important;
    mask-origin: var(--pattern-tile-origin) !important;
    mask-composite: var(--pattern-tile-composite) !important;
  }
  .ui-pattern::after {
    display: none !important;
  }
`;

interface Strip {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Finds where each red line starts along a strip one CSS pixel thick, in device
// pixels from the start of the strip. A screenshot has device pixels, and the
// Safari project has two for each CSS pixel, so a line at a half CSS pixel,
// such as in a section at a fractional position, still has one start.
async function getLineStarts(page: Page, strip: Strip) {
  const { data, width, height } = PNG.sync.read(
    await page.screenshot({ clip: strip }),
  );
  const vertical = strip.width === 1;
  const length = vertical ? height : width;
  const starts: number[] = [];
  let previous = false;
  for (let index = 0; index < length; index++) {
    // The first device pixel across the strip.
    const pixel = vertical ? index * width : index;
    const red = data[pixel * 4] ?? 0;
    const green = data[pixel * 4 + 1] ?? 0;
    const current = red > 180 && green < 90;
    if (current && !previous) {
      starts.push(index);
    }
    previous = current;
  }
  return { starts, scale: length / (vertical ? strip.height : strip.width) };
}

interface GetGutterStartsParams {
  /** The start of any gutter, in CSS pixels from the page. */
  first: number;
  module: number;
  /** The start of the strip, in CSS pixels from the page. */
  from: number;
  /** The length of the strip, in CSS pixels. */
  length: number;
  /** The device pixels in each CSS pixel. */
  scale: number;
}

// The starts of the gutters along a strip, in device pixels from its start.
function getGutterStarts({
  first,
  module,
  from,
  length,
  scale,
}: GetGutterStartsParams) {
  const starts: number[] = [];
  const offset = Math.ceil((from - first) / module);
  for (let x = first + offset * module; x < from + length; x += module) {
    starts.push(Math.round((x - from) * scale));
  }
  return starts;
}

// Compares the lines with the gutters of the grid on both axes. The vertical
// lines are read in the padding above the grid, halfway between two horizontal
// lines. The horizontal lines are read in the padding at the start of the grid,
// halfway between two vertical lines, away from the corners.
async function expectLinesInGutters(page: Page, section: Locator) {
  const geometry = await getGeometry(section);
  await page.addStyleTag({ content: SOLID_LINES });
  const { module, gutter } = geometry;
  const inset = 20;
  const across: Strip = {
    x: Math.ceil(geometry.left),
    y: Math.round(geometry.gridTop - module / 2),
    width: Math.floor(geometry.width) - 1,
    height: 1,
  };
  const down: Strip = {
    x: Math.round(geometry.gridLeft - gutter - module / 2),
    y: Math.round(geometry.top + inset),
    width: 1,
    height: Math.round(geometry.height - inset * 2),
  };
  const columns = await getLineStarts(page, across);
  const rows = await getLineStarts(page, down);
  expect(columns.starts).toEqual(
    getGutterStarts({
      first: geometry.gridLeft - gutter,
      module,
      from: across.x,
      length: across.width,
      scale: columns.scale,
    }),
  );
  expect(rows.starts).toEqual(
    getGutterStarts({
      first: geometry.gridTop - gutter,
      module,
      from: down.y,
      length: down.height,
      scale: rows.scale,
    }),
  );
}

withFramework(import.meta.dirname, async ({ test }) => {
  for (const width of [1100, 701, 390]) {
    test(`places every block on whole modules at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const section = page.getByRole("region", {
        name: "Build on a steady grid",
        exact: true,
      });
      await test
        .expect(page.getByRole("button", { name: "Get started", exact: true }))
        .toBeVisible();
      await test.expect(page.getByRole("listitem")).toHaveCount(3);
      const cells = await expectWholeModules(section);
      // The heading, the text, the buttons, and three stats.
      test.expect(cells).toHaveLength(6);
      await expectLinesInGutters(page, section);
    });
  }

  test("keeps the blocks on whole modules on a right-to-left page", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 701, height: 900 });
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    const section = page.getByRole("region", {
      name: "Build on a steady grid",
      exact: true,
    });
    const stats = page.getByRole("listitem");
    await test.expect(stats).toHaveCount(3);
    await expectWholeModules(section);
    // The grid keeps its columns, so the lines stay in its gutters.
    await expectLinesInGutters(page, section);
    // The row of stats starts at the right edge.
    const first = await stats.first().boundingBox();
    const last = await stats.last().boundingBox();
    test.expect(first?.x).toBeGreaterThan(last?.x ?? Infinity);
  });
});

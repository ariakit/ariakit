import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  expectAligned,
  expectCentered,
  getSidebar,
  selectScenario,
} from "./browser.test-helper.ts";

/** Waits until `part` starts at `start` and ends at `end`, within a pixel. */
async function expectEdges(part: Locator, start: number, end: number) {
  await expect
    .poll(() => {
      const box = getBox(part);
      return Math.max(
        Math.abs(box.x - start),
        Math.abs(box.x + box.width - end),
      );
    })
    .toBeLessThan(0.5);
}

/** The left edge of `left` and the right edge of `right`, in px. */
async function getOuterEdges(left: Locator, right: Locator) {
  const [leftBox, rightBox] = [getBox(left), getBox(right)];
  return [leftBox.x, rightBox.x + rightBox.width] as const;
}

beforeEach(() => page.viewport(1600, 900));

beforeEach(async () => {
  await selectScenario("page");
});

test("keeps the bars at the full width and the sidebars in the box", async () => {
  await expectEdges(page.getByCss(".ui-shell-header").first(), 0, 1600);
  await expectEdges(page.getByCss(".ui-shell-footer").first(), 0, 1600);
  // An 80rem box centered in the 1600px page.
  const [start, end] = await getOuterEdges(
    getSidebar("Start sidebar"),
    getSidebar("End sidebar"),
  );
  expect(start).toBeCloseTo(160, 0);
  expect(end).toBeCloseTo(1440, 0);
  const scrollWidth = document.documentElement.scrollWidth;
  expect(scrollWidth).toBe(1600);
});

test("lines up the bar parts with the sidebar items for each sidebar state", async () => {
  const [start, end] = await getOuterEdges(
    page.getByRole("group", { name: "Start items" }),
    page.getByRole("group", { name: "End items" }),
  );
  // The box edges plus the bar inset.
  expect(start).toBeCloseTo(171, 0);
  expect(end).toBeCloseTo(1429, 0);
  for (const [startOpen, endOpen] of [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ] as const) {
    await setChecked(
      page.getByRole("checkbox", { name: "Start sidebar" }),
      startOpen,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "End sidebar" }),
      endOpen,
    );
    await expectEdges(
      page.getByRole("group", { name: "Header area" }),
      start,
      end,
    );
    await expectEdges(
      page.getByRole("group", { name: "Footer area" }),
      start,
      end,
    );
    const [partStart, partEnd] = await getOuterEdges(
      page.getByRole("group", { name: "Area start" }),
      page.getByRole("group", { name: "Area end" }),
    );
    expect(partStart).toBeCloseTo(start, 0);
    expect(partEnd).toBeCloseTo(end, 0);
    // The parts share one row and the center part stays on the box's middle.
    const area = getBox(page.getByRole("group", { name: "Header area" }));
    for (const name of ["Area start", "Area center", "Area end"]) {
      const part = getBox(page.getByRole("group", { name }));
      expect(part.y).toBeCloseTo(area.y, 0);
    }
    await expectCentered(
      page.getByRole("group", { name: "Area center" }),
      page.getByCss(".ui-shell-header").first(),
    );
  }
});

test("lines up the bar parts with the sidebar items in RTL", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Right to left" }), true);
  const [start, end] = await getOuterEdges(
    page.getByRole("group", { name: "End items" }),
    page.getByRole("group", { name: "Start items" }),
  );
  expect(start).toBeCloseTo(171, 0);
  expect(end).toBeCloseTo(1429, 0);
  await expectEdges(
    page.getByRole("group", { name: "Header area" }),
    start,
    end,
  );
  await expectEdges(
    page.getByRole("group", { name: "Footer area" }),
    start,
    end,
  );
  const [partStart, partEnd] = await getOuterEdges(
    page.getByRole("group", { name: "Area end" }),
    page.getByRole("group", { name: "Area start" }),
  );
  expect(partStart).toBeCloseTo(start, 0);
  expect(partEnd).toBeCloseTo(end, 0);
  await expectEdges(page.getByCss(".ui-shell-header").first(), 0, 1600);
});

test("keeps the box centered beside an app sidebar", async () => {
  await page.viewport(1900, 900);
  await setChecked(page.getByRole("checkbox", { name: "App sidebar" }), true);
  const app = getBox(getSidebar("App sidebar"));
  const [start, end] = await getOuterEdges(
    page.getByRole("group", { name: "Start items" }),
    page.getByRole("group", { name: "End items" }),
  );
  // The box is centered in the space beside the app sidebar.
  const cellCenter = (app.x + app.width + 1900) / 2;
  expect((start + end) / 2).toBeCloseTo(cellCenter, 0);
  await expectEdges(
    page.getByRole("group", { name: "Header area" }),
    start,
    end,
  );
  await expectEdges(
    page.getByRole("group", { name: "Footer area" }),
    start,
    end,
  );
  await expectEdges(page.getByCss(".ui-shell-header").first(), 0, 1900);
});

test("shows the inner sidebars by the inner shell's width beside an app sidebar", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Narrow max width" }),
    true,
  );
  await setChecked(page.getByRole("checkbox", { name: "App sidebar" }), true);
  // The fold of the app sidebar ends at its 12rem width.
  await expect.element(getSidebar("App sidebar")).toHaveStyle("width: 192px");
  // The 56rem box less the app sidebar is narrower than the 48rem where the
  // inner sidebars show, but the inner shell itself is wider.
  await expect
    .element(page.getByRole("navigation", { name: "Start sidebar" }))
    .toBeVisible();
  await expect
    .element(getSidebar("Start sidebar"))
    .not.toHaveStyle("width: 0px");
});

test("keeps the box when the inner shell sets its own width", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Inner max width" }),
    true,
  );
  // The inner shell's 36rem sets its column, and the box stays 80rem.
  await expect
    .poll(() => getBox(page.getByRole("group", { name: "Body column" })).width)
    .toBeCloseTo(576, 0);
  const [start, end] = await getOuterEdges(
    getSidebar("Start sidebar"),
    getSidebar("End sidebar"),
  );
  expect(start).toBeCloseTo(160, 0);
  expect(end).toBeCloseTo(1440, 0);
  const [itemsStart, itemsEnd] = await getOuterEdges(
    page.getByRole("group", { name: "Start items" }),
    page.getByRole("group", { name: "End items" }),
  );
  await expectEdges(
    page.getByRole("group", { name: "Header area" }),
    itemsStart,
    itemsEnd,
  );
});

test("spans the inner shell with its header and starts its parts at the box", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Inner header" }), true);
  await expectEdges(
    page.getByRole("banner", { name: "Inner header" }),
    0,
    1600,
  );
  const [start, end] = await getOuterEdges(
    page.getByRole("group", { name: "Start items" }),
    page.getByRole("group", { name: "End items" }),
  );
  const [partStart, partEnd] = await getOuterEdges(
    page.getByRole("group", { name: "Inner start" }),
    page.getByRole("group", { name: "Inner end" }),
  );
  expect(partStart).toBeCloseTo(171, 0);
  expect(partStart).toBeCloseTo(start, 0);
  expect(partEnd).toBeCloseTo(end, 0);
  // The sidebars start below the inner header.
  const header = getBox(page.getByRole("banner", { name: "Inner header" }));
  const sidebar = getBox(getSidebar("Start sidebar"));
  expect(sidebar.y).toBeCloseTo(header.y + header.height, 0);
});

test("starts the inner header parts at the box beside an app sidebar", async () => {
  await setChecked(page.getByRole("checkbox", { name: "App sidebar" }), true);
  await setChecked(page.getByRole("checkbox", { name: "Inner header" }), true);
  // The fold of the app sidebar ends at its 12rem width.
  await expect.element(getSidebar("App sidebar")).toHaveStyle("width: 192px");
  // The inner shell is narrower than the page by the app sidebar, so its box
  // starts further from its edges than the box of the page does.
  const [start, end] = await getOuterEdges(
    page.getByRole("group", { name: "Start items" }),
    page.getByRole("group", { name: "End items" }),
  );
  const [partStart, partEnd] = await getOuterEdges(
    page.getByRole("group", { name: "Inner start" }),
    page.getByRole("group", { name: "Inner end" }),
  );
  expect(partStart).toBeCloseTo(start, 0);
  expect(partEnd).toBeCloseTo(end, 0);
});

for (const centered of [false, true]) {
  test(`shows the inner sidebars with a ${centered ? "centered " : ""}shell directly inside the inner shell`, async () => {
    await page.viewport(1200, 900);
    await setChecked(page.getByRole("checkbox", { name: "Third level" }), true);
    if (centered) {
      // The inner shell passes its own sidebars to a `$center="outer"` shell
      // directly inside it.
      await setChecked(
        page.getByRole("checkbox", { name: "Centered third level" }),
        true,
      );
    }
    // The third level doesn't make the inner shell measure itself less its own
    // sidebars: the inner shell still measures the page, wider than 48rem.
    await expect
      .element(page.getByRole("navigation", { name: "Start sidebar" }))
      .toBeVisible();
    await expect
      .element(getSidebar("Start sidebar"))
      .not.toHaveStyle("width: 0px");
  });
}

test("shows each main header of the inner shell by its own size", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Main headers" }), true);
  const wide = page.getByText("Wide main header");
  const narrow = page.getByText("Narrow main header");
  const medium = page.getByText("Medium main header");
  // The inner shell is wider than 48rem.
  await expect.element(wide).toBeVisible();
  await expect.element(medium).toBeVisible();
  await expect.element(narrow).not.toBeVisible();
  // A 480px page is between the 28rem and 32rem sizes, so the 28rem header
  // shows with the narrow one.
  await page.viewport(480, 900);
  await expect.element(narrow).toBeVisible();
  await expect.element(medium).toBeVisible();
  await expect.element(wide).not.toBeVisible();
  // Below 28rem, only the narrow header shows.
  await page.viewport(400, 900);
  await expect.element(medium).not.toBeVisible();
  await expect.element(narrow).toBeVisible();
  await expect.element(wide).not.toBeVisible();
});

test("keeps parts outside the area at the bar edges", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Edge parts" }), true);
  const [edgeStart, edgeEnd] = await getOuterEdges(
    page.getByRole("group", { name: "Edge start" }),
    page.getByRole("group", { name: "Edge end" }),
  );
  // The bar inset from the page edges.
  expect(edgeStart).toBeCloseTo(11, 0);
  expect(edgeEnd).toBeCloseTo(1589, 0);
  const [start, end] = await getOuterEdges(
    page.getByRole("group", { name: "Start items" }),
    page.getByRole("group", { name: "End items" }),
  );
  await expectEdges(
    page.getByRole("group", { name: "Header area" }),
    start,
    end,
  );
});

test("lines up the bar areas with main's column without a nested shell", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Nested shell" }), false);
  const column = page.getByRole("group", { name: "Body column" });
  await expect.poll(() => getBox(column).width).toBeCloseTo(1280, 0);
  await expectAligned(page.getByRole("group", { name: "Header area" }), column);
  await expectAligned(page.getByRole("group", { name: "Footer area" }), column);
  const area = getBox(page.getByRole("group", { name: "Header area" }));
  const [partStart, partEnd] = await getOuterEdges(
    page.getByRole("group", { name: "Area start" }),
    page.getByRole("group", { name: "Area end" }),
  );
  expect(partStart).toBeCloseTo(area.x, 0);
  expect(partEnd).toBeCloseTo(area.x + area.width, 0);
  await expectEdges(page.getByRole("group", { name: "Body band" }), 0, 1600);
});

test("starts the box at the page edges below its width", async () => {
  await page.viewport(1000, 900);
  const [start, end] = await getOuterEdges(
    getSidebar("Start sidebar"),
    getSidebar("End sidebar"),
  );
  expect(start).toBe(0);
  expect(end).toBeCloseTo(1000, 0);
  const [itemsStart, itemsEnd] = await getOuterEdges(
    page.getByRole("group", { name: "Start items" }),
    page.getByRole("group", { name: "End items" }),
  );
  await expectEdges(
    page.getByRole("group", { name: "Header area" }),
    itemsStart,
    itemsEnd,
  );
  const scrollWidth = document.documentElement.scrollWidth;
  expect(scrollWidth).toBe(1000);
});

test("keeps the sidebars at the page edges without a max width", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Max width" }), false);
  const [start, end] = await getOuterEdges(
    getSidebar("Start sidebar"),
    getSidebar("End sidebar"),
  );
  expect(start).toBe(0);
  expect(end).toBeCloseTo(1600, 0);
});

test("gives a shell in the inner shell a box only from the inner width", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Third level" }), true);
  const startSidebar = getBox(getSidebar("Start sidebar"));
  const endSidebar = getBox(getSidebar("End sidebar"));
  const cellStart = startSidebar.x + startSidebar.width;
  // Without its own width, the inner shell doesn't pass the outer one down.
  await expect
    .poll(() => getBox(getSidebar("Third sidebar")).x)
    .toBeCloseTo(cellStart, 0);
  await setChecked(
    page.getByRole("checkbox", { name: "Inner max width" }),
    true,
  );
  // With 36rem on the inner shell, the third shell centers a 576px box in the
  // inner shell's main cell.
  const offset = (endSidebar.x - cellStart - 576) / 2;
  await expect
    .poll(() => getBox(getSidebar("Third sidebar")).x)
    .toBeCloseTo(cellStart + offset, 0);
  // The outer box doesn't change.
  const [start, end] = await getOuterEdges(
    getSidebar("Start sidebar"),
    getSidebar("End sidebar"),
  );
  expect(start).toBeCloseTo(160, 0);
  expect(end).toBeCloseTo(1440, 0);
});

test("uses a number max width as quarters of the shell's text", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Number max width" }),
    true,
  );
  // 320 quarters of the shell's 14px text make a 1120px box.
  await expect
    .poll(() => getBox(getSidebar("Start sidebar")).x)
    .toBeCloseTo(240, 0);
  const end = getBox(getSidebar("End sidebar"));
  expect(end.x + end.width).toBeCloseTo(1360, 0);
});

test("keeps the parts of an area apart on narrow pages", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Long parts" }), true);
  await page.viewport(400, 900);
  const [start, center, end] = [
    getBox(page.getByRole("group", { name: "Area start" })),
    getBox(page.getByRole("group", { name: "Area center" })),
    getBox(page.getByRole("group", { name: "Area end" })),
  ];
  expect(start.x + start.width).toBeLessThanOrEqual(center.x + 0.5);
  expect(center.x + center.width).toBeLessThanOrEqual(end.x + 0.5);
});

// https://github.com/ariakit/ariakit/issues/8474
test("lets a side part of an area take the room that the other side part leaves before its text wraps", async () => {
  // The end text is wider than half of the area and fits beside the start.
  await page.viewport(600, 900);
  await setChecked(
    page.getByRole("checkbox", { name: "Long footer end" }),
    true,
  );
  const area = page.getByRole("group", { name: "Footer area" });
  const start = area.getByCss(":scope > .ui-shell-start");
  const end = area.getByCss(":scope > .ui-shell-end");
  await expect.element(end).toMatchTextContent(/Discard or save/);
  const lineHeight = Number.parseFloat(
    getComputedStyle(end.element()).lineHeight,
  );
  const areaBox = getBox(area);
  const startBox = getBox(start);
  const endBox = getBox(end);
  expect(endBox.width).toBeGreaterThan(areaBox.width / 2);
  expect(endBox.height).toBeCloseTo(lineHeight, 0);
  // The parts stay at the edges of the area and apart.
  expect(startBox.x).toBeCloseTo(areaBox.x, 0);
  expect(endBox.x + endBox.width).toBeCloseTo(areaBox.x + areaBox.width, 0);
  expect(startBox.x + startBox.width).toBeLessThan(endBox.x);
});

test("stacks the center part of an area on narrow headers", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Stack center" }), true);
  await setChecked(page.getByRole("checkbox", { name: "Edge parts" }), true);
  await page.viewport(500, 900);
  await expect
    .poll(() => {
      const [start, center] = [
        getBox(page.getByRole("group", { name: "Area start" })),
        getBox(page.getByRole("group", { name: "Area center" })),
      ];
      return center.y - (start.y + start.height);
    })
    .toBeGreaterThanOrEqual(0);
  await expectCentered(
    page.getByRole("group", { name: "Area center" }),
    page.getByRole("group", { name: "Header area" }),
  );
  // Parts outside the area stay on the row of its start and end parts.
  const middle = async (name: string) => {
    const box = getBox(page.getByRole("group", { name }));
    return box.y + box.height / 2;
  };
  expect(await middle("Edge start")).toBeCloseTo(await middle("Area start"), 0);
  expect(await middle("Edge end")).toBeCloseTo(await middle("Area end"), 0);
});

test("fills the header's height with navigation in an area", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Navigation in the area" }),
    true,
  );
  const header = page.getByCss(".ui-shell-header").first();
  const nav = page.getByRole("navigation", { name: "Header links" });
  await expect.element(nav).toBeVisible();
  await expect
    .poll(() => {
      const [navBox, headerBox] = [getBox(nav), getBox(header)];
      return Math.abs(navBox.y - headerBox.y);
    })
    .toBeLessThan(1);
  expect(getBox(nav).height).toBeGreaterThan(getBox(header).height - 2);
  // The current link's bar covers the header's facing edge.
  await expect.element(header).toHaveStyle("border-bottom-width: 1px");
  const bar = nav.getByRole("link", { name: "Guides" }).getByCss(".ui-bar");
  await expect
    .poll(() => {
      const [barBox, headerBox] = [getBox(bar), getBox(header)];
      return barBox.y + barBox.height - (headerBox.y + headerBox.height);
    })
    .toBeCloseTo(0, 0);
  // The navigation reaches over the edge, so it doesn't clip the bar there or
  // scroll to it.
  await expect
    .poll(() => {
      const [navBox, headerBox] = [getBox(nav), getBox(header)];
      return navBox.y + navBox.height - (headerBox.y + headerBox.height);
    })
    .toBeCloseTo(0, 0);
  await expect
    .poll(() => nav.element().scrollHeight - nav.element().clientHeight)
    .toBe(0);
});

// The navigation measures the header without the border of its carousel root,
// and reaches over that border and the facing edge. Without header space, the
// row grows the header past its own height.
for (const space of [true, false]) {
  test(`covers the header's facing edge with the bar of a bordered navigation in an area${space ? "" : " without header space"}`, async () => {
    await setChecked(
      page.getByRole("checkbox", { name: "Navigation in the area" }),
      true,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "Border on the area navigation" }),
      true,
    );
    if (!space) {
      await setChecked(
        page.getByRole("checkbox", { name: "No header space" }),
        true,
      );
    }
    const header = page.getByCss(".ui-shell-header").first();
    const nav = page.getByRole("navigation", { name: "Header links" });
    // The carousel root around the scrolling navigation draws the border.
    const parent = nav.element().parentElement;
    if (!parent) {
      throw new Error("Missing navigation container");
    }
    const root = page.elementLocator(parent);
    const bar = nav.getByRole("link", { name: "Guides" }).getByCss(".ui-bar");
    await expect.element(root).toHaveStyle("border-bottom-width: 1px");
    await expect.element(header).toHaveStyle("border-bottom-width: 1px");
    await expect
      .poll(() => {
        const [barBox, navBox, rootBox, headerBox] = [
          getBox(bar),
          getBox(nav),
          getBox(root),
          getBox(header),
        ];
        const headerEnd = headerBox.y + headerBox.height;
        return [
          Math.round(barBox.y + barBox.height - headerEnd),
          Math.round(navBox.y + navBox.height - headerEnd),
          Math.round(navBox.y - rootBox.y),
        ];
      })
      .toEqual([0, 0, 0]);
    await expect
      .poll(() => nav.element().scrollHeight - nav.element().clientHeight)
      .toBe(0);
  });
}

test("starts the header area where a custom bar padding puts the inner header's parts", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Inner header" }), true);
  await setChecked(page.getByRole("checkbox", { name: "Bar padding" }), true);
  const [start, end] = await getOuterEdges(
    page.getByRole("group", { name: "Inner start" }),
    page.getByRole("group", { name: "Inner end" }),
  );
  // The 16px padding inside the box, which spans 160 to 1440.
  expect(start).toBeCloseTo(176, 0);
  expect(end).toBeCloseTo(1424, 0);
  await expectEdges(
    page.getByRole("group", { name: "Header area" }),
    start,
    end,
  );
});

test("lines up an area in the inner header with the inner column", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Inner header" }), true);
  const column = page.getByRole("group", { name: "Body column" });
  await expectAligned(
    page.getByRole("group", { name: "Inner header area" }),
    column,
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await expectAligned(
    page.getByRole("group", { name: "Inner header area" }),
    column,
  );
});

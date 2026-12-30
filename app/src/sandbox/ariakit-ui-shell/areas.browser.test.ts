import { expect, test, beforeEach } from "vitest";
import { commands, page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import {
  countTimedAnimations,
  getBox,
} from "#app/test-utils/browser/ariakit-ui.ts";
import {
  expectAligned,
  expectCentered,
  getSidebar,
  selectScenario,
} from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("areas");
});

for (const band of ["content", "popout", "feature"]) {
  test(`aligns ${band} areas with the body for each sidebar state`, async () => {
    // The areas stay aligned during a fold, while the checkboxes still move.
    await commands.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("combobox", { name: "Band" }).selectOptions(band);
    const body = page.getByRole("group", { name: "Body band" });
    for (const [start, end] of [
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ] as const) {
      await setChecked(
        page.getByRole("checkbox", { name: "Start sidebar" }),
        start,
      );
      await setChecked(
        page.getByRole("checkbox", { name: "End sidebar" }),
        end,
      );
      await expectAligned(
        page.getByRole("group", { name: "Header area" }),
        body,
      );
      await expectAligned(
        page.getByRole("group", { name: "Footer area" }),
        body,
      );
      // The main header starts after a sidebar, so the side parts take room
      // from a feature band beside one.
      if (band === "feature" && (start || end)) continue;
      await expectAligned(
        page.getByRole("group", { name: "Main header area" }),
        body,
      );
    }
  });

  // The popout and feature tracks shrink at these widths, so the bars have to
  // share free space the same way as main.
  for (const width of [900, 800, 760, 720, 700]) {
    test(`aligns ${band} areas with no side parts at ${width}px`, async () => {
      await page.viewport(width, 900);
      await page.getByRole("combobox", { name: "Band" }).selectOptions(band);
      await setChecked(
        page.getByRole("checkbox", { name: "Start sidebar" }),
        false,
      );
      await setChecked(
        page.getByRole("checkbox", { name: "Bar side parts" }),
        false,
      );
      await setChecked(
        page.getByRole("checkbox", { name: "Main header side parts" }),
        false,
      );
      const body = page.getByRole("group", { name: "Body band" });
      await expectAligned(
        page.getByRole("group", { name: "Header area" }),
        body,
      );
      await expectAligned(
        page.getByRole("group", { name: "Footer area" }),
        body,
      );
      await expectAligned(
        page.getByRole("group", { name: "Main header area" }),
        body,
      );
    });
  }
}

test("aligns areas with the body in RTL", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Right to left" }), true);
  await setChecked(page.getByRole("checkbox", { name: "End sidebar" }), true);
  const body = page.getByRole("group", { name: "Body band" });
  await expectAligned(page.getByRole("group", { name: "Header area" }), body);
  await expectAligned(page.getByRole("group", { name: "Footer area" }), body);
  await expectAligned(
    page.getByRole("group", { name: "Main header area" }),
    body,
  );
});

test("aligns wide areas with the body when the bars have no side parts", async () => {
  await page.getByRole("combobox", { name: "Band" }).selectOptions("wide");
  await setChecked(
    page.getByRole("checkbox", { name: "Bar side parts" }),
    false,
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Main header side parts" }),
    false,
  );
  const body = page.getByRole("group", { name: "Body band" });
  await expectAligned(page.getByRole("group", { name: "Header area" }), body);
  await expectAligned(page.getByRole("group", { name: "Footer area" }), body);
  await expectAligned(
    page.getByRole("group", { name: "Main header area" }),
    body,
  );
});

test("fills the space between the side parts with a full area", async () => {
  await page.getByRole("combobox", { name: "Band" }).selectOptions("full");
  const area = getBox(page.getByRole("group", { name: "Header area" }));
  const start = getBox(page.getByCss(".ui-shell-header > .ui-shell-start"));
  const end = getBox(page.getByCss(".ui-shell-header > .ui-shell-end"));
  expect(area.x).toBeGreaterThan(start.x + start.width);
  expect(area.x - (start.x + start.width)).toBeLessThan(16);
  expect(end.x - (area.x + area.width)).toBeLessThan(16);
  expect(end.x - (area.x + area.width)).toBeGreaterThan(0);
});

test("moves only the edge next to a wide side part", async () => {
  await page.viewport(1000, 900);
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  // The area stays on the column during the fold, so wait for its end before
  // reading positions once.
  await expect.element(getSidebar("Start sidebar")).toHaveStyle("width: 0px");
  const column = page.getByRole("group", { name: "Body column" });
  await expectAligned(page.getByRole("group", { name: "Header area" }), column);
  await page
    .getByRole("combobox", { name: "Start part" })
    .selectOptions("long");
  for (const [name, parent] of [
    ["Header area", ".ui-shell-header"],
    ["Main header area", ".ui-shell-main-header"],
  ] as const) {
    const area = page.getByRole("group", { name });
    const body = getBox(column);
    const box = getBox(area);
    const start = getBox(page.getByCss(`${parent} > .ui-shell-start`));
    expect(box.x - body.x).toBeGreaterThan(50);
    expect(Math.abs(box.x + box.width - (body.x + body.width))).toBeLessThan(
      0.5,
    );
    expect(box.x - (start.x + start.width)).toBeGreaterThan(0);
    expect(box.x - (start.x + start.width)).toBeLessThan(16);
  }
  await expect.poll(() => document.documentElement.scrollWidth).toBe(1000);
});

test("keeps a wide part from moving an area that has room", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await page
    .getByRole("combobox", { name: "Start part" })
    .selectOptions("long");
  await expect
    .element(page.getByCss(".ui-shell-header > .ui-shell-start"))
    .toBeVisible();
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body column" }),
  );
  await expectAligned(
    page.getByRole("group", { name: "Main header area" }),
    page.getByRole("group", { name: "Body column" }),
  );
});

test("stops a shrinking side part at the column", async () => {
  await page.viewport(1000, 900);
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await page
    .getByRole("combobox", { name: "Start part" })
    .selectOptions("long");
  await setChecked(
    page.getByRole("checkbox", { name: "Shrink start part" }),
    true,
  );
  await expect.element(getSidebar("Start sidebar")).toHaveStyle("width: 0px");
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body column" }),
  );
  // The part keeps its space to the area when it reaches the limit.
  for (const [name, parent] of [
    ["Header area", ".ui-shell-header"],
    ["Main header area", ".ui-shell-main-header"],
  ] as const) {
    const start = page.getByCss(`${parent} > .ui-shell-start`);
    const area = page.getByRole("group", { name });
    await expect
      .poll(() => {
        const [startBox, areaBox] = [getBox(start), getBox(area)];
        return areaBox.x - (startBox.x + startBox.width);
      })
      .toBeGreaterThan(4);
  }
});

test("stops a shrinking end part at the column", async () => {
  await page.viewport(1000, 900);
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Shrink end part" }),
    true,
  );
  await expect.element(getSidebar("Start sidebar")).toHaveStyle("width: 0px");
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body column" }),
  );
  for (const [name, parent] of [
    ["Header area", ".ui-shell-header"],
    ["Main header area", ".ui-shell-main-header"],
  ] as const) {
    const end = page.getByCss(`${parent} > .ui-shell-end`);
    const area = page.getByRole("group", { name });
    await expect
      .poll(() => {
        const [endBox, areaBox] = [getBox(end), getBox(area)];
        return endBox.x - (areaBox.x + areaBox.width);
      })
      .toBeGreaterThan(4);
  }
});

test("keeps a shrinking side part at its minimum width", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await page
    .getByRole("combobox", { name: "Start part" })
    .selectOptions("long");
  await setChecked(
    page.getByRole("checkbox", { name: "Shrink start part" }),
    true,
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Area minimum width" }),
    true,
  );
  await page.viewport(320, 900);
  for (const parent of [".ui-shell-header", ".ui-shell-main-header"]) {
    const start = page.getByCss(`${parent} > .ui-shell-start`);
    await expect.poll(() => getBox(start).width).toBe(160);
  }
});

test("keeps an area at its minimum width", async () => {
  await page.viewport(500, 900);
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await page
    .getByRole("combobox", { name: "Start part" })
    .selectOptions("long");
  for (const name of ["Header area", "Main header area"]) {
    const area = page.getByRole("group", { name });
    await setChecked(
      page.getByRole("checkbox", { name: "Area minimum width" }),
      false,
    );
    await expect.poll(() => getBox(area).width).toBeLessThan(160);
    await setChecked(
      page.getByRole("checkbox", { name: "Area minimum width" }),
      true,
    );
    await expect.poll(() => getBox(area).width).toBe(160);
  }
});

for (const space of ["2", "4"] as const) {
  test(`matches main on big pages and uses the bar inset on small pages at a bar space of ${space}`, async () => {
    await page
      .getByRole("combobox", { name: "Bar space" })
      .selectOptions(space);
    await setChecked(
      page.getByRole("checkbox", { name: "Bar side parts" }),
      false,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "Main header side parts" }),
      false,
    );
    const column = page.getByRole("group", { name: "Body column" });
    const headerArea = page.getByRole("group", { name: "Header area" });
    const mainArea = page.getByRole("group", { name: "Main header area" });
    await expectAligned(headerArea, column);
    await expectAligned(mainArea, column);
    await setChecked(
      page.getByRole("checkbox", { name: "Start sidebar" }),
      false,
    );
    await page.viewport(500, 900);
    // Two and four spacing steps of the 14px shell text.
    const inset = space === "2" ? 7 : 14;
    await expect.poll(() => getBox(mainArea).x).toBe(inset);
    await expect.poll(() => getBox(headerArea).x).toBe(inset);
    await expect
      .poll(() =>
        getComputedStyle(mainArea.element()).getPropertyValue("width"),
      )
      .toBe(`${500 - inset * 2}px`);
  });
}

test("aligns with a published main size", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  for (const size of ["sm", "md", "lg"]) {
    await page.getByRole("combobox", { name: "Main size" }).selectOptions(size);
    await expectAligned(
      page.getByRole("group", { name: "Header area" }),
      page.getByRole("group", { name: "Body band" }),
    );
    await expectAligned(
      page.getByRole("group", { name: "Main header area" }),
      page.getByRole("group", { name: "Body band" }),
    );
  }
});

test("publishes the main size from a directly nested shell", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Directly nested shell" }),
    true,
  );
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("lg");
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  const area = page.getByRole("group", { name: "Header area" });
  // The large column is wider than the default 672px one.
  await expect.poll(() => getBox(area).width).toBeGreaterThan(700);
  await expectAligned(area, page.getByRole("group", { name: "Body band" }));
});

test("places an area that renders later on the column at once", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Area in the header" }),
    false,
  );
  await expect
    .element(page.getByRole("group", { name: "Header area" }))
    .toHaveLength(0);
  await setChecked(
    page.getByRole("checkbox", { name: "Area in the header" }),
    true,
  );
  const animations = page
    .getByCss(".ui-shell-header")
    .element()
    .getAnimations().length;
  expect(animations).toBe(0);
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body column" }),
  );
});

for (const space of ["2", "3", "4"]) {
  test(`keeps a cover child on the main header's edges at a bar space of ${space}`, async () => {
    await page.viewport(500, 900);
    await setChecked(
      page.getByRole("checkbox", { name: "Start sidebar" }),
      false,
    );
    await page
      .getByRole("combobox", { name: "Bar space" })
      .selectOptions(space);
    await setChecked(
      page.getByRole("checkbox", { name: "Main header side parts" }),
      false,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "Cover child in the main header" }),
      true,
    );
    await expect
      .poll(() => {
        const box = getBox(page.getByRole("navigation", { name: "Cover" }));
        return [box.x, box.width];
      })
      .toEqual([0, 500]);
    await expect.poll(() => document.documentElement.scrollWidth).toBe(500);
  });

  test(`removes the main header's space with no gutter at a bar space of ${space}`, async () => {
    await page.viewport(500, 900);
    await setChecked(
      page.getByRole("checkbox", { name: "Start sidebar" }),
      false,
    );
    await page
      .getByRole("combobox", { name: "Bar space" })
      .selectOptions(space);
    await setChecked(
      page.getByRole("checkbox", { name: "Main header side parts" }),
      false,
    );
    await setChecked(
      page.getByRole("checkbox", { name: "No main header gutter" }),
      true,
    );
    await expect
      .poll(
        () => getBox(page.getByRole("group", { name: "Main header area" })).x,
      )
      .toBe(0);
  });
}

test("aligns with main's column and gutter through bar props", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Custom column" }), true);
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body band" }),
  );
  await expectAligned(
    page.getByRole("group", { name: "Footer area" }),
    page.getByRole("group", { name: "Body band" }),
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Custom column" }),
    false,
  );
  await setChecked(page.getByRole("checkbox", { name: "Custom gutter" }), true);
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Bar side parts" }),
    false,
  );
  // The gutter only shows when the column runs out of room and an end sidebar
  // offsets it.
  await setChecked(page.getByRole("checkbox", { name: "End sidebar" }), true);
  await page.viewport(1100, 900);
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body band" }),
  );
  await expectAligned(
    page.getByRole("group", { name: "Footer area" }),
    page.getByRole("group", { name: "Body band" }),
  );
});

for (const from of ["main", "body"]) {
  test(`aligns the main header area with an end sidebar from ${from}`, async () => {
    await page
      .getByRole("combobox", { name: "End sidebar starts at" })
      .selectOptions(from);
    await setChecked(page.getByRole("checkbox", { name: "End sidebar" }), true);
    await expect.element(getSidebar("End sidebar")).toHaveStyle("width: 256px");
    await expectAligned(
      page.getByRole("group", { name: "Main header area" }),
      page.getByRole("group", { name: "Body band" }),
    );
    const header = getBox(page.getByCss(".ui-shell-main-header"));
    const end = getBox(page.getByCss(".ui-shell-main-header > .ui-shell-end"));
    const sidebar = getBox(getSidebar("End sidebar"));
    // The header's surface spans an end sidebar that starts at the body, and
    // the End part stays at the edge of that surface.
    expect(header.x + header.width).toBeCloseTo(
      from === "body" ? sidebar.x + sidebar.width : sidebar.x,
      0,
    );
    expect(header.x + header.width - (end.x + end.width)).toBeCloseTo(11, 0);
  });
}

test("keeps areas on the column throughout a fold", async () => {
  await expect.element(getSidebar("Start sidebar")).toHaveStyle("width: 320px");
  // A new shell can animate its lengths in some browsers, which could start a
  // part's motion before the fold that this samples.
  await expect
    .poll(() => countTimedAnimations(document.getAnimations()))
    .toBe(0);
  const input = page.getByRole("checkbox", { name: "Start sidebar" }).element();
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("Missing toggle");
  }
  const column = page.getByRole("group", { name: "Body column" }).element();
  const parts = ["Header area", "Footer area", "Main header area"].map((name) =>
    page.getByRole("group", { name }).element(),
  );
  input.click();
  let largest = 0;
  const start = performance.now();
  while (performance.now() - start < 500) {
    await new Promise(requestAnimationFrame);
    const columnBox = column.getBoundingClientRect();
    for (const part of parts) {
      const box = part.getBoundingClientRect();
      largest = Math.max(
        largest,
        Math.abs(box.left - columnBox.left),
        Math.abs(box.right - columnBox.right),
      );
    }
  }
  expect(largest).toBeLessThan(0.5);
});

test("keeps a plain child on the column between side parts", async () => {
  await page
    .getByRole("combobox", { name: "Middle part" })
    .selectOptions("plain");
  const plain = page.getByRole("main").getByLabelText("Plain child");
  await expectAligned(plain, page.getByRole("group", { name: "Body column" }));
});

test("keeps a plain child on the column with no side parts", async () => {
  await page
    .getByRole("combobox", { name: "Middle part" })
    .selectOptions("plain");
  await setChecked(
    page.getByRole("checkbox", { name: "Main header side parts" }),
    false,
  );
  const plain = page.getByRole("main").getByLabelText("Plain child");
  await expectAligned(plain, page.getByRole("group", { name: "Body column" }));
});

test("keeps Center on the middle of the main header", async () => {
  const header = page.getByCss(".ui-shell-main-header");
  await page
    .getByRole("combobox", { name: "Middle part" })
    .selectOptions("center");
  await expectCentered(
    page.getByRole("main").getByLabelText("Main header center"),
    header,
  );
  await page
    .getByRole("combobox", { name: "Middle part" })
    .selectOptions("grow");
  const center = page.getByCss(".ui-shell-main-header > .ui-shell-center");
  await expectCentered(center, header);
  const box = getBox(center);
  const headerBox = getBox(header);
  expect(box.width).toBeGreaterThan(headerBox.width / 3);
});

test("wraps a long center part instead of overflowing the page", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await page
    .getByRole("combobox", { name: "Middle part" })
    .selectOptions("long center");
  await page.viewport(320, 900);
  await expect.poll(() => document.documentElement.scrollWidth).toBe(320);
  const end = getBox(page.getByCss(".ui-shell-main-header > .ui-shell-end"));
  expect(end.x + end.width).toBeLessThanOrEqual(320);
});

test("fills the main header's height with navigation", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Navigation in the main header" }),
    true,
  );
  const header = page.getByCss(".ui-shell-main-header");
  const nav = page.getByRole("navigation", { name: "Local" });
  await expect.element(nav).toBeVisible();
  await expect
    .poll(() => {
      const [navBox, headerBox] = [getBox(nav), getBox(header)];
      return Math.abs(navBox.y - headerBox.y);
    })
    .toBeLessThan(1);
  expect(getBox(nav).height).toBeGreaterThan(getBox(header).height - 2);
  // The navigation reaches over the facing edge, so the current link's bar
  // covers it.
  await expect.element(header).toHaveStyle("border-bottom-width: 1px");
  const bar = nav.getByRole("link", { name: "One" }).getByCss(".ui-bar");
  await expect
    .poll(() => {
      const [barBox, navBox, headerBox] = [
        getBox(bar),
        getBox(nav),
        getBox(header),
      ];
      const headerEnd = headerBox.y + headerBox.height;
      return [
        Math.round(barBox.y + barBox.height - headerEnd),
        Math.round(navBox.y + navBox.height - headerEnd),
      ];
    })
    .toEqual([0, 0]);
  await expect
    .poll(() => nav.element().scrollHeight - nav.element().clientHeight)
    .toBe(0);
});

test("aligns areas with the body of their own shell", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Nested shell" }), true);
  const inner = page.getByRole("group", { name: "Inner body column" });
  await expectAligned(
    page.getByRole("group", { name: "Inner header area" }),
    inner,
  );
  await expectAligned(
    page.getByRole("group", { name: "Inner main header area" }),
    inner,
  );
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body band" }),
  );
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await expectAligned(
    page.getByRole("group", { name: "Inner header area" }),
    inner,
  );
  await expectAligned(
    page.getByRole("group", { name: "Inner main header area" }),
    inner,
  );
  await expectAligned(
    page.getByRole("group", { name: "Header area" }),
    page.getByRole("group", { name: "Body band" }),
  );
});

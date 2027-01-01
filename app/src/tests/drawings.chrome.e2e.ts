/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

function getRect(locator: Locator) {
  return locator.evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left, right, top, bottom };
  });
}

// The drawings measure the real components, but the names of the zones and the
// next press come from copies of what the components do. These tests fail when
// the two drift apart.

test("the centered column drawing says what it measures", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const figure = await showDrawing(page, "centered column");
  const width = figure.getByRole("slider", { name: "Window width" });
  const navigation = figure.getByRole("switch", { name: "Navigation" });
  const contents = figure.getByRole("switch", { name: "Contents" });
  const zone = figure.getByRole("status");
  const mainCenter = figure.getByText("center of main", { exact: true });
  const offset = figure.getByText(/^-?\d+ off center$/);

  // With one sidebar, the column is in the center of the window from 1350px.
  await width.fill("1350");
  await expect(zone).toContainText("Centered on the window.");
  await expect(offset).toHaveText("0 off center");
  await expect(mainCenter).toBeVisible();
  await width.fill("1330");
  await expect(zone).toContainText("Giving way.");
  await expect(offset).toHaveText("10 off center");
  // On a small window, the column is in the center of main.
  await width.fill("1000");
  await expect(zone).toContainText("Centered in what’s left.");
  await expect(offset).toHaveText("128 off center");

  // Two sidebars with the same width leave the center of main in the center of
  // the window.
  await contents.check();
  await expect(offset).toHaveText("0 off center");
  await expect(mainCenter).toBeHidden();
  await width.fill("1440");
  await expect(zone).toContainText("Centered on the window.");
  await expect(offset).toHaveText("0 off center");
  await expect(mainCenter).toBeHidden();
  await expect(figure.getByText("128", { exact: true })).toHaveCount(2);

  await navigation.uncheck();
  await width.fill("1000");
  await expect(zone).toContainText("Centered in what’s left.");
  await expect(offset).toHaveText("-128 off center");
  await expect(mainCenter).toBeVisible();
});

test("the centered column drawing follows the font size of the page", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  // As with a larger font size in the settings of the browser.
  await page.addStyleTag({ content: "html { font-size: 20px !important }" });
  const figure = await showDrawing(page, "centered column");
  const width = figure.getByRole("slider", { name: "Window width" });
  const zone = figure.getByRole("status");
  const offset = figure.getByText(/^-?\d+ off center$/);
  // The largest window has room for the column in its center.
  await width.press("End");
  await expect(zone).toContainText("Centered on the window.");
  await expect(offset).toHaveText("0 off center");
  await width.press("Home");
  await expect(zone).toContainText("Centered in what’s left.");
  await expect(offset).toHaveText("160 off center");
  // A size that gives the window a fraction of a pixel.
  await page.addStyleTag({
    content: "html { font-size: 16.125px !important }",
  });
  await expect(figure.getByText("806px", { exact: true })).toBeVisible();
  await expect(zone).toContainText("Centered in what’s left.");
  // The slider keeps the rounded size. At another font size, it's a little less
  // than the smallest window.
  await width.press("End");
  await width.press("Home");
  await page.addStyleTag({ content: "html { font-size: 33px !important }" });
  await expect(figure.getByText(/^16(49|50)px$/)).toBeVisible();
  await expect(zone).toContainText("Centered in what’s left.");
});

test("the values of the drawings stay in view on a narrow screen", async ({
  page,
}) => {
  // Three page loads in place of one.
  test.setTimeout(test.info().timeout * 2);
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  const bar = await showDrawing(page, "controls of a header");
  await expect(bar.getByText("57", { exact: true })).toBeVisible();
  await expectReadableLabels(page, bar, 4);
  const column = await showDrawing(page, "centered column");
  // With only the navigation, the center of main is after the one of the
  // window.
  await expect(column.getByText("85 off center")).toBeVisible();
  await expectReadableLabels(page, column, 3);
  // With only the contents, it's before it, once the sidebars stop moving.
  await column.getByRole("switch", { name: "Contents" }).check();
  await column.getByRole("switch", { name: "Navigation" }).uncheck();
  await expect(column.getByText("-85 off center")).toBeVisible();
  await expectReadableLabels(page, column, 3);

  await gotoAndSettle(page, "/react/recipes/avatar/");
  const avatar = await showDrawing(page, "parts of an avatar");
  await expect(avatar.getByText("45°", { exact: true })).toBeVisible();
  for (const size of ["24px", "56px", "80px"]) {
    await avatar.getByRole("button", { name: size }).click();
    // The size of the avatar shows with each part, and the slot also has its
    // angle.
    for (const [part, value, count] of [
      ["Slot", /^[\d.]+px$/, 3],
      ["Initials", /^[\d.]+px$/, 2],
      ["Cut", /^[\d.]+px$/, 2],
      ["Ring", /^[\d.]+px \+ [\d.]+px$/, 2],
    ] as const) {
      await avatar.getByRole("button", { name: part }).click();
      await expectReadableLabels(page, avatar, count);
      await expect(getLabels(avatar).last()).toHaveText(value);
    }
  }

  await gotoAndSettle(page, "/react/recipes/carousel/");
  const rowEnd = await showDrawing(page, "end of a row");
  await expect(rowEnd.getByText("0 of 32")).toBeVisible();
  await rowEnd.getByRole("slider", { name: "Scrolled" }).press("End");
  await expect(rowEnd.getByText("32 of 32")).toBeVisible();
  await expectReadableLabels(page, rowEnd, 2);
});

// In the narrowest window that shows the site navigation, the navigation takes
// a third of it, so nothing else can be beside the stage.
for (const { path, name, subject } of [
  {
    path: "/react/recipes/app-shell/",
    name: "nested shells",
    subject: "[aria-label='Scrollable window']",
  },
  {
    path: "/tailwind/styles/theming/",
    name: "three tokens",
    subject: "[data-card]",
  },
]) {
  test(`the drawing of ${name} has room beside the site navigation`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 896, height: 1024 });
    await gotoAndSettle(page, path);
    const drawing = page.getByRole("figure", { name });
    await drawing.scrollIntoViewIfNeeded();
    await expect
      .poll(
        () =>
          drawing.evaluate((figure, subject) => {
            const element = figure.querySelector(subject);
            if (!element) return 0;
            const { width } = element.getBoundingClientRect();
            return width / figure.getBoundingClientRect().width;
          }, subject),
        // The scripts of the drawing load at the same time as the examples.
        { timeout: 15_000 },
      )
      .toBeGreaterThan(0.6);
  });
}

for (const width of [390, 1440]) {
  test(`the drawing of the page widths follows the page at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/app-shell/");
    const drawing = page.getByRole("figure", {
      name: "The widths of this page",
    });
    await drawing.scrollIntoViewIfNeeded();
    // The rows show once the drawing measured the page. On a phone, there is no
    // room for its values, which the other tests wait for.
    await expect(
      drawing.getByRole("button", { name: "ShellFull" }),
    ).toBeVisible({ timeout: 15_000 });
    // The full width is the one of the band around the drawing. The examples of
    // the page have shells too, inside the first body.
    const main = page.locator(".ui-shell-main-body").first();
    const band = page.locator(".ui-shell-full").filter({ has: drawing }).last();
    const box = drawing.locator("[data-drawing-box]");
    const bandRect = await getRect(band);
    // It goes over the table of contents, to the end of the window.
    expect(bandRect.right).toBeCloseTo(width, 0);
    // The box leaves room for its crosshairs.
    const boxRect = await getRect(box);
    expect(boxRect.left - bandRect.left).toBeCloseTo(7, 0);
    expect(bandRect.right - boxRect.right).toBeCloseTo(7, 0);
    // The box cuts no text of the widest rows.
    for (const name of ["ShellWide", "ShellFull"]) {
      const row = drawing.getByRole("button", { name });
      const partRect = await getRect(row.getByText(name));
      const widthRect = await getRect(row.getByText(/^\d+px$/));
      expect(partRect.left).toBeGreaterThan(boxRect.left + 8);
      expect(widthRect.right).toBeLessThan(boxRect.right - 8);
    }
    await expect(
      drawing.getByRole("button", { name: "ShellFull" }),
    ).toContainText(`${Math.round(bandRect.right - bandRect.left)}px`);
    // The lines over the page are the ones of the page, along all of main.
    await drawing.getByRole("button", { name: "ShellFull" }).click();
    await drawing
      .getByRole("button", { name: "Draw them over the page" })
      .click();
    const linesRect = await getRect(drawing.locator("[data-page-lines] rect"));
    const nextBandRect = await getRect(band);
    const bodyRect = await getRect(main);
    expect(linesRect.left).toBeCloseTo(nextBandRect.left, 0);
    expect(linesRect.right).toBeCloseTo(nextBandRect.right, 0);
    expect(linesRect.top).toBeCloseTo(bodyRect.top, 0);
    expect(linesRect.bottom).toBeCloseTo(bodyRect.bottom, 0);
  });
}

// The window is beside the structure and the text in the widest one, above them
// in the narrowest one, and both wrap to the most lines in between.
for (const width of [375, 1280, 1440]) {
  test(`the app shell drawings keep their controls in place at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/app-shell/");

    const expectSamePlace = async (figure: Locator, control: Locator) => {
      const status = figure.getByRole("status");
      const getPlace = async () => {
        await flushFrames(page);
        const box = await getRect(figure);
        const { top } = await getRect(control);
        return { top: top - box.top, height: box.bottom - box.top };
      };
      let text = await status.textContent();
      const place = await getPlace();
      return async () => {
        await expect(status).not.toHaveText(text ?? "");
        text = await status.textContent();
        expect(await getPlace()).toEqual(place);
      };
    };

    const lines = page.getByRole("figure", { name: "The widths of this page" });
    const toggle = lines.getByRole("button", { name: "Draw them over" });
    await lines.scrollIntoViewIfNeeded();
    // The rows show once the drawing measured the page.
    await expect(lines.getByRole("button", { name: "ShellFull" })).toBeVisible({
      timeout: 15_000,
    });
    const linesRect = await getRect(lines);
    const toggleRect = await getRect(toggle);
    await toggle.click();
    await expect(lines.locator("[data-page-lines]")).toBeVisible();
    await flushFrames(page);
    expect(await getRect(lines)).toEqual(linesRect);
    expect(await getRect(toggle)).toEqual(toggleRect);

    const bar = await showDrawing(page, "space around the controls");
    const space = bar.getByRole("slider", { name: "Space around" });
    const expectSameBar = await expectSamePlace(bar, space);
    await space.fill("6");
    await expectSameBar();

    const nesting = await showDrawing(page, "nested shells");
    const layouts = nesting.getByRole("radiogroup", { name: "Layout" });
    const expectSameNesting = await expectSamePlace(nesting, layouts);
    for (const name of ["Bar on top", "Banner on top"]) {
      await layouts.getByRole("radio", { name, exact: true }).check();
      await expectSameNesting();
    }
  });
}

// Each change ends with this text, which has another number of lines than the
// first one at this width.
const captionChanges = [
  {
    page: "popover",
    name: "popover and its button",
    text: "too little room for top-start",
    width: 320,
    change: async (figure: Locator) => {
      await figure.getByRole("radio", { name: "Top" }).check();
      await figure.getByRole("slider", { name: "before the button" }).fill("0");
      await figure.getByRole("slider", { name: "above the button" }).fill("0");
    },
  },
  {
    page: "hovercard",
    name: "keeps a hovercard open",
    text: "while the mouse is on it",
    width: 320,
    change: async (figure: Locator) => {
      await figure.getByRole("slider", { name: "Mouse across" }).fill("30");
      await figure.getByRole("slider", { name: "Mouse down" }).fill("50");
    },
  },
  {
    page: "composite",
    name: "each arrow key",
    text: "Left stops here",
    width: 320,
    change: async (figure: Locator) => {
      await figure.getByRole("switch", { name: "focusWrap" }).uncheck();
      await figure.getByRole("gridcell").nth(4).click();
    },
  },
  {
    page: "portal",
    name: "order of the Tab key",
    text: "It follows the page",
    width: 375,
    change: async (figure: Locator) => {
      await figure.getByRole("switch", { name: "preserveTabOrder" }).uncheck();
    },
  },
];

for (const { page: id, name, text, width, change } of captionChanges) {
  test(`the ${id} drawing keeps its height on a phone when its caption changes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, `/react/components/${id}/`);
    const figure = page.getByRole("figure", { name });
    await figure.scrollIntoViewIfNeeded();
    // The marks show once the drawing measured it. The popover has no labels,
    // so `showDrawing` can't wait for them.
    await expect(figure.locator("[aria-hidden] svg > *").first()).toBeAttached({
      timeout: 15_000,
    });
    const caption = figure.getByRole("status");
    const getHeights = async () => {
      await flushFrames(page);
      const { top, bottom } = await getRect(figure);
      const captionHeight = await caption.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect().height;
      });
      return { figure: bottom - top, caption: captionHeight };
    };
    const before = await getHeights();
    await change(figure);
    await expect(caption).toContainText(text);
    const after = await getHeights();
    expect(after.caption).not.toBe(before.caption);
    expect(after.figure).toBe(before.figure);
  });
}

test("the end of a row has room for its values with a larger font", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/carousel/");
  await page.addStyleTag({ content: "html { font-size: 20px !important }" });
  const figure = await showDrawing(page, "end of a row");
  await figure.getByRole("slider", { name: "Scrolled" }).press("End");
  await expect(figure.getByText("40 of 40")).toBeVisible();
  for (const part of ["Button", "Target", "Fade", "Bleed"]) {
    await figure.getByRole("button", { name: new RegExp(`^${part}`) }).click();
    await expectReadableLabels(page, figure, 2);
  }
});

test("the slide width stays known while the slides move", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/carousel/");
  const figure = await showDrawing(page, "gaps between them");
  const formula = figure.locator("p", { hasText: "basis = " });
  await figure.getByRole("slider", { name: "Slides in view" }).fill("1");
  await expect(formula).toHaveText(/100% = [1-9]\d*px$/);
  // The width follows the count on the next frame, which no page state reports.
  await flushFrames(page);
  const width = await formula.textContent();
  // While they move, no slide is fully in view.
  const texts = await formula.evaluateHandle((element) => {
    const texts: (string | null)[] = [];
    new MutationObserver(() => texts.push(element.textContent)).observe(
      element,
      { characterData: true, childList: true, subtree: true },
    );
    return texts;
  });
  const slides = figure.getByRole("region", { name: "Templates" });
  await slides.getByRole("button", { name: "Next slide" }).click();
  await expect(slides.getByText("Showing slide 2 of 7")).toBeAttached();
  await flushFrames(page);
  expect(await texts.jsonValue()).toEqual([]);
  await expect(formula).toHaveText(width ?? "");
});

test("a press scrolls the row by the distance in the drawing", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/carousel/");
  const figure = await showDrawing(page, "row of cards");
  const row = figure.getByRole("list", { name: "Integrations" });
  const nextPress = figure.getByText(/^next press \d+$/);
  const next = figure.getByRole("button", { name: "Scroll forward" });
  const getScroll = () => row.evaluate((element) => element.scrollLeft);

  for (const step of ["item", "view"]) {
    await figure.getByRole("radio", { name: `$step=“${step}”` }).check();
    await row.evaluate((element) => element.scrollTo({ left: 0 }));
    await expect.poll(getScroll).toBe(0);
    for (let press = 0; press < 2; press++) {
      // The label follows the row on the next frame, which no page state
      // reports.
      await flushFrames(page);
      const from = await getScroll();
      const label = (await nextPress.textContent()) ?? "";
      const distance = Number(label.replace(/\D/g, ""));
      expect(distance).toBeGreaterThan(0);
      await next.click();
      // The label rounds the distance.
      await expect
        .poll(async () => Math.abs((await getScroll()) - from - distance))
        .toBeLessThanOrEqual(1);
    }
  }
});

// The sentences of the tab drawings come from the sizes that the drawings set,
// and the values from the components. These tests fail when the two drift
// apart.

test("the folder drawing gives the space to the curve, then to the corner", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const figure = await showDrawing(page, "folder tab");
  const space = figure.getByRole("slider", { name: "Space before the first" });
  const result = figure.getByRole("status");
  const cases = [
    { space: 0, labels: ["space 0", "corner 0"], text: "one straight side" },
    {
      space: 9,
      labels: ["space 9", "curve 12", "corner 0"],
      text: "The edge cuts the curve after 11px",
    },
    {
      space: 10,
      labels: ["space 10", "curve 12", "corner 0"],
      text: "No space is left for the corner",
    },
    {
      space: 16,
      labels: ["space 16", "curve 12", "corner 5"],
      text: "The corner gets the rest, 5px",
    },
    {
      space: 22,
      labels: ["space 22", "curve 12", "corner 11"],
      text: "The corner gets the rest, 11px",
    },
    {
      space: 23,
      labels: ["space 23", "curve 12", "corner 12"],
      text: "both whole",
    },
  ];
  for (const { space: value, labels, text } of cases) {
    await space.fill(String(value));
    await expect(getLabels(figure)).toHaveText(labels);
    await expect(result).toContainText(text);
  }

  await figure.getByRole("radio", { name: "Shrink both" }).check();
  await expect(result).toContainText("both whole");
  await space.fill("11");
  await expect(getLabels(figure)).toHaveText([
    "space 11",
    "curve 6",
    "corner 6",
  ]);
  await expect(result).toHaveText(
    "Both shrink to share the space: 6px for the curve, 6px for the corner.",
  );

  // The edge of a tab with the keyboard focus is thicker, but its curve is the
  // same.
  const center = figure.locator("svg g circle").last();
  for (const forcedColors of ["none", "active"] as const) {
    await page.emulateMedia({ forcedColors });
    await figure.getByRole("tabpanel").focus();
    await flushFrames(page);
    const x = (await center.getAttribute("cx")) ?? "";
    await page.keyboard.press("Shift+Tab");
    await expect(figure.getByRole("tab", { name: "Plan" })).toBeFocused();
    await flushFrames(page);
    await expect(center).toHaveAttribute("cx", x);
    await expect(result).toHaveText(
      "Both shrink to share the space: 6px for the curve, 6px for the corner.",
    );
  }
  await page.emulateMedia({ forcedColors: "none" });

  await figure.getByRole("tab", { name: "Team" }).click();
  await expect(getLabels(figure)).toHaveText([
    "space 11",
    "curve 12",
    "corner 12",
  ]);
  await expect(result).toContainText("far from the corner");
});

test("the strip drawing says why each corner is square or round", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const figure = await showDrawing(page, "strip of tabs");
  const scroll = figure.getByRole("slider", { name: "Scrolled" });
  const result = figure.getByRole("status");
  const corners = getLabels(figure).filter({ hasText: /^corner/ });

  await expect(corners).toHaveText(["corner 0", "corner 12"]);
  await expect(result).toContainText("share a straight side");
  await scroll.fill("18");
  await expect(corners).toHaveText(["corner 6", "corner 12"]);
  await expect(result).toContainText("turns round at the same pace");
  await scroll.fill("60");
  await expect(corners).toHaveText(["corner 12", "corner 12"]);
  await expect(result).toContainText("so the corner is round.");

  await figure.getByRole("radio", { name: "Middle" }).check();
  await expect(result).toContainText("both corners stay round");
  await expect(corners).toHaveText(["corner 12", "corner 12"]);

  await figure.getByRole("radio", { name: "Last" }).check();
  await expect(result).toContainText("leaves room after the last tab");
  await expect(corners).toHaveText(["corner 12", "corner 12"]);
  const max = Number(await scroll.getAttribute("max"));
  // The corner is on its way to square, square, and on its way back.
  for (const [distance, size] of [
    [6, /^corner [5-7](\.\d)?$/],
    [13, "corner 0"],
    [24, /^corner [5-7](\.\d)?$/],
  ] as const) {
    await scroll.fill(String(max - distance));
    await expect(corners).toHaveText(["corner 12", size]);
    await expect(result).toContainText(
      "turns square for it, and round again as the fade hides the tab",
    );
  }
  await scroll.fill(String(max - 60));
  await expect(corners).toHaveText(["corner 12", "corner 12"]);
  await expect(result).toContainText("round again");
});

// Finds the corners of the frame of a sticky tab row that aren't on its outline
// in the drawing.
function getMissedCorners(figure: Locator) {
  return figure.evaluate((element) => {
    const row = element.querySelector(".ui-tab-row");
    const line = element.querySelector<SVGPathElement>(
      "svg > path[stroke-width='2']",
    );
    if (!row || !line) return ["no frame"];
    const frame = getComputedStyle(row, "::after");
    const rowRect = row.getBoundingClientRect();
    const stage = line.ownerSVGElement?.getBoundingClientRect();
    const read = (value: string) => Number.parseFloat(value) || 0;
    const left = rowRect.left - (stage?.left ?? 0) + read(frame.left);
    const top = rowRect.top - (stage?.top ?? 0) + read(frame.top);
    const right = left + read(frame.width);
    const bottom = top + read(frame.height);
    // The middle of the curve of a corner is this part of its radius away from
    // both sides.
    const inset = 1 - Math.SQRT1_2;
    const corners = {
      topLeft: [left, top, frame.borderTopLeftRadius, 1, 1],
      topRight: [right, top, frame.borderTopRightRadius, -1, 1],
      bottomRight: [right, bottom, frame.borderBottomRightRadius, -1, -1],
      bottomLeft: [left, bottom, frame.borderBottomLeftRadius, 1, -1],
    } as const;
    return Object.entries(corners).flatMap(([name, [x, y, radius, h, v]]) => {
      const distance = read(radius) * inset + 0.5;
      const point = new DOMPoint(x + distance * h, y + distance * v);
      return line.isPointInStroke(point) ? [] : [`${name} ${radius}`];
    });
  });
}

test("the tab row drawing keeps the row and the frame in place", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const figure = await showDrawing(page, "tab row that stays");
  const list = figure.getByRole("tablist", { name: "Recipes" });
  const scroll = figure.getByRole("slider", { name: "Scrolled" });
  const steps = figure.getByRole("checkbox");
  const value = getLabels(figure).filter({ hasText: /^\d+$/ });
  const listRect = await getRect(list);
  const frameHeight = await value.textContent();

  await scroll.press("End");
  await expect(figure.getByText("hidden", { exact: true })).toHaveCount(1);
  await flushFrames(page);
  await expect(value).toHaveText(frameHeight ?? "");
  expect((await getRect(list)).top).toBeCloseTo(listRect.top, 0);

  // The outline goes over each corner of the frame, also of the small ones that
  // it has when the tabs touch the edge of the window.
  const space = figure.getByRole("slider", { name: "Space around" });
  for (const value of ["0", "2"]) {
    await space.fill(value);
    // The outline is whole once the drawing has drawn it.
    await expect.poll(() => getMissedCorners(figure)).toEqual([]);
  }

  // The focus goes back up to a step that the row covers, and the scroll
  // padding brings the step below the row.
  await steps.last().focus();
  for (let i = 1; i < (await steps.count()); i++) {
    await page.keyboard.press("Shift+Tab");
    const step = await getRect(figure.locator(":focus"));
    expect(step.top).toBeGreaterThan(listRect.bottom);
  }

  // The space around the tabs is above the row and below the frame.
  await figure.getByRole("button", { name: /^Cover/ }).click();
  await space.fill("4");
  await expect(value.last()).toHaveText("16");
});

for (const width of [320, 768]) {
  test(`the tab drawings have room for their values at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/tabs/");
    const folder = await showDrawing(page, "folder tab");
    for (const [value, count] of [
      ["0", 2],
      ["6", 3],
      ["24", 3],
    ] as const) {
      await folder.getByRole("slider").fill(value);
      await expectReadableLabels(page, folder, count);
    }

    const strip = await showDrawing(page, "strip of tabs");
    for (const name of ["First", "Middle", "Last"]) {
      await strip.getByRole("radio", { name }).check();
      await flushFrames(page);
      // The names of the hidden tabs show where they have room.
      const count = await getLabels(strip).count();
      expect(count).toBeGreaterThanOrEqual(2);
      await expectReadableLabels(page, strip, count);
      // The sizes of the corners are beside the panel, not over its text.
      const panel = await getRect(strip.locator(".ui-tab-panels"));
      const sizes = getLabels(strip).filter({ hasText: /^(corner )?\d+$/ });
      expect((await getRect(sizes.first())).right).toBeLessThan(panel.left);
      expect((await getRect(sizes.last())).left).toBeGreaterThan(panel.right);
    }

    const sticky = await showDrawing(page, "tab row that stays");
    for (const [name, count] of [
      ["Row", 2],
      ["Frame", 2],
      ["Cover", 3],
      ["Scroll padding", 2],
    ] as const) {
      const part = sticky.getByRole("button", { name: new RegExp(`^${name}`) });
      await part.click();
      await expectReadableLabels(page, sticky, count);
    }
  });
}

// Reads how much of the marks of a drawing shows: of its layer of marks, of one
// of its lines, and of a value.
function getMarks(figure: Locator) {
  return figure.evaluate((element) => {
    const layer = element.querySelector("[aria-hidden]:has(> svg)");
    const line = layer?.querySelector("svg > path:not([stroke-dasharray])");
    const value = layer?.querySelector("[data-mark='text']");
    if (!layer || !line || !value) return null;
    return {
      layer: getComputedStyle(layer).opacity,
      rest: Number.parseFloat(getComputedStyle(line).strokeDashoffset),
      value: getComputedStyle(value).opacity,
    };
  });
}

/** Scrolls until this many pixels of the box of a drawing show. */
async function showPart(page: Page, figure: Locator, pixels: number) {
  await figure.locator("[data-drawing-box]").evaluate((box, pixels) => {
    const { top } = box.getBoundingClientRect();
    const target = top + window.scrollY - window.innerHeight + pixels;
    window.scrollTo({ top: target, behavior: "instant" });
  }, pixels);
  await flushFrames(page);
}

test("a drawing draws its marks once, when enough of it shows", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const figure = page.getByRole("figure", { name: "tab row that stays" });
  // The marks go this slowly to be read on their way.
  const client = await page.context().newCDPSession(page);
  await client.send("Animation.enable");
  await client.send("Animation.setPlaybackRate", { playbackRate: 0.02 });

  // The top of the drawing isn't enough to follow its lines.
  await showPart(page, figure, 60);
  await expect(getLabels(figure).first()).toBeAttached({ timeout: 15_000 });
  await flushFrames(page);
  expect(await getMarks(figure)).toMatchObject({ layer: "0" });

  await showPart(page, figure, 380);
  await expect
    .poll(async () => (await getMarks(figure))?.rest)
    .toBeGreaterThan(100);
  expect(await getMarks(figure)).toMatchObject({ layer: "1", value: "0" });

  await client.send("Animation.setPlaybackRate", { playbackRate: 20 });
  await expect
    .poll(() => getMarks(figure))
    .toEqual({ layer: "1", rest: 0, value: "1" });

  // The marks of another part show at once, and so do the ones of a drawing
  // that a person comes back to.
  await client.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
  await figure.getByRole("button", { name: /^Scroll padding/ }).click();
  const height = getLabels(figure).filter({ hasText: /^\d+$/ });
  await expect(height).toHaveText("60");
  expect(await getMarks(figure)).toEqual({ layer: "1", rest: 0, value: "1" });
  await page.keyboard.press("Home");
  await showPart(page, figure, 60);
  await flushFrames(page);
  expect(await getMarks(figure)).toEqual({ layer: "1", rest: 0, value: "1" });
});

test("the marks of a drawing show at once with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const figure = page.getByRole("figure", { name: "tab row that stays" });
  const client = await page.context().newCDPSession(page);
  await client.send("Animation.enable");
  await client.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
  await showPart(page, figure, 60);
  await expect(getLabels(figure).first()).toBeAttached({ timeout: 15_000 });
  expect(await getMarks(figure)).toEqual({ layer: "1", rest: 0, value: "1" });
});

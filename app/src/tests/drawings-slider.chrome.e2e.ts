/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  expectHeard,
  expectSameHeight,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/slider/";

function getCenter(locator: Locator) {
  return locator.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect();
    return (left + right) / 2;
  });
}

test("the thumb is above the mark of its value, inside the track", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The way of a thumb");
  const place = figure.getByRole("slider", { name: "Place of the thumb" });
  const thickness = figure.getByRole("slider", {
    name: "Thickness of the track",
  });
  const result = figure.getByRole("status");
  const slider = figure.locator(".ui-slider").filter({
    has: page.getByRole("slider", { name: "Place of the thumb" }),
  });
  const thumb = slider.locator(".ui-slider-thumb");
  const marks = slider.locator(".ui-slider-mark");
  await expect(marks).toHaveCount(11);
  for (const { width, stop, text } of [
    { width: "2", stop: "10", text: "the thumb and the track end together" },
    { width: "20", stop: "10", text: "the thumb and the track end together" },
    { width: "32", stop: "16", text: "That leaves 6px around the thumb" },
  ]) {
    await thickness.fill(width);
    await expect(result).toContainText(text);
    // The value, and then the space at both ends of the track.
    for (const [index, value] of ["0", "50", "100"].entries()) {
      await place.fill(value);
      await expect(getLabels(figure)).toHaveText([value, stop, stop]);
      const mark = await getCenter(marks.nth(index * 5));
      await expect
        .poll(async () => Math.abs((await getCenter(thumb)) - mark))
        .toBeLessThan(1);
    }
  }
});

test("the values of the slider drawing stay in view on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The way of a thumb");
  const place = figure.getByRole("slider", { name: "Place of the thumb" });
  const thickness = figure.getByRole("slider", {
    name: "Thickness of the track",
  });
  for (const thicknessKey of ["Home", "End"]) {
    await thickness.press(thicknessKey);
    for (const placeKey of ["Home", "End"]) {
      await place.press(placeKey);
      await expectReadableLabels(page, figure, 3);
    }
  }
});

test("the slider drawing has no values for the native control", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await gotoAndSettle(page, path);
  const figure = page.getByRole("figure", { name: "The way of a thumb" });
  await figure.scrollIntoViewIfNeeded();
  await expect(figure.getByRole("status")).toContainText("the native slider", {
    timeout: 15_000,
  });
  await expect(getLabels(figure)).toHaveCount(0);
});

const keysName = "each key puts the thumb";

/** Reads the label of each arrow, and where the arrow ends on the page. */
async function getArrows(figure: Locator) {
  const labels = await getLabels(figure).allTextContents();
  const ends = await figure.locator("svg path").evaluateAll((paths) =>
    paths.map((path) => {
      const origin = path.closest("svg")?.getBoundingClientRect().left ?? 0;
      // The last line of the head of an arrow ends where the arrow points.
      const [, x] =
        /L([\d.]+) [\d.]+$/.exec(path.getAttribute("d") ?? "") ?? [];
      return origin + Number(x);
    }),
  );
  expect(ends).toHaveLength(labels.length);
  return labels.map((label, index) => ({
    keys: label.split(", "),
    end: ends[index] ?? 0,
  }));
}

test("each key moves the thumb to where its arrow points", async ({ page }) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, keysName);
  const slider = figure.getByRole("slider", { name: "Temperature" });
  const thumb = figure.locator(".ui-slider-thumb");
  const codes: Record<string, string[]> = {
    Right: ["ArrowRight"],
    Up: ["ArrowUp"],
    "Page Up": ["PageUp", "Shift+ArrowRight", "Shift+ArrowUp"],
    End: ["End"],
    Left: ["ArrowLeft"],
    Down: ["ArrowDown"],
    "Page Down": ["PageDown", "Shift+ArrowLeft", "Shift+ArrowDown"],
    Home: ["Home"],
  };
  const list = new Intl.ListFormat("en", { type: "conjunction" });
  // The limits, one step before them, and the middle.
  for (const value of ["10", "11", "20", "29", "30"]) {
    await slider.fill(value);
    await expect(figure.getByRole("status")).toContainText(`From ${value},`);
    await flushFrames(page);
    const arrows = await getArrows(figure);
    const caption = (await figure.getByRole("status").textContent()) ?? "";
    const names = arrows.flatMap(({ keys }) => keys);
    // At a limit, the keys that go past it have no arrow.
    const isLimit = value === "10" || value === "30";
    expect(names).toHaveLength(isLimit ? 4 : 8);
    for (const { keys, end } of arrows) {
      for (const code of keys.flatMap((key) => codes[key] ?? [])) {
        await slider.fill(value);
        await slider.press(code);
        await expect(slider).toBeFocused();
        await expect(slider, `${code} from ${value}`).not.toHaveValue(value);
        const next = await slider.inputValue();
        expect(caption).toMatch(
          new RegExp(`${list.format(keys)} (go to|goes to|to) ${next}\\b`),
        );
        await expect
          .poll(async () => Math.abs((await getCenter(thumb)) - end))
          .toBeLessThan(1);
      }
    }
  }
});

test("the keys drawing says what the browser gives for the slider", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, keysName);
  const slider = figure.getByRole("slider", { name: "Temperature" });
  const format = figure.getByRole("switch", { name: "format" });
  await expectHeard(figure, slider, ["Temperature", "slider", "20 °C"]);
  await expectSameHeight(figure, () => format.uncheck());
  await slider.press("ArrowRight");
  await expectHeard(figure, slider, ["Temperature", "slider", "21"]);
});

for (const [width, fontSize] of [
  [1280, 16],
  [1280, 24],
  [320, 16],
  [320, 20],
] as const) {
  test(`the keys drawing has room for its labels at ${width}px with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, keysName);
    const slider = figure.getByRole("slider", { name: "Temperature" });
    const getHeight = () =>
      figure.evaluate((element) => element.getBoundingClientRect().height);
    const height = await getHeight();
    for (const [value, count] of [
      ["10", 3],
      ["11", 4],
      ["12", 5],
      ["13", 6],
      ["15", 6],
      ["20", 6],
      ["25", 6],
      ["27", 6],
      ["28", 5],
      ["29", 4],
      ["30", 3],
    ] as const) {
      await slider.fill(value);
      await expect(figure.getByRole("status")).toContainText(`From ${value},`);
      await expectReadableLabels(page, figure, count);
      expect(await getHeight()).toBe(height);
    }
    const format = figure.getByRole("switch", { name: "format" });
    await expectSameHeight(figure, () => format.uncheck());
  });
}

test("the keys drawing has no arrows for the native control", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, keysName);
  await expect(getLabels(figure)).toHaveCount(0);
  await expect(figure.getByRole("status")).toContainText("From 20,");
});

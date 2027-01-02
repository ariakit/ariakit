/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  expectHeard,
  expectSameHeight,
  showHeardDrawing,
  getBrowserHeard,
  getHeard,
} from "./drawings-heard.e2e-helper.ts";
import { expectKeys } from "./drawings-keys.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/radio/";

test("the space of a radio label is larger than the one of the radios", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The space in a group");
  const labels = getLabels(figure);
  const gap = figure.getByRole("slider", { name: "Gap of the groups" });
  // The radios, and then the cards, which get one step more. The second value
  // is two thirds of the first one.
  await expect(labels).toHaveText(["12", "8", "16", "10.7"]);
  await gap.press("Home");
  await expect(labels).toHaveText(["4", "2.7", "8", "5.3"]);
  await gap.press("End");
  await expect(labels).toHaveText(["20", "13.3", "24", "16"]);
});

test("a segmented control has the height of the button beside it", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "A segmented control");
  const labels = getLabels(figure);
  const result = figure.getByRole("status");
  const corner = figure.getByRole("slider", { name: "Corner" });
  // The button, a segment, and the corners of the surface and of the segment.
  await expect(labels).toHaveText(["40", "36", "corner 10", "corner 8"]);
  await expect(result).toContainText(
    "the control is 40px, and the button is 40px.",
  );
  await corner.press("End");
  await expect(labels).toHaveText(["40", "36", "corner 18", "corner 16"]);
  await corner.press("Home");
  await expect(labels).toHaveText(["40", "36", "corner 4", "corner 2"]);
  await expect(result).toContainText(
    "The corner of the control is 2px larger.",
  );
  await figure.getByRole("switch", { name: "Surface" }).uncheck();
  await expect(labels).toHaveText(["40", "40", "corner 2"]);
  await expect(result).toContainText(
    "Its segments are 40px tall, and the button is 40px.",
  );
});

test("the values of the radio drawings stay in view on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const spacing = await showDrawing(page, "The space in a group");
  const gap = spacing.getByRole("slider", { name: "Gap of the groups" });
  const segments = await showDrawing(page, "A segmented control");
  const corner = segments.getByRole("slider", { name: "Corner" });
  for (const key of ["Home", "End"]) {
    await gap.press(key);
    await expectReadableLabels(page, spacing, 4);
    await corner.press(key);
    await expectReadableLabels(page, segments, 4);
  }
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 320, height: 800 },
]) {
  test(`the radio drawings have room for a larger font at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await gotoAndSettle(page, path);
    await page.addStyleTag({ content: "html { font-size: 20px !important }" });
    const spacing = await showDrawing(page, "The space in a group");
    await expect(getLabels(spacing)).toHaveText(["15", "10", "20", "13.3"]);
    await expectReadableLabels(page, spacing, 4);
    const groups = spacing.getByRole("radiogroup");
    await expect(groups).toHaveCount(2);
    for (const group of await groups.all()) {
      // The stage cuts off what has no room.
      await group.scrollIntoViewIfNeeded();
      await expect(group).toBeInViewport({ ratio: 1 });
    }
    const segments = await showDrawing(page, "A segmented control");
    await expect(getLabels(segments).first()).toHaveText("50");
    await expect(segments.getByRole("status")).toContainText(
      "the control is 50px, and the button is 50px.",
    );
    await expectReadableLabels(page, segments, 4);
    // The rest of the control can be cut off, but not the measured corner.
    await expect(
      segments.getByRole("radio", { name: "List" }),
    ).toBeInViewport();
  });
}

const heardName = "What a screen reader reads for four kinds of cards";

/** Finds the card around a radio, which takes the click. */
function getCard(figure: Locator, name: string) {
  const radio = figure.page().getByRole("radio", { name, exact: true });
  return figure.locator("label").filter({ has: radio });
}

test("the radio cards say what the browser gives for each one", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showHeardDrawing(page, heardName);
  const radios = {
    Plan: [
      ["Pro Popular", "radio button", "checked", "2 of 2", "20 projects"],
      ["Hobby", "radio button", "checked", "1 of 2", "1 project"],
    ],
    Color: [
      ["Sage", "radio button", "checked", "1 of 3"],
      ["Navy", "radio button", "checked", "2 of 3"],
      ["Rust", "radio button", "checked", "3 of 3"],
    ],
    View: [
      ["Grid", "radio button", "checked", "2 of 2"],
      ["List", "radio button", "checked", "1 of 2"],
    ],
  };
  const rows = figure.getByRole("listitem");
  for (const [group, lines] of Object.entries(radios)) {
    const row = rows.filter({
      has: page.getByRole("radiogroup", { name: group }),
    });
    for (const heard of lines) {
      const [name = ""] = heard;
      await getCard(figure, name).click();
      await expectHeard(
        row,
        row.getByRole("radio", { name, exact: true }),
        heard,
      );
    }
  }
  await expectHeard(
    rows.last(),
    figure.getByRole("radio", { name: "Same day" }),
    [
      "Same day",
      "radio button",
      "not checked",
      "unavailable",
      "1 of 1",
      "Not available for 94107",
    ],
  );
});

for (const width of [1280, 320]) {
  test(`the rows of the radio cards keep their height at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showHeardDrawing(page, heardName);
    for (const name of ["Hobby", "Navy", "List"]) {
      await expectSameHeight(figure, () => getCard(figure, name).click());
    }
  });
}

const componentPath = "/react/components/radio/";
const keysName = "each key goes from a radio";
const fruits = ["Apple", "Orange", "Cherry", "Grape", "Mango"];

for (const disabled of [false, true]) {
  test(`the keys follow the radio drawing with disabled ${disabled}`, async ({
    page,
  }) => {
    await gotoAndSettle(page, componentPath);
    const figure = await showDrawing(page, keysName);
    const getRadio = (name: string) => figure.getByRole("radio", { name });
    await figure.getByRole("switch", { name: "disabled" }).setChecked(disabled);
    for (const from of fruits) {
      if (disabled && from === "Grape") continue;
      const targets = await expectKeys({
        page,
        figure,
        from,
        keys: ["Up", "Down", "Home", "End"],
        getItem: getRadio,
      });
      const isEnd = from === "Apple" || from === "Mango";
      expect(targets.size).toBe(isEnd ? 3 : 4);
      // The text says that these two do the same.
      for (const [key, same] of [
        ["ArrowLeft", "Up"],
        ["ArrowRight", "Down"],
      ]) {
        if (!key || !same) continue;
        const target = getRadio(targets.get(same) ?? "");
        await getRadio(from).focus();
        await page.keyboard.press(key);
        await expect(target, `${key} from ${from}`).toBeFocused();
        await expect(target).toBeChecked();
      }
    }
  });
}

test("the color cards keep their colors in forced colors mode", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await gotoAndSettle(page, "/react/recipes/radio/");
  const figure = await showHeardDrawing(page, heardName);
  const cards = figure
    .getByRole("radiogroup", { name: "Color" })
    .locator("label");
  await expect(cards).toHaveCount(3);
  // The backgrounds inside each card, where only the swatch has a color.
  const colors = await cards.evaluateAll((cards) =>
    cards.map((card) =>
      Array.from(
        card.querySelectorAll("*"),
        (part) => getComputedStyle(part).backgroundColor,
      ).join(" "),
    ),
  );
  expect(new Set(colors).size).toBe(3);
});

test("the Tab key goes to the checked radio of the radio drawing", async ({
  page,
}) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const mango = figure.getByRole("radio", { name: "Mango" });
  await mango.check();
  await page.keyboard.press("Tab");
  await expect(
    figure.getByRole("switch", { name: "RadioGroupLabel" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(mango).toBeFocused();
});

test("the radio drawing says what the browser gives for each radio", async ({
  page,
}) => {
  await gotoAndSettle(page, componentPath);
  const figure = await showDrawing(page, keysName);
  const expectHeard = async (
    group: string,
    radio: string[],
    position: string,
  ) => {
    await expect
      .poll(() => getHeard(figure))
      .toEqual([
        [group, "radio group"],
        [...radio, position],
      ]);
    expect(await getBrowserHeard(page)).toEqual(radio);
    expect(await getBrowserHeard(page, "[role=radiogroup]")).toEqual([
      group,
      "radio group",
    ]);
  };
  await figure.getByRole("radio", { name: "Cherry" }).focus();
  await expectHeard(
    "Favorite fruit",
    ["Cherry", "radio button", "checked"],
    "3 of 5",
  );
  await figure.getByRole("radio", { name: "Apple" }).focus();
  await expectHeard(
    "Favorite fruit",
    ["Apple", "radio button", "not checked"],
    "1 of 5",
  );
  // The same text in another element names nothing.
  await figure.getByRole("switch", { name: "RadioGroupLabel" }).uncheck();
  await expect(figure.getByText("Favorite fruit").first()).toBeVisible();
  await figure.getByRole("radio", { name: "Cherry" }).focus();
  await expectHeard("no name", ["Cherry", "radio button", "checked"], "3 of 5");
});

// At 360px, only the longest line wraps.
for (const width of [1280, 360, 320]) {
  test(`the radio drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, componentPath);
    const figure = await showDrawing(page, keysName);
    // Next to an end or at it, one label has two keys, and the key of the end
    // itself has none at the end.
    const counts = [2, 3, 4, 3, 2];
    for (const [index, from] of fruits.entries()) {
      await expectSameHeight(figure, () =>
        figure.getByRole("radio", { name: from }).focus(),
      );
      await expect(figure.getByRole("status")).toContainText(`From ${from},`);
      await expectReadableLabels(page, figure, counts[index] ?? 0);
    }
    // The checked radio has the longest line when it's disabled.
    await figure.getByRole("radio", { name: "Grape" }).check();
    await expect(figure.getByRole("status")).toContainText("From Grape,");
    await expectSameHeight(figure, () =>
      figure.getByRole("switch", { name: "disabled" }).check(),
    );
  });
}

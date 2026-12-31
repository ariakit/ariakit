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
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const path = "/react/recipes/combobox/";

test("the combobox focus drawing follows the focus", async ({ page }) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Where the focus is");
  const input = figure.getByRole("combobox", { name: "People" });
  const getPart = (name: string) =>
    figure.getByRole("button", { name: new RegExp(`^${name}`) });
  await getPart("Option").click();
  await expect(figure.getByText("active option")).toBeVisible();
  // The parts only show where the focus goes. They don't take it.
  await expect(input).not.toBeFocused();

  await input.click();
  await page.keyboard.press("ArrowDown");
  await expect(getPart("Option")).toHaveAttribute("aria-pressed", "true");
  await expect(input).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(getPart("Tag")).toHaveAttribute("aria-pressed", "true");
  await expect(figure.getByRole("option", { name: "Omar" })).toBeFocused();
  // Up does nothing on the first tag, so the mark stays there too.
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect(figure.getByRole("option", { name: "Maya" })).toBeFocused();
  await expect(getPart("Tag")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.type("t");
  await expect(getPart("Input")).toHaveAttribute("aria-pressed", "true");
  await expect(input).toBeFocused();
});

// The drawing is a picture of a combobox, so this compares it with a real one.
test("the combobox completion drawing completes like the example", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const to = page.getByRole("combobox", { name: "To", exact: true }).first();
  const getSelection = () =>
    to.evaluate((element) => {
      if (!(element instanceof HTMLInputElement)) return null;
      const { value, selectionStart, selectionEnd } = element;
      return value.slice(selectionStart ?? 0, selectionEnd ?? 0);
    });
  await to.fill("");
  await to.pressSequentially("to");
  await expect.poll(getSelection).toBe("kyo");
  await to.fill("");
  await to.pressSequentially("hn");
  await expect(to).toHaveValue("hn");

  const figure = await showDrawing(page, "What a person types");
  await expect(figure.locator("[data-typed]")).toHaveText("To");
  await expect(figure.locator("[data-completed]")).toHaveText("kyo");
  await figure.getByRole("radio", { name: "Type a code" }).check();
  await expect(figure.locator("[data-typed]")).toHaveText("HN");
  await expect(figure.locator("[data-completed]")).toHaveCount(0);
  await expect(figure.getByRole("status")).toContainText(
    "“Tokyo” doesn’t start with “HN”",
  );
});

test("the combobox drawings keep their values in view on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const focus = await showDrawing(page, "Where the focus is");
  for (const [part, count] of [
    ["Input", 1],
    ["Option", 2],
    ["Tag", 1],
    ["Remove", 2],
  ] as const) {
    await focus.getByRole("button", { name: new RegExp(`^${part}`) }).click();
    await expectReadableLabels(page, focus, count);
  }
  const completion = await showDrawing(page, "What a person types");
  await expectReadableLabels(page, completion, 2);
  await completion.getByRole("slider", { name: "Letters typed" }).press("End");
  await expectReadableLabels(page, completion, 1);
  const corner = await showDrawing(page, "The corner of the popup");
  const padding = corner.getByRole("slider", { name: "Padding of the popup" });
  await expect(corner.getByRole("status")).toHaveText(
    "8px option + 4px around it = 12px popup",
  );
  await expectReadableLabels(page, corner, 2);
  await padding.press("End");
  await expect(corner.getByRole("status")).toHaveText(
    "8px option + 12px around it = 20px popup",
  );
  await expectReadableLabels(page, corner, 2);
});

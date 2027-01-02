/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { getBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import { expectArrows, getHeight } from "./drawings-popup-focus.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/dialog/";

async function showDialogDrawing(page: Page) {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, "when a dialog opens");
  const dialog = figure.locator("[role=dialog]");
  return {
    figure,
    dialog,
    control: figure.getByRole("button", { name: "Write" }),
    dismiss: dialog.locator("[data-dialog-dismiss]").first(),
    field: dialog.locator("textarea"),
    publish: dialog.locator("button", { hasText: "Publish" }),
    getSwitch: (name: string) => figure.getByRole("switch", { name }),
  };
}

test("the keys follow the dialog drawing", async ({ page }) => {
  const { figure, control, dismiss, field, publish, getSwitch } =
    await showDialogDrawing(page);
  // The drawing takes no focus when the page loads.
  await expect(page.locator("body")).toBeFocused();
  for (const [autoFocus, target] of [
    [false, dismiss],
    [true, field],
  ] as const) {
    await getSwitch("autoFocus").setChecked(autoFocus);
    for (const key of ["Enter", "Space"]) {
      await control.focus();
      await expectArrows(figure, control, { Enter: target });
      await page.keyboard.press(key);
      await expect(target).toBeFocused();
      await expectArrows(figure, target, { Escape: control });
      await page.keyboard.press("Escape");
      await expect(control).toBeFocused();
    }
  }
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(publish).toBeFocused();
  await expectArrows(figure, publish, { Escape: control });
  await page.keyboard.press("Escape");
  await expect(control).toBeFocused();
});

test("the dialog drawing says what the browser gives on open", async ({
  page,
}) => {
  const { figure, control, dismiss, getSwitch } = await showDialogDrawing(page);
  const button = ["Write", "button", "opens a dialog", "collapsed"];
  await control.focus();
  await expect.poll(() => getHeard(figure)).toEqual([button]);
  expect(await getBrowserHeard(page)).toEqual(button);

  for (const [hasHeading, hasDescription] of [
    [true, true],
    [true, false],
    [false, true],
  ] as const) {
    await getSwitch("DialogHeading").setChecked(hasHeading);
    await getSwitch("DialogDescription").setChecked(hasDescription);
    await control.focus();
    await page.keyboard.press("Enter");
    await expect(dismiss).toBeFocused();
    const dialog = [
      hasHeading ? "New post" : "no name",
      "dialog",
      ...(hasDescription ? ["Everyone can read it."] : []),
    ];
    const focused = ["Dismiss popup", "button"];
    await expect.poll(() => getHeard(figure)).toEqual([dialog, focused]);
    expect(await getBrowserHeard(page, "[role=dialog]")).toEqual(dialog);
    expect(await getBrowserHeard(page)).toEqual(focused);
    await page.keyboard.press("Escape");
  }
});

test("the dialog drawing stays open while a person uses its switches", async ({
  page,
}) => {
  const { figure, dialog, control, dismiss, getSwitch } =
    await showDialogDrawing(page);
  await control.click();
  await expect(dismiss).toBeFocused();
  await getSwitch("DialogHeading").click();
  await expect(dialog).toHaveAttribute("data-open");
  await expect(figure.getByRole("status")).toContainText("name the dialog");
  await expect
    .poll(async () => (await getHeard(figure))[0]?.[0])
    .toBe("no name");
  // A click on the page closes it, and the page can still scroll.
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
  await page.getByRole("heading", { name: "Accessibility" }).click();
  await expect(dialog).not.toHaveAttribute("data-open");
});

test("the dialog drawing doesn't move the focus of a switch", async ({
  page,
}) => {
  const { figure, dialog, control, getSwitch } = await showDialogDrawing(page);
  const heading = getSwitch("DialogHeading");
  await control.click();
  await expect(figure.getByRole("status")).toContainText(
    "the focus goes back to the button",
  );
  await heading.click();
  await expect(dialog).toHaveAttribute("data-open");
  await expect(figure.getByRole("status")).toContainText(
    "the focus stays where it is",
  );
  await expectArrows(figure, control, {});
  await page.keyboard.press("Escape");
  await expect(dialog).not.toHaveAttribute("data-open");
  await expect(heading).toBeFocused();
});

test("the dialog drawing gives the focus back after a click on its text", async ({
  page,
}) => {
  const { figure, dialog, control, getSwitch } = await showDialogDrawing(page);
  await control.click();
  await getSwitch("DialogHeading").click();
  await expect(figure.getByRole("status")).toContainText(
    "the focus stays where it is",
  );
  await figure.getByRole("status").click();
  await expect(page.locator("body")).toBeFocused();
  await expect(dialog).toHaveAttribute("data-open");
  await expect(figure.getByRole("status")).toContainText(
    "the focus goes back to the button",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).not.toHaveAttribute("data-open");
  await expect(control).toBeFocused();
});

test("the dialog drawing reads a clicked dialog once", async ({ page }) => {
  const { figure, dialog, control, dismiss } = await showDialogDrawing(page);
  const height = await getHeight(figure);
  await control.click();
  await expect(dismiss).toBeFocused();
  await dialog.getByText("New post").click();
  await expect(dialog).toBeFocused();
  const heard = ["New post", "dialog", "Everyone can read it."];
  await expect.poll(() => getHeard(figure)).toEqual([heard]);
  expect(await getBrowserHeard(page)).toEqual(heard);
  await expectArrows(figure, dialog, { Escape: control });
  expect(await getHeight(figure)).toBe(height);
});

for (const width of [1280, 320]) {
  test(`the dialog drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const { figure, control, dismiss, field, getSwitch } =
      await showDialogDrawing(page);
    await getSwitch("DialogHeading").uncheck();
    await control.focus();
    await expectReadableLabels(page, figure, 1);
    const height = await getHeight(figure);
    await page.keyboard.press("Enter");
    await expect(dismiss).toBeFocused();
    await expectReadableLabels(page, figure, 1);
    expect(await getHeight(figure)).toBe(height);
    await getSwitch("autoFocus").check();
    await expectReadableLabels(page, figure, 1);
    expect(await getHeight(figure)).toBe(height);

    // A long post doesn't make the line longer.
    await control.focus();
    await page.keyboard.press("Enter");
    await expect(field).toBeFocused();
    for (const [text, line] of [
      ["Hello", "Hello"],
      ["WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW", "WWWWWWWWWWWW…"],
    ] as const) {
      await field.fill(text);
      await expect
        .poll(async () => (await getHeard(figure)).at(-1))
        .toEqual(["Post", "text field", line]);
      expect(await getBrowserHeard(page)).toEqual(["Post", "text field", text]);
      expect(await getHeight(figure)).toBe(height);
    }
  });
}

test("the close button of the dialog drawing is square", async ({ page }) => {
  const { control, dismiss } = await showDialogDrawing(page);
  await control.press("Enter");
  await expect(dismiss).toBeFocused();
  const box = await dismiss.boundingBox();
  expect(box?.width).toBeGreaterThan(0);
  expect(box?.width).toBeCloseTo(box?.height ?? 0, 0);
});

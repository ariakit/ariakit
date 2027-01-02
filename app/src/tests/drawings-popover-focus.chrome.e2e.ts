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

const url = "/react/components/popover/";

async function showPopoverDrawing(page: Page) {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, "when a popover opens");
  const popover = figure.locator("[role=dialog]");
  return {
    figure,
    popover,
    control: figure.getByRole("button", { name: "View invite" }),
    accept: popover.locator("button"),
    reply: figure.getByRole("button", { name: "Reply" }),
    getSwitch: (name: string) => figure.getByRole("switch", { name }),
  };
}

test("the keys follow the popover drawing", async ({ page }) => {
  const { figure, popover, control, accept, reply } =
    await showPopoverDrawing(page);
  await expect(page.locator("body")).toBeFocused();
  for (const key of ["Enter", "Space"]) {
    await control.focus();
    await expectArrows(figure, control, { Enter: accept });
    await page.keyboard.press(key);
    await expect(accept).toBeFocused();
    await expectArrows(figure, accept, { Escape: control, Tab: reply });
    await page.keyboard.press("Escape");
    await expect(control).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(accept).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(reply).toBeFocused();
  await expect(popover).not.toHaveAttribute("data-open");
});

test("the popover drawing says what the browser gives on open", async ({
  page,
}) => {
  const { figure, control, accept, getSwitch } = await showPopoverDrawing(page);
  const button = ["View invite", "button", "opens a dialog", "collapsed"];
  await control.focus();
  await expect.poll(() => getHeard(figure)).toEqual([button]);
  expect(await getBrowserHeard(page)).toEqual(button);

  for (const [hasHeading, hasDescription] of [
    [true, true],
    [true, false],
    [false, true],
  ] as const) {
    await getSwitch("PopoverHeading").setChecked(hasHeading);
    await getSwitch("PopoverDescription").setChecked(hasDescription);
    await control.focus();
    await page.keyboard.press("Enter");
    await expect(accept).toBeFocused();
    const popover = [
      hasHeading ? "Team meeting" : "no name",
      "dialog",
      ...(hasDescription ? ["Friday at 10:00"] : []),
    ];
    const focused = ["Accept", "button"];
    await expect.poll(() => getHeard(figure)).toEqual([popover, focused]);
    expect(await getBrowserHeard(page, "[role=dialog]")).toEqual(popover);
    expect(await getBrowserHeard(page)).toEqual(focused);
    await page.keyboard.press("Escape");
  }
});

test("the popover drawing doesn't move the focus of a switch", async ({
  page,
}) => {
  const { figure, popover, control, getSwitch } =
    await showPopoverDrawing(page);
  const heading = getSwitch("PopoverHeading");
  await control.click();
  await expect(figure.getByRole("status")).toContainText(
    "the focus goes back to the button",
  );
  await heading.click();
  await expect(popover).toHaveAttribute("data-open");
  await expect(figure.getByRole("status")).toContainText(
    "the focus stays where it is",
  );
  await expectArrows(figure, control, {});
  await page.keyboard.press("Escape");
  await expect(popover).not.toHaveAttribute("data-open");
  await expect(heading).toBeFocused();
});

test("the popover drawing gives the focus back after a click on its text", async ({
  page,
}) => {
  const { figure, popover, control, getSwitch } =
    await showPopoverDrawing(page);
  await control.click();
  await getSwitch("PopoverHeading").click();
  await expect(figure.getByRole("status")).toContainText(
    "the focus stays where it is",
  );
  await figure.getByRole("status").click();
  await expect(page.locator("body")).toBeFocused();
  await expect(popover).toHaveAttribute("data-open");
  await expect(figure.getByRole("status")).toContainText(
    "the focus goes back to the button",
  );
  await page.keyboard.press("Escape");
  await expect(popover).not.toHaveAttribute("data-open");
  await expect(control).toBeFocused();
});

test("the popover drawing follows a click on the popover", async ({ page }) => {
  const { figure, popover, control, accept } = await showPopoverDrawing(page);
  const height = await getHeight(figure);
  await control.click();
  await expect(accept).toBeFocused();
  await popover.getByText("Team meeting").click();
  await expect(popover).toBeFocused();
  const heard = ["Team meeting", "dialog", "Friday at 10:00"];
  await expect.poll(() => getHeard(figure)).toEqual([heard]);
  expect(await getBrowserHeard(page)).toEqual(heard);
  await expectArrows(figure, popover, { Escape: control });
  await expect(figure.getByRole("status")).not.toContainText("Tab");
  expect(await getHeight(figure)).toBe(height);
  // The Tab key stays in the popover.
  await page.keyboard.press("Tab");
  await expect(accept).toBeFocused();
});

for (const width of [1280, 320]) {
  test(`the popover drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const { figure, control, accept, getSwitch } =
      await showPopoverDrawing(page);
    await getSwitch("PopoverHeading").uncheck();
    await control.focus();
    await expectReadableLabels(page, figure, 1);
    const height = await getHeight(figure);
    await page.keyboard.press("Enter");
    await expect(accept).toBeFocused();
    await expect(figure.getByRole("status")).toContainText("PopoverHeading");
    await expectReadableLabels(page, figure, 2);
    expect(await getHeight(figure)).toBe(height);
  });
}

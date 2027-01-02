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
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

const path = "/react/components/popover/";
const name = "A popover over the edge of a scroll area";

testDoDontFit(path, {
  [name]: {
    do: "Set portal on a popover in a scroll area.",
    dont: "Leave the popover in the scroll area.",
  },
});

/** Measures the open popover of a scene, its button, and its scroll area. */
async function measure(scene: Locator) {
  await expect(scene.getByRole("dialog")).toHaveAttribute("data-open");
  return scene.evaluate((element) => {
    const area = element.querySelector("ul");
    const button = area?.querySelector("button");
    const popover = element.querySelector("[role=dialog]");
    const sceneWindow = element.querySelector(".overflow-clip");
    if (!area || !button || !popover || !sceneWindow) {
      throw new Error("Missing element");
    }
    const box = popover.getBoundingClientRect();
    const buttonBox = button.getBoundingClientRect();
    return {
      isInArea: area.contains(popover),
      // The space between the button and the popover.
      gap: box.top - buttonBox.bottom,
      // From the top of the area to the bottom of the button.
      buttonInArea: buttonBox.bottom - area.getBoundingClientRect().top,
      overEdge: box.bottom - area.getBoundingClientRect().bottom,
      roomBelow: sceneWindow.getBoundingClientRect().bottom - box.bottom,
      hiddenWidth: area.scrollWidth - area.clientWidth,
      lastScroll: area.scrollHeight - area.clientHeight - area.scrollTop,
    };
  });
}

/** Checks that a popover in a scene doesn't stop the scroll of the page. */
async function expectPageScroll(page: Page, popover: Locator) {
  const getScroll = () => page.evaluate(() => window.scrollY);
  // On the first line, which the scroll area doesn't cut off.
  await popover.hover({ position: { x: 20, y: 20 } });
  // The hover can scroll the page too, so the start comes after it.
  const start = await getScroll();
  // The scroll area around a popover takes the first steps, until its end.
  await expect(async () => {
    await page.mouse.wheel(0, 40);
    await expect.poll(getScroll, { timeout: 500 }).toBeGreaterThan(start);
  }).toPass({ timeout: 5000 });
}

test("the scroll area cuts off only the popover inside it", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, name);
  const popoverName = { name: "Note for Pottery" };
  const goodPopover = good.getByRole("dialog", popoverName);
  const badPopover = bad.getByRole("dialog", popoverName);

  // Both are open from the start, and leave the page alone.
  await expect(goodPopover).toBeVisible();
  await expect(badPopover).toBeVisible();
  await expect(page.locator("body")).toBeFocused();

  await expectPageScroll(page, goodPopover);

  for (const [width, fontSize] of [
    [1440, 16],
    [320, 16],
    [320, 24],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = `${size}px`;
    }, fontSize);
    for (const scene of [good, bad]) {
      const area = scene.getByRole("list");
      await area.evaluate((element) => element.scrollTo(0, 0));
      // Ariakit places the popover again after the page changes.
      await expect(async () => {
        const start = await measure(scene);
        expect(start.isInArea).toBe(scene === bad);
        expect(start.gap).toBeGreaterThan(7);
        expect(start.gap).toBeLessThan(10);
        // The button in the popover is outside of the area.
        expect(start.overEdge).toBeGreaterThan(40);
        expect(start.roomBelow).toBeGreaterThan(8);
        expect(start.hiddenWidth).toBe(0);
      }).toPass({ timeout: 5000 });

      await area.evaluate((element) => {
        element.scrollTo(0, element.scrollHeight);
      });
      await expect(async () => {
        const end = await measure(scene);
        expect(end.lastScroll).toBeLessThanOrEqual(1);
        expect(end.gap).toBeGreaterThan(7);
        expect(end.gap).toBeLessThan(10);
        expect(end.buttonInArea).toBeGreaterThan(8);
      }).toPass({ timeout: 5000 });
    }
  }

  await expectPageScroll(page, badPopover);

  for (const scene of [good, bad]) {
    const popover = scene.getByRole("dialog", popoverName);
    const note = scene.getByRole("button", { name: "Note" });
    const close = popover.getByRole("button", { name: "Got it" });
    await close.click();
    await expect(popover).toBeHidden();
    await expect(note).toBeFocused();
    await note.press("Enter");
    await expect(close).toBeFocused();
    // The popover stays next to its button for the Tab key, also in a portal.
    await page.keyboard.press("Shift+Tab");
    await expect(note).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(close).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(note).toBeFocused();
  }
});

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

const recipePath = "/react/recipes/dialog/";
const componentPath = "/react/components/dialog/";
const answers = "A question whose buttons";
const message = "A message beside the button";

testDoDontFit(recipePath, {
  [answers]: {
    do: "Name each button after what it does.",
    dont: "Use “Cancel” and “OK”.",
  },
});

testDoDontFit(componentPath, {
  [message]: {
    do: "Show a message on the page.",
    dont: "Open a dialog for it.",
  },
});

/** Checks that the small window of a scene doesn't cut off its dialog. */
async function expectWholeDialog(scene: Locator) {
  const dialog = scene.getByRole("dialog");
  await expect(dialog).toHaveAttribute("data-open");
  const sizes = await dialog.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const frame = element.closest(".contain-content")?.getBoundingClientRect();
    if (!frame) throw new Error("Missing window");
    // The content can go into the padding, and past it, without a scroll.
    const content = element.lastElementChild?.getBoundingClientRect();
    if (!content) throw new Error("Missing content");
    const { paddingBottom } = getComputedStyle(element);
    return {
      room: box.bottom - content.bottom - Number.parseFloat(paddingBottom),
      above: box.top - frame.top,
      below: frame.bottom - box.bottom,
    };
  });
  expect(sizes.room).toBeGreaterThan(-0.5);
  expect(sizes.above).toBeGreaterThan(8);
  expect(sizes.below).toBeGreaterThan(8);
}

/** Checks that the small window of a scene doesn't cut off its page. */
async function expectWholePage(scene: Locator) {
  const title = scene.getByText("Your team", { exact: true });
  const sizes = await title.evaluate((element) => {
    // The box with the padding, which also has to fit.
    const box = element.parentElement?.getBoundingClientRect();
    const frame = element.closest(".contain-content")?.getBoundingClientRect();
    if (!box || !frame) throw new Error("Missing page or window");
    return { above: box.top - frame.top, below: frame.bottom - box.bottom };
  });
  expect(sizes.above).toBeGreaterThan(0);
  expect(sizes.below).toBeGreaterThan(0);
}

/** Runs the check at the sizes at which the scenes have the most lines. */
async function checkPhones(
  page: Page,
  scenes: Locator[],
  check: (scene: Locator) => Promise<void>,
) {
  for (const [width, fontSize] of [
    [320, 16],
    [320, 24],
    [375, 24],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = `${size}px`;
    }, fontSize);
    for (const scene of scenes) {
      await check(scene);
    }
  }
}

/** Checks that a dialog in a scene doesn't stop the scroll of the page. */
async function expectPageScroll(page: Page, dialog: Locator) {
  const getScroll = () => page.evaluate(() => window.scrollY);
  await dialog.hover();
  // The hover can scroll the page too, so the start comes after it.
  const start = await getScroll();
  await page.mouse.wheel(0, 40);
  await expect.poll(getScroll).toBeGreaterThan(start);
}

test("the answers of both questions do what the page says", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath);
  const { figure, good, bad } = await showDoDont(page, answers);
  // The questions are open from the start, and leave the page alone.
  await expect(page.locator("body")).toBeFocused();
  await expect(figure.getByRole("heading")).toHaveCount(0);
  const question = { name: "Cancel this trip?" };
  const goodDialog = good.getByRole("dialog", question);
  const badDialog = bad.getByRole("dialog", question);
  await expect(goodDialog.getByRole("button")).toHaveText([
    "Keep trip",
    "Cancel trip",
  ]);
  await expect(badDialog.getByRole("button")).toHaveText(["Cancel", "OK"]);
  await expectPageScroll(page, goodDialog);
  await expectPageScroll(page, badDialog);

  const status = good.getByRole("status");
  await goodDialog.getByRole("button", { name: "Cancel trip" }).click();
  await expect(goodDialog).toBeHidden();
  await expect(status).toHaveText("Your trip is canceled");
  // The same button books the trip again, and then asks again.
  const again = good.getByRole("button", { name: "Book again" });
  await expect(again).toBeFocused();
  await again.press("Enter");
  await expect(status).toHaveText("Booked for May 8–10");
  await expect(goodDialog).toBeHidden();
  await page.keyboard.press("Enter");
  const keep = goodDialog.getByRole("button", { name: "Keep trip" });
  await expect(keep).toBeFocused();
  await keep.press("Enter");
  await expect(goodDialog).toBeHidden();
  await expect(status).toHaveText("Booked for May 8–10");
  await good.getByRole("button", { name: "Cancel trip" }).first().click();

  const badStatus = bad.getByRole("status");
  const ask = bad.getByRole("button", { name: "Cancel trip" });
  await badDialog.getByRole("button", { name: "Cancel" }).click();
  await expect(badStatus).toHaveText("Booked for May 8–10");
  await ask.click();
  await badDialog.getByRole("button", { name: "OK" }).click();
  await expect(badStatus).toHaveText("Your trip is canceled");
  await bad.getByRole("button", { name: "Book again" }).click();
  await ask.click();

  await checkPhones(page, [good, bad], expectWholeDialog);
});

test("only the message in the dialog stops people", async ({ page }) => {
  await gotoAndSettle(page, componentPath);
  const { figure, good, bad } = await showDoDont(page, message);
  await expect(page.locator("body")).toBeFocused();
  await expect(figure.getByRole("heading")).toHaveCount(0);

  const status = good.getByRole("status");
  const name = good.getByRole("textbox", { name: "Name" });
  await expect(status).toHaveText("Changes saved");
  await name.fill("Early birds");
  await expect(status).toBeEmpty();
  await good.getByRole("button", { name: "Save" }).click();
  await expect(status).toHaveText("Changes saved");

  const dialog = bad.getByRole("dialog", { name: "Changes saved" });
  const save = bad.getByRole("button", { name: "Save" });
  await expect(dialog).toBeVisible();
  await expectPageScroll(page, dialog);
  // The page behind the dialog doesn't work until the dialog closes.
  const badName = bad.getByRole("textbox", { name: "Name" });
  await badName.focus();
  await expect(badName).not.toBeFocused();
  await bad.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await badName.fill("Early birds");
  await save.click();
  await expect(bad.getByRole("button", { name: "OK" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(save).toBeFocused();
  await save.press("Enter");
  await expectWholePage(good);
  await expectWholePage(bad);
  await checkPhones(page, [good, bad], expectWholePage);
  await checkPhones(page, [bad], expectWholeDialog);
});

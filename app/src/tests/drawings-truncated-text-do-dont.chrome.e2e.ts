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
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

const path = "/react/recipes/truncated-text/";
const name = "Buttons with a fade on the text";

testDoDontFit(path, {
  [name]: {
    do: "Fade the text in the button.",
    dont: "Fade the button itself.",
  },
});

test("only the bad scene fades the buttons, and all of them work", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, name);

  for (const scene of [good, bad]) {
    await expect(scene.getByRole("button")).toHaveCount(3);
    for (const button of await scene.getByRole("button").all()) {
      const text = button.getByText(/\w/);
      const [faded, whole] = scene === good ? [text, button] : [button, text];
      await expect(faded).toHaveCSS("mask-image", /^linear-gradient/);
      await expect(whole).toHaveCSS("mask-image", "none");
    }

    const first = scene.getByRole("button", { name: "Why lighthouse" });
    const second = scene.getByRole("button", { name: "The town that moved" });
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await second.click();
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await expect(first).toHaveAttribute("aria-pressed", "false");
    // The tooltip has the words that the fade hides.
    await page.mouse.move(0, 0);
    await first.hover();
    await expect(page.getByRole("tooltip")).toHaveText(
      "Why lighthouse keepers slept in shifts all winter",
    );
    await page.mouse.move(0, 0);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  }
});

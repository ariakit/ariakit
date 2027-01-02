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
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

const path = "/react/components/radio/";
const name = "Radio buttons for one size";

testDoDontFit(path, {
  [name]: {
    do: "Use radio buttons for one answer.",
    dont: "Use checkboxes for one answer.",
  },
});

test("only the checkboxes allow two sizes", async ({ page }) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, name);
  const radios = good.getByRole("radiogroup", { name: "Size of your shirt" });
  await expect(radios.getByRole("radio", { name: "Small" })).toBeChecked();
  await radios.getByText("Large").click();
  await expect(radios.getByRole("radio", { name: "Large" })).toBeChecked();
  await expect(radios.getByRole("radio", { checked: true })).toHaveCount(1);

  const boxes = bad.getByRole("group", { name: "Size of your shirt" });
  await expect(boxes.getByRole("checkbox", { name: "Small" })).toBeChecked();
  await expect(boxes.getByRole("checkbox", { name: "Large" })).toBeChecked();
  await boxes.getByText("Medium").click();
  await expect(boxes.getByRole("checkbox", { checked: true })).toHaveCount(3);
});

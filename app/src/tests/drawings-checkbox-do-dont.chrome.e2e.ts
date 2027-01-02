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

const path = "/react/recipes/checkbox/";
const name = "A switch that works at once";

testDoDontFit(path, {
  [name]: {
    do: "Apply the change at once.",
    dont: "Make the switch wait for a button.",
  },
});

test("only one of the two switches changes the light at once", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, name);
  const goodSwitch = good.getByRole("switch", { name: "Porch light" });
  await expect(goodSwitch).toBeChecked();
  await expect(good).toContainText("The light is on");
  // The whole card is the switch, so its bulb and its padding work too.
  const card = good.locator("label");
  await good.locator("svg").click();
  await expect(goodSwitch).not.toBeChecked();
  await expect(good).toContainText("The light is off");
  await card.click({ position: { x: 4, y: 4 } });
  await expect(goodSwitch).toBeChecked();
  await expect(good).toContainText("The light is on");

  const badSwitch = bad.getByRole("switch", { name: "Porch light" });
  const save = bad.getByRole("button", { name: "Save" });
  await expect(badSwitch).toBeChecked();
  await expect(bad).toContainText("The light is off");
  await save.click();
  await expect(bad).toContainText("The light is on");
  await bad.locator("label").click();
  await expect(badSwitch).not.toBeChecked();
  await expect(bad).toContainText("The light is on");
  await save.click();
  await expect(bad).toContainText("The light is off");
});

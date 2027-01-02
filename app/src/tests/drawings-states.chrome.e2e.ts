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
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { expectSameHeightWithoutHeard } from "./drawings-heard-room.e2e-helper.ts";
import {
  expectHeard,
  expectSameHeight,
  getHeard,
  showHeardDrawing,
} from "./drawings-heard.e2e-helper.ts";

test("the button drawing says what the browser gives for each button", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/button/");
  const figure = await showHeardDrawing(page, "four kinds of buttons");
  const rows = figure.getByRole("listitem");
  const follow = rows.nth(0).getByRole("button");
  await expectHeard(rows.nth(0), follow, ["Follow", "button"]);
  await follow.click();
  await expectHeard(rows.nth(0), follow, ["Unfollow", "button"]);
  await expectHeard(rows.nth(1), rows.nth(1).getByRole("button"), [
    "Close",
    "button",
  ]);
  const publish = rows.nth(2).getByRole("button");
  await expectHeard(rows.nth(2), publish, ["Publish", "button", "unavailable"]);
  await expectHeard(rows.nth(3), rows.nth(3).getByRole("link"), [
    "Examples",
    "link",
  ]);
  // The Tab key also reaches the button that people can't use.
  await rows.nth(1).getByRole("button").focus();
  await page.keyboard.press("Tab");
  await expect(publish).toBeFocused();
});

test("the loading drawing says what the browser gives for a status", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/button/");
  const figure = await showHeardDrawing(page, "a button that loads");
  const rows = figure.getByRole("listitem");
  const save = rows.nth(0).getByRole("button");
  const line = rows.nth(0).locator("[data-heard]:visible");
  await expectHeard(rows.nth(0), save, ["Save", "button"]);
  await save.press("Enter");
  await expectHeard(line.nth(0).locator(".."), save, [
    "Saving…",
    "button",
    "unavailable",
  ]);
  await expect(save).toBeFocused();
  await expectHeard(
    line.nth(1).locator(".."),
    rows.nth(0).getByRole("status"),
    ["status", "Saving your profile"],
  );
  await expectHeard(
    line.nth(1).locator(".."),
    rows.nth(0).getByRole("status"),
    ["status", "Your profile is saved"],
  );
  await expect(save).toBeFocused();
});

test("the loading drawing says what the browser gives for each icon", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/button/");
  const figure = await showHeardDrawing(page, "a button that loads");
  const rows = figure.getByRole("listitem");
  const subscribe = rows.nth(1).getByRole("button");
  await expectHeard(rows.nth(1), subscribe, ["Subscribe", "button"]);
  await subscribe.click();
  await expectHeard(rows.nth(1), subscribe, [
    "Subscribing…",
    "button",
    "unavailable",
  ]);
  const update = rows.nth(2).getByRole("button");
  await expectHeard(rows.nth(2), update, ["Update", "button", "128 MB"]);
  await update.click();
  for (const percent of [0, 25]) {
    await expectHeard(rows.nth(2), update, [
      "Cancel",
      "button",
      `${percent}% downloaded`,
    ]);
  }
  await update.click();
  await expectHeard(rows.nth(2), update, ["Update", "button", "128 MB"]);
});

test("the checkbox drawing says what the browser gives for each checkbox", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/checkbox/");
  const figure = await showHeardDrawing(page, "three checkboxes");
  const rows = figure.getByRole("listitem");
  const agree = rows.nth(0).getByRole("checkbox");
  await expectHeard(rows.nth(0), agree, ["I agree", "checkbox", "not checked"]);
  await rows.nth(0).getByText("I agree").first().click();
  await expectHeard(rows.nth(0), agree, ["I agree", "checkbox", "checked"]);
  await expectHeard(rows.nth(1), rows.nth(1).getByRole("checkbox"), [
    "Select invoice 1042",
    "checkbox",
    "not checked",
  ]);
  const all = rows.nth(2).getByRole("checkbox", { name: "All fruits" });
  await expectHeard(rows.nth(2), all, [
    "All fruits",
    "checkbox",
    "partly checked",
  ]);
  await rows.nth(2).getByRole("checkbox", { name: "Pears" }).focus();
  await page.keyboard.press("Space");
  await expectHeard(rows.nth(2), all, ["All fruits", "checkbox", "checked"]);
  await all.press("Space");
  await expectHeard(rows.nth(2), all, [
    "All fruits",
    "checkbox",
    "not checked",
  ]);
});

test("the checkbox card drawing says what the browser gives for each row", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/checkbox/");
  const figure = await showHeardDrawing(page, "a card, an error, a limit");
  const heard = figure.locator("[data-heard]:visible");
  const getLine = (index: number) => heard.nth(index).locator("..");
  const warranty = figure.getByRole("checkbox", { name: "Warranty" });
  await expectHeard(getLine(0), warranty, [
    "Warranty $89",
    "checkbox",
    "not checked",
    "Two more years",
  ]);
  const terms = figure.getByRole("checkbox", { name: "I agree" });
  await expectHeard(getLine(1), terms, [
    "I agree to the terms",
    "checkbox",
    "not checked",
    "required",
    "invalid",
    "Check the box to go on.",
  ]);
  await terms.press("Space");
  await expectHeard(getLine(1), terms, [
    "I agree to the terms",
    "checkbox",
    "checked",
    "required",
  ]);
  const carrots = figure.getByRole("checkbox", { name: "Carrots" });
  const status = figure.getByRole("status");
  await expectHeard(getLine(2), carrots, [
    "Carrots",
    "checkbox",
    "not checked",
    "unavailable",
  ]);
  await expectHeard(getLine(3), status, [
    "status",
    "2 of 2 picked. Clear one to pick another.",
  ]);
  await figure.getByRole("checkbox", { name: "Egg" }).press("Space");
  await expectHeard(getLine(2), carrots, [
    "Carrots",
    "checkbox",
    "not checked",
  ]);
  await expectHeard(getLine(3), status, ["status", "1 of 2 picked."]);
  const wifi = figure.getByRole("switch", { name: "Wi-Fi" });
  await expectHeard(getLine(4), wifi, ["Wi-Fi", "switch", "on"]);
  await wifi.press("Space");
  await expectHeard(getLine(4), wifi, ["Wi-Fi", "switch", "off"]);
});

test("the command drawing says what the browser gives for the switch", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/command/");
  const figure = await showHeardDrawing(page, "its role and its state");
  const command = figure.locator("[data-part=command]");
  const role = figure.getByRole("switch", { name: "role" });
  const state = figure.getByRole("switch", { name: "aria-checked" });
  const caption = figure.getByRole("status");
  await expectHeard(figure, command, ["Airplane mode", "switch", "on"]);
  await command.press("Enter");
  await expectHeard(figure, command, ["Airplane mode", "switch", "off"]);
  await command.press("Space");
  await state.uncheck();
  await expectHeard(figure, command, ["Airplane mode", "switch", "off"]);
  await expect(caption).toContainText("Without the state");
  await role.uncheck();
  await expectHeard(figure, command, ["Airplane mode", "text"]);
  await state.check();
  await expectHeard(figure, command, ["Airplane mode", "text"]);
  await expect(caption).toContainText("Without the role");
});

test("the form drawing says what the browser gives for its parts", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/form/");
  const figure = await showHeardDrawing(page, "its field, and its messages");
  const lines = figure.locator("[data-heard]:visible");
  const form = figure.getByRole("form");
  const field = figure.getByRole("textbox");
  const error = "Enter the name of the guest.";
  await expectHeard(lines.nth(0).locator(".."), form, ["Add a guest", "form"]);
  await expectHeard(lines.nth(1).locator(".."), field, [
    "Name",
    "text field",
    "required",
  ]);
  await expect(lines).toHaveCount(2);
  await figure.getByRole("button", { name: "Add" }).click();
  await expect(field).toBeFocused();
  await expectHeard(lines.nth(1).locator(".."), field, [
    "Name",
    "text field",
    "required",
    "invalid",
    error,
  ]);
  await expectHeard(lines.nth(2).locator(".."), figure.getByRole("alert"), [
    "alert",
    error,
  ]);
  await field.fill("Maya");
  await expectHeard(lines.nth(1).locator(".."), field, [
    "Name",
    "text field",
    "Maya",
    "required",
  ]);
  await field.press("Enter");
  await expectHeard(lines.nth(2).locator(".."), figure.getByRole("status"), [
    "status",
    "The guest was added.",
  ]);
  // The empty field shows no error until people press Add again.
  await field.press("Tab");
  await expect(figure.getByRole("button", { name: "Add" })).toBeFocused();
  await expect(figure.getByRole("alert")).toBeEmpty();
  await page.keyboard.press("Enter");
  await expectHeard(lines.nth(2).locator(".."), figure.getByRole("alert"), [
    "alert",
    error,
  ]);
  await expect(figure.getByText("The guest was added.")).toHaveCount(0);
});

test("the group drawing says what the browser gives for its parts", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/group/");
  const figure = await showHeardDrawing(page, "a group and a checkbox");
  const lines = figure.locator("[data-heard]:visible");
  const group = figure.getByRole("group");
  const label = figure.getByRole("switch", { name: "GroupLabel" });
  const mentions = figure.getByRole("checkbox", { name: "Mentions" });
  await expectHeard(lines.nth(0).locator(".."), group, [
    "Email me about",
    "group",
  ]);
  await expectHeard(
    lines.nth(1).locator(".."),
    figure.getByRole("checkbox", { name: "Comments" }),
    ["Comments", "checkbox", "checked"],
  );
  await figure.getByRole("checkbox", { name: "Comments" }).focus();
  await page.keyboard.press("Tab");
  await expect(mentions).toBeFocused();
  await expectHeard(lines.nth(1).locator(".."), mentions, [
    "Mentions",
    "checkbox",
    "not checked",
  ]);
  await label.uncheck();
  await expectHeard(lines.nth(0).locator(".."), group, ["no name", "group"]);
  await expect(figure.getByRole("status")).toContainText("Without the label");
});

for (const { width, font } of [
  { width: 1280, font: 16 },
  { width: 320, font: 16 },
  { width: 320, font: 20 },
]) {
  test(`the lines of the group drawing have room at ${width}px with ${font}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/components/group/");
    await page.addStyleTag({
      content: `html { font-size: ${font}px !important }`,
    });
    const figure = await showHeardDrawing(page, "a group and a checkbox");
    const label = figure.getByRole("switch", { name: "GroupLabel" });
    for (const hasLabel of [true, false]) {
      if (!hasLabel) {
        await expectSameHeight(figure, () => label.uncheck());
      }
      for (const option of ["Comments", "New followers"]) {
        await figure.getByRole("checkbox", { name: option }).focus();
        await expect
          .poll(async () => (await getHeard(figure)).at(1)?.at(0))
          .toBe(option);
        await expectSameHeightWithoutHeard(figure);
      }
    }
  });
}

const actions: {
  page: string;
  name: string;
  act: (figure: Locator) => Promise<void>;
}[] = [
  {
    page: "recipes/button",
    name: "a button that loads",
    act: (figure) => figure.getByRole("button", { name: "Save" }).click(),
  },
  {
    page: "recipes/checkbox",
    name: "a card, an error, a limit",
    act: async (figure) => {
      await figure.getByRole("checkbox", { name: "I agree" }).check();
      // The card covers its checkbox.
      await figure.getByText("Egg", { exact: true }).click();
    },
  },
  {
    page: "components/button",
    name: "four kinds of buttons",
    act: (figure) => figure.getByRole("button", { name: "Follow" }).click(),
  },
  {
    page: "components/checkbox",
    name: "three checkboxes",
    act: (figure) => figure.getByRole("checkbox", { name: "Pears" }).check(),
  },
  {
    page: "components/command",
    name: "its role and its state",
    act: (figure) => figure.getByRole("switch", { name: "role" }).uncheck(),
  },
  {
    page: "components/form",
    name: "its field, and its messages",
    act: (figure) => figure.getByRole("button", { name: "Add" }).click(),
  },
  {
    page: "components/group",
    name: "a group and a checkbox",
    act: (figure) =>
      figure.getByRole("checkbox", { name: "New followers" }).check(),
  },
];

for (const { page: id, name, act } of actions) {
  for (const width of [1280, 320]) {
    test(`the ${id} drawing keeps its height at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoAndSettle(page, `/react/${id}/`);
      const figure = await showHeardDrawing(page, name);
      await expectSameHeight(figure, () => act(figure));
    });
  }
}

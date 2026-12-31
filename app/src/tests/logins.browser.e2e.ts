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
import { test } from "#app/test-utils/fixtures.ts";
import {
  addPendingCheckout,
  addPurchase,
  changeAccount,
  createVisitor,
  expect,
  getSignOut,
  signUp,
} from "./account.e2e-helper.ts";
import { signInCli } from "./cli.e2e-helper.ts";

function getMachine(page: Page, name: string) {
  return page
    .getByRole("list", { name: "Machines" })
    .getByRole("listitem")
    .filter({ hasText: name });
}

test("a person signs out programs on the account page", async ({
  page,
  request,
}) => {
  // The sign-in takes long on CI.
  test.slow();
  const email = await createVisitor(page);
  await signUp(page, email);
  addPurchase(email, "personal");
  await page.reload();
  const connect = page.getByRole("heading", { name: "Connect your agent" });
  await expect(connect).toBeVisible();
  await signInCli(page, request, "Linux");
  await signInCli(page, request, "macOS");
  await page.goto("/plus/");
  const linux = getMachine(page, "Ariakit on Linux");
  const mac = getMachine(page, "Ariakit on macOS");
  await expect(mac).toContainText("Used today");
  await expect(connect).toBeHidden();

  await page.route("**/api/plus/logins", (route) => route.abort(), {
    times: 1,
  });
  await linux.getByRole("button", { name: /^Sign out/ }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "We do not know if this worked. Reload the page to check.",
  );
  await linux.getByRole("button", { name: /^Sign out/ }).click();
  await expect(linux).toBeHidden();
  // The button is gone, so the box has the focus.
  await expect(page.getByRole("region", { name: "Machines" })).toBeFocused();
  await page.reload();
  await expect(mac).toBeVisible();
  await expect(linux).toBeHidden();

  await mac.getByRole("button", { name: /^Sign out/ }).click();
  // Without a machine, the page shows again how to connect one.
  await expect(
    page.getByRole("region", { name: "Connect your agent" }),
  ).toBeFocused();
});

test("a person tells apart two machines with the same system", async ({
  page,
  request,
}) => {
  test.slow();
  const email = await createVisitor(page);
  await signUp(page, email);
  // The command line works without a license, so this person has none.
  await signInCli(page, request, "macOS");
  // The first machine signed in some days before.
  const createdAt = Date.now() - 7 * 24 * 60 * 60 * 1000;
  changeAccount(email, (client, userId) => {
    client
      .prepare(
        "update session set created_at = ?1, updated_at = ?1 where user_id = ?2 and program not null",
      )
      .run(createdAt, userId);
  });
  await signInCli(page, request, "macOS");
  // The person still signs them out while a payment waits for a bank.
  addPendingCheckout(email, "personal");
  await page.goto("/plus/");
  await expect(getSignOut(page)).toBeVisible();
  const machines = getMachine(page, "Ariakit on macOS");
  await expect(machines).toHaveCount(2);
  // The day in the time zone of the browser.
  const day = await page.evaluate(
    (time) =>
      new Date(time).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
    createdAt,
  );
  await page
    .getByRole("button", {
      name: new RegExp(`^Sign out.+Signed in on ${day},`),
    })
    .click();
  await expect(machines).toHaveCount(1);
  await expect(machines).toContainText("Used today");
});

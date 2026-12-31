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
import { routePhotos } from "#app/test-utils/photos.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  addPromotion,
  addPurchase,
  createBuyer,
  createPricedVisitor,
  createVisitor,
  expect,
  getSignOut,
  signIn,
  waitForScripts,
} from "./account.e2e-helper.ts";
import { getCard, getCodeButton } from "./preview-card-panel.e2e-helper.ts";

test.beforeEach(({ page }) => routePhotos(page));

function getPlan(page: Page, name: "Free" | "Personal" | "Team") {
  return page.getByRole("main").getByRole("group", { name, exact: true });
}

function getTitle(page: Page, name: string) {
  return page.getByRole("heading", { level: 1, name });
}

test("a visitor goes from the top bar to the payment of a team", async ({
  page,
}) => {
  test.slow();
  await createPricedVisitor(page);
  await page.goto("/");
  const banner = page.getByRole("banner");
  await banner.getByRole("link", { name: "Plus", exact: true }).click();
  await expect(page).toHaveURL("/plus/");
  await expect(getTitle(page, "Let your agent build it")).toBeVisible();
  // The page needs no link to itself in the top bar, and a person with an
  // account needs the sign-in.
  await expect(banner.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/sign-in/",
  );

  await waitForScripts(page);
  await page.getByRole("link", { name: "See prices" }).click();
  await expect(getPlan(page, "Personal")).toContainText("$267");
  await expect(getPlan(page, "Personal")).toBeInViewport();
  const team = getPlan(page, "Team");
  await expect(team).toContainText("$789");
  await expect(team).toContainText("once, plus tax");
  await team.getByRole("link", { name: "Get Team" }).click();
  await expect(page).toHaveURL("/plus/checkout/team/sign-in/");
  await page.getByRole("link", { name: "Back to site" }).click();
  await expect(getTitle(page, "Let your agent build it")).toBeVisible();

  await page.getByRole("link", { name: "Get Ariakit Plus" }).click();
  await expect(page).toHaveURL("/plus/checkout/");
});

test("a visitor starts for free from the page with the prices", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/dialog/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Pricing" })
    .click();
  await expect(page).toHaveURL("/pricing/");
  const current = page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Pricing" });
  await expect(current).toHaveAttribute("aria-current", "page");
  // The plans come right after the title of this page.
  await expect(
    page.getByRole("heading", { level: 2, name: "Personal", exact: true }),
  ).toBeVisible();
  await getPlan(page, "Free")
    .getByRole("link", { name: "Get started" })
    .click();
  await expect(page).toHaveURL("/react/components/getting-started/");
});

test("a person who is signed in sees the account in place of the page about Ariakit Plus", async ({
  page,
}) => {
  test.slow();
  const email = await createBuyer(page);
  await page.goto("/pricing/");
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Plus", exact: true })
    .click();
  await expect(page).toHaveURL("/plus/");
  await expect(getSignOut(page)).toBeVisible();
  // The way back is the page before the account, and not the account itself.
  await page.getByRole("link", { name: "Back to site" }).click();
  await expect(
    getTitle(page, "Start free. Add Plus for the rest."),
  ).toBeVisible();
  await getPlan(page, "Personal").getByRole("link").click();
  await expect(page).toHaveURL("/plus/checkout/personal/payment/");
  // The person has it now, and the checkout does not sell it again.
  await addPurchase(email, "personal");
  await page.goto("/pricing/");
  await getPlan(page, "Personal").getByRole("link").click();
  await expect(page).toHaveURL("/plus/");
  await expect(
    page.getByRole("region", { name: /already have/ }),
  ).toBeVisible();
});

test("a visitor who signs in goes back to the site, and not to the account", async ({
  page,
}) => {
  test.slow();
  const email = await createPricedVisitor(page);
  await page.goto("/plus/");
  await page.getByRole("link", { name: "Get Ariakit Plus" }).click();
  const back = page.getByRole("link", { name: "Back to site" });
  await expect(back).toHaveAttribute("href", "/plus/");
  await signIn(page, email);
  // Only a person who is signed in can change the account.
  await expect(
    page.getByRole("link", { name: /use another account$/ }),
  ).toBeVisible();
  // The account has this address now.
  await expect(back).toHaveAttribute("href", "/");
  // The person keeps the account until the other one signs in.
  await page.getByRole("link", { name: /use another account$/ }).click();
  await expect(page.getByRole("link", { name: /^Continue as/ })).toBeVisible();
  await expect(back).toHaveAttribute("href", "/");
});

test("a link with the code of a promotion keeps it until the checkout", async ({
  page,
}) => {
  test.slow();
  const email = await createBuyer(page);
  const code = `PAGE${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  await addPromotion(email, { percentOff: 25, code });
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  for (const path of ["/pricing/", "/plus/"]) {
    if (path === "/plus/") {
      await page.getByRole("link", { name: "More about Plus" }).click();
    } else {
      await page.goto(`${path}?code=${code}`);
    }
    await expect(page).toHaveURL(`${path}?code=${code}`);
    // 25% off $267 is $200.25, and the site shows no cents.
    await expect(getPlan(page, "Personal")).toContainText("$201");
    await expect(getPlan(page, "Personal")).toContainText("Regular price $267");
    await expect(page.getByText(`25% off ${code}`).first()).toBeVisible();
  }
  await getPlan(page, "Personal").getByRole("link").click();
  await expect(page).toHaveURL(`/plus/checkout/personal/sign-in/?code=${code}`);
  await expect(page.getByText("25% off")).toBeVisible();
});

const HOUR = 60 * 60 * 1000;

test("a price is regular again when its promotion ends", async ({ page }) => {
  test.slow();
  const email = await createBuyer(page);
  const code = `ENDS${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  const expiresAt = Date.now() + HOUR;
  await addPromotion(email, { percentOff: 25, code, expiresAt });
  const response = await page.goto(`/pricing/?code=${code}`);
  // After "Back", the browser must not show the lower price from an old copy.
  expect(response?.headers()).toMatchObject({
    "cache-control": "private, no-store",
  });
  const personal = getPlan(page, "Personal");
  const timer = page.getByRole("timer");
  await expect(personal).toContainText("$201");
  // The seconds change only after the script of the page started.
  await expect(timer).not.toHaveText((await timer.textContent()) ?? "");
  // This fires no timer, as when a computer wakes up.
  await page.clock.setSystemTime(Date.now() + 2 * HOUR);
  await expect(personal).not.toContainText("Regular price");
  await expect(personal).toContainText("$267");
  await expect(timer).toHaveCount(0);
});

test("the countdown of a promotion is right on a computer with a wrong clock", async ({
  page,
}) => {
  test.slow();
  const email = await createBuyer(page);
  const code = `CLOCK${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  const expiresAt = Date.now() + 4.5 * HOUR;
  await addPromotion(email, { percentOff: 25, code, expiresAt });
  await page.clock.setSystemTime(Date.now() + 5 * HOUR);
  await page.goto(`/pricing/?code=${code}`);
  const timer = page.getByRole("timer");
  await expect(timer).toHaveAccessibleName(/^Ends in 4 hours/);
  // The seconds change only after the script of the page read its clock.
  await expect(timer).not.toHaveText((await timer.textContent()) ?? "");
  await expect(timer).toHaveAccessibleName(/^Ends in 4 hours/);
  await expect(getPlan(page, "Personal")).toContainText("$201");
});

test("a sign-in from an example goes back to the same example", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  test.slow();
  const email = await createVisitor(page);
  await gotoAndSettle(page, "/plus/?code=LATER");
  const card = await getCard(page, "File Tabs");
  await getCodeButton(card).click();
  await card.getByRole("link", { name: "Sign in" }).click();
  await signIn(page, email);
  // The other page would show the account now.
  await expect(page).toHaveURL("/pricing/?code=LATER#file-tabs");
  await expect(card).toBeInViewport();
});

test("the phone menu has the prices and the sign-in", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, "/plus/");
  await page.getByRole("button", { name: "Menu, Ariakit Plus" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(
    menu.getByRole("link", { name: "Plus", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(menu.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/sign-in/",
  );
  await menu.getByRole("link", { name: "Pricing" }).click();
  await expect(page).toHaveURL("/pricing/");
  // The other pages have the link to Ariakit Plus, which has the sign-in.
  await page.getByRole("button", { name: "Menu, Pricing" }).click();
  await expect(
    menu.getByRole("link", { name: "Plus", exact: true }),
  ).toBeVisible();
  await expect(menu.getByRole("link", { name: "Sign in" })).toHaveCount(0);
});

test("search engines can find both pages, and no site can frame them", async ({
  page,
}) => {
  await createVisitor(page);
  for (const path of ["/plus/", "/pricing/"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(response?.headers()).toMatchObject({
      "content-security-policy": "frame-ancestors 'self';",
      "x-frame-options": "SAMEORIGIN",
    });
    await expect(page.locator("meta[name=robots]")).toHaveCount(0);
    await expect(page.locator("meta[name=description]")).toHaveAttribute(
      "content",
      /Plus/,
    );
  }
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("the page shows the finished work of the agents and the first answer", async ({
    page,
  }) => {
    await page.goto("/plus/");
    const main = page.getByRole("main");
    await expect(main.getByText("Land and pick up the car")).toBeVisible();
    await expect(main.getByText("Ready", { exact: true })).toBeVisible();
    await expect(main.getByText("They have the MIT license.")).toBeVisible();
    // The scroll would play the scene in this window, and nothing plays now.
    const scene = await main.locator("[data-scene-track]").boundingBox();
    expect(scene?.height).toBeLessThan(900);
  });
});

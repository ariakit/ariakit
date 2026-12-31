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
import { test } from "#app/test-utils/fixtures.ts";
import {
  addInvitation,
  addPaymentResult,
  addPendingCheckout,
  addPurchase,
  addTeam,
  clickMenuItem,
  createVisitor,
  expect,
  getSignOut,
  openAccount,
  signIn,
  signUp,
  waitForScripts,
} from "./account.e2e-helper.ts";

// Cloudflare tells the country of a visitor. This one has its own prices, so
// that the prices of a developer stay as they are.
const COUNTRY = "AQ";

interface PromotionFields {
  percentOff: number;
  code: string;
  expiresAt?: number;
}

/** Opens the sign-in once, and adds the prices to its database. */
async function createBuyer(page: Page) {
  const email = await createVisitor(page, { country: COUNTRY });
  await signUp(page, email);
  const { query } = await openAccount(email);
  for (const [license, amount] of [
    ["personal", 26700],
    ["team", 78900],
  ] as const) {
    await query(
      `insert or ignore into price
        (id, license, currency, country, amount, stripe_price_id, stripe_product_id)
        values (?1, ?2, 'usd', ?3, ?4, ?1, ?1)`,
      `test_${license}`,
      license,
      COUNTRY,
      amount,
    );
  }
  return email;
}

/** A new visitor who sees the prices, because a license needs one. */
async function createPricedVisitor(page: Page) {
  await createBuyer(page);
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  return createVisitor(page, { country: COUNTRY });
}

async function addPromotion(
  email: string,
  { percentOff, code, expiresAt }: PromotionFields,
) {
  const { query } = await openAccount(email);
  await query(
    `insert into promotion
      (id, code, percent_off, expires_at, stripe_promotion_code_id)
      values (?1, ?1, ?2, nullif(?3, ''), ?1)`,
    code,
    percentOff,
    expiresAt ?? "",
  );
}

/** Stands in for Stripe, and returns the license of each new payment. */
async function refusePayments(page: Page) {
  const licenses: string[] = [];
  await page.route("**/api/plus/checkout", (route) => {
    licenses.push(route.request().postDataJSON().license);
    return route.fulfill({ status: 502, json: { error: "stripe" } });
  });
  return licenses;
}

/** Stands in for the parts of Stripe's script that the payment form uses. */
function addStripe() {
  const session = { status: { type: "complete" } };
  const confirm = async () => ({ type: "success", session });
  const actions = { getSession: () => session, confirm };
  const createForm = () => {
    const listeners = new Map<string, (event: object) => void>();
    const mount = (parent: HTMLElement) => {
      const frame = document.createElement("iframe");
      frame.title = "Payment form";
      parent.append(frame);
      document.addEventListener("test:stripe", (event) => {
        const { detail } = event as CustomEvent<string>;
        listeners.get(detail)?.({});
      });
    };
    const on = (name: string, listener: () => void) => {
      listeners.set(name, listener);
    };
    return { mount, on, off() {}, update() {}, destroy() {} };
  };
  const sdk = {
    on() {},
    changeAppearance() {},
    loadActions: async () => ({ type: "success", actions }),
    createForm,
  };
  const unused = () => {};
  const stripe = {
    elements: unused,
    createToken: unused,
    createPaymentMethod: unused,
    confirmCardPayment: unused,
    initCheckoutFormSdk: () => sdk,
  };
  Object.assign(window, { Stripe: () => stripe });
}

/** Opens a payment with the stand-in for Stripe's script. */
async function openPayment(page: Page) {
  await page.route("https://js.stripe.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `(${addStripe.toString()})()`,
    }),
  );
  await page.route("**/api/plus/checkout", (route) =>
    route.fulfill({
      json: {
        sessionId: "cs_test_unknown",
        clientSecret: "cs_test_unknown_secret",
        publishableKey: "pk_test_unknown",
        offer: {
          license: "team",
          currency: "usd",
          amount: 78900,
          credit: 0,
          total: 78900,
          promotion: null,
        },
      },
    }),
  );
  await page.goto("/plus/checkout/team/payment/");
}

/** Waits for the form, and then does what Stripe does in this event. */
async function sendStripeEvent(
  page: Page,
  name: "ready" | "loaderror" | "confirm",
) {
  const frame = page.locator("iframe[title='Payment form']");
  await expect(frame).toBeAttached();
  await page.evaluate((detail) => {
    document.dispatchEvent(new CustomEvent("test:stripe", { detail }));
  }, name);
}

function getLicense(page: Page, name: "Personal" | "Team") {
  return page
    .getByRole("group", { name: "License" })
    .getByRole("link", { name: new RegExp(`^${name}`) });
}

const steps = [
  ["/plus/", "/sign-in/"],
  ["/plus/checkout/", "/plus/checkout/"],
  ["/plus/checkout/team/", "/plus/checkout/team/sign-in/"],
  ["/plus/checkout/team/payment/", "/plus/checkout/team/sign-in/"],
  ["/plus/checkout/personal/sign-in/code/", "/plus/checkout/personal/sign-in/"],
  ["/sign-in/password/", "/sign-in/"],
  ["/device/", "/device/sign-in/"],
] as const;

test("each address leads to the step that a person may see", async ({
  page,
}) => {
  for (const [path, step] of steps) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    // Nobody else may keep the page of a person, or show it in a frame.
    expect(response?.headers()).toMatchObject({
      "cache-control": "private, no-store",
      "x-frame-options": "SAMEORIGIN",
    });
    await expect(page).toHaveURL(step);
  }
  const response = await page.goto("/plus/checkout/company/");
  expect(response?.status()).toBe(404);
});

test("a buyer goes from the license to the payment on one page", async ({
  page,
}) => {
  test.slow();
  const email = await createBuyer(page);
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  await createVisitor(page, { country: COUNTRY });
  const licenses = await refusePayments(page);

  await page.goto("/plus/checkout/");
  await expect(getLicense(page, "Personal")).toContainText("$267");
  const team = getLicense(page, "Team");
  await expect(team).toContainText("$789");
  await expect(team).toContainText("plus tax");
  // The client router keeps this window, and a new page would not.
  await waitForScripts(page);
  await page.evaluate(() => Object.assign(window, { kept: true }));
  await team.click();
  await expect(page).toHaveURL("/plus/checkout/team/sign-in/");
  // Another license closes, and the same link leads back to the choice.
  await expect(getLicense(page, "Personal")).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL("/plus/checkout/");
  await getLicense(page, "Personal").click();
  await expect(page).toHaveURL("/plus/checkout/personal/sign-in/");
  await signIn(page, email);
  await expect(page).toHaveURL("/plus/checkout/personal/payment/");
  await expect(page.getByText("We could not start the payment.")).toBeVisible();
  expect(licenses).toEqual(["personal"]);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.poll(() => licenses).toEqual(["personal", "personal"]);

  // A buyer can pay with another account, and keeps this one until then.
  await page.getByRole("link", { name: /use another account$/ }).click();
  await expect(page).toHaveURL("/plus/checkout/personal/sign-in/?change=1");
  await page.getByRole("link", { name: /^Continue as/ }).click();
  await expect(page).toHaveURL("/plus/checkout/personal/payment/");
  expect(await page.evaluate(() => "kept" in window)).toBe(true);
});

test("a visitor can sign in before the choice of a license", async ({
  page,
}) => {
  test.slow();
  const email = await createPricedVisitor(page);
  const signInPath = "/plus/checkout/sign-in/?code=LATER";
  await page.route(
    `**${signInPath}`,
    (route) => route.fulfill({ contentType: "text/html", body: "At GitHub" }),
    { times: 1 },
  );
  await page.goto("/plus/checkout/?code=LATER");
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(page.getByText("At GitHub")).toBeVisible();
  await expect(page).toHaveURL(signInPath);

  // The page opens at the error, below the licenses.
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.goto(`${signInPath}&error=access_denied`);
  await expect(
    page.getByText("You did not finish the sign-in."),
  ).toBeInViewport();

  await page.goto("/plus/checkout/?code=LATER");
  await signIn(page, email);
  await expect(page).toHaveURL("/plus/checkout/?code=LATER");
  await expect(
    page.getByRole("link", { name: /use another account$/ }),
  ).toBeVisible();
  await expect(getLicense(page, "Personal")).toBeFocused();

  // The choice of a license does not bring back the account that the buyer
  // wants to change.
  await page.getByRole("link", { name: /use another account$/ }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(`new-${email}`);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(
    "/plus/checkout/sign-in/code/?code=LATER&change=1",
  );
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL(
    "/plus/checkout/team/sign-in/code/?code=LATER&change=1",
  );
  await expect(page.getByText(`new-${email}`)).toBeVisible();
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL("/plus/checkout/?code=LATER&change=1");
  await getLicense(page, "Personal").click();
  await expect(page).toHaveURL(
    "/plus/checkout/personal/sign-in/?code=LATER&change=1",
  );
  // Only this button does.
  const goBack = page.getByRole("link", { name: /^Continue as/ });
  await goBack.click();
  await expect(page).toHaveURL("/plus/checkout/personal/payment/?code=LATER");
  await page.goto("/plus/checkout/?code=LATER&change=1");
  await goBack.click();
  await expect(page).toHaveURL("/plus/checkout/?code=LATER");
  await expect(getLicense(page, "Personal")).toBeFocused();
});

test("the page follows a visitor who chooses a license after the sign-in opened", async ({
  page,
}) => {
  test.slow();
  const email = await createPricedVisitor(page);
  const getTop = () => page.evaluate(() => window.scrollY);
  await page.goto("/plus/checkout/sign-in/");
  await waitForScripts(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL("/plus/checkout/team/sign-in/");
  await expect(page.getByRole("textbox", { name: "Email" })).toBeFocused();
  expect(await getTop()).toBeGreaterThan(0);

  // The way back does not wait for the server.
  const answer = Promise.withResolvers<void>();
  await page.route("**/plus/checkout/", async (route) => {
    await answer.promise;
    await route.fallback();
  });
  await getLicense(page, "Team").click();
  await expect.poll(getTop).toBe(0);
  answer.resolve();
  await expect(page).toHaveURL("/plus/checkout/");

  // The code that is on its way also works for the license.
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL("/plus/checkout/sign-in/code/");
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL("/plus/checkout/team/sign-in/code/");
});

test("the move to the next step goes on while the address changes", async ({
  page,
}) => {
  await createPricedVisitor(page);
  await page.evaluate(() => localStorage.setItem("app-theme:mode", "dark"));
  await page.goto("/plus/checkout/");
  await waitForScripts(page);
  await page.evaluate(() => {
    // The browser does this to the page when it leaves its place.
    const breaks: string[] = [];
    document.addEventListener("animationstart", ({ animationName }) => {
      breaks.push(animationName);
    });
    document.addEventListener("transitioncancel", ({ propertyName }) => {
      // The other license closes with this one.
      if (propertyName !== "flex-grow") return;
      breaks.push(propertyName);
    });
    // Without the saved theme for a moment, colors would change too.
    const observer = new MutationObserver((records) => {
      for (const { oldValue } of records) {
        if (oldValue != null) continue;
        breaks.push("data-theme");
      }
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
      attributeOldValue: true,
    });
    Object.assign(window, { breaks });
  });
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL("/plus/checkout/team/sign-in/");
  // The field gets the focus after the move.
  await expect(page.getByRole("textbox", { name: "Email" })).toBeFocused();
  const breaks = await page.evaluate(() => Reflect.get(window, "breaks"));
  expect(breaks).toEqual([]);
});

test("a license works before React takes over the page", async ({ page }) => {
  await createPricedVisitor(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const clicked = Promise.withResolvers<void>();
  await page.route("**/plus-page.react*", async (route) => {
    await clicked.promise;
    await route.fallback();
  });
  await page.goto("/plus/checkout/");
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL("/plus/checkout/team/sign-in/");
  clicked.resolve();
  await waitForScripts(page);
  await expect(page.getByRole("textbox", { name: "Email" })).toBeInViewport();
  expect(errors).toEqual([]);
});

test("a long address stays in its box on a phone", async ({ page }) => {
  await createBuyer(page);
  const email = await createVisitor(page, { country: COUNTRY });
  await page.setViewportSize({ width: 375, height: 800 });
  const box = page.getByRole("region", { name: "Account" });
  const getEnd = async (locator: Locator) => {
    const rect = await locator.boundingBox();
    return (rect?.x ?? Infinity) + (rect?.width ?? 0);
  };
  const expectInside = async (locator: Locator) => {
    await expect(locator).toBeVisible();
    await expect
      .poll(async () => (await getEnd(locator)) - (await getEnd(box)))
      .toBeLessThan(0);
  };
  await page.goto("/plus/checkout/team/sign-in/?change=1");
  await expectInside(page.getByRole("button", { name: /Google$/ }));
  const field = page.getByRole("textbox", { name: "Email" });
  await expectInside(field);
  await field.fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expectInside(page.getByRole("link", { name: "Use another address" }));
  await page.getByRole("link", { name: "Use your password instead" }).click();
  await expectInside(page.getByRole("textbox", { name: "Password" }));
  await expectInside(page.getByRole("link", { name: "Use another address" }));
});

test("a key of the person stops the move to the next step", async ({
  page,
}) => {
  await createPricedVisitor(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/plus/checkout/");
  await waitForScripts(page);
  await getLicense(page, "Team").click();
  await page.waitForFunction(() => window.scrollY > 0);
  await page.keyboard.press("Home");
  // No state tells when the move would have ended.
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole("textbox", { name: "Email" })).not.toBeFocused();
});

test("a link with a code shows what it takes off", async ({ page }) => {
  const email = await createBuyer(page);
  const id = crypto.randomUUID().slice(0, 8).toUpperCase();
  const codes = { good: `GOOD${id}`, old: `OLD${id}` };
  await addPromotion(email, { percentOff: 25, code: codes.good });
  await addPromotion(email, { percentOff: 25, code: codes.old, expiresAt: 1 });

  await page.goto(`/plus/checkout/?code=${codes.good.toLowerCase()}`);
  await expect(page.getByText("25% off")).toBeVisible();
  // 25% off $267 is $200.25, and the site shows no cents.
  await expect(getLicense(page, "Personal")).toContainText("$201");
  await getLicense(page, "Personal").click();
  await expect(page).toHaveURL(
    `/plus/checkout/personal/payment/?code=${codes.good}`,
  );
  await page.goto(`/plus/checkout/?code=${codes.old}`);
  await expect(page.getByText(`${codes.old} has ended`)).toBeVisible();
  await page.goto(`/plus/checkout/?code=TYPO${id}`);
  await expect(page.getByText(`TYPO${id} does not work`)).toBeVisible();
  await expect(getLicense(page, "Personal")).toContainText("$267");

  // The account sells a team to a person who has a license, with the code too.
  await addPurchase(email, "personal");
  await refusePayments(page);
  await page.goto(`/plus/checkout/?code=${codes.good}`);
  await expect(page).toHaveURL(`/plus/?code=${codes.good}`);
  await page.getByRole("button", { name: /your licenses/ }).click();
  const team = page.getByRole("menuitem", { name: /^Team/ });
  // 25% off the $522 that are left after the personal license.
  await expect(team).toContainText("$392");
  await clickMenuItem(page, /^Team/);
  await expect(page).toHaveURL(
    `/plus/checkout/team/payment/?code=${codes.good}`,
  );
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(`/plus/?id=personal&code=${codes.good}`);
  await page.goto(`/plus/checkout/?code=${codes.old}`);
  await expect(
    page.getByRole("region", { name: `${codes.old} has ended` }),
  ).toBeVisible();
});

test("a personal license lowers the price of a team", async ({ page }) => {
  const email = await createBuyer(page);
  await addPurchase(email, "personal");
  await refusePayments(page);
  // The person has one already.
  await page.goto("/plus/checkout/personal/");
  await expect(page).toHaveURL("/plus/");
  const notice = page.getByText("You already have Personal");
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Connect your agent" }),
  ).toBeFocused();
  await page.reload();
  await expect(getSignOut(page)).toBeVisible();
  await expect(notice).toBeHidden();

  await page.getByRole("button", { name: /your licenses/ }).click();
  const team = page.getByRole("menuitem", { name: /^Team/ });
  await expect(team).toContainText("−$267 from Personal");
  await expect(team).toContainText("$522");
  await clickMenuItem(page, /^Team/);
  await expect(page).toHaveURL("/plus/checkout/team/payment/");
  await expect(
    page.getByText("Your Personal license ends when your team starts."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/^[^?]*\/plus\/\?id=personal$/);
});

test("a person who signs in and has a team decides again", async ({ page }) => {
  test.slow();
  const email = await createBuyer(page);
  await addTeam("The first team", [email]);
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  await createVisitor(page, { country: COUNTRY });
  const licenses = await refusePayments(page);
  await page.goto("/plus/checkout/team/");
  await signIn(page, email);
  await expect(page.getByText("You already have Team")).toBeVisible();
  await expect(page).toHaveURL("/plus/");
  expect(licenses).toEqual([]);
  await page.getByRole("link", { name: "Buy another team for $789" }).click();
  await expect(page).toHaveURL("/plus/checkout/team/payment/");
  await expect.poll(() => licenses).toEqual(["team"]);
  // An old page of the person can still ask for another account.
  await page.goto("/plus/checkout/team/sign-in/?change=1");
  const goBack = page.getByRole("link", { name: /^Continue as/ });
  await expect(goBack).toBeVisible();
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL("/plus/checkout/?change=1");
  await expect(getLicense(page, "Personal")).toBeVisible();
  await expect(goBack).toBeVisible();
});

test("a buyer who comes back from a bank sees the new license once", async ({
  page,
}) => {
  const email = await createBuyer(page);
  const membershipId = await addTeam("The first team", [email]);
  await addPaymentResult(page, { buyer: email, membershipId });
  await page.goto("/plus/");
  await expect(
    page.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Invite people" }).click();
  await expect(
    page.getByRole("textbox", { name: /person to invite$/ }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Go to your account" }).click();
  await expect(getSignOut(page)).toBeVisible();
  await expect(page).toHaveURL(`/plus/?id=${membershipId}`);
  await page.goto("/plus/");
  await expect(getSignOut(page)).toBeVisible();

  // The bank confirmed a payment that waited, and its id is gone with it.
  await addPaymentResult(page, { buyer: email, membershipId: "cs_waited" });
  await page.reload();
  await expect(getSignOut(page)).toBeVisible();
});

test("a team that waits for a bank stops a second payment", async ({
  page,
}) => {
  test.slow();
  const email = await createBuyer(page);
  await addPurchase(email, "personal");
  await addPendingCheckout(email, "team");
  const notice = page.getByText(/^Your Team license starts when/);
  await page.reload();
  // The account opens with the license that works, and shows the payment too.
  await expect(notice).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Connect your agent" }),
  ).toBeVisible();
  const licenseButton = page.getByRole("button", { name: /your licenses/ });
  await expect(licenseButton).not.toContainText("Upgrade");
  await licenseButton.click();
  await expect(page.getByRole("menuitem", { name: /^New team/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  await createVisitor(page, { country: COUNTRY });
  const licenses = await refusePayments(page);
  await page.goto("/plus/checkout/team/");
  await signIn(page, email);
  await expect(page).toHaveURL("/plus/");
  await expect(notice).toBeVisible();
  expect(licenses).toEqual([]);
});

test("the account shows a payment that waits for a bank", async ({ page }) => {
  const email = await createBuyer(page);
  await addPendingCheckout(email, "personal");
  await page.reload();
  const notice = page.getByText(/^Your Personal license starts when/);
  await expect(page.getByText("Payment on its way")).toBeVisible();
  await expect(notice).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Connect your agent" }),
  ).toBeHidden();
  // The person cannot pay a second time, and does not have the license yet.
  await page.goto("/plus/checkout/personal/");
  await expect(page).toHaveURL("/plus/");
  await expect(notice).toBeVisible();
  await expect(page.getByText("You already have Personal")).toBeHidden();
});

test("the focus goes to the payment, and not past its form", async ({
  page,
}) => {
  await createBuyer(page);
  await openPayment(page);
  await sendStripeEvent(page, "ready");
  await page.goto("/plus/checkout/");
  await waitForScripts(page);
  await getLicense(page, "Team").click();
  await expect(page).toHaveURL("/plus/checkout/team/payment/");
  await sendStripeEvent(page, "ready");
  const box = page.getByRole("region", { name: "Payment" });
  await expect(box).toBeFocused();
  // The browser goes into the frame of the form.
  await page.keyboard.press("Tab");
  await expect(page.locator("iframe[title='Payment form']")).toBeFocused();
});

test("a long address ends before the button of the header does", async ({
  page,
}) => {
  await createBuyer(page);
  await openPayment(page);
  await sendStripeEvent(page, "ready");
  const box = page.locator("[data-box=account]");
  const link = page.getByRole("link", { name: /use another account$/ });
  const getWidth = async (locator: Locator) =>
    (await locator.boundingBox())?.width ?? 0;
  await expect(link).toBeVisible();
  await expect
    .poll(async () => (await getWidth(box)) - (await getWidth(link)))
    .toBe(2);
});

test("the payment form shows when it is ready", async ({ page }) => {
  await createBuyer(page);
  await openPayment(page);
  const loading = page.getByRole("status", { name: "Preparing the payment" });
  await expect(loading).toBeVisible();
  await sendStripeEvent(page, "ready");
  await expect(loading).toBeHidden();
});

test("a buyer whose browser blocks the payment form can try again", async ({
  page,
}) => {
  await createBuyer(page);
  let blocked = true;
  await openPayment(page);
  // The last route comes first.
  await page.route("https://js.stripe.com/**", (route) =>
    blocked ? route.abort() : route.fallback(),
  );
  await page.reload();
  const error = page.getByText(/^We could not load the payment form/);
  const loading = page.getByRole("status", { name: "Preparing the payment" });
  const tryAgain = page.getByRole("button", { name: "Try again" });
  await expect(error).toBeVisible();
  await expect(loading).toBeHidden();
  blocked = false;
  await tryAgain.click();
  await expect(loading).toBeVisible();
  await expect(error).toBeHidden();
  // The script can load when its frame does not.
  await sendStripeEvent(page, "loaderror");
  await expect(error).toBeVisible();
  await expect(loading).toBeHidden();
  await tryAgain.click();
  await sendStripeEvent(page, "ready");
  await expect(loading).toBeHidden();
  await expect(error).toBeHidden();
});

test("a buyer who paid goes to the return page without an answer", async ({
  page,
}) => {
  await createBuyer(page);
  // Nothing answers, as on a phone that lost its connection.
  await page.route("**/api/plus/complete", () => {});
  // This page asks Stripe again, and says so when that fails too.
  const returnUrl = "/plus/checkout/complete/?session_id=cs_test_unknown";
  await page.route(`**${returnUrl}`, (route) =>
    route.fulfill({ contentType: "text/html", body: "The return page" }),
  );
  await openPayment(page);
  await sendStripeEvent(page, "ready");
  await page.evaluate(() => {
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = () => timeout(1000);
  });
  await sendStripeEvent(page, "confirm");
  await expect(page.getByText("The return page")).toBeVisible();
  await expect(page).toHaveURL(returnUrl);
});

for (const answer of ["an answer", "no answer"]) {
  test(`a buyer who left the payment stays there after ${answer}`, async ({
    page,
  }) => {
    await createBuyer(page);
    const ended = Promise.withResolvers<void>();
    await page.route("**/api/plus/complete", async (route) => {
      await ended.promise;
      if (answer === "no answer") return route.abort();
      const membership = { id: "test", license: "team", owner: true };
      const account = {
        memberships: [{ ...membership, name: "Test", seat: true, people: [] }],
        invitations: [],
        logins: [],
        methods: { providers: [], password: false },
        billing: true,
        readAt: Date.now(),
      };
      return route.fulfill({
        json: { status: "paid", membershipId: "test", account },
      });
    });
    await openPayment(page);
    await sendStripeEvent(page, "ready");
    const asked = page.waitForRequest("**/api/plus/complete");
    await sendStripeEvent(page, "confirm");
    const request = await asked;
    await page.getByRole("link", { name: /use another account$/ }).click();
    const field = page.getByRole("textbox", { name: "Email" });
    await expect(field).toBeVisible();
    await field.fill("grace");
    ended.resolve();
    await request.response().catch(() => null);
    // No state tells that the page got the answer and did nothing.
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL("/plus/checkout/team/sign-in/?change=1");
    await expect(field).toHaveValue("grace");
    await expect(
      page.getByRole("heading", { name: "Welcome to Plus" }),
    ).toBeHidden();
  });
}

test("a person who joined a team can buy another one at once", async ({
  page,
}) => {
  const email = await createBuyer(page);
  await addInvitation(email, "Design");
  const licenses = await refusePayments(page);
  await page.reload();
  await page.getByRole("button", { name: /^Accept/ }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();
  await page.getByRole("button", { name: /your licenses/ }).click();
  await clickMenuItem(page, /^Team Up to/);
  await expect(page).toHaveURL("/plus/checkout/team/payment/");
  await expect(page.getByText("We could not start the payment.")).toBeVisible();
  expect(licenses).toEqual(["team"]);

  // The error of one license does not stop the payment of another one.
  await page.getByRole("button", { name: /your licenses/ }).click();
  await clickMenuItem(page, /^Personal/);
  await expect(page).toHaveURL("/plus/checkout/personal/payment/");
  await expect.poll(() => licenses).toEqual(["team", "personal"]);
});

test("a late answer to an invitation does not replace the payment", async ({
  page,
}) => {
  const email = await createBuyer(page);
  await addInvitation(email, "Design");
  await refusePayments(page);
  await page.reload();
  await waitForScripts(page);
  const answer = Promise.withResolvers<void>();
  await page.route("**/api/plus/account", async (route) => {
    await answer.promise;
    await route.fallback();
  });
  const asked = page.waitForRequest("**/api/plus/account");
  await page.getByRole("button", { name: /^Accept/ }).click();
  const request = await asked;
  await getLicense(page, "Team").click();
  const payment = page.getByText("We could not start the payment.");
  await expect(payment).toBeVisible();
  answer.resolve();
  await request.response();
  // No state tells that the page got the late answer and stayed.
  await page.waitForTimeout(1500);
  await expect(payment).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeHidden();
});

test("a visitor sees the full price when a promotion ends", async ({
  page,
}) => {
  const email = await createBuyer(page);
  await page.context().clearCookies();
  const code = `SOON${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const expiresAt = Date.now() + 12_000;
  await addPromotion(email, { percentOff: 25, code, expiresAt });
  // The clock of a computer is often some seconds ahead.
  await page.addInitScript(() => {
    const { now } = Date;
    Date.now = () => now() + 3000;
  });
  await page.goto(`/plus/checkout/?code=${code}`);
  await expect(getLicense(page, "Personal")).toContainText("$201");
  await expect(page.getByText(`${code} has ended`)).toBeVisible();
  await expect(getLicense(page, "Personal")).toContainText("$267");
});

test("a buyer who has to sign in after the bank sees how it ended", async ({
  page,
}) => {
  test.slow();
  const email = await createBuyer(page);
  const membershipId = "personal";
  await addPurchase(email, membershipId);
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  await createVisitor(page);
  await addPaymentResult(page, { buyer: email, membershipId });
  await page.goto(`/plus/?id=${membershipId}`);
  await expect(page).toHaveURL("/sign-in/");
  await signIn(page, email);
  await expect(
    page.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();

  // Another person who signs in did not pay, also one with the same license.
  await page.getByRole("button", { name: "Go to your account" }).click();
  await getSignOut(page).click();
  await expect(page).toHaveURL("/sign-in/");
  const otherEmail = await createVisitor(page);
  await signUp(page, otherEmail);
  await addPurchase(otherEmail, membershipId);
  await addPaymentResult(page, { buyer: email, membershipId });
  await page.reload();
  await expect(getSignOut(page)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeHidden();
});

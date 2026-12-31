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
  addPromotion,
  addPurchase,
  addTeam,
  clickMenuItem,
  COUNTRY,
  createBuyer,
  createPricedVisitor,
  createVisitor,
  expect,
  getSignOut,
  openAccount,
  openPersonMenu,
  signIn,
  signUp,
  waitForScripts,
} from "./account.e2e-helper.ts";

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

type LicenseName = "Personal" | "Team";

/** The box beside the license, by the name of the step in it. */
function getStep(page: Page, name: "License" | "Account" | "Payment") {
  return page.getByRole("region", { name, exact: true });
}

/** The license with its price, which stays in view in all steps. */
function getOrder(page: Page) {
  return page.getByRole("group", { name: "Your license" });
}

/** Shows a license in the choice, without choosing it. */
async function showLicense(page: Page, name: LicenseName) {
  await waitForScripts(page);
  await page.getByRole("radio", { name: new RegExp(`^${name}`) }).check();
}

async function chooseLicense(page: Page, name: LicenseName) {
  await showLicense(page, name);
  await page.getByRole("link", { name: `Get ${name}` }).click();
}

/** The license in the account, with the ones to buy. */
function getLicensePart(page: Page) {
  return page.getByRole("region", { name: "License", exact: true });
}

/** Starts the sign-in with another account, which keeps the one before it. */
async function changeAccount(page: Page) {
  await openPersonMenu(page);
  await clickMenuItem(page, "Use another account");
}

const steps = [
  // The page about Ariakit Plus.
  ["/plus/", "/plus/"],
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
  const choice = getStep(page, "License");
  await expect(choice).toContainText("$267");
  await showLicense(page, "Team");
  await expect(choice).toContainText("$789");
  await expect(choice).toContainText("plus tax");
  await expect(getOrder(page)).toContainText("Team: $789 plus tax");
  // The client router keeps this window, and a new page would not. It waits for
  // all scripts, also the ones of the top bar.
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
  await page.evaluate(() => Object.assign(window, { kept: true }));
  await chooseLicense(page, "Team");
  await expect(page).toHaveURL("/plus/checkout/team/sign-in/");
  await expect(choice).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL("/plus/checkout/");
  // The switch has the license that the buyer looked at.
  await expect(page.getByRole("radio", { name: "Team" })).toBeChecked();
  await chooseLicense(page, "Personal");
  await expect(page).toHaveURL("/plus/checkout/personal/sign-in/");
  await signIn(page, email);
  await expect(page).toHaveURL("/plus/checkout/personal/payment/");
  await expect(page.getByText("We could not start the payment.")).toBeVisible();
  expect(licenses).toEqual(["personal"]);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.poll(() => licenses).toEqual(["personal", "personal"]);

  // A buyer can pay with another account, and keeps this one until then.
  await changeAccount(page);
  await expect(page).toHaveURL("/plus/checkout/personal/sign-in/?change=1");
  await page.getByRole("link", { name: /^Continue as/ }).click();
  await expect(page).toHaveURL("/plus/checkout/personal/payment/");
  // The way back does not wait for the server.
  await page.route("**/plus/checkout/", () => {});
  await page.getByRole("link", { name: "Change the license" }).click();
  await expect(choice).toBeFocused();
  expect(await page.evaluate(() => "kept" in window)).toBe(true);
});

test("a visitor can sign in before the choice of a license", async ({
  page,
}) => {
  test.slow();
  const email = await createPricedVisitor(page);
  const signInPath = "/plus/checkout/sign-in/?code=LATER";
  await page.goto("/plus/checkout/?code=LATER");
  await waitForScripts(page);
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(signInPath);
  await page.route(
    `**${signInPath}`,
    (route) => route.fulfill({ contentType: "text/html", body: "At GitHub" }),
    { times: 1 },
  );
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(page.getByText("At GitHub")).toBeVisible();
  await expect(page).toHaveURL(signInPath);

  await page.goto(`${signInPath}&error=access_denied`);
  await expect(page.getByText("You did not finish the sign-in.")).toBeVisible();
  await signIn(page, email);
  await expect(page).toHaveURL("/plus/checkout/?code=LATER");
  // The field of the code is gone, so the choice has the focus.
  await expect(getStep(page, "License")).toBeFocused();

  // The person keeps the account until the other one signs in.
  await changeAccount(page);
  const changePath = `${signInPath}&change=1`;
  await expect(page).toHaveURL(changePath);
  await page.getByRole("link", { name: "Choose a license" }).click();
  await expect(page).toHaveURL("/plus/checkout/?code=LATER&change=1");
  await chooseLicense(page, "Personal");
  await expect(page).toHaveURL(
    "/plus/checkout/personal/sign-in/?code=LATER&change=1",
  );
  // Only this button brings the account back.
  const goBack = page.getByRole("link", { name: /^Continue as/ });
  await goBack.click();
  await expect(page).toHaveURL("/plus/checkout/personal/payment/?code=LATER");
  await page.goto(changePath);
  await goBack.click();
  await expect(page).toHaveURL("/plus/checkout/?code=LATER");
  await expect(getStep(page, "License")).toBeFocused();
});

test("the page follows a visitor on a phone to the next step", async ({
  page,
}) => {
  await createPricedVisitor(page);
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/plus/checkout/");
  await waitForScripts(page);
  const getTop = () => page.evaluate(() => window.scrollY);
  await page
    .getByText("Add and remove people at any time")
    .scrollIntoViewIfNeeded();
  await page.getByRole("link", { name: "Get Personal" }).click();
  await expect(page).toHaveURL("/plus/checkout/personal/sign-in/");
  await expect(
    page.getByRole("heading", { name: "Sign in or create an account" }),
  ).toBeInViewport();
  const top = await getTop();
  expect(top).toBeGreaterThan(0);

  // A person who scrolls stays there.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: "Change the license" }).click();
  await page.waitForFunction((top) => window.scrollY !== top, top);
  await page.keyboard.press("Home");
  // No state tells when the move would have ended.
  await page.waitForTimeout(1000);
  expect(await getTop()).toBe(0);
});

interface Move {
  /**
   * The places of the button in the step that leaves, in pixels. The content
   * around it is in the middle of the box.
   */
  buttons: number[];
  /** The places of the license. */
  licenses: number[];
  /** What the browser does to a page that leaves its document. */
  breaks: string[];
}

/** Follows the page in each frame of a move. */
async function recordMove(page: Page, move: () => Promise<void>) {
  await page.evaluate(() => {
    const record: Move = { buttons: [], licenses: [], breaks: [] };
    const getTop = (element: Element) =>
      element.getBoundingClientRect().top + window.scrollY;
    const button = document.querySelector("[data-stage] a[href]");
    const license = document.querySelector("[data-license-card]");
    // The controls of the step that leaves end their transitions with it.
    license?.addEventListener("transitioncancel", (event) => {
      if (!(event instanceof TransitionEvent)) return;
      record.breaks.push(event.propertyName);
    });
    // Without the saved theme for a moment, colors would change too.
    const observer = new MutationObserver((records) => {
      if (records.every(({ oldValue }) => oldValue != null)) return;
      record.breaks.push("theme");
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
      attributeOldValue: true,
    });
    const look = () => {
      if (button?.isConnected) record.buttons.push(getTop(button));
      if (license) record.licenses.push(getTop(license));
      requestAnimationFrame(look);
    };
    look();
    Object.assign(window, { record });
  });
  await move();
  return page.evaluate((): Move => Reflect.get(window, "record"));
}

test("nothing jumps when the next step comes", async ({ page }) => {
  await createPricedVisitor(page);
  await page.evaluate(() => localStorage.setItem("app-theme:mode", "dark"));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/plus/checkout/");
  await showLicense(page, "Team");
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
  // The colors and the seats of the license move after the choice too.
  await page.waitForTimeout(1000);
  const { buttons, licenses, breaks } = await recordMove(page, async () => {
    await page.getByRole("link", { name: "Get Team" }).click();
    await expect(page).toHaveURL("/plus/checkout/team/sign-in/");
    await expect(page.getByRole("textbox", { name: "Email" })).toBeFocused();
    await expect(page.locator("[data-leaving]")).toHaveCount(0);
  });
  // The step that leaves fades out where it was.
  expect(buttons.length).toBeGreaterThan(2);
  expect(Math.max(...buttons) - Math.min(...buttons)).toBeLessThan(1);
  expect(Math.max(...licenses) - Math.min(...licenses)).toBeLessThan(1);
  expect(breaks).toEqual([]);
});

test("a step shows again when the buyer comes back to it at once", async ({
  page,
}) => {
  await createPricedVisitor(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/plus/checkout/");
  await waitForScripts(page);
  // In the page, because a step is gone after 120 milliseconds.
  await page.evaluate(async () => {
    const press = async (name: string) => {
      const link = [...document.querySelectorAll("a")].find(
        (link) => !link.closest("[inert]") && link.textContent.includes(name),
      );
      if (!link) throw new Error(`There is no link "${name}"`);
      link.click();
      await new Promise(requestAnimationFrame);
    };
    await press("Get Personal");
    await press("Change");
  });
  await expect(page.locator("[data-leaving]")).toHaveCount(0);
  const step = page.locator("[data-stage] > div");
  await expect(step.getByRole("link", { name: "Get Personal" })).toBeVisible();
  await expect(step).toHaveCSS("opacity", "1");
  // The fade ends after this, and then the opacity stays.
  await page.waitForTimeout(500);
  await expect(step).toHaveCSS("opacity", "1");
});

test("a long code moves nothing on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await createPricedVisitor(page);
  const code = `TYPO${"W".repeat(36)}`;
  await page.goto(`/plus/checkout/?code=${code}`);
  await waitForScripts(page);
  const notice = getOrder(page).getByText(`${code} does not work`);
  await expect(notice).toBeVisible();
  // In the page, because a step can scroll.
  const getTop = () =>
    page
      .locator("[data-part=step]")
      .evaluate((step) => step.getBoundingClientRect().top + window.scrollY);
  const top = await getTop();
  await chooseLicense(page, "Personal");
  await expect(getStep(page, "Account")).toBeVisible();
  await expect(notice).toBeVisible();
  expect(await getTop()).toBeCloseTo(top, 0);
  await page.getByRole("link", { name: "Change the license" }).click();
  await expect(getStep(page, "License")).toBeVisible();
  expect(await getTop()).toBeCloseTo(top, 0);
});

test("a change on the page does not lay out the license many times", async ({
  page,
}) => {
  await createPricedVisitor(page);
  await page.goto("/plus/checkout/");
  await waitForScripts(page);
  await expect(page.locator("[data-license-card]")).toBeVisible();
  const durations = await page.evaluate(() => {
    const text = document.querySelector("footer p")?.firstChild;
    if (!text) throw new Error("The footer has no text");
    return [1, 2, 3].map((index) => {
      const start = performance.now();
      text.textContent = `Changed ${index}`;
      // Reads a size, so that the browser lays out the page now.
      document.body.getBoundingClientRect();
      return performance.now() - start;
    });
  });
  // One takes some milliseconds. It took more than a second in Chromium when
  // the license was an item of its grid and had the property `aspect-ratio`.
  expect(Math.min(...durations)).toBeLessThan(300);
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
  await page.getByRole("link", { name: "Get Personal" }).click();
  await expect(page).toHaveURL("/plus/checkout/personal/sign-in/");
  clicked.resolve();
  await waitForScripts(page);
  await expect(page.getByRole("textbox", { name: "Email" })).toBeFocused();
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
  await expect(page.locator("[data-leaving]")).toHaveCount(0);
  await expectInside(page.getByRole("link", { name: "Use another address" }));
});

test("a link with a code shows what it takes off", async ({ page }) => {
  const email = await createBuyer(page);
  const id = crypto.randomUUID().slice(0, 8).toUpperCase();
  const codes = { good: `GOOD${id}`, old: `OLD${id}` };
  await addPromotion(email, { percentOff: 25, code: codes.good });
  await addPromotion(email, { percentOff: 25, code: codes.old, expiresAt: 1 });

  await page.goto(`/plus/checkout/?code=${codes.good.toLowerCase()}`);
  await expect(getStep(page, "License").getByText("25% off")).toBeVisible();
  // 25% off $267 is $200.25, and the site shows no cents.
  await expect(getStep(page, "License")).toContainText("$201");
  await expect(getOrder(page)).toContainText("Regular price $267");
  await chooseLicense(page, "Personal");
  await expect(page).toHaveURL(
    `/plus/checkout/personal/payment/?code=${codes.good}`,
  );
  await page.goto(`/plus/checkout/?code=${codes.old}`);
  await expect(page.getByText(`${codes.old} has ended`)).toBeVisible();
  await page.goto(`/plus/checkout/?code=TYPO${id}`);
  await expect(page.getByText(`TYPO${id} does not work`)).toBeVisible();
  await expect(getStep(page, "License")).toContainText("$267");
  // Many visitors choose the license on another page, and never see the choice.
  await refusePayments(page);
  await page.goto(`/plus/checkout/personal/?code=${codes.old}`);
  await expect(page).toHaveURL(
    `/plus/checkout/personal/payment/?code=${codes.old}`,
  );
  await expect(
    getOrder(page).getByText(`${codes.old} has ended`),
  ).toBeVisible();

  // The account sells a team to a person who has a license, with the code too.
  await addPurchase(email, "personal");
  await page.goto(`/plus/checkout/?code=${codes.good}`);
  await expect(page).toHaveURL(`/plus/?code=${codes.good}`);
  // 25% off the $522 that are left after the personal license.
  await expect(getLicensePart(page)).toContainText("$392");
  await page.getByRole("link", { name: "Upgrade to Team" }).click();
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

  await expect(getLicensePart(page)).toContainText("$522 Regular price $789");
  await expect(getLicensePart(page)).toContainText("−$267 from Personal");
  await page.getByRole("link", { name: "Upgrade to Team" }).click();
  await expect(page).toHaveURL("/plus/checkout/team/payment/");
  await expect(
    page.getByText(/^Your Personal license takes \$267 off, and ends/),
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
  const notice = page.getByRole("region", { name: "You already have Team" });
  await expect(notice).toContainText("$789 plus tax");
  await notice.getByRole("link", { name: "Buy another team" }).click();
  await expect(page).toHaveURL("/plus/checkout/team/payment/");
  await expect.poll(() => licenses).toEqual(["team"]);
  // An old page of the person can still ask for another account.
  await page.goto("/plus/checkout/team/sign-in/?change=1");
  const goBack = page.getByRole("link", { name: /^Continue as/ });
  await expect(goBack).toBeVisible();
  await page.getByRole("link", { name: "Change the license" }).click();
  await expect(page).toHaveURL("/plus/checkout/?change=1");
  await expect(getStep(page, "License")).toBeVisible();
});

test("a buyer who comes back from a bank sees the new license once", async ({
  page,
}) => {
  const email = await createBuyer(page);
  const membershipId = await addTeam("The first team", [email]);
  const { query } = await openAccount(email);
  await query(
    "update purchase set created_at = ? where id = ?",
    Date.UTC(2026, 0, 2, 12),
    membershipId,
  );
  await addPaymentResult(page, { buyer: email, membershipId });
  await page.goto("/plus/");
  await expect(
    page.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();
  // The day of the purchase, and not the one of this page. Noon in UTC is the
  // next day in some time zones.
  await expect(page.locator("[data-license-card]")).toContainText(
    /Jan [23], 2026/,
  );
  await page.getByRole("link", { name: "Invite your team" }).click();
  await expect(getSignOut(page)).toBeVisible();
  await expect(page).toHaveURL(`/plus/?id=${membershipId}`);
  await expect(
    page.getByRole("textbox", { name: /person to invite$/ }),
  ).toBeFocused();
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
  // The team that waits is not an upgrade that the person can still buy.
  await expect(
    page.getByRole("link", { name: "Buy another team" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Your licenses" }).getByRole("link"),
  ).toHaveText([/^Personal/, /^Team/]);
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
  // The account has the choice too, for a person without a license.
  for (const path of ["/plus/checkout/", "/plus/"]) {
    await page.goto(path);
    await chooseLicense(page, "Team");
    await expect(page).toHaveURL("/plus/checkout/team/payment/");
    await sendStripeEvent(page, "ready");
    await expect(getStep(page, "Payment")).toBeFocused();
    // The browser goes into the frame of the form.
    await page.keyboard.press("Tab");
    await expect(page.locator("iframe[title='Payment form']")).toBeFocused();
  }
});

test("a long address does not push the links out of the top bar", async ({
  page,
}) => {
  const email = await createBuyer(page);
  await page.goto("/plus/checkout/");
  const banner = page.getByRole("banner");
  const person = banner.getByRole("button", { name: `${email}, your account` });
  const links = banner.getByRole("navigation", { name: "Main" });
  for (const width of [900, 1100, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(person).toBeInViewport({ ratio: 1 });
    await expect
      .poll(async () => {
        const start = (await person.boundingBox())?.x ?? 0;
        const box = await links.boundingBox();
        return start - ((box?.x ?? Infinity) + (box?.width ?? 0));
      })
      .toBeGreaterThan(0);
  }
});

test("the payment form shows when it is ready", async ({ page }) => {
  await createBuyer(page);
  await openPayment(page);
  const loading = page.getByRole("status", { name: "Preparing the payment" });
  await expect(loading).toBeVisible();
  const loadingBox = await loading.boundingBox();
  await sendStripeEvent(page, "ready");
  await expect(loading).toBeHidden();
  // The form starts where its placeholder was, also with another height.
  const form = page.locator("iframe[title='Payment form']");
  const formBox = await form.boundingBox();
  expect(formBox?.y).toBeCloseTo(loadingBox?.y ?? 0, 0);
  expect(formBox?.height).not.toBe(loadingBox?.height);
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

test("a late refusal does not bring back a buyer who left", async ({
  page,
}) => {
  await createBuyer(page);
  const left = Promise.withResolvers<void>();
  await page.route("**/api/plus/checkout", async (route) => {
    await left.promise;
    await route.fulfill({ status: 409, json: { error: "signedOut" } });
  });
  await page.goto("/plus/checkout/team/payment/");
  await waitForScripts(page);
  // The address is still the one of the payment when the answer comes.
  await page.route("**/plus/checkout/", async (route) => {
    await page.waitForTimeout(500);
    await route.continue();
  });
  await page.getByRole("link", { name: "Change the license" }).click();
  left.resolve();
  await expect(getStep(page, "License")).toBeVisible();
  // No state tells that the page got the answer and did nothing.
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL("/plus/checkout/");
  await expect(getStep(page, "License")).toBeVisible();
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
    await changeAccount(page);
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
  await page.getByRole("link", { name: "Go to your account" }).click();
  await page.getByRole("link", { name: "Team for $789" }).click();
  await expect(page).toHaveURL("/plus/checkout/team/payment/");
  await expect(page.getByText("We could not start the payment.")).toBeVisible();
  expect(licenses).toEqual(["team"]);

  // The error of one license does not stop the payment of another one.
  await page.getByRole("link", { name: "Cancel" }).click();
  await page.getByRole("link", { name: "Personal for $267" }).click();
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
  await chooseLicense(page, "Team");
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
  const choice = getStep(page, "License");
  await expect(choice).toContainText("$201");
  await expect(page.getByText(`${code} has ended`)).toBeVisible();
  await expect(choice).toContainText("$267");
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
  // The page about Ariakit Plus has no place for the message, and leaves it.
  await page.goto("/plus/");
  await page.goto(`/sign-in/?id=${membershipId}`);
  await signIn(page, email);
  await expect(
    page.getByRole("heading", { name: "Welcome to Plus" }),
  ).toBeFocused();

  // Another person who signs in did not pay, also one with the same license.
  await page.getByRole("link", { name: "Go to your account" }).click();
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

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import type { Place, PlusView, Visitor } from "./plus-place.ts";
import {
  getOpenPlace,
  getPlaceHref,
  getPlacePath,
  getSitePath,
  readPlace,
  readPlaceParams,
} from "./plus-place.ts";

const paths = {
  "/plus/": { view: "account" },
  "/sign-in/": { view: "signIn", step: "email" },
  "/sign-in/code/": { view: "signIn", step: "code" },
  "/sign-in/password/": { view: "signIn", step: "password" },
  "/device/": { view: "device", step: null },
  "/device/sign-in/": { view: "device", step: "email" },
  "/device/sign-in/code/": { view: "device", step: "code" },
  "/plus/checkout/": { view: "checkout", license: null, step: "license" },
  "/plus/checkout/sign-in/": {
    view: "checkout",
    license: null,
    step: "email",
  },
  "/plus/checkout/team/sign-in/password/": {
    view: "checkout",
    license: "team",
    step: "password",
  },
  "/plus/checkout/personal/payment/": {
    view: "checkout",
    license: "personal",
    step: "payment",
  },
} as const satisfies Record<string, Place>;

const bases = {
  account: "/plus/",
  checkout: "/plus/checkout/",
  device: "/device/",
  signIn: "/sign-in/",
} as const satisfies Record<PlusView, string>;

test("each step has an address, and the address leads to the step", () => {
  for (const [path, place] of Object.entries(paths)) {
    expect(getPlacePath(place)).toBe(path);
    const { view } = place;
    expect(readPlace(view, path.slice(bases[view].length))).toEqual(place);
  }
});

test("an address that is not there shows nothing", () => {
  const wrong = [
    ["checkout", "company"],
    ["checkout", "payment"],
    ["checkout", "team/payment/code"],
    ["checkout", "team/sign-in/emails"],
    ["checkout", "team/personal"],
    ["signIn", "up"],
    ["device", "code"],
    ["account", "team"],
  ] as const;
  for (const [view, path] of wrong) {
    expect(readPlace(view, path)).toBe(null);
  }
});

const nobody: Visitor = {
  signedIn: false,
  changesAccount: false,
  email: null,
  codeSent: false,
  hasAccess: false,
  fromSite: false,
  owned: null,
};

function open(path: keyof typeof paths, visitor: Partial<Visitor> = {}) {
  const result = getOpenPlace(paths[path], { ...nobody, ...visitor });
  return { ...result, place: getPlacePath(result.place) };
}

test("a person without a session sees a step only when its turn has come", () => {
  const email = "ada@example.com";
  const code = "/device/sign-in/code/";
  // The page about Ariakit Plus.
  expect(open("/plus/").place).toBe("/plus/");
  expect(open("/plus/checkout/").place).toBe("/plus/checkout/");
  expect(open("/plus/checkout/sign-in/").place).toBe("/plus/checkout/sign-in/");
  expect(open("/plus/checkout/personal/payment/", { email }).place).toBe(
    "/plus/checkout/personal/sign-in/",
  );
  expect(open("/device/").place).toBe("/device/sign-in/");
  // The server knows no address, or sent no email to it.
  expect(open("/plus/checkout/team/sign-in/password/").place).toBe(
    "/plus/checkout/team/sign-in/",
  );
  expect(open(code).place).toBe("/device/sign-in/");
  expect(open(code, { email }).place).toBe("/device/sign-in/");
  expect(open(code, { email, codeSent: true }).place).toBe(code);
  expect(open("/sign-in/password/", { email }).place).toBe(
    "/sign-in/password/",
  );
});

test("a person who is signed in skips the sign-in", () => {
  const ada = { signedIn: true };
  expect(open("/plus/", ada).place).toBe("/plus/");
  expect(open("/sign-in/code/", ada).place).toBe("/plus/");
  expect(open("/device/sign-in/", ada).place).toBe("/device/");
  expect(open("/plus/checkout/", ada).place).toBe("/plus/checkout/");
  expect(open("/plus/checkout/sign-in/", ada).place).toBe("/plus/checkout/");
  // Such as with the link in the header of the site. The account also has the
  // settings.
  const fromSite = { ...ada, fromSite: true };
  expect(open("/plus/checkout/", fromSite).place).toBe("/plus/");
  expect(open("/plus/checkout/personal/payment/", fromSite).place).toBe(
    "/plus/checkout/personal/payment/",
  );
  expect(open("/plus/checkout/team/sign-in/password/", ada)).toEqual({
    place: "/plus/checkout/team/payment/",
  });
  // To buy with another account.
  const other = { ...ada, changesAccount: true };
  expect(open("/plus/checkout/sign-in/", other).place).toBe(
    "/plus/checkout/sign-in/",
  );
  expect(open("/plus/checkout/personal/payment/", other).place).toBe(
    "/plus/checkout/personal/payment/",
  );
  // The choice of a license has the form too, also for a person with access.
  expect(
    open("/plus/checkout/", { ...other, hasAccess: true, fromSite: true })
      .place,
  ).toBe("/plus/checkout/");
});

test("nobody pays for the same thing twice by accident", () => {
  const account = "/plus/";
  const signIn = "/plus/checkout/team/sign-in/password/";
  const personal = "/plus/checkout/personal/payment/";
  const team = "/plus/checkout/team/payment/";
  const member = { signedIn: true, hasAccess: true };
  // The account has the licenses to buy.
  expect(open("/plus/checkout/", member)).toEqual({ place: account });
  // A seat in the team of another person can end at any time.
  expect(open(personal, member)).toEqual({ place: personal });

  const buyer = { ...member, owned: "personal" } as const;
  expect(open(personal, buyer)).toEqual({
    place: account,
    duplicate: "personal",
  });
  // The personal license counts toward a team.
  expect(open(signIn, buyer)).toEqual({ place: team });

  const owner = { ...member, owned: "team" } as const;
  expect(open(personal, owner)).toEqual({ place: account, duplicate: "team" });
  // The person chose a team before the page knew about the first one.
  expect(open(signIn, owner)).toEqual({ place: account, duplicate: "team" });
  // The person can still buy another one from the account.
  expect(open("/plus/checkout/team/sign-in/password/", nobody).place).toBe(
    "/plus/checkout/team/sign-in/",
  );
  const payment = {
    view: "checkout",
    license: "team",
    step: "payment",
  } as const;
  expect(getOpenPlace(payment, { ...nobody, ...owner })).toEqual({
    place: payment,
  });
});

test("an address keeps only what its page needs", () => {
  const search = new URLSearchParams({
    code: " launch25 ",
    user_code: "wdjb-mjht",
    next: "/install/",
    id: "team",
    change: "1",
    error: "access_denied",
  });
  const params = readPlaceParams(search);
  const getHref = (path: keyof typeof paths) =>
    getPlaceHref(paths[path], params);
  expect(getHref("/plus/")).toBe("/plus/?id=team&code=LAUNCH25");
  expect(getHref("/plus/checkout/")).toBe(
    "/plus/checkout/?code=LAUNCH25&change=1",
  );
  expect(getHref("/plus/checkout/personal/payment/")).toBe(
    "/plus/checkout/personal/payment/?code=LAUNCH25",
  );
  expect(getHref("/plus/checkout/sign-in/")).toBe(
    "/plus/checkout/sign-in/?code=LAUNCH25&change=1",
  );
  expect(getHref("/device/")).toBe("/device/?user_code=WDJBMJHT");
  expect(getHref("/sign-in/code/")).toBe(
    "/sign-in/code/?id=team&next=%2Finstall%2F&code=LAUNCH25&change=1",
  );
  expect(getPlaceHref({ view: "account" })).toBe("/plus/");
});

test("the way back to the site skips the pages with the same shell", () => {
  const origin = "https://ariakit.com";
  const get = (referrer: string | null, signedIn = true) =>
    getSitePath(referrer, origin, signedIn);
  expect(get(`${origin}/react/recipes/dialog/?a=b#c`)).toBe(
    "/react/recipes/dialog/?a=b",
  );
  for (const referrer of [
    null,
    "",
    "about:blank",
    "https://example.com/react/",
    `${origin}/plus/`,
    `${origin}/plus/checkout/team/`,
    `${origin}/sign-in/code/`,
    `${origin}/device/`,
    `${origin}//example.com/`,
  ]) {
    expect(get(referrer)).toBe(null);
  }
  // A visitor sees a page of the site there.
  expect(get(`${origin}/plus/?code=LAUNCH25`, false)).toBe(
    "/plus/?code=LAUNCH25",
  );
  expect(get(`${origin}/plus/checkout/`, false)).toBe(null);
});

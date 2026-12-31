/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { License } from "./license.ts";
import { licenses } from "./license.ts";
import {
  ACCOUNT_PATH,
  CHECKOUT_PATH,
  DEVICE_PATH,
  getLocalPath,
  NEXT_PARAM,
  SIGN_IN_PATH,
} from "./paths.ts";

/** The pages that share one shell. */
export type PlusView = "account" | "checkout" | "device" | "signIn";

/** A step of the sign-in. Each page that needs an account can show them. */
export type SignInStep = "email" | "code" | "password";

/** A step of the checkout. */
export type CheckoutStep = "license" | SignInStep | "payment";

/** What an address of these pages shows. */
export type Place =
  | { view: "account" }
  | { view: "checkout"; license: License | null; step: CheckoutStep }
  | { view: "signIn"; step: SignInStep }
  /** Without a step, the person answers the program. */
  | { view: "device"; step: SignInStep | null };

const signInPaths: Record<SignInStep, string> = {
  email: "",
  code: "code/",
  password: "password/",
};

const signInSteps = Object.keys(signInPaths) as SignInStep[];

function isSignInStep(step: string | null): step is SignInStep {
  return signInSteps.some((item) => item === step);
}

/** The step of the sign-in that a place shows, if any. */
export function getSignInStep(place: Place): SignInStep | null {
  if (place.view === "account") return null;
  return isSignInStep(place.step) ? place.step : null;
}

/**
 * Whether a person can sign in on the page of a place. The choice of a license
 * also has the form, before the sign-in has its own address.
 */
export function hasSignInForm(place: Place) {
  if (place.view === "checkout" && place.step === "license") return true;
  return !!getSignInStep(place);
}

/** The address of a place, such as `/plus/checkout/team/sign-in/code/`. */
export function getPlacePath(place: Place): string {
  if (place.view === "account") return ACCOUNT_PATH;
  if (place.view === "signIn") {
    return `${SIGN_IN_PATH}${signInPaths[place.step]}`;
  }
  if (place.view === "device") {
    if (!place.step) return DEVICE_PATH;
    return `${DEVICE_PATH}sign-in/${signInPaths[place.step]}`;
  }
  const { license, step } = place;
  const base = license ? `${CHECKOUT_PATH}${license}/` : CHECKOUT_PATH;
  if (isSignInStep(step)) return `${base}sign-in/${signInPaths[step]}`;
  // The payment needs a license, and the choice of one has none.
  if (step === "payment" && license) return `${base}payment/`;
  return CHECKOUT_PATH;
}

function readSignInStep(parts: string[]): SignInStep | null {
  const path = parts.length ? `${parts.join("/")}/` : "";
  return signInSteps.find((step) => signInPaths[step] === path) ?? null;
}

/**
 * Reads the part of an address after the path of its page, which anybody could
 * have typed. Returns `null` for one that is not there.
 */
export function readPlace(view: PlusView, path = ""): Place | null {
  const parts = path.split("/").filter(Boolean);
  const [first, ...rest] = parts;
  if (view === "account") return parts.length ? null : { view };
  if (view === "signIn") {
    const step = readSignInStep(parts);
    return step && { view, step };
  }
  if (view === "device") {
    if (!first) return { view, step: null };
    const step = first === "sign-in" ? readSignInStep(rest) : null;
    return step && { view, step };
  }
  const license = licenses.find((item) => item === first) ?? null;
  const [name, ...steps] = license ? rest : parts;
  // The address of only a license leads to its open step.
  if (!name) return { view, license, step: license ? "payment" : "license" };
  if (name === "sign-in") {
    const step = readSignInStep(steps);
    return step && { view, license, step };
  }
  if (name === "payment" && license && !steps.length) {
    return { view, license, step: "payment" };
  }
  return null;
}

/** What the server knows about the person who opens an address. */
export interface Visitor {
  signedIn: boolean;
  /**
   * The person signs in with another account, and keeps this one until then.
   */
  changesAccount: boolean;
  /** The address of a sign-in that is not over. */
  email: string | null;
  /** The email with the code of that sign-in is on its way. */
  codeSent: boolean;
  /** The person has a license or a seat, or an invitation to a team. */
  hasAccess: boolean;
  /** The person comes from another page of the site, and not from a step. */
  fromSite: boolean;
  /**
   * The license of the person, when a personal one would add nothing: a
   * personal license, or a team that the person owns.
   */
  owned: License | null;
}

export interface OpenPlace {
  place: Place;
  /**
   * The person signed in to buy a license, and has this one already. The page
   * asks again before a second payment.
   */
  duplicate?: License;
}

/**
 * The place that a person may see. The server sends the browser there, so an
 * address never shows a step whose turn has not come, or one that is over.
 */
export function getOpenPlace(place: Place, visitor: Visitor): OpenPlace {
  const { signedIn, changesAccount, email, codeSent } = visitor;
  const step = getSignInStep(place);
  if (signedIn && !(changesAccount && hasSignInForm(place))) {
    return getSignedInPlace(place, visitor);
  }
  // This address shows the page about Ariakit Plus to a visitor.
  if (place.view === "account") return { place };
  if (place.view === "checkout" && place.step === "license") return { place };
  const isOpen =
    step === "email" ||
    (step === "password" && !!email) ||
    (step === "code" && !!email && codeSent);
  return isOpen ? { place } : { place: { ...place, step: "email" } };
}

function getSignedInPlace(place: Place, visitor: Visitor): OpenPlace {
  const { hasAccess, fromSite, owned } = visitor;
  const account: Place = { view: "account" };
  if (place.view === "account") return { place };
  if (place.view === "signIn") return { place: account };
  if (place.view === "device") return { place: { ...place, step: null } };
  const { license, step } = place;
  // A person who comes back sees the licenses in the account, which also has
  // the settings.
  if (!license && (hasAccess || fromSite)) return { place: account };
  if (!license) return { place: { ...place, step: "license" } };
  // Only a sign-in opens its own address again, so the person chose the license
  // before the page knew about this one.
  const signedInNow = isSignInStep(step);
  if (owned && (license === "personal" || (signedInNow && owned === "team"))) {
    return { place: account, duplicate: owned };
  }
  return { place: { ...place, step: "payment" } };
}

/** What an address keeps from one step to the next one. */
export interface PlaceParams {
  /** The code of a promotion, from the link that the person opened. */
  code?: string | null;
  /** The person signs in with another account. */
  changesAccount?: boolean;
  /** The page that asked for the sign-in. */
  next?: string | null;
  /** The code of the program that asks for a sign-in. */
  userCode?: string | null;
  /** The license that the account shows. */
  membershipId?: string | null;
}

const CHANGE_PARAM = "change";

export function readPlaceParams(search: URLSearchParams): PlaceParams {
  const code = search.get("code")?.trim().toUpperCase().slice(0, 40);
  const userCode = search
    .get("user_code")
    ?.replace(/[^a-z0-9]/gi, "")
    .toUpperCase()
    .slice(0, 40);
  return {
    code: code || null,
    changesAccount: search.has(CHANGE_PARAM),
    next: search.get(NEXT_PARAM),
    userCode: userCode || null,
    membershipId: search.get("id"),
  };
}

/** The address of a place with the parameters that it needs. */
export function getPlaceHref(place: Place, params: PlaceParams = {}) {
  const search = new URLSearchParams();
  const set = (name: string, value: string | null | undefined) => {
    if (value) {
      search.set(name, value);
    }
  };
  // The sign-in leads to the account.
  if (place.view === "account" || place.view === "signIn") {
    set("id", params.membershipId);
  }
  if (place.view === "signIn") set(NEXT_PARAM, params.next);
  if (place.view === "device") set("user_code", params.userCode);
  // The account sells licenses too, and a sign-in can lead there.
  if (place.view !== "device") set("code", params.code);
  if (hasSignInForm(place) && params.changesAccount) set(CHANGE_PARAM, "1");
  const query = search.toString();
  const path = getPlacePath(place);
  return query ? `${path}?${query}` : path;
}

/**
 * The path of a page of the site, from the address of the page before this one.
 * Returns `null` for another site, and for the pages that share this shell. The
 * account is one of them, and a visitor sees a page of the site at its address.
 */
export function getSitePath(
  referrer: string | null,
  origin: string,
  signedIn: boolean,
) {
  if (!referrer || !URL.canParse(referrer)) return null;
  const url = new URL(referrer);
  if (url.origin !== origin) return null;
  const isLanding = url.pathname === ACCOUNT_PATH && !signedIn;
  const shellPaths = [ACCOUNT_PATH, SIGN_IN_PATH, DEVICE_PATH];
  const isShell = shellPaths.some((path) => url.pathname.startsWith(path));
  if (isShell && !isLanding) return null;
  return getLocalPath(`${url.pathname}${url.search}`, origin);
}

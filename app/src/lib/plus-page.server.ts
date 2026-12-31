/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { AstroGlobal } from "astro";
import { waitUntil } from "cloudflare:workers";
import type { Prices } from "#app/components/plus-landing/prices.ts";
import { getAuthErrorText, getProviderErrorText } from "./auth-errors.ts";
import { getAuth } from "./auth.server.ts";
import { handleAuthRequest } from "./auth.ts";
import { getPageOffers, settlePendingCheckouts } from "./checkout.ts";
import type { CliPlace } from "./cli-sign-in.ts";
import { clearFlash, readFlash, setFlash } from "./flash.ts";
import { logError } from "./log-error.ts";
import type { Membership } from "./membership.ts";
import { getOwned } from "./membership.ts";
import { getCodeProblem, getCountry } from "./offer.ts";
import { getLocalPath } from "./paths.ts";
import { getPlusAccount } from "./plus-account.ts";
import type {
  DeviceState,
  Flash,
  ServedPage,
  SignInError,
} from "./plus-page.ts";
import { getPromotionEnd } from "./plus-page.ts";
import type { PlusView, SignInStep, Visitor } from "./plus-place.ts";
import {
  getOpenPlace,
  getPlaceHref,
  getPlacePath,
  getSignInStep,
  getSitePath,
  readPlace,
  readPlaceParams,
} from "./plus-place.ts";
import { getDatabase, getRequestUser, isSameOrigin } from "./plus.server.ts";
import { getPublicOffers } from "./public-offers.server.ts";
import { handleSignInForm, readSignIn } from "./sign-in-form.server.ts";
import { getStripeClient } from "./stripe.ts";
import type { TeamUser } from "./teams.ts";

/**
 * Reads the account of a person, after the payments that a bank confirmed gave
 * their licenses.
 */
export async function readPlusAccount(user: TeamUser) {
  const database = getDatabase();
  const stripe = getStripeClient();
  if (stripe) {
    const userId = user.id;
    await settlePendingCheckouts({ database, stripe, userId, waitUntil });
  }
  return getPlusAccount(database, user);
}

const countryNames = new Intl.DisplayNames("en", { type: "region" });

/**
 * Reads the code of a program that asks for a sign-in. The first account that
 * reads a code owns it.
 */
async function readDevice(
  request: Request,
  code: string | null | undefined,
): Promise<DeviceState> {
  if (!code) return { type: "form" };
  const url = new URL("/api/auth/device", request.url);
  url.searchParams.set("user_code", code);
  const headers = new Headers(request.headers);
  // A form of the sign-in can lead here.
  headers.delete("content-length");
  headers.delete("content-type");
  const response = await handleAuthRequest(
    getAuth(request),
    new Request(url, { headers }),
  );
  const { status } = response;
  if (status === 400) return { type: "gone" };
  const body: unknown = await response.json().catch(() => null);
  const isData = !!body && typeof body === "object" && "status" in body;
  if (!response.ok || !isData) {
    const text = "We could not load this sign-in.";
    return { type: "error", text: getAuthErrorText({ status }, text) };
  }
  const answer =
    body.status === "approved" || body.status === "denied" ? body.status : null;
  // Only the owner of the code learns where the program runs.
  if (!("scope" in body) || typeof body.scope !== "string") {
    return { type: answer ? "answered" : "taken" };
  }
  const { client, system, country }: CliPlace = JSON.parse(body.scope);
  return {
    type: "question",
    code,
    client,
    system,
    country: country && countryNames.of(country),
    answer,
  };
}

function getFailedPage(astro: AstroGlobal, view: PlusView): ServedPage {
  const { url } = astro;
  return {
    origin: url.origin,
    sitePath: null,
    now: Date.now(),
    place: view === "account" ? { view } : { view: "signIn", step: "email" },
    params: {},
    user: null,
    signIn: { email: "", sentAt: null, error: null },
    account: null,
    offers: [],
    codeProblem: null,
    flash: {},
    device: null,
    failed: true,
  };
}

/**
 * `public/_headers` has these for the static pages only. Another site must not
 * show a page with a button such as "Allow" in a frame.
 */
function setFrameHeaders(headers: Headers) {
  headers.set("content-security-policy", "frame-ancestors 'self';");
  headers.set("x-frame-options", "SAMEORIGIN");
}

/**
 * Reads the prices for a page about Ariakit Plus. Without the database, the
 * page has no prices, and everything else is there.
 */
async function readLandingOffers(request: Request, code: string | null) {
  try {
    return await getPublicOffers(request, code);
  } catch (error) {
    logError("A page about Ariakit Plus has no prices:", error);
    return [];
  }
}

/**
 * Serves the page with the prices, which is the same for everybody in a
 * country. Returns what the page shows.
 */
export async function servePricingPage(astro: AstroGlobal): Promise<Prices> {
  const { request, response, url } = astro;
  const { code = null } = readPlaceParams(url.searchParams);
  const now = Date.now();
  const offers = await readLandingOffers(request, code);
  // As long as the other pages of the site. The country is not in the address,
  // so only the browser may keep the page. After "Back", a browser also shows a
  // copy that is too old, so it must not keep a promotion that ends.
  const canKeep = offers.length > 0 && getPromotionEnd(offers) == null;
  const cacheControl = canKeep ? "private, max-age=60" : "private, no-store";
  response.headers.set("cache-control", cacheControl);
  setFrameHeaders(response.headers);
  return { offers, code, now };
}

/**
 * Serves one of the pages that share the shell of the checkout: reads its
 * address, takes the forms of the sign-in, and sends the browser to the step
 * that the person may see.
 *
 * A page returns a `Response` as it is, and shows anything else.
 */
export async function servePlusPage(
  astro: AstroGlobal,
  view: PlusView,
): Promise<ServedPage | Response> {
  astro.response.headers.set("cache-control", "private, no-store");
  setFrameHeaders(astro.response.headers);
  try {
    return await readPlusPage(astro, view);
  } catch (error) {
    // Astro would log a failed query with all its values, such as an address.
    logError(`The page ${astro.url.pathname} failed:`, error);
    astro.response.status = 500;
    return getFailedPage(astro, view);
  }
}

interface ReadShownFlashParams {
  cookies: AstroGlobal["cookies"];
  step: SignInStep | null;
  userId?: string;
  memberships: Membership[];
}

/** Reads what this page shows once, and leaves the rest for a later page. */
function readShownFlash({
  cookies,
  step,
  userId,
  memberships,
}: ReadShownFlashParams): Flash {
  const flash = readFlash(cookies);
  // A buyer can come back from a bank in a browser where they are not signed
  // in. The page after the sign-in then shows how the payment ended.
  if (step && flash.problem !== "expired") return {};
  clearFlash(cookies);
  const { result, membershipId, buyerId } = flash;
  if (!result) return flash;
  // Another person can have signed in since the payment.
  if (buyerId !== userId) return {};
  // The payment that waited for a bank can have ended.
  return memberships.some(({ id }) => id === membershipId) ? flash : {};
}

async function readPlusPage(
  astro: AstroGlobal,
  view: PlusView,
): Promise<ServedPage | Response> {
  const { cookies, request, response, url } = astro;
  const { path } = astro.params;
  const place = readPlace(view, path);
  // Astro shows its page for this.
  if (!place) return new Response(null, { status: 404 });
  const params = readPlaceParams(url.searchParams);
  const isPost = request.method === "POST";
  if (isPost && !isSameOrigin(request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const { user, headers } = await getRequestUser(request);
  const sessionCookies = headers.getSetCookie();
  const go = (location: string) => {
    const redirect = new Response(null, { status: 303, headers: { location } });
    for (const cookie of sessionCookies) {
      redirect.headers.append("set-cookie", cookie);
    }
    return redirect;
  };

  const step = getSignInStep(place);
  // A visitor sees the page about Ariakit Plus at the address of the account.
  const isLanding = view === "account" && !user;
  const referrer = request.headers.get("referer");
  const sitePath = getSitePath(referrer, url.origin, !!user);
  const signIn = readSignIn(cookies);
  let signInError: SignInError | null = null;
  const account = user && (await readPlusAccount(user));
  const memberships = account?.memberships ?? [];
  const owned = getOwned(memberships);
  const visitor: Visitor = {
    signedIn: !!user,
    changesAccount: !!params.changesAccount,
    email: signIn.email || null,
    codeSent: signIn.sentAt != null,
    hasAccess: !!memberships.length || !!account?.invitations.length,
    fromSite: !!sitePath,
    owned: owned?.license ?? null,
  };

  const open = getOpenPlace(place, visitor);
  const openPath = getPlacePath(open.place);
  if (openPath !== url.pathname) {
    // The page that asked for the sign-in, such as an example of the site.
    const next =
      place.view === "signIn" && user && getLocalPath(params.next, url.origin);
    if (next) return go(next);
    const secure = url.protocol === "https:";
    // The account shows a payment that waits for a bank without this.
    if (open.duplicate && !owned?.pending) {
      setFlash(cookies, { duplicate: open.duplicate }, secure);
    }
    // The form is lost, so the next page says why.
    if (isPost && step && !user) {
      setFlash(cookies, { problem: "expired" }, secure);
    }
    return go(getPlaceHref(open.place, params));
  }

  if (isPost && step && place.view !== "account") {
    const signedIn = !!user;
    const answer = await handleSignInForm({ astro, place, params, signedIn });
    if (answer instanceof Response) return answer;
    signInError = answer;
    response.status = 422;
  }
  const userId = user?.id;
  // The landing page shows no message, and the account still has to.
  const flash = isLanding
    ? {}
    : readShownFlash({ cookies, step, userId, memberships });
  const providerError = url.searchParams.get("error");
  if (!signInError && step === "email" && providerError) {
    const text = getProviderErrorText(providerError);
    signInError = { field: "form", text };
  }
  if (!signInError && step === "email" && flash.problem === "expired") {
    const text = "This took too long. Enter your email address again.";
    signInError = { field: "form", text };
  }

  const { code } = params;
  const database = getDatabase();
  const sellsLicenses = view === "checkout" || view === "account";
  const readOffers = () => {
    if (!sellsLicenses) return [];
    if (isLanding) return readLandingOffers(request, code ?? null);
    if (!user) return getPublicOffers(request, code ?? null);
    const country = getCountry(request);
    const buyer = { userId: user.id, country, code: code ?? null };
    return getPageOffers(database, buyer);
  };
  const [offers, codeProblem, device] = await Promise.all([
    readOffers(),
    sellsLicenses && !isLanding && code ? getCodeProblem(database, code) : null,
    view === "device" && user && !step
      ? readDevice(request, params.userCode)
      : null,
  ]);
  for (const cookie of sessionCookies) {
    response.headers.append("set-cookie", cookie);
  }
  return {
    origin: url.origin,
    sitePath,
    now: Date.now(),
    place: open.place,
    params,
    user: user && { id: user.id, email: user.email },
    signIn: { ...signIn, error: signInError },
    account,
    offers,
    codeProblem,
    flash,
    device,
    failed: false,
  };
}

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
import type { AuthError } from "./auth-errors.ts";
import { getAuthErrorText } from "./auth-errors.ts";
import { getAuth } from "./auth.server.ts";
import { handleAuthRequest } from "./auth.ts";
import { BOT_CHECK_FIELD, BOT_CHECK_HEADER } from "./bot-check.ts";
import type { SignInError, SignInState } from "./plus-page.ts";
import { SEND_CODE_ACTION } from "./plus-page.ts";
import type { Place, PlaceParams } from "./plus-place.ts";
import { getPlaceHref, getSignInStep } from "./plus-place.ts";

const SIGN_IN_COOKIE = "sign-in";
const METHOD_COOKIE = "sign-in-method";

// As long as the code works.
const SIGN_IN_LIFETIME = 10 * 60;
const METHOD_LIFETIME = 180 * 24 * 60 * 60;

function getCookieOptions(url: URL) {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
  } as const;
}

type Cookies = AstroGlobal["cookies"];

/**
 * The sign-in that this browser started. The address of a page never has the
 * email, because other sites and the history of the browser can see it.
 */
export function readSignIn(cookies: Cookies): Omit<SignInState, "error"> {
  const empty = { email: "", sentAt: null };
  try {
    const value: unknown = cookies.get(SIGN_IN_COOKIE)?.json();
    if (!value || typeof value !== "object") return empty;
    if (!("email" in value) || typeof value.email !== "string") return empty;
    const sentAt =
      "sentAt" in value && typeof value.sentAt === "number"
        ? value.sentAt
        : null;
    return { email: value.email, sentAt };
  } catch {
    return empty;
  }
}

async function readError(response: Response): Promise<AuthError> {
  const body: unknown = await response.json().catch(() => null);
  const code =
    body && typeof body === "object" && "code" in body
      ? String(body.code)
      : undefined;
  return { status: response.status, code };
}

export interface HandleSignInFormParams {
  astro: AstroGlobal;
  place: Exclude<Place, { view: "account" }>;
  params: PlaceParams;
  /** The person is signed in, and signs in with another account. */
  signedIn: boolean;
}

/**
 * Takes a form of the sign-in, and returns the next page, or what is wrong.
 *
 * It passes the form on to the handler of the sign-in library, and does not
 * call its functions. Only the handler limits the tries, checks for bots, and
 * gives the same answer for an address with and without an account.
 */
export async function handleSignInForm({
  astro,
  place,
  params,
  signedIn,
}: HandleSignInFormParams): Promise<Response | SignInError> {
  const { cookies, request, url } = astro;
  const options = getCookieOptions(url);
  const form = await request.formData();
  const read = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const token = read(BOT_CHECK_FIELD);

  const callAuth = (path: string, body: Record<string, unknown>) => {
    // The cookies and the address of the person, for the limits and the state.
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    headers.set("content-type", "application/json");
    if (token) {
      headers.set(BOT_CHECK_HEADER, token);
    }
    return handleAuthRequest(
      getAuth(request),
      new Request(new URL(`/api/auth${path}`, url), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }),
    );
  };

  const go = (location: string, answer?: Response) => {
    const headers = new Headers({ location });
    for (const cookie of answer?.headers.getSetCookie() ?? []) {
      headers.append("set-cookie", cookie);
    }
    return new Response(null, { status: 303, headers });
  };

  /** The step that a sign-in returns to. The server then opens the next one. */
  const signInPlace: Place = { ...place, step: "email" };

  const provider = read("provider");
  if (provider) {
    const answer = await callAuth("/sign-in/social", {
      provider,
      callbackURL: getPlaceHref(signInPlace, {
        ...params,
        changesAccount: false,
      }),
      errorCallbackURL: getPlaceHref(signInPlace, params),
    });
    const body: unknown = await answer
      .clone()
      .json()
      .catch(() => null);
    const location =
      body && typeof body === "object" && "url" in body ? body.url : null;
    if (answer.ok && typeof location === "string") return go(location, answer);
    const error = await readError(answer);
    return { field: "form", text: getAuthErrorText(error) };
  }

  const saveSignIn = (email: string, sentAt: number | null) => {
    const value = { email, sentAt };
    cookies.set(SIGN_IN_COOKIE, value, {
      ...options,
      maxAge: SIGN_IN_LIFETIME,
    });
  };

  const openStep = (step: "code" | "password") =>
    go(getPlaceHref({ ...place, step }, params));

  const sendCode = async (email: string) => {
    const answer = await callAuth("/email-otp/send-verification-otp", {
      email,
      type: "sign-in",
    });
    if (answer.ok) {
      saveSignIn(email, Date.now());
      return openStep("code");
    }
    const error = await readError(answer);
    const field = error.code === "INVALID_EMAIL" ? "email" : "form";
    return { field, text: getAuthErrorText(error) } as const;
  };

  const finish = async (answer: Response, method: "code" | "password") => {
    if (signedIn) {
      // The new account takes the cookie of the old one, whose session would
      // stay open without it. The answer would remove the new cookie.
      await callAuth("/sign-out", {});
    }
    cookies.delete(SIGN_IN_COOKIE, { path: "/" });
    // The next sign-in opens the right step without asking. Only the browser
    // knows it, because the server must not tell whether an address has a
    // password.
    cookies.set(METHOD_COOKIE, method, { ...options, maxAge: METHOD_LIFETIME });
    const next = { ...params, changesAccount: false };
    return go(getPlaceHref(signInPlace, next), answer);
  };

  const step = getSignInStep(place);
  const saved = readSignIn(cookies);
  const sendsCode = read("action") === SEND_CODE_ACTION;

  if (step === "email") {
    const email = read("email").trim();
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
      const error = { status: 400, code: "INVALID_EMAIL" };
      return { field: "email", text: getAuthErrorText(error) };
    }
    if (cookies.get(METHOD_COOKIE)?.value === "password") {
      saveSignIn(email, null);
      return openStep("password");
    }
    return sendCode(email);
  }
  if (sendsCode) return sendCode(saved.email);
  if (step === "password") {
    const { email } = saved;
    const password = read("password");
    const answer = await callAuth("/sign-in/email", { email, password });
    if (answer.ok) return finish(answer, "password");
    const error = await readError(answer);
    const isWrong = error.code === "INVALID_EMAIL_OR_PASSWORD";
    return {
      field: isWrong ? "password" : "form",
      text: getAuthErrorText(error),
    };
  }
  // Some email apps copy the digits with spaces.
  const otp = read("code").replace(/\D/g, "");
  const answer = await callAuth("/sign-in/email-otp", {
    email: saved.email,
    otp,
  });
  if (answer.ok) return finish(answer, "code");
  const error = await readError(answer);
  return {
    field: error.code === "INVALID_OTP" ? "code" : "form",
    text: getAuthErrorText(error),
  };
}

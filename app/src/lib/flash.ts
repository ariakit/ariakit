/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIContext } from "astro";
import type { Flash } from "./plus-page.ts";

const FLASH_COOKIE = "plus-flash";

// The person can have to sign in before the page that shows it.
const LIFETIME = 10 * 60;

type Cookies = APIContext["cookies"];

/** Keeps what the next page shows once. A reload of that page forgets it. */
export function setFlash(cookies: Cookies, flash: Flash, secure: boolean) {
  cookies.set(FLASH_COOKIE, flash, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge: LIFETIME,
  });
}

/** The page that shows it also calls `clearFlash`. */
export function readFlash(cookies: Cookies): Flash {
  const cookie = cookies.get(FLASH_COOKIE);
  if (!cookie) return {};
  try {
    // Only this site writes it, and a person who changes it fools nobody else.
    const value: Flash | null = cookie.json();
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function clearFlash(cookies: Cookies) {
  if (!cookies.has(FLASH_COOKIE)) return;
  cookies.delete(FLASH_COOKIE, { path: "/" });
}

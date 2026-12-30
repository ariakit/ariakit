/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

export const ACCOUNT_PATH = "/plus/";
export const SIGN_IN_PATH = "/sign-in/";
export const SIGN_UP_PATH = "/sign-up/";
export const RESET_PASSWORD_PATH = "/reset-password/";
export const CHECKOUT_PATH = "/plus/checkout/";
/** The page that the buyer returns to after the payment. */
export const CHECKOUT_RETURN_PATH = "/plus/checkout/complete/";
/** The page where the owner manages a team, whose id is the parameter `id`. */
export const TEAM_PATH = "/plus/team/";
export const INSTALL_PATH = "/install/";
/** The page `/install/` as Markdown, for agents. */
export const INSTALL_MARKDOWN_PATH = "/install.md";
/** The page where a person allows the sign-in of a program. */
export const DEVICE_PATH = "/device/";

/** The parameter of the page that a sign-in returns to. */
export const NEXT_PARAM = "next";

/**
 * Returns the path, query, and hash of an address on the same origin, or `null`
 * for any other address. A page after a sign-in comes from the address bar, so
 * this keeps a link from sending a person to another site.
 */
export function getLocalPath(value: string | null | undefined, origin: string) {
  if (!value) return null;
  // `//host` and `/\host` are addresses of other hosts.
  const otherHost = /^\/[/\\]/;
  if (!value.startsWith("/") || otherHost.test(value)) return null;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return null;
    // `/a/..//host` is on this origin, but its path is `//host`.
    if (otherHost.test(url.pathname)) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/**
 * Adds the page that a sign-in returns to, to the address of a page of the
 * sign-in. Without a page, it returns the address as it is.
 */
export function withNext(path: string, next: string | null) {
  if (!next) return path;
  const params = new URLSearchParams({ [NEXT_PARAM]: next });
  return `${path}?${params}`;
}

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/**
 * The account of a person who is signed in, and the page about Ariakit Plus for
 * everybody else. A link for a person who has an account, such as the one in an
 * email, goes to `SIGN_IN_PATH`.
 */
export const ACCOUNT_PATH = "/plus/";
/** The sign-in, which leads to the account when the person is signed in. */
export const SIGN_IN_PATH = "/sign-in/";
export const PRICING_PATH = "/pricing/";
export const CHECKOUT_PATH = "/plus/checkout/";
/** The page that the buyer returns to after the payment. */
export const CHECKOUT_RETURN_PATH = "/plus/checkout/complete/";
/** The guide to the command line and the MCP server. */
export const CLI_GUIDE_PATH = "/react/components/cli/";
/** The same guide as Markdown, for agents. */
export const INSTALL_MARKDOWN_PATH = "/install.md";
/** The first guide, for a person who starts with the free components. */
export const GETTING_STARTED_PATH = "/react/components/getting-started/";
/** The page where a person allows the sign-in of a program. */
export const DEVICE_PATH = "/device/";

/**
 * For a link from a page of the site to the checkout, the sign-in, or the
 * account. The server makes these pages for each person, so the client router
 * must not load them before a click. They also have other scripts than the
 * site, and a link back to the page that the person came from, which only a new
 * document knows.
 */
export const newDocumentProps = {
  "data-astro-prefetch": "false",
  "data-astro-reload": "",
};

/** Returns `newDocumentProps` for a link to one of these pages. */
export function getDocumentProps(href: string) {
  // The checkout is below the account.
  const paths = [ACCOUNT_PATH, SIGN_IN_PATH];
  const isPersonal = paths.some((path) => href.startsWith(path));
  return isPersonal ? newDocumentProps : undefined;
}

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

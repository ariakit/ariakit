/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { License } from "#app/lib/license.ts";
import type { Offer } from "#app/lib/offer.ts";
import { CHECKOUT_PATH } from "#app/lib/paths.ts";

/** What a page about Ariakit Plus knows about the prices. */
export interface Prices {
  /** A license without an offer is not on sale here. */
  offers: Offer[];
  /** The code of a promotion, from the link that the visitor opened. */
  code: string | null;
  /** The time at which the server rendered the page, in milliseconds. */
  now: number;
  /** Reads the time now, from `useCurrentPrices`. */
  getNow?: () => number;
}

export interface PricesProps {
  prices: Prices;
}

export function getOffer({ offers }: Prices, license: License) {
  return offers.find((offer) => offer.license === license);
}

/** The address of the checkout, which keeps the code of the promotion. */
export function getCheckoutHref({ code }: Prices, license?: License) {
  const path = license ? `${CHECKOUT_PATH}${license}/` : CHECKOUT_PATH;
  return code ? `${path}?${new URLSearchParams({ code })}` : path;
}

/**
 * The best promotion, and the license that it is for. Both licenses can have
 * the same one, and then the license is `null`.
 */
export function getBestPromotion(prices: Prices) {
  const personal = getOffer(prices, "personal")?.promotion;
  const team = getOffer(prices, "team")?.promotion;
  if (personal && personal.id === team?.id) {
    return { promotion: personal, license: null };
  }
  if (team && team.percentOff > (personal?.percentOff ?? 0)) {
    return { promotion: team, license: "Team" };
  }
  return personal ? { promotion: personal, license: "Personal" } : null;
}

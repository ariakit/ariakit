/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { waitUntil } from "cloudflare:workers";
import { getPageOffers } from "./checkout.ts";
import type { Offer } from "./offer.ts";
import { getCountry } from "./offer.ts";
import { getPromotionEnd } from "./plus-page.ts";
import { getDatabase } from "./plus.server.ts";

const MAX_AGE = 60;

/**
 * The offers for a person who is not signed in. They are the same for everyone
 * in a country, so each data center keeps them for a minute, and most visits do
 * not wait for the database.
 */
export async function getPublicOffers(request: Request, code: string | null) {
  const country = getCountry(request);
  // An address that no page has, so no visitor can write to this cache.
  const key = new URL("/cache/plus-offers", request.url);
  key.searchParams.set("country", country ?? "");
  if (code) {
    key.searchParams.set("code", code);
  }
  // A named cache, because the DOM types of the root type check have no
  // `caches.default`, and Workers keeps both in each data center.
  const cache = await caches.open("plus-offers");
  const cached = await cache.match(key);
  if (cached) return cached.json<Offer[]>();
  const params = { userId: null, country, code };
  const offers = await getPageOffers(getDatabase(), params);
  // Staff can add the first price in this minute.
  if (!offers.length) return offers;
  // A page asks again when a promotion ends, and must not get it once more.
  const end = getPromotionEnd(offers) ?? Infinity;
  const secondsLeft = Math.floor((end - Date.now()) / 1000);
  const maxAge = Math.min(MAX_AGE, secondsLeft);
  if (maxAge < 1) return offers;
  const response = Response.json(offers, {
    headers: { "cache-control": `public, max-age=${maxAge}` },
  });
  waitUntil(cache.put(key, response));
  return offers;
}

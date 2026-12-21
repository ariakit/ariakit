/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIRoute } from "astro";
import { waitUntil } from "cloudflare:workers";
import { licenses } from "#app/lib/license.ts";
import { getCountry, getOffer } from "#app/lib/offer.ts";
import { getDatabase } from "#app/lib/plus.server.ts";

export const prerender = false;

const MAX_AGE = 60;

/**
 * The price of each license and its best public promotion, for the country of
 * the visitor. A code in the link adds the promotion of that code. The answer
 * is the same for everyone in a country, so each data center keeps it for a
 * minute, and most visits do not wait for the database.
 */
export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const country = getCountry(request);
  const code = url.searchParams.get("code")?.trim().toUpperCase() || null;
  // The country comes from Cloudflare, and not from the address, so it is in
  // the cache key and a visitor cannot ask for another country.
  const key = new URL("/api/plus/offer", url.origin);
  key.searchParams.set("country", country ?? "");
  if (code) {
    key.searchParams.set("code", code);
  }
  // A named cache, because the DOM types of the root type check have no
  // `caches.default`, and Workers keeps both in each data center.
  const cache = await caches.open("plus-offer");
  const cached = await cache.match(key);
  if (cached) return cached;

  const database = getDatabase();
  const offers = await Promise.all(
    licenses.map((license) => getOffer(database, { license, country, code })),
  );
  const response = Response.json(
    { offers: offers.filter((offer) => offer !== null) },
    { headers: { "cache-control": `public, max-age=${MAX_AGE}` } },
  );
  waitUntil(cache.put(key, response.clone()));
  return response;
};

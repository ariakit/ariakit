/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useCallback, useEffect, useState } from "react";
import { getPromotionEnd } from "#app/lib/plus-page.ts";
import type { Prices } from "./prices.ts";

// The scripts of a page can start late. A larger difference to the time of the
// server is a wrong clock, because the browser keeps no page with a promotion
// that ends. See `servePricingPage`.
const MAX_DELAY = 5 * 60 * 1000;

let clock: { start: number; offset: number } | null = null;

/**
 * Reads the time, also on a computer with a wrong clock. The first part of the
 * page whose script starts finds the difference, because the other parts can
 * start minutes after the answer of the server.
 */
function readTime(start: number) {
  if (clock?.start !== start) {
    const difference = start - Date.now();
    clock = {
      start,
      offset: Math.abs(difference) > MAX_DELAY ? difference : 0,
    };
  }
  return Date.now() + clock.offset;
}

/**
 * Returns the prices as they are now: when a promotion ends while the page is
 * open, its license has the regular price until the next load. The checkout can
 * still find another promotion.
 */
export function useCurrentPrices(prices: Prices): Prices {
  const { now: start } = prices;
  const [now, setNow] = useState(start);
  const getNow = useCallback(() => readTime(start), [start]);
  const offers = prices.offers.map((offer) => {
    const { endsAt } = offer.promotion ?? {};
    if (endsAt == null || endsAt > now) return offer;
    return { ...offer, total: offer.amount - offer.credit, promotion: null };
  });
  const end = getPromotionEnd(offers);
  useEffect(() => {
    if (end == null) return;
    // One timeout until the end would not count the time in which the computer
    // sleeps or the page is in the back/forward cache.
    const interval = setInterval(() => {
      if (getNow() < end) return;
      setNow(end);
    }, 1000);
    return () => clearInterval(interval);
  }, [end, getNow]);
  return { ...prices, offers, getNow };
}

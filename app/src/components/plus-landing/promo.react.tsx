/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { BadgeProps } from "@ariakit/ui/components/badge.ariakit.react";
import { hover } from "@ariakit/ui/styles/hover";
import { PromotionBadge } from "#app/components/offer-parts.react.tsx";
import type { PricesProps } from "./prices.ts";
import { getBestPromotion } from "./prices.ts";

/** The best promotion of the page. Without one, it shows nothing. */
export function PromoBadge({ prices, ...props }: PricesProps & BadgeProps) {
  const best = getBestPromotion(prices);
  if (!best) return null;
  return (
    <PromotionBadge
      promotion={best.promotion}
      license={best.license}
      now={prices.now}
      getNow={prices.getNow}
      {...props}
    />
  );
}

/** The best promotion at the top of the page, which leads to the prices. */
export function PromoLink({ prices }: PricesProps) {
  return (
    <PromoBadge
      prices={prices}
      // A badge has no hover state of its own.
      render={<a href="#pricing" {...hover.jsx({ $hoverOffset: true })} />}
      className="outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand"
    />
  );
}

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
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { hover } from "@ariakit/ui/styles/hover";
import { cx } from "clava";
import {
  getPercentText,
  hasPromoDetail,
  PromoDetail,
  TagIcon,
} from "#app/components/offer-parts.react.tsx";
import type { PricesProps } from "./prices.ts";
import { getBestPromotion } from "./prices.ts";

/** The best promotion of the page. Without one, it shows nothing. */
export function PromoBadge({
  prices,
  className,
  ...props
}: PricesProps & BadgeProps) {
  const best = getBestPromotion(prices);
  if (!best) return null;
  const { promotion, license } = best;
  const hasDetail = hasPromoDetail(promotion);
  return (
    <Badge
      $text="success"
      // The badge pushes the color of its text for a tint. This surface is
      // neutral, so the green only needs enough contrast.
      $textPush={0}
      $size="md"
      className={cx("w-fit whitespace-nowrap tabular-nums", className)}
      {...props}
    >
      <BadgeSlot>
        <TagIcon />
      </BadgeSlot>
      <BadgeLabel>
        <Text $weight="semibold">
          {getPercentText(promotion)}
          {license && ` ${license}`}
          {license && hasDetail && ","}
        </Text>
        {hasDetail && (
          <>
            {" "}
            <PromoDetail
              promotion={promotion}
              now={prices.now}
              getNow={prices.getNow}
            />
          </>
        )}
      </BadgeLabel>
    </Badge>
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

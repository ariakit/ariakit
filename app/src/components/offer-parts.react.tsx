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
import { cx } from "clava";
import { Check } from "lucide-react";
import type { ComponentProps } from "react";
import { useEffect, useState } from "react";
import { formatPrice, getPriceFormat, toWholePrice } from "#app/lib/money.ts";
import type { Offer, OfferPromotion } from "#app/lib/offer.ts";
import { RollingNumber } from "#app/plus/ui/components/rolling-number.ariakit.react.tsx";

// The pages about Ariakit Plus and the checkout share these parts, so a price
// and a promotion look the same before and after the click.

/** The mark of a promotion. */
function TagIcon({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cx("size-[1em] shrink-0", className)}
      {...props}
    >
      <path
        d="M3.500 11.400V5a1.500 1.500 0 0 1 1.500-1.500h6.400a2 2 0 0 1 1.420.590l7.100 7.100a2 2 0 0 1 0 2.820l-5.900 5.900a2 2 0 0 1-2.820 0l-7.100-7.100a2 2 0 0 1-.6-1.410z"
        fill="currentColor"
        fillOpacity=".18"
      />
      <circle cx="8" cy="8" r="1.100" fill="currentColor" stroke="none" />
    </svg>
  );
}

export interface PriceProps extends ComponentProps<"span"> {
  amount: number;
  currency: string;
}

/** A price that rolls to a new amount. */
export function Price({ amount, currency, className, ...props }: PriceProps) {
  return (
    <span className={cx("inline-flex tabular-nums", className)} {...props}>
      <span className="sr-only">{formatPrice(amount, currency)}</span>
      <span aria-hidden className="inline-flex">
        <RollingNumber
          value={toWholePrice(amount, currency)}
          format={getPriceFormat(currency)}
          locales="en-US"
        />
      </span>
    </span>
  );
}

/** A price as the largest thing around it. */
export function PriceText({ className, ...props }: PriceProps) {
  return (
    <Price
      className={cx("leading-none font-medium tracking-[-0.045em]", className)}
      {...props}
    />
  );
}

export interface RegularPriceProps extends ComponentProps<"s"> {
  offer: Offer;
}

/** The price before a promotion or a credit. Without one, it shows nothing. */
export function RegularPrice({ offer, ...props }: RegularPriceProps) {
  const { amount, total, currency } = offer;
  if (total === amount) return null;
  return (
    <Text $ink={70} render={<s {...props} />}>
      <span className="sr-only">Regular price </span>
      {formatPrice(amount, currency)}
    </Text>
  );
}

export interface OfferPriceProps {
  offer: Offer;
  /** Sets the size of the price. */
  className?: string;
}

/** The price of a license, with what a buyer has to know about it. */
export function OfferPrice({ offer, className }: OfferPriceProps) {
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <PriceText
          amount={offer.total}
          currency={offer.currency}
          className={className}
        />
        <RegularPrice offer={offer} className="text-lg" />
      </div>
      {offer.total > 0 && (
        <Text $ink={70} className="text-sm">
          once, plus tax
        </Text>
      )}
    </div>
  );
}

/** What a plan has. */
export function PlanItems({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <Check
            aria-hidden
            strokeWidth={1.6}
            className="mt-[0.2em] size-[1.1em] shrink-0 ak-ink-60"
          />
          <span className="text-pretty">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function getPercentText({ percentOff }: OfferPromotion) {
  if (percentOff === 100) return "Free";
  return `${percentOff}% off`;
}

const twoDigits = { minimumIntegerDigits: 2 };
const sixtyDigits = { 1: { max: 5 } };

interface Clock {
  /** The time at which the server rendered the page, in milliseconds. */
  now: number;
  /**
   * Reads the time, such as from a clock that follows the one of the server.
   */
  getNow?: () => number;
}

/** The time now, each second. */
function useNow({ now: start, getNow = Date.now }: Clock) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const interval = setInterval(() => setNow(getNow()), 1000);
    return () => clearInterval(interval);
  }, [getNow]);
  return now;
}

interface CountdownProps extends Clock {
  until: number;
}

/** The hours, minutes, and seconds until a time. */
function Countdown({ until, ...clock }: CountdownProps) {
  const now = useNow(clock);
  const seconds = Math.max(0, Math.round((until - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return (
    <span
      role="timer"
      aria-label={`Ends in ${hours} hours ${minutes} minutes`}
      className="inline-flex tabular-nums"
    >
      <span aria-hidden className="inline-flex">
        {hours > 0 && (
          <>
            <RollingNumber value={hours} trend={-1} locales="en-US" />
            <span className="opacity-60">:</span>
          </>
        )}
        <RollingNumber
          value={minutes}
          format={twoDigits}
          digits={sixtyDigits}
          trend={-1}
          locales="en-US"
        />
        <span className="opacity-60">:</span>
        <RollingNumber
          value={seconds % 60}
          format={twoDigits}
          digits={sixtyDigits}
          trend={-1}
          locales="en-US"
        />
      </span>
    </span>
  );
}

const DAY = 24 * 60 * 60 * 1000;

const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  // Staff write the end of a promotion in this zone.
  timeZone: "UTC",
});

interface PromoDetailProps extends Clock {
  promotion: OfferPromotion;
}

/**
 * The one fact that says how long a promotion lasts, or whom it is for. A
 * promotion without a limit has none.
 */
function PromoDetail({ promotion, ...clock }: PromoDetailProps) {
  const { left, endsAt, code, source } = promotion;
  if (left != null) return <span className="tabular-nums">{left} left</span>;
  if (endsAt != null) {
    // Within a day, a countdown says more.
    if (endsAt - clock.now < DAY) {
      return <Countdown until={endsAt} {...clock} />;
    }
    // An end at midnight is the end of the day before.
    return <span>until {dayFormat.format(endsAt - 1)}</span>;
  }
  if (code) {
    return (
      <span className="font-mono text-[0.92em] tracking-wide">{code}</span>
    );
  }
  if (source === "account") return <span>just for you</span>;
  return null;
}

/** Whether `PromoDetail` shows something. */
function hasPromoDetail({ left, endsAt, source }: OfferPromotion) {
  return left != null || endsAt != null || source !== "sale";
}

export interface PromotionBadgeProps extends BadgeProps, Clock {
  promotion: OfferPromotion;
  /** The license that it is for, when that is not clear from its place. */
  license?: string | null;
}

/** What a promotion takes off, and one fact about it. */
export function PromotionBadge({
  promotion,
  license,
  now,
  getNow,
  className,
  ...props
}: PromotionBadgeProps) {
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
            <PromoDetail promotion={promotion} now={now} getNow={getNow} />
          </>
        )}
      </BadgeLabel>
    </Badge>
  );
}

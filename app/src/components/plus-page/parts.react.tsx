/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { AvatarProps } from "@ariakit/ui/components/avatar.ariakit.react";
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { cx } from "clava";
import type { ComponentProps } from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { License } from "#app/lib/license.ts";
import { TEAM_SIZE } from "#app/lib/license.ts";
import { formatPrice, getPriceFormat, toWholePrice } from "#app/lib/money.ts";
import type { OfferPromotion } from "#app/lib/offer.ts";
import { RollingNumber } from "#app/plus/ui/components/rolling-number.ariakit.react.tsx";
import { useFlow } from "./flow.react.tsx";

export const licenseText: Record<License, { name: string; people: string }> = {
  personal: { name: "Personal", people: "For you" },
  team: { name: "Team", people: `Up to ${TEAM_SIZE} people` },
};

/**
 * A link to another address of these pages. The client router would load each
 * one that the pointer is over, but the server makes them for each person, and
 * the browser must not keep them.
 */
export function PageLink(props: ComponentProps<"a">) {
  return <a data-astro-prefetch="false" {...props} />;
}

const subscribe = () => () => {};

/**
 * The time zone of the person, or `null` in the first render, because the
 * server does not know it. Show only the day then, since browsers do not all
 * write a time as the server does.
 */
export function useTimeZone() {
  return useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
}

type IconProps = ComponentProps<"svg">;

function Svg({ className, children, ...props }: IconProps) {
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
      {children}
    </svg>
  );
}

export function AccountIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.250" fill="currentColor" fillOpacity=".12" />
      <circle cx="12" cy="9.750" r="3" />
      <path d="M6.250 19c.8-2.500 3-4 5.750-4s4.950 1.500 5.750 4" />
    </Svg>
  );
}

export function PaymentIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect
        x="2.750"
        y="5.250"
        width="18.500"
        height="13.500"
        rx="2.750"
        fill="currentColor"
        fillOpacity=".12"
      />
      <path d="M2.750 9.750h18.500M6.500 15h3" />
    </Svg>
  );
}

export function TagIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path
        d="M3.500 11.400V5a1.500 1.500 0 0 1 1.500-1.500h6.400a2 2 0 0 1 1.420.590l7.100 7.100a2 2 0 0 1 0 2.820l-5.900 5.900a2 2 0 0 1-2.820 0l-7.100-7.100a2 2 0 0 1-.6-1.410z"
        fill="currentColor"
        fillOpacity=".18"
      />
      <circle cx="8" cy="8" r="1.100" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function SwapIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8.500h14.500M15 5l3.500 3.500L15 12M20 15.500H5.500M9 12l-3.500 3.500L9 19" />
    </Svg>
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

export function getPercentText({ percentOff }: OfferPromotion) {
  if (percentOff === 100) return "Free";
  return `${percentOff}% off`;
}

const twoDigits = { minimumIntegerDigits: 2 };
const sixtyDigits = { 1: { max: 5 } };

/** The time now, each second. */
function useNow() {
  const { page, getNow } = useFlow();
  const [now, setNow] = useState(page.now);
  useEffect(() => {
    const interval = setInterval(() => setNow(getNow()), 1000);
    return () => clearInterval(interval);
  }, [getNow]);
  return now;
}

interface CountdownProps {
  until: number;
}

/** The hours, minutes, and seconds until a time. */
function Countdown({ until }: CountdownProps) {
  const now = useNow();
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

/**
 * The one fact that says how long a promotion lasts, or whom it is for. A
 * promotion without a limit has none.
 */
export function PromoDetail({ promotion }: { promotion: OfferPromotion }) {
  const { page } = useFlow();
  const { left, endsAt, code, source } = promotion;
  if (left != null) return <span className="tabular-nums">{left} left</span>;
  if (endsAt != null) {
    // Within a day, a countdown says more.
    if (endsAt - page.now < DAY) return <Countdown until={endsAt} />;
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
export function hasPromoDetail({ left, endsAt, source }: OfferPromotion) {
  return left != null || endsAt != null || source !== "sale";
}

// As on the thread, dashes are for what is not there yet.
const personProps = {
  you: { $layer: "brand", $mix: false },
  member: {},
  invited: {
    $layer: "transparent",
    $border: true,
    $borderType: "dashed",
    $edgeWeight: 60,
  },
  expired: {
    $layer: "transparent",
    $border: true,
    $borderType: "dashed",
    $edgeWeight: 30,
  },
} as const satisfies Record<string, AvatarProps>;

export interface PersonAvatarProps extends AvatarProps {
  email: string;
  kind?: keyof typeof personProps;
}

/** The first letter of a person. An account has no name and no photo. */
export function PersonAvatar({
  email,
  kind = "you",
  ...props
}: PersonAvatarProps) {
  return (
    <Avatar {...personProps[kind]} {...props}>
      {email[0]?.toUpperCase()}
    </Avatar>
  );
}

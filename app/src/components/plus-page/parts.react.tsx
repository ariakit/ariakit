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
import { useSyncExternalStore } from "react";
import type { License } from "#app/lib/license.ts";
import { TEAM_SIZE } from "#app/lib/license.ts";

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

export function SwapIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8.500h14.500M15 5l3.500 3.500L15 12M20 15.500H5.500M9 12l-3.500 3.500L9 19" />
    </Svg>
  );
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

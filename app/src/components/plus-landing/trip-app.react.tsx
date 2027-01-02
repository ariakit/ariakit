/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardLabel,
  CheckboxCardSlot,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  Nav,
  NavLink,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  IconBookmark,
  IconBookmarkFilled,
  IconCompass,
  IconInbox,
  IconInboxFilled,
  IconMap,
  IconMapFilled,
  IconMinus,
  IconPlane,
  IconPlaneFilled,
  IconPlus,
  IconShare,
} from "@tabler/icons-react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { RollingNumber } from "#app/plus/ui/components/rolling-number.ariakit.react.tsx";
import { getPhoto } from "#app/recipes/photos.ts";
import { costs, cover, days, packing, people, trips } from "./trip-data.ts";

const partLabels = {
  nav: "Navigation",
  cover: "Cover",
  map: "Map",
  trips: "Next trips",
  days: "Days",
  budget: "Budget",
  stops: "Stops",
  packing: "Packing list",
};

export type PartName = keyof typeof partLabels;

export type PartState = "waiting" | "working" | "done";

export interface TripState {
  day: string;
  travelers: number;
  packed: string[];
}

export interface TripAppProps {
  state: TripState;
  setState: (state: TripState) => void;
  getPartState: (part: PartName) => PartState;
  /** Leaves out the sidebar. */
  compact?: boolean;
}

interface PartProps extends Pick<TripAppProps, "getPartState"> {
  name: PartName;
  className?: string;
  children: ReactNode;
}

/**
 * A part of the app in a box of its own. Until an agent builds it, the box is
 * empty, with only the name of the part.
 */
function Part({ name, getPartState, className, children }: PartProps) {
  const state = getPartState(name);
  const done = state === "done";
  return (
    <CrosshairBox
      data-trip-part={name}
      active={state === "working"}
      className={className}
    >
      <span
        aria-hidden
        data-part-label
        className={cx(
          "absolute top-4 left-4 text-[0.8125rem] font-medium transition-opacity duration-150",
          done && "opacity-0",
        )}
      >
        {partLabels[name]}
      </span>
      <div
        data-part-content
        inert={!done}
        className={cx(
          "h-full transition-opacity delay-100 duration-500 ease-out motion-reduce:transition-none",
          !done && "opacity-0",
        )}
      >
        {children}
      </div>
    </CrosshairBox>
  );
}

const statusLayers = {
  Booked: "success",
  "On hold": "warning",
  Free: undefined,
} as const;

const money = {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
} as const;

function TripMap({ day }: { day: string }) {
  const current = days.find(({ id }) => id === day) ?? days[0];
  return (
    <div className="relative h-full overflow-clip bg-[linear-gradient(160deg,oklch(0.62_0.09_220),oklch(0.5_0.1_240))]">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
        className="absolute inset-0 size-full"
      >
        <path
          d="M-5 60C6 38 14 20 34 14S70 8 84 20s22 30 21 52-12 40-40 42S4 100-5 60Z"
          fill="oklch(0.78 0.09 135)"
        />
        <path
          d="M10 66C14 44 26 26 44 24s30 4 40 18 6 34-8 42-34 8-46 2-22-10-20-20Z"
          fill="oklch(0.84 0.07 125)"
        />
        <path
          d="M46 58c4-8 16-10 20-3s-2 14-10 14-13-5-10-11Z"
          fill="oklch(0.66 0.09 225)"
        />
        <path
          d="M20 66Q22 40 38 34T64 42T82 70"
          fill="none"
          stroke="white"
          strokeWidth="5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M20 66Q22 40 38 34T64 42T82 70"
          fill="none"
          stroke="oklch(0.55 0.2 260)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="1 6"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {days.map(({ id, x, y }) => (
        <span
          key={id}
          className="absolute size-2.5 -translate-1/2 rounded-full border-2 border-white bg-[oklch(0.55_0.2_260)] shadow"
          style={{ left: `${x}%`, top: `${y}%` }}
        />
      ))}
      {current && (
        <span
          className="absolute grid -translate-x-1/2 -translate-y-[calc(100%+0.5rem)] justify-items-center transition-[left,top] duration-700 motion-reduce:transition-none ease-[cubic-bezier(0.3,0.9,0.2,1)]"
          style={{ left: `${current.x}%`, top: `${current.y}%` }}
        >
          <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold whitespace-nowrap text-black shadow-lg">
            {current.label} {current.date}
          </span>
          <span className="-mt-1 size-2 rotate-45 bg-white" />
        </span>
      )}
    </div>
  );
}

/**
 * The app that the agents build, as boxes that share their lines. It works when
 * the agents are done.
 */
export function TripApp({
  state,
  setState,
  compact,
  getPartState,
}: TripAppProps) {
  const { travelers, packed } = state;
  const day = days.find(({ id }) => id === state.day) ?? days[0];
  const partProps = { getPartState };
  const total = costs.reduce((sum, { amount }) => sum + amount, 0);
  return (
    <div
      className={cx(
        "grid grid-cols-[minmax(0,1fr)] gap-px text-start text-sm md:grid-cols-[minmax(0,1fr)_19rem]",
        !compact && "lg:grid-cols-[16rem_minmax(0,1fr)_21rem]",
      )}
    >
      <div
        className={cx(
          "grid grid-rows-[16rem_1fr] gap-px max-lg:hidden",
          compact && "hidden",
        )}
      >
        <Part name="nav" {...partProps}>
          <div className="flex h-full flex-col justify-between p-4">
            <div className="flex items-center gap-2.5 px-1 pt-1 text-base font-semibold">
              <span className="grid size-7 place-items-center rounded-lg bg-brand text-white">
                <IconCompass aria-hidden className="size-4.5" />
              </span>
              Fieldtrip
            </div>
            <Nav
              aria-label="Fieldtrip"
              buttons={false}
              $p="none"
              $rounded="lg"
              $forceRounded
            >
              {[
                {
                  name: "Trips",
                  icon: IconPlane,
                  currentIcon: IconPlaneFilled,
                  count: 3,
                },
                { name: "Map", icon: IconMap, currentIcon: IconMapFilled },
                {
                  name: "Saved",
                  icon: IconBookmark,
                  currentIcon: IconBookmarkFilled,
                },
                {
                  name: "Inbox",
                  icon: IconInbox,
                  currentIcon: IconInboxFilled,
                  count: 5,
                },
              ].map(
                (
                  { name, icon: Icon, currentIcon: CurrentIcon, count },
                  index,
                ) => (
                  <NavLink
                    key={name}
                    href="#"
                    aria-current={index === 0 ? "page" : undefined}
                    onClick={(event) => event.preventDefault()}
                  >
                    <NavSlot>
                      {index === 0 ? (
                        <CurrentIcon aria-hidden />
                      ) : (
                        <Icon aria-hidden stroke={1.6} />
                      )}
                    </NavSlot>
                    <span className="flex-1">{name}</span>
                    {count && (
                      <NavSlot $kind="box">
                        <Badge $round>{count}</Badge>
                      </NavSlot>
                    )}
                  </NavLink>
                ),
              )}
            </Nav>
          </div>
        </Part>
        <Part name="trips" {...partProps}>
          <div className="p-4">
            <Text $ink={70} className="px-2">
              Next trips
            </Text>
            <ul className="mt-3 grid gap-1">
              {trips.map(({ name, date, photo }) => (
                <li key={name} className="flex items-center gap-3 px-2 py-2">
                  <img
                    alt=""
                    width={40}
                    height={40}
                    {...getPhoto(photo, 40)}
                    className="size-10 rounded-lg object-cover"
                  />
                  <span className="grid min-w-0">
                    <span className="truncate font-medium">{name}</span>
                    <Text $ink={70}>{date}</Text>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Part>
      </div>
      <div className="grid min-w-0 grid-rows-[16rem_auto_1fr] gap-px max-sm:grid-rows-[12rem_auto_1fr]">
        <Part name="cover" {...partProps}>
          <div className="relative flex h-full flex-col justify-between overflow-clip p-5 text-white max-sm:p-4">
            <img
              alt=""
              {...getPhoto(cover, 1100, 256)}
              className="absolute inset-0 size-full object-cover"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-black/20" />
            <div className="relative flex items-start justify-between gap-3">
              <AvatarGroup aria-label="Travelers" $size={8}>
                {people.slice(0, travelers).map(({ name, initials, photo }) => (
                  <Avatar key={name} aria-label={name}>
                    <AvatarImage {...getPhoto(photo, 32)} />
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                ))}
              </AvatarGroup>
              <Button $layer="white" $size="sm" $rounded="lg" $forceRounded>
                <ButtonSlot>
                  <IconShare aria-hidden />
                </ButtonSlot>
                <ButtonLabel>Share</ButtonLabel>
              </Button>
            </div>
            <div className="relative grid">
              <span className="text-2xl font-medium tracking-tight">
                North coast
              </span>
              <span className="text-white/85">
                June 12 to 15, 412 km by car
              </span>
            </div>
          </div>
        </Part>
        <Part name="days" {...partProps}>
          <div className="p-4 max-sm:p-3">
            <RadioGroup
              aria-label="Day"
              value={state.day}
              setValue={(day) => setState({ ...state, day })}
              $kind="segmented"
              $layout="stretch"
            >
              {days.map(({ id, label, date }) => (
                <RadioCard key={id} value={id} $kind="segmented">
                  <RadioCardLabel>
                    {label} {date}
                  </RadioCardLabel>
                </RadioCard>
              ))}
              <Glider />
            </RadioGroup>
          </div>
        </Part>
        <Part name="stops" {...partProps}>
          <ul key={day?.id} className="grid px-5 py-3 max-sm:px-4">
            {day?.stops.map(({ time, name, detail, photo, status }) => (
              <li
                key={name}
                className="flex items-center gap-4 py-2.5 transition-opacity duration-300 ease-out starting:opacity-0"
              >
                <Text $ink={70} className="w-11 shrink-0 tabular-nums">
                  {time}
                </Text>
                <img
                  alt=""
                  width={44}
                  height={44}
                  {...getPhoto(photo, 44)}
                  className="size-11 shrink-0 rounded-lg object-cover"
                />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-medium">{name}</span>
                  <Text $ink={70} className="truncate">
                    {detail}
                  </Text>
                </span>
                {status !== "Free" && (
                  <Badge
                    $layer={statusLayers[status]}
                    className="max-sm:hidden"
                  >
                    <BadgeLabel>{status}</BadgeLabel>
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        </Part>
      </div>
      <div className="grid min-w-0 grid-rows-[16rem_auto_1fr] gap-px max-md:grid-rows-[auto]">
        <Part name="map" {...partProps} className="max-md:hidden">
          <TripMap day={state.day} />
        </Part>
        <Part name="budget" {...partProps}>
          <div className="grid gap-4 p-5 max-sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="grid">
                <Text $ink={70}>Budget</Text>
                <span className="text-3xl font-medium tracking-tight">
                  <RollingNumber
                    value={total * travelers}
                    format={money}
                    locales="en-US"
                  />
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  aria-label="Fewer travelers"
                  $size="sm"
                  disabled={travelers <= 1}
                  accessibleWhenDisabled
                  onClick={() =>
                    setState({
                      ...state,
                      travelers: Math.max(1, travelers - 1),
                    })
                  }
                >
                  <ButtonSlot>
                    <IconMinus aria-hidden />
                  </ButtonSlot>
                </Button>
                <span className="w-4 text-center font-medium tabular-nums">
                  {travelers}
                </span>
                <Button
                  aria-label="More travelers"
                  $size="sm"
                  disabled={travelers >= people.length}
                  accessibleWhenDisabled
                  onClick={() =>
                    setState({
                      ...state,
                      travelers: Math.min(people.length, travelers + 1),
                    })
                  }
                >
                  <ButtonSlot>
                    <IconPlus aria-hidden />
                  </ButtonSlot>
                </Button>
              </div>
            </div>
            <div
              aria-hidden
              className="flex h-2 gap-0.5 overflow-clip rounded-full"
            >
              {costs.map(({ name, amount, color }) => (
                <span
                  key={name}
                  className={color}
                  style={{ width: `${(amount / total) * 100}%` }}
                />
              ))}
            </div>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1">
              {costs.map(({ name, amount, color }) => (
                <li key={name} className="flex items-center gap-2">
                  <span className={cx("size-2 shrink-0 rounded-full", color)} />
                  <Text $ink={70} className="flex-1">
                    {name}
                  </Text>
                  <span className="tabular-nums">
                    ${(amount * travelers).toLocaleString("en-US")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Part>
        <Part name="packing" {...partProps} className="max-md:hidden">
          <div className="grid gap-3 p-5">
            <div className="flex items-center justify-between">
              <Text $ink={70}>Packing list</Text>
              <Text $ink={70} className="tabular-nums">
                {packed.length} of {packing.length}
              </Text>
            </div>
            {/* The negative margins take back the padding of the rows, so the
                icons and the checks line up with the text above them. */}
            <CheckboxGroup aria-label="Packing list" className="-ms-3 -me-2.5">
              <CheckboxList $gap={0}>
                <ak.CheckboxProvider
                  value={packed}
                  setValue={(value) => setState({ ...state, packed: value })}
                >
                  {packing.map(({ name, icon: Icon }) => (
                    <CheckboxCard key={name} value={name} $kind="row" $strike>
                      <CheckboxCardSlot aria-hidden>
                        <Icon aria-hidden stroke={1.6} />
                      </CheckboxCardSlot>
                      <CheckboxCardLabel $truncate={false}>
                        {name}
                      </CheckboxCardLabel>
                      <CheckboxCardCheck />
                    </CheckboxCard>
                  ))}
                </ak.CheckboxProvider>
              </CheckboxList>
            </CheckboxGroup>
          </div>
        </Part>
      </div>
    </div>
  );
}

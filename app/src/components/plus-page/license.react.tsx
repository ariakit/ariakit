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
import type { BadgeProps } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonContent,
  ButtonDescription,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { cx } from "clava";
import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Fragment } from "react";
import {
  getPercentText,
  hasPromoDetail,
  Price,
  PromoDetail,
  TagIcon,
} from "#app/components/offer-parts.react.tsx";
import type { License } from "#app/lib/license.ts";
import { licenses, TEAM_SIZE } from "#app/lib/license.ts";
import type { Membership } from "#app/lib/membership.ts";
import { countSeats, getBuyable, getOwned } from "#app/lib/membership.ts";
import { formatPrice } from "#app/lib/money.ts";
import type { OfferPromotion } from "#app/lib/offer.ts";
import type { Offers } from "./flow.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { licenseText, PageLink, SwapIcon } from "./parts.react.tsx";
import {
  Box,
  boxProps,
  edgeProps,
  fillProps,
  HEADER,
  pillProps,
  SMALL,
  span,
} from "./shell.react.tsx";
import { mix, MOVE, moveEase } from "./stick.react.tsx";

/** A value for two licenses, for only one, and for the header. */
function sizes(two: string, one: string, header: string, headerOne = header) {
  return mix(mix(two, one, "var(--one)"), mix(header, headerOne, "var(--one)"));
}

// How much of a card is in one line: 1 in the header, and with one license.
const row = "(var(--p) + var(--one) - var(--p) * var(--one))";
const inRow = (from: string, to: string, progress = "var(--row)") =>
  `calc((${from}) * (1 - ${progress}) + (${to}) * ${progress})`;

/**
 * The way to the side of a part that has another one below it. It ends early,
 * so the two never meet.
 */
const sideways = "min(1, var(--row) * 1.9)";

/**
 * The opacity of a part that another one passes on the way. On a phone, where
 * the parts are close, it hides in the middle of the move.
 */
const dip = "1 - var(--dip) * var(--row) * (1 - var(--row))";

/**
 * The seats of a license, as the dots of the page that are on. Each dot is on a
 * module, so the seats look like a part of the page.
 */
export function Seats({
  taken,
  className,
}: {
  taken: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 40"
      aria-hidden
      className={cx("h-[2.5rem] w-[6.25rem] shrink-0", className)}
    >
      {Array.from({ length: TEAM_SIZE }, (_, index) => {
        const on = index < taken;
        return (
          <circle
            key={index}
            cx={10 + (index % 5) * 20}
            cy={index < 5 ? 10 : 30}
            r={on ? 6 : 2.5}
            fill="currentColor"
            opacity={on ? 1 : 0.35}
            className="transition-[r,opacity] duration-300"
          />
        );
      })}
    </svg>
  );
}

/** The price, which changes its scale and not its size on the way. */
function LicensePrice({ license }: { license: License }) {
  const { offers } = useFlow();
  const offer = offers[license];
  const content = () => {
    if (!offer) return <Text $ink={0}>—</Text>;
    const { amount, total, credit, currency } = offer;
    return (
      <>
        <Price
          amount={total}
          currency={currency}
          className="font-semibold tracking-tight"
        />
        {total !== amount && (
          <Text
            $ink={50}
            className="absolute inset-s-full ms-2 text-sm font-normal tracking-normal sm:inset-s-auto sm:inset-e-0 sm:bottom-full sm:mb-1.5"
            style={{ opacity: "calc(1 - var(--row) * 4)" }}
          >
            {credit > 0 && (
              <span className="me-2 max-sm:hidden">
                −{formatPrice(credit, currency)} from Personal
              </span>
            )}
            <s>
              <span className="sr-only">Regular price </span>
              {formatPrice(amount, currency)}
            </s>
          </Text>
        )}
        {total > 0 && (
          // Stripe adds the tax of the buyer's country in its form.
          <Text
            $ink={70}
            className="absolute top-full text-sm font-normal tracking-normal max-sm:inset-s-0 sm:inset-e-0"
            style={{ opacity: "calc(1 - var(--row) * 4)" }}
          >
            {" "}
            plus tax
          </Text>
        )}
      </>
    );
  };
  // On a phone, the price starts below the name, and on a wide screen it is at
  // the end from the start.
  const x = `max(var(--price-at-end), ${sideways})`;
  const y = "(var(--row) * var(--row) * var(--row))";
  return (
    <span
      className={cx(
        // A very small phone has no room for two prices in the header.
        "max-[23.5rem]:[--tiny:1] absolute flex w-max items-center text-[2.25rem] leading-none whitespace-nowrap [--price-at-end:1] max-sm:text-[1.75rem] max-sm:[--price-at-end:0]",
        "[--one-scale:0.6] [--small-scale:0.39] max-sm:[--one-scale:0.75] max-sm:[--small-scale:0.47]",
      )}
      style={{
        left: inRow("var(--pad)", "100% - var(--price-end)", x),
        // The line below it is for the tax.
        top: inRow("100% - var(--pad) - 1.25rem", "50%", y),
        translate: `calc(-100% * ${x}) ${inRow("-100%", "-50%", y)}`,
        scale: sizes(
          "var(--two-scale, 1)",
          "var(--one-scale)",
          "var(--small-scale)",
        ),
        opacity: "calc(1 - var(--tiny, 0) * var(--p) * (1 - var(--one)) * 1.5)",
        transformOrigin: "100% 50%",
      }}
    >
      {content()}
    </span>
  );
}

interface LicenseNameProps {
  license: License;
  /** The seats that are on. */
  taken: number;
  detail: string;
  /** What a press does, for screen readers. */
  action?: string;
}

/**
 * The seats and the name, which go from two corners of a card into one line.
 */
function LicenseName({ license, taken, detail, action }: LicenseNameProps) {
  return (
    <>
      <Text
        $text="brand"
        // The header of a phone has room for the seats of only one license.
        className="absolute origin-left max-sm:[--seats:var(--one)] [--seats:1]"
        style={{
          left: sizes("var(--pad)", "1.25rem", "0.75rem"),
          top: inRow("var(--pad)", "50%"),
          translate: `0 ${inRow("0%", "-50%")}`,
          scale: inRow("1", mix("0.5", "0.36"), sideways),
          opacity: `min(1 - var(--p) * 4 * (1 - var(--seats)), ${dip})`,
        }}
      >
        <Seats taken={taken} />
      </Text>
      <ButtonContent
        className="absolute w-max max-sm:[--name-bottom:4.5rem] max-sm:[--name-row:calc(0.75rem+4.625rem*var(--one))] max-sm:[--name-small:0.75rem] [--name-row:5.375rem] [--name-bottom:var(--pad)] [--name-small:3.625rem]"
        style={{
          // It leaves its place to the side first, so it never meets the seats.
          left: inRow(
            "var(--pad)",
            mix(
              "var(--name-row)",
              mix("var(--name-small)", "3.625rem", "var(--one)"),
            ),
            sideways,
          ),
          top: inRow("100% - var(--name-bottom)", "50%"),
          translate: `0 ${inRow("-100%", "-50%")}`,
        }}
      >
        <ButtonLabel
          $weight="semibold"
          className="leading-snug"
          style={{ fontSize: sizes("1.25rem", "1.125rem", "0.875rem") }}
        >
          {licenseText[license].name}
          {action && <span className="sr-only">{action}</span>}
        </ButtonLabel>
        <ButtonDescription
          className="mb-[calc(-1lh*var(--p))] whitespace-nowrap"
          style={{ opacity: `min(1 - var(--p) * 4, ${dip})` }}
        >
          {detail}
        </ButtonDescription>
      </ButtonContent>
    </>
  );
}

const cardClass =
  "relative block h-full min-w-0 -outline-offset-2 basis-0 overflow-clip text-start [--dip:0] [--pad:1.25rem] max-sm:[--dip:9] max-sm:[--pad:1rem]";

// The card is a part of its box, so the box has the corners and the lines.
const buttonProps = {
  $p: "none",
  $rounded: "none",
  $forceRounded: true,
  $focusOffset: "unset",
  $hoverOffset: 0.4,
} as const;

interface LicenseLinkProps {
  license: License;
  /** The place in the list. */
  index: number;
  /** The buyer chose another one, so this one closes. */
  gone: boolean;
}

/** A link to a license, or from the license back to the choice. */
function LicenseLink({ license, index, gone }: LicenseLinkProps) {
  const { offers, license: chosen, getLicenseHref, openLicense } = useFlow();
  const checked = chosen === license;
  const { people } = licenseText[license];
  const unavailable = !offers[license];
  const next = checked ? null : license;
  return (
    <Button
      data-license={license}
      render={<PageLink href={getLicenseHref(next)} />}
      disabled={unavailable}
      inert={gone}
      title={checked ? "Change the license" : undefined}
      {...buttonProps}
      className={cardClass}
      style={
        {
          "--i": index,
          "--row": row,
          "--price-end": sizes("var(--pad)", "3rem", "0.75rem", "2.25rem"),
          flexGrow: gone ? 0 : 1,
          opacity: gone ? 0 : 1,
          // A card that opens shows its text when it has room for it.
          transition: `flex-grow ${MOVE}ms ${moveEase}, opacity 200ms ${gone ? 0 : MOVE * 0.7}ms`,
        } as CSSProperties
      }
      onClick={(event) => {
        // The browser opens a new tab or a new window by itself.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        // The next render gives this link another address, and the client
        // router would read that one.
        event.preventDefault();
        openLicense(next);
      }}
    >
      <LicenseName
        license={license}
        taken={license === "team" ? TEAM_SIZE : 1}
        detail={people}
        action={checked ? ", change the license" : undefined}
      />
      <LicensePrice license={license} />
      <span
        aria-hidden
        className="absolute top-1/2 -translate-y-1/2"
        style={{
          right: sizes("1.25rem", "1.25rem", "0.75rem"),
          opacity: "var(--one)",
        }}
      >
        <SwapIcon />
      </span>
    </Button>
  );
}

function getMembershipDetail(membership: Membership) {
  const { license, name, owner, pending } = membership;
  if (pending) return "Waiting for your bank";
  if (license === "personal") return "Yours for life";
  if (!owner) return name ?? "You have a seat";
  return `${name}, ${countSeats(membership)} of ${TEAM_SIZE} seats`;
}

/** The new license, at the end of the first purchase. */
function BoughtLicense() {
  const { membership } = useFlow();
  if (!membership) return null;
  const { license, pending } = membership;
  const getDetail = () => {
    if (pending) return "Waiting for your bank";
    if (license === "personal") return "Yours for life";
    return `${countSeats(membership)} of ${TEAM_SIZE} seats taken`;
  };
  return (
    <div className={cardClass} style={{ "--row": row } as CSSProperties}>
      <LicenseName
        license={license}
        taken={pending ? 0 : countSeats(membership)}
        detail={getDetail()}
      />
    </div>
  );
}

interface LicenseOptionProps {
  license: License;
  href: string;
  name: string;
  detail: string;
  taken: number;
  /** The slot at the end, such as a price. */
  end: ReactNode;
  current?: boolean;
}

/** A license in the menu, as a link, so that it opens in a new tab too. */
function LicenseOption({
  license,
  href,
  name,
  detail,
  taken,
  end,
  current,
}: LicenseOptionProps) {
  return (
    <ak.MenuItem
      data-license={license}
      render={<PageLink href={href} aria-current={current || undefined} />}
      {...option.jsx({ $p: 2.5, className: "w-full" })}
    >
      <ButtonSlot $kind="text" $rowSpan={2} render={<Text $text="brand" />}>
        <Seats taken={taken} className="h-5! w-12.5!" />
      </ButtonSlot>
      <ButtonContent>
        <ButtonLabel>{name}</ButtonLabel>
        <ButtonDescription>{detail}</ButtonDescription>
      </ButtonContent>
      {end}
    </ak.MenuItem>
  );
}

/** The licenses of the person, and the ones that the person can still buy. */
function LicenseMenu() {
  const {
    memberships,
    membership,
    buying,
    offers,
    getMembershipHref,
    getLicenseHref,
  } = useFlow();
  const hasTeam = getOwned(memberships)?.license === "team";
  return (
    <ak.Menu
      portal
      unmountOnHide
      gutter={9}
      {...popover.jsx({
        $p: 1.5,
        className: "w-88 max-w-[calc(100dvw-1rem)] text-base",
      })}
    >
      {memberships.map((item) => {
        const current = !buying && item === membership;
        return (
          <LicenseOption
            key={item.id}
            license={item.license}
            href={getMembershipHref(item.id)}
            name={licenseText[item.license].name}
            detail={getMembershipDetail(item)}
            taken={item.pending ? 0 : countSeats(item)}
            current={current}
            end={
              current && (
                <ButtonSlot aria-hidden $rowSpan={2}>
                  <Check />
                </ButtonSlot>
              )
            }
          />
        );
      })}
      {/* Dashes are for what is not there yet. */}
      <Separator $my={1.5} {...edgeProps} />
      {getBuyable(memberships).map((license) => {
        const offer = offers[license];
        if (!offer) return null;
        const { total, amount, credit, currency } = offer;
        const { name, people } = licenseText[license];
        return (
          <LicenseOption
            key={license}
            license={license}
            href={getLicenseHref(license)}
            name={license === "team" && hasTeam ? "New team" : name}
            detail={
              credit
                ? `−${formatPrice(credit, currency)} from Personal`
                : people
            }
            taken={license === "team" ? TEAM_SIZE : 1}
            current={buying === license}
            end={
              <ButtonSlot
                $kind="text"
                $rowSpan={2}
                className="flex-col items-end"
              >
                <span className="font-semibold">
                  {formatPrice(total, currency)}
                </span>
                {total !== amount && (
                  <Text $size="sm" $ink={50} render={<s />}>
                    <span className="sr-only">Regular price </span>
                    {formatPrice(amount, currency)}
                  </Text>
                )}
              </ButtonSlot>
            }
          />
        );
      })}
    </ak.Menu>
  );
}

/**
 * The license in the header, for a person who has one. It opens the other ones,
 * and the ones to buy.
 */
export function LicensePill() {
  const { membership, memberships, buying, offers } = useFlow();
  const license = buying ?? membership?.license;
  if (!license) return null;
  const offer = offers[license];
  const hasTeam = getOwned(memberships)?.license === "team";
  const upgrades =
    !buying && !hasTeam && license === "personal" && !membership?.pending;
  const name =
    buying === "team" && hasTeam ? "New team" : licenseText[license].name;
  const getTaken = () => {
    if (buying) return license === "team" ? TEAM_SIZE : 1;
    if (!membership || membership.pending) return 0;
    return countSeats(membership);
  };
  return (
    <ak.MenuProvider placement="bottom">
      <Button
        data-license={license}
        {...pillProps}
        {...fillProps}
        title="Your licenses"
        render={<ak.MenuButton />}
      >
        <ButtonSlot $kind="text" render={<Text $text="brand" />}>
          <Seats taken={getTaken()} className="h-3.5! w-9!" />
        </ButtonSlot>
        <ButtonLabel>
          {name}
          <span className="sr-only">, your licenses</span>
        </ButtonLabel>
        {buying && offer && (
          <ButtonSlot $kind="text" render={<Text $weight="semibold" />}>
            {formatPrice(offer.total, offer.currency)}
          </ButtonSlot>
        )}
        {upgrades && (
          <ButtonSlot $kind="text" render={<Text $text="brand" />}>
            Upgrade
          </ButtonSlot>
        )}
        <ButtonSlot>
          <SwapIcon />
        </ButtonSlot>
      </Button>
      <LicenseMenu />
    </ak.MenuProvider>
  );
}

/**
 * A badge on the bottom line of the licenses, and then on the header's line.
 */
function LineBadge({ className, style, ...props }: BadgeProps) {
  return (
    <Badge
      $kind="solid"
      $size="xs"
      $p={1}
      className={cx(
        "absolute top-full whitespace-nowrap tabular-nums",
        className,
      )}
      style={{
        translate: "-50% -50%",
        marginTop: mix(
          "var(--badge-top, 0px)",
          `${(HEADER - SMALL) / 2 - 0.5}px`,
        ),
        ...style,
      }}
      {...props}
    />
  );
}

/** The promotion that both licenses have, which the page shows once. */
function getSharedPromotion({ personal, team }: Offers) {
  if (!personal?.promotion) return null;
  if (personal.promotion.id !== team?.promotion?.id) return null;
  return personal.promotion;
}

interface PromoBadgeProps {
  promotion: OfferPromotion;
  /** The place on the line, in percent. */
  at?: number;
}

function PromoBadge({ promotion, at = 50 }: PromoBadgeProps) {
  const { page, getNow } = useFlow();
  return (
    <LineBadge
      style={{ left: mix(`var(--badge-at, ${at}%)`, "50%", "var(--one)") }}
      className="transition-opacity duration-300"
    >
      <BadgeSlot>
        <TagIcon />
      </BadgeSlot>
      <BadgeLabel>
        <Text $weight="semibold">{getPercentText(promotion)}</Text>
        {hasPromoDetail(promotion) && (
          <span className="ms-1.5 opacity-85">
            <PromoDetail promotion={promotion} now={page.now} getNow={getNow} />
          </span>
        )}
      </BadgeLabel>
    </LineBadge>
  );
}

/** What there is to say about the prices, on the line below them. */
function LineBadges() {
  const { offers, notice: pageNotice, license: chosen } = useFlow();
  const shared = getSharedPromotion(offers);
  if (shared) return <PromoBadge promotion={shared} />;
  const hasOffers = licenses.some((license) => offers[license]);
  const notice = hasOffers
    ? pageNotice
    : "Ariakit Plus is not on sale here yet";
  if (notice) {
    return (
      <LineBadge {...boxProps} $kind="tint" className="left-1/2">
        <BadgeLabel>{notice}</BadgeLabel>
      </LineBadge>
    );
  }
  return licenses.map((license) => {
    const promotion = offers[license]?.promotion;
    if (!promotion) return null;
    if (chosen && chosen !== license) return null;
    return (
      <PromoBadge
        key={license}
        promotion={promotion}
        at={license === "team" ? 75 : 25}
      />
    );
  });
}

export interface LicenseBoxProps {
  /** The payment is over, so the box shows the license that the buyer has. */
  bought?: boolean;
  /** Stays on the page. */
  fixed?: boolean;
}

/**
 * The choice of the license. The other license closes when the buyer chooses
 * one, and the box goes to the header with the rest of the page.
 */
export function LicenseBox({ bought, fixed }: LicenseBoxProps) {
  const { license, membership, step, active, account } = useFlow();
  // In the home, an invitation comes before a purchase.
  const isCurrent = fixed
    ? !account.invitations.length
    : (active ?? step) === "license";
  const one = !!license || !!bought;
  const getDock = () => {
    if (fixed) return null;
    if (!bought) return licenseDock;
    // Only its seats and its name are left in the header.
    const width = membership?.license === "team" ? "7rem" : "8.25rem";
    return { ...licenseDock, width };
  };
  return (
    <div
      className="contents motion-safe:[transition:--one_650ms_cubic-bezier(0.65,0,0.35,1)]"
      style={{ "--one": one ? 1 : 0 } as CSSProperties}
    >
      <Box
        step="license"
        label="Licenses"
        contentId={bought ? "bought" : "choice"}
        width={span(one ? 16 : 32)}
        height={span(one ? 4 : 10)}
        dock={getDock()}
        current={!one && isCurrent}
        linksOnly
        overlay={!bought && <LineBadges />}
      >
        {bought ? <BoughtLicense /> : <LicenseLinks />}
      </Box>
    </div>
  );
}

const licenseDock = {
  align: "center",
  shrinkTo: SMALL,
  width: mix("min(24rem, 100% - 6.5rem)", "12.5rem", "var(--one)"),
} as const;

function LicenseLinks() {
  const { license } = useFlow();
  return (
    <ButtonGroup
      aria-label="License"
      $rounded="none"
      $p="none"
      $gap={0}
      className="size-full"
    >
      {licenses.map((item, index) => (
        <Fragment key={item}>
          {index > 0 && (
            <Separator
              aria-hidden
              $line="solid"
              $my={0}
              {...edgeProps}
              className={cx(
                "h-auto w-0 flex-none self-stretch border-s border-t-0 transition-opacity duration-300",
                license && "opacity-0",
              )}
            />
          )}
          <LicenseLink
            license={item}
            index={index}
            gone={!!license && license !== item}
          />
        </Fragment>
      ))}
    </ButtonGroup>
  );
}

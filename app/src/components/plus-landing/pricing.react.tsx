/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import { Check } from "lucide-react";
import { Fragment } from "react";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { Price } from "#app/components/offer-parts.react.tsx";
import type { License } from "#app/lib/license.ts";
import { licenses, TEAM_SIZE } from "#app/lib/license.ts";
import { formatPrice } from "#app/lib/money.ts";
import { GETTING_STARTED_PATH } from "#app/lib/paths.ts";
import { Pattern } from "#app/plus/ui/components/pattern.ariakit.react.tsx";
import { contentClass, Section } from "./layout.react.tsx";
import { ArrowLink, Marked } from "./parts.react.tsx";
import type { PricesProps } from "./prices.ts";
import { getCheckoutHref, getOffer } from "./prices.ts";
import { PromoBadge } from "./promo.react.tsx";
import { useCurrentPrices } from "./use-prices.react.ts";

type PlanName = "free" | License;

interface Plan {
  name: string;
  /** The people that it is for. */
  detail: string;
  /** The plan that it has too. */
  before?: string;
  items: string[];
}

const plans: Record<PlanName, Plan> = {
  free: {
    name: "Free",
    detail: "For everyone",
    items: [
      "Ariakit Components",
      "Ariakit Styles",
      "Free examples and UI components",
      "Command line",
      "MIT license",
    ],
  },
  personal: {
    name: "Personal",
    detail: "For you",
    before: "All of Free, and",
    items: [
      "The code of every example",
      "All UI components",
      "MCP server for your agent",
      "Design rules for your agent",
    ],
  },
  team: {
    name: "Team",
    detail: `Up to ${TEAM_SIZE} people`,
    before: "All of Personal, and",
    items: [
      `Seats for ${TEAM_SIZE} people`,
      "Add and remove people at any time",
    ],
  },
};

const planNames: PlanName[] = ["free", ...licenses];

interface PlanProps extends PricesProps {
  plan: PlanName;
}

interface PlanBoxesProps extends PricesProps {
  /** The level after the one of the title above the plans. */
  headingLevel: 2 | 3;
}

function PlanButton({ prices, plan }: PlanProps) {
  if (plan === "free") {
    return (
      <ArrowLink href={GETTING_STARTED_PATH} $size="lg">
        Get started
      </ArrowLink>
    );
  }
  return (
    <ArrowLink href={getCheckoutHref(prices, plan)} $layer="brand" $size="lg">
      Get {plans[plan].name}
    </ArrowLink>
  );
}

function PlanPrice({ prices, plan }: PlanProps) {
  const isFree = plan === "free";
  const offer = isFree ? null : getOffer(prices, plan);
  // The free plan has the currency of the other ones.
  const currency = offer?.currency ?? prices.offers[0]?.currency ?? "usd";
  if (!isFree && !offer) {
    return <span className="text-5xl leading-none">—</span>;
  }
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <Price
          amount={offer?.total ?? 0}
          currency={currency}
          className="text-5xl leading-none font-medium tracking-[-0.045em]"
        />
        {offer && offer.total !== offer.amount && (
          <Text $ink={70} render={<s />} className="text-lg">
            <span className="sr-only">Regular price </span>
            {formatPrice(offer.amount, currency)}
          </Text>
        )}
      </div>
      {!isFree && (
        <Text $ink={70} className="text-sm">
          once, plus tax
        </Text>
      )}
    </div>
  );
}

/** One plan in a box, from its name down to what it has. */
function PlanBox({ prices, plan, headingLevel }: PlanProps & PlanBoxesProps) {
  const PlanHeading = headingLevel === 2 ? "h2" : "h3";
  const { name, detail, before, items } = plans[plan];
  return (
    <CrosshairBox
      role="group"
      aria-label={name}
      active={plan === "personal"}
      data-license={plan}
      className="flex flex-col gap-7 p-6 max-sm:p-5"
    >
      <div className="grid gap-0.5">
        <PlanHeading className="text-xl font-medium tracking-[-0.025em]">
          {name}
        </PlanHeading>
        <Text $ink={70}>{detail}</Text>
      </div>
      {/* The free plan has no line about the tax, and its button is as low as
          the other ones. */}
      <div className="md:min-h-[4.75rem]">
        <PlanPrice prices={prices} plan={plan} />
      </div>
      <PlanButton prices={prices} plan={plan} />
      <div className="grid content-start gap-3 text-[0.9375rem]">
        {before && <Text $ink={70}>{before}</Text>}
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
      </div>
    </CrosshairBox>
  );
}

/** The plans side by side, or below each other, with stripes between them. */
function PlanBoxes({ prices, headingLevel }: PlanBoxesProps) {
  return (
    <div data-plus-plans>
      {planNames.map((plan, index) => (
        <Fragment key={plan}>
          {index > 0 && (
            <Pattern
              $kind="stripes"
              $size={3}
              aria-hidden
              data-plus-plans-gap
            />
          )}
          <PlanBox prices={prices} plan={plan} headingLevel={headingLevel} />
        </Fragment>
      ))}
    </div>
  );
}

const terms = "One-time payment, lifetime updates";

/** The prices as a part of the page about Ariakit Plus. */
export function PriceSection(props: PricesProps) {
  const prices = useCurrentPrices(props.prices);
  return (
    <Section
      id="pricing"
      title={
        // On a phone, the box around the word would stand out at the start of a
        // line.
        <>
          Start free. <br className="sm:hidden" />
          Add <Marked>Plus</Marked> for the rest.
        </>
      }
      lead={terms}
      end={<PromoBadge prices={prices} />}
    >
      <PlanBoxes prices={prices} headingLevel={3} />
    </Section>
  );
}

/** The prices as the top of their own page. */
export function PriceHero(props: PricesProps) {
  const prices = useCurrentPrices(props.prices);
  return (
    <section className="min-w-0 px-(--app-gutter)">
      <div
        className={cx(
          "grid grid-cols-[minmax(0,1fr)] gap-14 max-sm:gap-10",
          contentClass,
        )}
      >
        <div className="grid justify-items-center gap-6 text-center">
          <PromoBadge prices={prices} />
          <Heading
            render={<h1 />}
            className="text-[clamp(2.25rem,4.4vw,4rem)] leading-[1.15]! tracking-[-0.04em]!"
          >
            Start free. <br />
            Add <Marked>Plus</Marked> for the rest.
          </Heading>
          <Text $ink={70} render={<p />} className="text-lg">
            {terms}
          </Text>
        </div>
        <PlanBoxes prices={prices} headingLevel={2} />
      </div>
    </section>
  );
}

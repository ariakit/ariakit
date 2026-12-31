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
import { Fragment } from "react";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import {
  OfferPrice,
  PlanItems,
  PriceText,
} from "#app/components/offer-parts.react.tsx";
import { licenses } from "#app/lib/license.ts";
import { GETTING_STARTED_PATH } from "#app/lib/paths.ts";
import type { PlanName } from "#app/lib/plans.ts";
import { plans } from "#app/lib/plans.ts";
import { Pattern } from "#app/plus/ui/components/pattern.ariakit.react.tsx";
import { contentClass, Section } from "./layout.react.tsx";
import { ArrowLink, Marked } from "./parts.react.tsx";
import type { PricesProps } from "./prices.ts";
import { getCheckoutHref, getOffer } from "./prices.ts";
import { PromoBadge } from "./promo.react.tsx";
import { useCurrentPrices } from "./use-prices.react.ts";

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
  if (offer) return <OfferPrice offer={offer} className="text-5xl" />;
  if (!isFree) return <span className="text-5xl leading-none">—</span>;
  // The free plan has the currency of the other ones.
  const { currency = "usd" } = prices.offers[0] ?? {};
  return <PriceText amount={0} currency={currency} className="text-5xl" />;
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
        <PlanItems items={items} />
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

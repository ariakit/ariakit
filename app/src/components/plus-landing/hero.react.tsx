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
import { getPlaceHref } from "#app/lib/plus-place.ts";
import { BuildScene } from "./build-scene.react.tsx";
import { contentClass, Section } from "./layout.react.tsx";
import { ArrowLink, Marked } from "./parts.react.tsx";
import type { PricesProps } from "./prices.ts";
import { getCheckoutHref } from "./prices.ts";
import { PromoLink } from "./promo.react.tsx";
import { useCurrentPrices } from "./use-prices.react.ts";

/** The top of the page about Ariakit Plus, where agents build an app. */
export function Hero(props: PricesProps) {
  const prices = useCurrentPrices(props.prices);
  return (
    <section className="min-w-0 px-(--app-gutter) pt-(--app-intro-space)">
      <div
        className={cx(
          "grid grid-cols-[minmax(0,1fr)] gap-16 max-sm:gap-12",
          contentClass,
        )}
      >
        <div className="grid justify-items-center gap-6 text-center">
          <PromoLink prices={prices} />
          <Heading
            render={<h1 />}
            className="text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.08]! tracking-[-0.045em]!"
          >
            Let <Marked>your agent</Marked> build it
          </Heading>
          <Text $ink={70} render={<p />} className="text-lg text-balance">
            Plus gives it every example, every component, and our design rules.
          </Text>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <ArrowLink href={getCheckoutHref(prices)} $layer="brand" $size="lg">
              Get Ariakit Plus
            </ArrowLink>
            <ArrowLink href="#pricing" $size="lg">
              See prices
            </ArrowLink>
          </div>
        </div>
        <BuildScene />
      </div>
    </section>
  );
}

/** The same scene on the page with the prices. */
export function BuildSection({ prices: { code } }: PricesProps) {
  const href = getPlaceHref({ view: "account" }, { code });
  return (
    <Section
      title="What Plus does"
      lead="Your agent gets every example, every component, and our design rules."
      end={<ArrowLink href={href}>More about Plus</ArrowLink>}
    >
      {/* The scene would shrink as an item of this grid. */}
      <BuildScene compact />
    </Section>
  );
}

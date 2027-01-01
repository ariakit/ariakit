/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import type { ReactNode } from "react";
import {
  getPercentText,
  OfferPrice,
  PlanItems,
  PromotionBadge,
} from "#app/components/offer-parts.react.tsx";
import { isLicense, licenses } from "#app/lib/license.ts";
import { plans } from "#app/lib/plans.ts";
import { isPromotionShared, useFlow } from "./flow.react.tsx";
import {
  opensElsewhere,
  PageButton,
  StepBody,
  useIsReady,
} from "./parts.react.tsx";

/** Shows one license at a time, so that only the difference changes. */
function LicenseSwitch() {
  const { offers, shownLicense, setShownLicense } = useFlow();
  const isReady = useIsReady();
  const shared = isPromotionShared(offers);
  return (
    <RadioGroup
      aria-label="License"
      $kind="segmented"
      inert={!isReady}
      value={shownLicense}
      setValue={(value) => {
        if (!isLicense(value)) return;
        setShownLicense(value);
      }}
      className="justify-self-start"
    >
      {licenses.map((license) => {
        const promotion = offers[license]?.promotion;
        return (
          <RadioCard key={license} value={license} $kind="segmented">
            <RadioCardLabel>
              {plans[license].name}{" "}
              {/* The badge near the price is only about the license that shows,
                  so a person would not hear about the other one. */}
              {promotion && !shared && (
                <Text $text="success" $textPush={0} className="ms-0.5">
                  {getPercentText(promotion)}
                </Text>
              )}
            </RadioCardLabel>
          </RadioCard>
        );
      })}
      <Glider />
    </RadioGroup>
  );
}

/** What there is to say about the prices, besides a promotion. */
export function PriceNotice() {
  const { notice } = useFlow();
  if (!notice) return null;
  return (
    // A long code from the address can take more than one line.
    <Badge
      $size="md"
      $rounded="0.875rem"
      $forceRounded
      className="w-fit max-w-full wrap-anywhere"
    >
      <BadgeLabel>{notice}</BadgeLabel>
    </Badge>
  );
}

/** What a buyer gets with each license. */
export const licenseTerms = "One-time payment, lifetime updates";

export interface LicenseStepProps {
  /** Comes above the price. */
  children?: ReactNode;
}

/** The choice of a license. */
export function LicenseStep({ children }: LicenseStepProps) {
  const { page, offers, shownLicense, getNow, getLicenseHref, openLicense } =
    useFlow();
  const { name, detail } = plans[shownLicense];
  const offer = offers[shownLicense];
  const hasTeamItems = shownLicense === "team";
  return (
    <StepBody className="max-w-[38rem] gap-8">
      <LicenseSwitch />
      <div className="grid gap-8 @min-[32rem]/step:grid-cols-2">
        <div className="grid content-between justify-items-start gap-7">
          <div className="grid justify-items-start gap-4">
            {children}
            {offer?.promotion && (
              <PromotionBadge
                promotion={offer.promotion}
                now={page.now}
                getNow={getNow}
              />
            )}
            {offer ? (
              <OfferPrice offer={offer} className="text-7xl" />
            ) : (
              <span className="text-7xl leading-none">—</span>
            )}
            <Text $ink={70}>{detail}</Text>
          </div>
          <PageButton
            href={getLicenseHref(shownLicense)}
            arrow
            $layer="brand"
            $size="lg"
            disabled={!offer}
            onClick={(event) => {
              if (opensElsewhere(event)) return;
              event.preventDefault();
              openLicense(shownLicense);
            }}
          >
            Get {name}
          </PageButton>
        </div>
        <div className="grid content-start gap-2">
          <PlanItems items={plans.personal.items} />
          <div
            aria-hidden={!hasTeamItems}
            className={cx(
              "transition-opacity duration-300",
              !hasTeamItems && "opacity-25",
            )}
          >
            <PlanItems items={plans.team.items} />
          </div>
        </div>
      </div>
    </StepBody>
  );
}

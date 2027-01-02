/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconCheck, IconClock } from "@tabler/icons-react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  getPercentText,
  RegularPrice,
} from "#app/components/offer-parts.react.tsx";
import { contentClass } from "#app/components/plus-landing/layout.react.tsx";
import { formatPrice } from "#app/lib/money.ts";
import { plans } from "#app/lib/plans.ts";
import { Pattern } from "#app/plus/ui/components/pattern.ariakit.react.tsx";
import { LicenseCard, surfaceProps } from "./card.react.tsx";
import { Confetti } from "./confetti.react.tsx";
import { Agents } from "./connect.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { LicenseStep, licenseTerms, PriceNotice } from "./license.react.tsx";
import {
  Box,
  opensElsewhere,
  PageButton,
  StepBody,
  StepHeading,
  Title,
  useDateFormat,
} from "./parts.react.tsx";
import { PaymentStep } from "./payment.react.tsx";
import { SignInStep } from "./sign-in.react.tsx";
import { Stage, useStepFocus } from "./stage.react.tsx";

/** The time until the result is there, and the card gets its color. */
const PAID_DELAY = 420;

function useResultText() {
  const { result, user, membership, memberships, paidOffer } = useFlow();
  const email = user?.email ?? "";
  if (result === "processing") {
    return {
      title: "Payment on its way",
      detail: `Your license starts when your bank confirms it. We'll email ${email}.`,
    };
  }
  if (result === "joined") {
    return {
      title: "Welcome to Plus",
      detail: `You have a seat in ${membership?.name}.`,
    };
  }
  // Stripe sends no receipt when there was nothing to pay.
  const detail =
    paidOffer?.total === 0
      ? "You have it for life, with all updates."
      : `Your receipt is on its way to ${email}.`;
  if (memberships.length > 1 && membership?.license === "team") {
    return { title: "Your new team is ready", detail };
  }
  return { title: "Welcome to Plus", detail };
}

/** The result, and what a person can do now, where the payment was. */
function EndStep() {
  const { result, membership, account, getMembershipHref, openInvite } =
    useFlow();
  const { title, detail } = useResultText();
  const ready = result !== "processing";
  const canInvite = ready && !!membership?.owner;
  const canConnect = ready && !account.logins.length;
  return (
    <StepBody className="max-w-[36rem] gap-8">
      <Title takesFocus lead={detail}>
        {title}
      </Title>
      {canConnect && (
        <div className="grid grid-cols-1 gap-4">
          <StepHeading>Connect your agent</StepHeading>
          <Agents />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {canInvite && (
          <PageButton
            href={getMembershipHref()}
            $layer="brand"
            onClick={(event) => {
              if (opensElsewhere(event)) return;
              event.preventDefault();
              openInvite();
            }}
          >
            Invite your team
          </PageButton>
        )}
        <PageButton href={getMembershipHref()} arrow>
          Go to your account
        </PageButton>
      </div>
    </StepBody>
  );
}

interface OpenStep {
  /** Changes with the content of the box. */
  id: string;
  /** The name of the box. */
  label: string;
  node: ReactNode;
}

function useOpenStep(): OpenStep {
  const { step, result, signInStep } = useFlow();
  if (result) {
    const label = result === "joined" ? "Invitation" : "Payment";
    return { id: "end", label, node: <EndStep /> };
  }
  if (step === "payment") {
    return { id: "payment", label: "Payment", node: <PaymentStep /> };
  }
  if (step === "account") {
    const node = <SignInStep step={signInStep} isTitle />;
    return { id: signInStep, label: "Account", node };
  }
  const node = (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-8 py-6 shadow-[0_1px_0_var(--ak-edge)] max-sm:px-5">
        <h1 className="text-3xl font-medium tracking-[-0.035em]">
          Get Ariakit Plus
        </h1>
        <Text $ink={70}>{licenseTerms}</Text>
      </div>
      <LicenseStep />
    </>
  );
  return { id: "license", label: "License", node };
}

/** The price, or what became of the payment, below the license. */
function OrderLine() {
  const {
    offers,
    license,
    shownLicense,
    step,
    short,
    result,
    paidOffer,
    membership,
    getLicenseHref,
    openLicense,
    getMembershipHref,
  } = useFlow();
  const offer = offers[shownLicense];
  const price = offer && formatPrice(offer.total, offer.currency);
  const name = (
    <span className="sr-only">
      {plans[shownLicense].name}
      {": "}
    </span>
  );
  const check = (
    <SlotFrameSlot aria-hidden>
      <IconCheck className="text-brand" />
    </SlotFrameSlot>
  );
  const line = (text: ReactNode, detail: ReactNode, end?: ReactNode) => (
    <SlotFrame
      {...surfaceProps}
      $p={3}
      $rounded="0.75rem"
      // The shell around it has square corners.
      $forceRounded
      className="w-full"
    >
      <SlotFrameText $grow $truncate className="font-medium tabular-nums">
        {text}{" "}
        {detail && (
          <Text $ink={70} className="font-normal">
            {detail}
          </Text>
        )}
      </SlotFrameText>
      {end}
    </SlotFrame>
  );
  if (result === "processing") {
    const clock = (
      <SlotFrameSlot aria-hidden>
        <IconClock />
      </SlotFrameSlot>
    );
    return line(<>{name}Waiting</>, "for your bank", clock);
  }
  if (result === "joined") {
    return line(<>{name}Joined</>, membership?.name, check);
  }
  if (result) {
    const amount =
      paidOffer && formatPrice(paidOffer.total, paidOffer.currency);
    const tax = paidOffer?.total ? " plus tax" : "";
    return line(<>{name}Paid</>, amount && `${amount}${tax}`, check);
  }

  const change = (
    <SlotFrameSlot $kind="box" $size="2xl">
      <PageButton
        href={short ? getMembershipHref() : getLicenseHref(null)}
        $size="sm"
        onClick={(event) => {
          // The way back to the account needs the server.
          if (short) return;
          if (opensElsewhere(event)) return;
          event.preventDefault();
          openLicense(null);
        }}
      >
        {short ? (
          "Cancel"
        ) : license ? (
          <>
            Change<span className="sr-only"> the license</span>
          </>
        ) : (
          <>
            Choose<span className="sr-only"> a license</span>
          </>
        )}
      </PageButton>
    </SlotFrameSlot>
  );
  // A person can sign in before the choice.
  if (!license && step === "account") return line("No license yet", "", change);
  const end = step === "license" ? null : change;
  if (!offer) return line(<>{name}—</>, "", end);
  const detail = (
    <>
      <RegularPrice offer={offer} /> {offer.total > 0 && "plus tax"}{" "}
      {offer.promotion && (
        <Text $text="success" className="max-sm:hidden">
          {getPercentText(offer.promotion)}
        </Text>
      )}
    </>
  );
  const text = (
    <>
      {name}
      {price}
    </>
  );
  return line(text, detail, end);
}

/** Confetti from the middle of the license. */
function Celebration() {
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    // The card has its color by then, and the page is at its place.
    const timer = setTimeout(() => {
      const card = document.querySelector("[data-license-card]");
      const rect = card?.getBoundingClientRect();
      if (!rect) return;
      setFrom({
        x: (rect.left + rect.width / 2) / window.innerWidth,
        y: (rect.top + rect.height / 2) / window.innerHeight,
      });
    }, PAID_DELAY + 130);
    return () => clearTimeout(timer);
  }, []);
  return from && <Confetti from={from} />;
}

/** Whether the card has its color, a moment after the result is there. */
function useIsColored(paid: boolean) {
  const [colored, setColored] = useState(false);
  // Another purchase starts again.
  if (!paid && colored) {
    setColored(false);
  }
  useEffect(() => {
    if (!paid) return;
    const timer = setTimeout(() => setColored(true), PAID_DELAY);
    return () => clearTimeout(timer);
  }, [paid]);
  return colored;
}

/**
 * The steps of a purchase on one page. The license stays at its place from the
 * first step to the end, and only the step beside it changes.
 */
export function Checkout() {
  const { page, user, license, shownLicense, step, result, membership } =
    useFlow();
  const { id, label, node } = useOpenStep();
  // The license shows the result too, and it is at the top of the page.
  const stepRef = useStepFocus(id, { toTop: id === "end" });
  const paid = !!result && result !== "processing";
  const colored = useIsColored(paid);
  const day = useDateFormat({
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const isUnknown = !license && step === "account";
  return (
    <div
      className={cx(
        "grid grid-cols-1 gap-px lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
        contentClass,
      )}
    >
      {paid && <Celebration />}
      <Box role="group" aria-label="Your license">
        <Pattern
          aria-hidden
          $kind="stripes"
          $size={3}
          // Behind everything in its box, also what has no position.
          className="absolute inset-0 -z-1"
        />
        <div className="grid place-items-center p-8 max-sm:p-5 lg:min-h-(--plus-step-height)">
          <div className="relative grid w-full max-w-[26rem] gap-5">
            <LicenseCard
              license={isUnknown ? null : shownLicense}
              email={user?.email}
              // The license of a guest has no day of its own.
              date={paid ? day.format(membership?.since ?? page.now) : null}
              paid={colored}
            />
            <OrderLine />
            {!result && (
              // It is here from the first step, so that no step moves. On a wide
              // screen, it must not move the license, which is in the middle.
              <div className="flex justify-center empty:hidden lg:absolute lg:inset-x-0 lg:top-full lg:mt-5">
                <PriceNotice />
              </div>
            )}
          </div>
        </div>
      </Box>
      <Box
        ref={stepRef}
        data-part="step"
        role="region"
        aria-label={label}
        active={!result}
        className="scroll-mt-20 lg:min-h-(--plus-step-height)"
      >
        <Stage id={id}>{node}</Stage>
      </Box>
    </div>
  );
}

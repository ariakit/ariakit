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
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import { ArrowRight, Check, Clock, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { McpIcon } from "#app/icons/mcp.react.tsx";
import { PatternCell } from "#app/plus/ui/components/pattern.ariakit.react.tsx";
import { Confetti } from "./confetti.react.tsx";
import { ConnectSection } from "./connect.react.tsx";
import { DevicePath } from "./device.react.tsx";
import { goToBox, isHomeProblem, useFlow } from "./flow.react.tsx";
import { Home } from "./home.react.tsx";
import { LicenseBox, LicensePill } from "./license.react.tsx";
import {
  AccountIcon,
  PageLink,
  PaymentIcon,
  PersonAvatar,
  SwapIcon,
} from "./parts.react.tsx";
import { StripeForm } from "./payment.react.tsx";
import { SignInBox } from "./settings.react.tsx";
import type { BoxDock } from "./shell.react.tsx";
import {
  Box,
  boxProps,
  HEADER,
  Knot,
  PageShell,
  SMALL,
  span,
  Thread,
} from "./shell.react.tsx";
import { SignInPanel, useSignInEstimate } from "./sign-in.react.tsx";
import { MOVE } from "./stick.react.tsx";
import { TeamSection } from "./team.react.tsx";

const LEAD = 160;

// It reaches its column before the header, so it never crosses the license.
const accountDock: BoxDock = {
  align: "end",
  distance: LEAD,
  lead: (HEADER + SMALL) / 2 + LEAD,
  // On a small screen, the header has room only for the avatar. On a wide one,
  // a long address must not reach the license.
  width: `max(${SMALL}px, min(var(--box-w), 50% - 8rem) * var(--wide))`,
};

interface AccountChipProps {
  /** Without the address on a small screen. */
  small?: boolean;
}

/**
 * The account in the header. A buyer can change it until the payment, and
 * everybody else goes to its settings.
 */
function AccountChip({ small }: AccountChipProps) {
  const { user, mode, short, result, getSignInHref, getMembershipHref } =
    useFlow();
  if (!user) return null;
  const changes = mode === "path" && !short && !result;
  const inHome = mode === "home";
  const action = changes ? "Use another account" : "Your account";
  const href = changes ? getSignInHref("email", true) : getMembershipHref();
  return (
    <Button
      // A line of 25px with 6px around it is as tall as a box in the header, so
      // everything in the button is in its middle.
      $size="sm"
      $leading="1.5625rem"
      $p={1.75}
      $rounded="none"
      $forceRounded
      $focusOffset="unset"
      $hoverOffset={0.4}
      aria-label={`${user.email}, ${action.toLowerCase()}`}
      title={action}
      className="w-full justify-start -outline-offset-2"
      // The settings are on the page of the account.
      render={inHome ? undefined : <PageLink href={href} />}
      onClick={() => {
        if (inHome) goToBox("settings");
      }}
    >
      <ButtonSlot $kind="box">
        <PersonAvatar email={user.email} />
      </ButtonSlot>
      <ButtonLabel
        $grow
        className={cx(small && "max-lg:hidden")}
        style={{ opacity: "calc(1.5 - (1 - var(--wide, 1)) * var(--p) * 2)" }}
      >
        {user.email}
      </ButtonLabel>
      {!inHome && (
        <ButtonSlot
          className={cx(small && "max-lg:hidden")}
          // On a small screen, it is gone before the end of the box reaches it.
          style={{ opacity: "calc(1 - (1 - var(--wide, 1)) * var(--p) * 12)" }}
        >
          {changes ? <SwapIcon /> : <ArrowRight />}
        </ButtonSlot>
      )}
    </Button>
  );
}

/** The sign-in, which gets as small as the account when it is done. */
function AccountBox() {
  const { user, step, active } = useFlow();
  const estimate = useSignInEstimate();
  const current = (active ?? step) === "account";
  const later = step === "license" && !current;
  return (
    <div className="contents [--wide:0] lg:[--wide:1]">
      <Box
        step="account"
        label="Account"
        contentId={user ? "chip" : "sign-in"}
        width={user ? "hug" : span(22)}
        height={user ? SMALL : undefined}
        estimate={estimate}
        padded={!user}
        current={current}
        later={later}
        dock={user ? accountDock : null}
        knot={
          !user && (
            <Knot label="Account" current={current} later={later}>
              <AccountIcon />
            </Knot>
          )
        }
      >
        {user ? <AccountChip /> : <SignInPanel />}
      </Box>
    </div>
  );
}

function useResultText() {
  const { result, user, membership, memberships, buying, license, offers } =
    useFlow();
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
  const offer = offers[buying ?? license ?? "personal"];
  // Stripe sends no receipt when there was nothing to pay.
  const detail =
    offer?.total === 0
      ? "You have it for life, with all updates."
      : `Your receipt is on its way to ${email}.`;
  if (memberships.length > 1 && membership?.license === "team") {
    return { title: "Your new team is ready", detail };
  }
  return { title: "Welcome to Plus", detail };
}

/** A box after the payment that a person goes to. */
type Goal = "team" | "connect";

interface ResultTextProps {
  onGo: (goal: Goal) => void;
}

/** The end of the payment, in the box where it was. */
function ResultText({ onGo }: ResultTextProps) {
  const { result, membership, account } = useFlow();
  const { title, detail } = useResultText();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The control that had the focus is gone.
    const timer = setTimeout(() => {
      ref.current?.focus({ preventScroll: true });
    }, MOVE);
    return () => clearTimeout(timer);
  }, []);
  const ready = result !== "processing";
  const canInvite = ready && !!membership?.owner;
  const canConnect = ready && !account.logins.length;
  return (
    <div className="grid grid-cols-1 justify-items-center gap-6 pt-2 text-center">
      <div className="grid gap-2">
        <Heading
          ref={ref}
          tabIndex={-1}
          className="text-3xl tracking-tight outline-none"
        >
          {title}
        </Heading>
        <Text $ink={70} render={<p />} className="text-pretty wrap-anywhere">
          {detail}
        </Text>
      </div>
      {(canInvite || canConnect) && (
        <div className="grid gap-2 max-sm:w-full sm:flex sm:justify-center">
          {canInvite && (
            <Button $layer="brand" onClick={() => onGo("team")}>
              <ButtonSlot>
                <UserPlus />
              </ButtonSlot>
              <ButtonLabel>Invite people</ButtonLabel>
            </Button>
          )}
          {canConnect && (
            <Button
              onClick={() => onGo("connect")}
              {...(canInvite ? { $lightnessPush: true } : { $layer: "brand" })}
            >
              <ButtonSlot>
                <McpIcon />
              </ButtonSlot>
              <ButtonLabel>Connect your agent</ButtonLabel>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

const resultIcons = {
  paid: <Check />,
  joined: <Check />,
  processing: <Clock />,
};

const resultLabels = {
  paid: "Paid",
  joined: "Joined",
  processing: "On its way",
};

interface PaymentBoxProps {
  ended: boolean;
  onGo: (goal: Goal) => void;
}

/**
 * The payment, which becomes the result. A buyer who comes back from the page
 * of a bank sees the same move, because the page opens at the payment.
 */
function PaymentBox({ ended, onGo }: PaymentBoxProps) {
  const { user, license, result, active } = useFlow();
  // A buyer who comes back from a bank has no form here.
  const [returned, setReturned] = useState(!!result);
  if (returned && !result) {
    setReturned(false);
  }
  const open = !!user && (!!license || !!result);
  const waits = result === "processing";
  const current = open && !waits && (!active || active === "payment");
  const success = !!result && !waits;
  const getContent = () => {
    if (ended) return { id: "result", node: <ResultText onGo={onGo} /> };
    if (returned) return { id: "form", node: <div className="h-36" /> };
    if (open) {
      // Another license or account starts another payment, without the error of
      // this one.
      const key = `${license}:${user.id}`;
      return { id: "form", node: <StripeForm key={key} /> };
    }
    return { id: "closed", node: null };
  };
  const { id, node } = getContent();
  const label = result === "joined" ? "Invitation" : "Payment";
  return (
    <Box
      step="payment"
      label={label}
      closed={!open}
      current={current}
      success={success}
      later={!open}
      contentId={id}
      width={span(22)}
      estimate={{ heights: [28, 28] }}
      padded
      knot={
        <Knot
          current={current}
          success={success}
          later={!open || waits}
          id={result ?? "form"}
          inset={result ? undefined : "sm"}
          label={result ? resultLabels[result] : label}
        >
          {result ? resultIcons[result] : <PaymentIcon />}
        </Knot>
      }
    >
      {node}
    </Box>
  );
}

/** Ends the checkout a moment after the payment, and then shows the result. */
function useEnding() {
  const { result } = useFlow();
  const [stage, setStage] = useState<"open" | "moving" | "ended">("open");
  // Another purchase starts again.
  if (!result && stage !== "open") {
    setStage("open");
  }
  useEffect(() => {
    if (!result) return;
    // First the icon of the payment says that it worked.
    const start = setTimeout(() => {
      setStage("moving");
      goToBox("license");
    }, 550);
    const end = setTimeout(() => setStage("ended"), 550 + MOVE + 100);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [result]);
  return stage;
}

function getKnotPlace() {
  const knot = document.querySelector("[data-knot=payment]");
  const rect = knot?.getBoundingClientRect();
  if (!rect) return { x: 0.5, y: 0.5 };
  return {
    x: (rect.left + rect.width / 2) / window.innerWidth,
    y: (rect.top + rect.height / 2) / window.innerHeight,
  };
}

/** Confetti from the icon of the payment, where it was at that moment. */
function Celebration() {
  const [from] = useState(getKnotPlace);
  return <Confetti from={from} />;
}

/** What a person can do with the new license, and the way to the home. */
function NextSteps() {
  const { result, membership, account, active, openHome } = useFlow();
  if (!membership) return null;
  const ready = result !== "processing";
  const current = active === "payment" ? null : active;
  return (
    <>
      {ready && membership.owner && (
        <>
          <Thread done={!!membership.people?.length} />
          <TeamSection team={membership} current={current === "team"} />
        </>
      )}
      {ready && !account.logins.length && (
        <>
          <Thread done={false} />
          <ConnectSection current={current === "connect"} />
        </>
      )}
      <Thread done={false} />
      <Frame
        {...boxProps}
        $rounded="full"
        $forceRounded
        $p="none"
        className="flex-none overflow-clip"
      >
        <Button
          $rounded="none"
          $forceRounded
          $focusOffset="unset"
          className="-outline-offset-2"
          onClick={openHome}
        >
          <ButtonLabel>Go to your account</ButtonLabel>
          <ButtonSlot>
            <ArrowRight />
          </ButtonSlot>
        </Button>
      </Frame>
    </>
  );
}

/** The steps of one task, from the first open one to its end. */
function Path() {
  const { user, license, result, short, setActive, getMembershipHref } =
    useFlow();
  const stage = useEnding();
  const moved = stage !== "open";
  const goTo = (next: Goal) => {
    setActive(next);
    goToBox(next, () => {
      const box = document.querySelector(`[data-step="${next}"]`);
      box
        ?.querySelector<HTMLElement>("input, [role=tab][aria-selected=true]")
        ?.focus({ preventScroll: true });
    });
  };
  const ended = stage === "ended";
  // The boxes that a person can work in now. The other ones are done.
  const opens = (name?: string) => {
    if (name === "license") return !license && !result;
    if (name === "account") return !user;
    if (name === "payment") return !!user;
    return name === "team" || name === "connect";
  };
  return (
    <div
      className="contents"
      onFocus={(event) => {
        const box = event.target.closest<HTMLElement>("[data-step]");
        const name = box?.dataset.step;
        if (name && opens(name)) setActive(name);
      }}
    >
      {ended && result !== "processing" && <Celebration />}
      {!short && (
        <>
          <LicenseBox bought={moved} />
          <Thread done={!!license || moved} />
          <AccountBox />
          <Thread done={!!user} waiting={moved && result === "processing"} />
        </>
      )}
      <PaymentBox ended={moved} onGo={goTo} />
      {short && license && !result && (
        <PatternCell className="mt-5 flex-none">
          <Button
            $forceRounded
            render={<PageLink href={getMembershipHref()} />}
          >
            Cancel
          </Button>
        </PatternCell>
      )}
      {ended && <NextSteps />}
      {/* Leaves enough page to scroll any step to the header, also a payment
          that did not start, which is the shortest one. */}
      <div
        aria-hidden
        className="flex-none transition-[height] duration-650"
        style={{
          height: short || moved ? "0px" : "max(50dvh, 100dvh - 22rem)",
        }}
      />
    </div>
  );
}

/**
 * More room below the name, for the icon on the line of the first box, and so
 * that the name is not as close to the cards of the home as they are to each
 * other.
 */
function Room() {
  return <div aria-hidden className="flex-none" style={{ height: span(1) }} />;
}

/** What a buyer gets with each license. */
function PromiseText() {
  return (
    <PatternCell>
      <Text
        $ink={80}
        render={<p />}
        className="flex items-center"
        style={{ height: span(2) }}
      >
        One-time payment, lifetime updates
      </Text>
    </PatternCell>
  );
}

function Failed() {
  const { refresh } = useFlow();
  return (
    <PatternCell $space={2} className="flex-none">
      <div role="alert" className="grid justify-items-center gap-4 text-center">
        <p>Something went wrong here. Try again in a minute.</p>
        <Button $lightnessPush onClick={refresh}>
          Try again
        </Button>
      </div>
    </PatternCell>
  );
}

/**
 * One shell for all pages. The path leads through a task that a person does
 * now. The home is for everybody who comes back. What is done, such as the
 * license and the account, is in the header of both.
 */
export function Page() {
  const {
    page,
    user,
    license,
    result,
    mode,
    short,
    memberships,
    step,
    problem,
    account,
  } = useFlow();
  // Only the first visit starts in the middle. After that, the page is there.
  const [late] = useState(mode === "path" && !short && step !== "license");
  if (page.failed) {
    return (
      <PageShell>
        <Failed />
      </PageShell>
    );
  }
  const settled =
    mode === "home" || mode === "device" || (mode === "path" && short);
  // The text is right above the licenses, so a message takes its place.
  const chooses =
    mode === "home"
      ? !memberships.length &&
        !account.invitations.length &&
        !isHomeProblem(problem)
      : mode === "path" && !short;
  const hasRoom = mode === "path" ? short : !chooses;
  return (
    <PageShell
      late={late}
      description={chooses && !license && !result && <PromiseText />}
      center={
        settled &&
        mode !== "device" &&
        memberships.length > 0 && <LicensePill />
      }
      end={settled && user && <AccountChip small />}
    >
      {hasRoom && <Room />}
      {/* A dialog or an error of one person must not stay for the next one. */}
      {mode === "home" && <Home key={user?.id} />}
      {mode === "path" && <Path />}
      {mode === "signIn" && <SignInBox />}
      {mode === "device" && <DevicePath />}
    </PageShell>
  );
}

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
} from "@ariakit/ui/components/button.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import type { ComponentProps, ReactNode } from "react";
import { Fragment, useState } from "react";
import type { UserInvitation } from "#app/lib/membership.ts";
import { formatPrice } from "#app/lib/money.ts";
import { ConnectSection } from "./connect.react.tsx";
import { FormError } from "./fields.react.tsx";
import { isHomeProblem, useFlow } from "./flow.react.tsx";
import { LicenseBox } from "./license.react.tsx";
import { licenseText, PageLink } from "./parts.react.tsx";
import { SettingsCard } from "./settings.react.tsx";
import { Card, span } from "./shell.react.tsx";
import { TeamSection } from "./team.react.tsx";

interface BannerProps {
  id: string;
  title: string;
  detail: string;
  /** Something that waits for the person. */
  open?: boolean;
  /** What went wrong with an action. */
  error?: string | null;
  children?: ReactNode;
}

/** Something that the person must know first. */
function Banner({ id, title, detail, open, error, children }: BannerProps) {
  return (
    <Card step={id} label={title} current={open}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="grid min-w-0 flex-1 basis-56">
          <Text $weight="semibold" className="text-lg leading-snug">
            {title}
          </Text>
          <Text $ink={70}>{detail}</Text>
        </div>
        {children && <div className="flex gap-2">{children}</div>}
        {error && (
          <div className="w-full">
            <FormError>{error}</FormError>
          </div>
        )}
      </div>
    </Card>
  );
}

function DuplicateBanner() {
  const { duplicate, dismissDuplicate, getLicenseHref, offers } = useFlow();
  if (!duplicate) return null;
  const { name } = licenseText[duplicate];
  const { team } = offers;
  return (
    <Banner
      id="duplicate"
      title={`You already have ${name}`}
      detail="You did not pay again."
      open
    >
      <Button onClick={dismissDuplicate}>Dismiss</Button>
      {duplicate === "team" && team && (
        <Button
          $lightnessPush
          render={<PageLink href={getLicenseHref("team")} />}
        >
          <ButtonLabel>
            Buy another team for {formatPrice(team.total, team.currency)}
          </ButtonLabel>
        </Button>
      )}
    </Banner>
  );
}

interface InvitationBannerProps {
  invitation: UserInvitation;
}

function InvitationBanner({ invitation }: InvitationBannerProps) {
  const { joinTeam, runAction } = useFlow();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { id, team, reference, invitedBy } = invitation;
  const answer = async (accept: boolean) => {
    if (pending) return;
    setPending(true);
    setError(null);
    const text = accept
      ? await joinTeam(id)
      : await runAction({ action: "decline", invitationId: id });
    setPending(false);
    setError(text);
  };
  const sender = invitedBy ? `${invitedBy} invited you. ` : "";
  // Two teams can have the same name. The email has the reference too.
  const name = ` the invitation ${reference}`;
  return (
    <Banner
      id={`invitation-${id}`}
      title={`Join ${team}?`}
      detail={`${sender}Invitation ${reference}`}
      open
      error={error}
    >
      <Button
        disabled={pending}
        accessibleWhenDisabled
        onClick={() => answer(false)}
      >
        Decline<span className="sr-only">{name}</span>
      </Button>
      <Button
        $layer="brand"
        disabled={pending}
        accessibleWhenDisabled
        onClick={() => answer(true)}
      >
        Accept<span className="sr-only">{name}</span>
      </Button>
    </Banner>
  );
}

/** What went wrong before this page. */
function ProblemBanner() {
  const { problem } = useFlow();
  if (problem === "unconfirmed") {
    return (
      <Banner
        id="problem"
        title="We are confirming your payment"
        detail="Your license shows here soon. Reload this page in a minute."
      />
    );
  }
  if (problem === "invitation") {
    return (
      <Banner
        id="problem"
        title="This invitation does not work anymore"
        detail="Ask for a new one."
      />
    );
  }
  if (problem !== "payment") return null;
  return (
    <Banner
      id="problem"
      title="We could not check the payment"
      detail="Try again, or write to us."
    />
  );
}

/** Why the code of a promotion does nothing, without the box that says it. */
function CodeBanner() {
  const { page, notice } = useFlow();
  if (!page.codeProblem || !notice) return null;
  return (
    <>
      <Banner id="code" title={notice} detail="You see the regular prices." />
      <Gap />
    </>
  );
}

/** A column of boxes. Each one takes the width of the column. */
function Column({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-page
      className={cx(
        "flex w-full flex-none flex-col items-center gap-px *:data-gap:last:hidden",
        className,
      )}
      {...props}
    />
  );
}

/** The room between two boxes. The page shows through it. */
function Gap() {
  return (
    <div
      data-gap
      aria-hidden
      className="flex-none"
      style={{ width: span(1), height: span(1) }}
    />
  );
}

/**
 * The page of a person who comes back. The license and the account are in the
 * header, and the rest has no steps, so there is no line between the boxes.
 */
export function Home() {
  const { membership, memberships, account, duplicate, problem, user } =
    useFlow();
  const hasProblem = isHomeProblem(problem);
  const invitations = account.invitations.map((invitation) => (
    <Fragment key={invitation.id}>
      <InvitationBanner invitation={invitation} />
      <Gap />
    </Fragment>
  ));
  if (!memberships.length) {
    return (
      <div className="flex w-full flex-none flex-col items-center gap-px">
        {(hasProblem || invitations.length > 0) && (
          <>
            <Column className="max-w-[639px]">
              {hasProblem && (
                <>
                  <ProblemBanner />
                  <Gap />
                </>
              )}
              {invitations}
            </Column>
            <Gap />
          </>
        )}
        <Column>
          <LicenseBox fixed />
        </Column>
        <Gap />
        <Column className="max-w-[639px]">
          {/* The command line works without a license. */}
          {account.logins.length > 0 && (
            <>
              <ConnectSection />
              <Gap />
            </>
          )}
          <SettingsCard />
        </Column>
      </div>
    );
  }
  const isActive = !!membership && !membership.pending;
  return (
    <div className="flex w-full flex-none flex-col items-center gap-px lg:flex-row lg:items-start lg:justify-center">
      <Column className="lg:w-[599px]">
        {hasProblem && (
          <>
            <ProblemBanner />
            <Gap />
          </>
        )}
        <CodeBanner />
        {duplicate && (
          <>
            <DuplicateBanner />
            <Gap />
          </>
        )}
        {invitations}
        {/* The person can look at another license while the payment waits. */}
        {memberships
          .filter(({ pending }) => pending)
          .map(({ id, license }) => (
            <Fragment key={id}>
              <Banner
                id={`pending-${id}`}
                title="Payment on its way"
                detail={`Your ${licenseText[license].name} license starts when your bank confirms it. We'll email ${user?.email}.`}
              />
              <Gap />
            </Fragment>
          ))}
        {isActive && membership.license === "team" && (
          <>
            <TeamSection key={membership.id} team={membership} />
            <Gap />
          </>
        )}
        {/* The command line works without a license, also while one waits. */}
        {(isActive || account.logins.length > 0) && <ConnectSection />}
      </Column>
      <Gap />
      <Column className="lg:w-[359px]">
        <SettingsCard />
      </Column>
    </div>
  );
}

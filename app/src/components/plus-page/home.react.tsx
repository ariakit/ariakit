/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkLabel,
  NavList,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { useState } from "react";
import { RegularPrice } from "#app/components/offer-parts.react.tsx";
import { contentClass } from "#app/components/plus-landing/layout.react.tsx";
import { TEAM_SIZE } from "#app/lib/license.ts";
import type { Membership, UserInvitation } from "#app/lib/membership.ts";
import { countSeats, getBuyable, getOwned } from "#app/lib/membership.ts";
import { formatPrice } from "#app/lib/money.ts";
import { LICENSE_PATH } from "#app/lib/paths.ts";
import { plans } from "#app/lib/plans.ts";
import { ConnectPart } from "./connect.react.tsx";
import { FormError } from "./fields.react.tsx";
import { isHomeProblem, useFlow } from "./flow.react.tsx";
import { LicenseStep, licenseTerms, PriceNotice } from "./license.react.tsx";
import {
  Box,
  PageButton,
  PageLink,
  StepHeading,
  Title,
  useDateFormat,
  useIsReady,
} from "./parts.react.tsx";
import { Part } from "./section.react.tsx";
import { SettingsPart } from "./settings.react.tsx";
import { LeaveButton, PeoplePart, TeamTitle } from "./team.react.tsx";

interface NoticeProps {
  /** The name of the part, for the focus. */
  name: string;
  title: string;
  detail: string;
  /** What went wrong with an action. */
  error?: string | null;
  /** The actions. */
  children?: ReactNode;
}

/** Something that the person must know first. */
function Notice({ name, title, detail, error, children }: NoticeProps) {
  const isReady = useIsReady();
  return (
    <Box
      active
      data-part={name}
      role="region"
      aria-label={title}
      inert={!isReady}
      className="gap-4 px-8 py-6 max-sm:px-5 lg:col-span-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="grid min-w-0 gap-0.5">
          <StepHeading>{title}</StepHeading>
          <Text $ink={70} className="wrap-anywhere">
            {detail}
          </Text>
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
      <FormError>{error}</FormError>
    </Box>
  );
}

function DuplicateNotice() {
  const { duplicate, dismissDuplicate, getLicenseHref, offers } = useFlow();
  if (!duplicate) return null;
  const { team } = offers;
  return (
    <Notice
      name="duplicate"
      title={`You already have ${plans[duplicate].name}`}
      detail={
        duplicate === "team" && team
          ? `You did not pay again. Another team is ${formatPrice(team.total, team.currency)} plus tax.`
          : "You did not pay again."
      }
    >
      <Button $lightnessPush onClick={dismissDuplicate}>
        Dismiss
      </Button>
      {duplicate === "team" && team && (
        <PageButton href={getLicenseHref("team")} arrow>
          Buy another team
        </PageButton>
      )}
    </Notice>
  );
}

interface InvitationNoticeProps {
  invitation: UserInvitation;
}

function InvitationNotice({ invitation }: InvitationNoticeProps) {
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
    <Notice
      name={`invitation-${id}`}
      title={`Join ${team}?`}
      detail={`${sender}Invitation ${reference}`}
      error={error}
    >
      <Button
        $lightnessPush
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
    </Notice>
  );
}

const problemTexts = {
  unconfirmed: {
    title: "We are confirming your payment",
    detail: "Your license shows here soon. Reload this page in a minute.",
  },
  invitation: {
    title: "This invitation does not work anymore",
    detail: "Ask for a new one.",
  },
  payment: {
    title: "We could not check the payment",
    detail: "Try again, or write to us.",
  },
};

/** Everything that comes before the parts of the account. */
function useNotices() {
  const {
    page,
    problem,
    offers,
    notice,
    duplicate,
    account,
    memberships,
    user,
  } = useFlow();
  const hasPrices = Object.keys(offers).length > 0;
  const notices: ReactNode[] = [];
  if (isHomeProblem(problem)) {
    notices.push(
      <Notice key="problem" name="problem" {...problemTexts[problem]} />,
    );
  }
  // The choice of a license has a place for this text.
  if (page.codeProblem && notice && hasPrices && memberships.length) {
    notices.push(
      <Notice
        key="code"
        name="code"
        title={notice}
        detail="You see the regular prices."
      />,
    );
  }
  if (duplicate) {
    notices.push(<DuplicateNotice key="duplicate" />);
  }
  for (const invitation of account.invitations) {
    notices.push(
      <InvitationNotice key={invitation.id} invitation={invitation} />,
    );
  }
  // The person can look at another license while the payment waits.
  for (const { id, license, pending } of memberships) {
    if (!pending) continue;
    notices.push(
      <Notice
        key={id}
        name={`pending-${id}`}
        title="Payment on its way"
        detail={`Your ${plans[license].name} license starts when your bank confirms it. We'll email ${user?.email}.`}
      />,
    );
  }
  return notices;
}

function useMembershipText() {
  const day = useDateFormat({
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return ({ license, name, owner, pending, since }: Membership) => {
    if (pending) return "Waiting for your bank";
    if (license === "team" && !owner) return `A seat in ${name}`;
    return since ? `Since ${day.format(since)}` : plans[license].detail;
  };
}

/** The licenses of a person who has more than one. */
function LicenseList() {
  const { memberships, membership, getMembershipHref } = useFlow();
  const getText = (item: Membership) => {
    if (item.pending) return "Waiting for your bank";
    if (item.license === "personal") return "For you";
    if (!item.owner) return "Your seat";
    return `${countSeats(item)} of ${TEAM_SIZE} seats`;
  };
  return (
    <Nav
      aria-label="Your licenses"
      list={false}
      $p="none"
      // The text of a link starts at the edge of the content.
      className="-mx-2"
    >
      <NavList>
        {memberships.map((item) => (
          <NavLink
            key={item.id}
            render={<PageLink href={getMembershipHref(item.id)} />}
            aria-current={item === membership ? "page" : undefined}
          >
            <NavLinkLabel className="flex justify-between gap-4">
              <span className="truncate">
                {item.name ?? plans[item.license].name}
              </span>
              <Text $ink={70} className="flex-none tabular-nums">
                {getText(item)}
              </Text>
            </NavLinkLabel>
          </NavLink>
        ))}
      </NavList>
    </Nav>
  );
}

/** The licenses that the person can still buy. */
function BuyLinks() {
  const { memberships, offers, getLicenseHref } = useFlow();
  const owned = getOwned(memberships);
  const buyable = getBuyable(memberships).flatMap(
    (license) => offers[license] ?? [],
  );
  const [offer] = buyable;
  if (!offer) return null;
  // A seat in the team of another person can end, and then a license of their
  // own is what is left.
  if (!owned) {
    return (
      <Text $size="sm" $ink={70} render={<p />} className="text-pretty">
        Or buy your own:{" "}
        {buyable.map(({ license, total, currency }, index) => (
          <span key={license}>
            {index > 0 && " or "}
            <Link
              render={<PageLink href={getLicenseHref(license)} />}
              className="whitespace-nowrap"
            >
              {plans[license].name} for {formatPrice(total, currency)}
            </Link>
          </span>
        ))}
        , plus tax.
      </Text>
    );
  }
  const getLabel = () => {
    if (owned.license === "team") return "Buy another team";
    return owned.pending ? "Get Team" : "Upgrade to Team";
  };
  const upgrades = owned.license === "personal" && !owned.pending;
  const { credit, currency } = offer;
  return (
    <div className="grid gap-2.5">
      <PageButton
        href={getLicenseHref("team")}
        arrow
        data-license="team"
        $layer={upgrades ? "brand" : undefined}
        className="justify-center"
      >
        {getLabel()}
      </PageButton>
      <Text $size="sm" $ink={70} render={<p />} className="tabular-nums">
        {formatPrice(offer.total, currency)} <RegularPrice offer={offer} />{" "}
        {offer.total > 0 && "plus tax"}
        {credit > 0 && `, −${formatPrice(credit, currency)} from Personal`}
      </Text>
    </div>
  );
}

/** The license that the page shows, and what the person can do about it. */
function LicensePart() {
  const { memberships, membership } = useFlow();
  const getText = useMembershipText();
  if (!membership) return null;
  const { license, owner, pending } = membership;
  const isGuest = license === "team" && !owner && !pending;
  return (
    <Part name="license" title="License">
      <div className="grid">
        <span className="text-2xl font-medium tracking-[-0.03em]">
          {plans[license].name}
        </span>
        <Text $ink={70}>{getText(membership)}</Text>
      </div>
      {memberships.length > 1 && <LicenseList />}
      {isGuest && <LeaveButton key={membership.id} team={membership} />}
      <BuyLinks />
      <Text $size="sm" render={<p />}>
        <Link href={LICENSE_PATH}>License agreement</Link>
      </Text>
    </Part>
  );
}

/** The page of a person who comes back. */
export function Home() {
  const { membership, memberships, account } = useFlow();
  const notices = useNotices();
  const isActive = !!membership && !membership.pending;
  const isOwner = isActive && !!membership.owner;
  // The command line works without a license, also while one waits.
  const connects = isActive || account.logins.length > 0;
  const chooses = !memberships.length;
  const getTitle = () => {
    if (!membership) {
      return <Title lead={licenseTerms}>Get Ariakit Plus</Title>;
    }
    const { license, name, pending } = membership;
    const lead = pending ? "" : `Ariakit Plus ${plans[license].name}`;
    if (!name) return <Title lead={lead}>Your account</Title>;
    return <TeamTitle key={membership.id} team={membership} lead={lead} />;
  };
  const hasMain = chooses || isOwner || connects;
  return (
    <div className={cx("grid grid-cols-1 gap-12 max-sm:gap-9", contentClass)}>
      {getTitle()}
      <div
        className={cx(
          "grid grid-cols-1 gap-px",
          // The people and the agent need the width, and the rest is short.
          hasMain ? "lg:grid-cols-[minmax(0,1fr)_24rem]" : "lg:grid-cols-2",
        )}
      >
        {notices}
        {hasMain && (
          <div className="flex min-w-0 flex-col gap-px">
            {chooses && (
              <Box
                data-part="choice"
                role="region"
                aria-label="License"
                active={!notices.length}
                className="flex-1 scroll-mt-24"
              >
                <LicenseStep>
                  <PriceNotice />
                </LicenseStep>
              </Box>
            )}
            {isOwner && <PeoplePart key={membership.id} team={membership} />}
            {connects && <ConnectPart />}
          </div>
        )}
        <div
          className={cx(
            "min-w-0 gap-px",
            hasMain ? "flex flex-col" : "grid grid-cols-1 lg:contents",
          )}
        >
          <LicensePart />
          <SettingsPart />
        </div>
      </div>
    </div>
  );
}

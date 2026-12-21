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
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { useId } from "react";
import type { Account, AccountPurchase, Purchase } from "../data.ts";
import { formatAmount } from "../money.ts";
import { canRefund } from "../rules.ts";
import type { AccountTeam } from "../teams.ts";
import { formatDate } from "./format.ts";
import { Messages } from "./messages.react.tsx";
import {
  History,
  PromotionFields,
  PromotionState,
  PurchaseStatus,
  StripeKeyMissing,
  describePromotion,
  licenseLabels,
  stripeAccountLabels,
} from "./records.react.tsx";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import {
  Card,
  ChangeForm,
  ChangeForms,
  EmptyState,
  Id,
  ReasonField,
} from "./ui.react.tsx";

const methodLabels: Record<string, string> = {
  credential: "Password",
  github: "GitHub",
  google: "Google",
};

interface PurchaseItemProps {
  purchase: AccountPurchase;
  accountPath: string;
  base: string;
}

function PurchaseItem({ purchase, accountPath, base }: PurchaseItemProps) {
  const actionPath = `${accountPath}/purchases/${encodeURIComponent(purchase.id)}`;
  const isActiveGrant =
    purchase.status === "active" && purchase.grantReason != null;
  return (
    <li className="grid grid-cols-1 gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          {purchase.stripeAccount ? (
            <>
              <p className="font-medium">
                {stripeAccountLabels[purchase.stripeAccount]}
              </p>
              <p className="ak-ink-70 text-sm">
                Payment <Id>{purchase.stripePaymentId}</Id>
                {purchase.stripeCustomerId && (
                  <>
                    {" · "}Customer <Id>{purchase.stripeCustomerId}</Id>
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="font-medium">Granted by hand</p>
              <p className="ak-ink-70 text-sm">{purchase.grantReason}</p>
            </>
          )}
          <p className="ak-ink-60 text-xs">
            {formatDate(purchase.createdAt)} · {licenseLabels[purchase.license]}
            {purchase.amount != null && purchase.currency && (
              <>
                {" · "}
                {formatAmount(purchase.amount, purchase.currency)} without tax
              </>
            )}{" "}
            · <Id>{purchase.id}</Id>
          </p>
        </div>
        <PurchaseStatus status={purchase.status} />
      </div>
      {(purchase.teamId || canRefund(purchase)) && (
        <div className="flex flex-wrap items-start gap-2">
          {purchase.teamId && (
            <Button
              $kind="bevel"
              render={
                <a
                  href={`${base}/teams/${encodeURIComponent(purchase.teamId)}`}
                />
              }
            >
              Team
            </Button>
          )}
          {canRefund(purchase) && (
            <Button $kind="bevel" render={<a href={`${actionPath}/refund`} />}>
              Refund
            </Button>
          )}
        </div>
      )}
      <ChangeForms>
        <ChangeForm label="Unlink purchase">
          <form
            method="post"
            action={`${actionPath}/unlink`}
            className="grid max-w-96 gap-3"
          >
            {purchase.license === "team" && (
              <p className="ak-ink-70 text-sm">
                This changes only who paid. The team keeps its owner and its
                seats.
              </p>
            )}
            <ReasonField placeholder="The buyer asked to move it to another address." />
            <Button type="submit" $kind="bevel" className="justify-self-start">
              Unlink purchase
            </Button>
          </form>
        </ChangeForm>
        {isActiveGrant && (
          <ChangeForm label="Revoke license">
            <form
              method="post"
              action={`${actionPath}/revoke`}
              className="grid max-w-96 gap-3"
            >
              <ReasonField placeholder="Granted to the wrong account." />
              <Button
                type="submit"
                $layer="danger"
                $kind="bevel"
                className="justify-self-start"
              >
                Revoke license
              </Button>
            </form>
          </ChangeForm>
        )}
      </ChangeForms>
    </li>
  );
}

const teamStatus = {
  active: "Active",
  refunded: "Ended by a refund",
  dispute_lost: "Ended by a dispute",
  revoked: "Revoked",
  upgraded: "Upgraded",
} satisfies Record<Purchase["status"], string>;

interface TeamItemProps {
  item: AccountTeam;
  base: string;
}

function TeamItem({ item, base }: TeamItemProps) {
  const role = item.isOwner
    ? item.hasSeat
      ? "Owner, with a seat"
      : "Owner"
    : "Seat";
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-2 first:pt-0 last:pb-0">
      <Link
        href={`${base}/teams/${encodeURIComponent(item.id)}`}
        className="break-all"
      >
        {item.name}
      </Link>
      <span className="ak-ink-60">
        {role} · {teamStatus[item.status]}
      </span>
    </li>
  );
}

export interface AccountPageProps {
  locals: PageLocals;
  account: Account;
  /** A value that the form puts in each grant, so it counts once. */
  grantId: string;
  /** The same for a new promotion. */
  promotionId: string;
  /** Whether the environment has a Stripe key. */
  canChangeStripe: boolean;
  done: string | null;
  error: string | null;
}

export function AccountPage({
  locals,
  account,
  grantId,
  promotionId,
  canChangeStripe,
  done,
  error,
}: AccountPageProps) {
  const base = locals.environment.basePath;
  const accountPath = `${base}/accounts/${encodeURIComponent(account.id)}`;
  const referenceId = useId();
  return (
    <AdminShell
      locals={locals}
      section="accounts"
      intro={
        <div className="grid gap-3">
          <Link href={`${base}/`} $size="sm" className="w-fit">
            ← Accounts
          </Link>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Heading className="break-all">{account.email}</Heading>
            <div className="flex flex-wrap gap-2">
              {account.hasPlus ? (
                <Badge $layer="success">
                  <BadgeLabel>Plus</BadgeLabel>
                </Badge>
              ) : (
                <Badge>
                  <BadgeLabel>No Plus</BadgeLabel>
                </Badge>
              )}
              {!account.emailVerified && (
                <Badge $layer="warning">
                  <BadgeLabel>Unconfirmed</BadgeLabel>
                </Badge>
              )}
            </div>
          </div>
        </div>
      }
    >
      <Messages done={done} error={error} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid gap-6">
          <Card
            title="Purchases"
            description="An active personal purchase gives Plus to this account, and an active team purchase gives Plus to each person with a seat in its team. A full refund or a lost dispute ends it."
          >
            {account.purchases.length ? (
              <ul className="grid divide-y divide-(--ak-edge)">
                {account.purchases.map((purchase) => (
                  <PurchaseItem
                    key={purchase.id}
                    purchase={purchase}
                    accountPath={accountPath}
                    base={base}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState>No purchase belongs to this account.</EmptyState>
            )}
          </Card>
          <Card
            title="Teams"
            description="The teams that this account owns or has a seat in."
          >
            {account.teams.length ? (
              <ul className="grid divide-y divide-(--ak-edge) text-sm">
                {account.teams.map((item) => (
                  <TeamItem key={item.id} item={item} base={base} />
                ))}
              </ul>
            ) : (
              <EmptyState>No team.</EmptyState>
            )}
          </Card>
          <Card
            title="Promotions"
            description="The checkout applies the best promotion that this account can use."
          >
            {account.promotions.length ? (
              <ul className="grid divide-y divide-(--ak-edge) text-sm">
                {account.promotions.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <span>{describePromotion(item)}</span>
                    <PromotionState item={item} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState>No promotion for this account only.</EmptyState>
            )}
          </Card>
          <Card
            title="History"
            description="The newest changes to this account from this dashboard. The log has all of them."
          >
            <History entries={account.history} />
          </Card>
        </div>
        <div className="grid gap-6">
          <Card title="Details">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt className="ak-ink-70">Account ID</dt>
              {/* An id has no place to wrap, and a narrow card cuts it. */}
              <dd className="break-all">
                <Id>{account.id}</Id>
              </dd>
              <dt className="ak-ink-70">Created</dt>
              <dd>{formatDate(account.createdAt)}</dd>
              <dt className="ak-ink-70">Email</dt>
              <dd>{account.emailVerified ? "Confirmed" : "Not confirmed"}</dd>
              <dt className="ak-ink-70">Sign-in</dt>
              <dd>
                {account.methods.length
                  ? account.methods
                      .map((method) => methodLabels[method] ?? method)
                      .join(", ")
                  : "None"}
              </dd>
              <dt className="ak-ink-70">Sessions</dt>
              <dd>{account.activeSessions} open</dd>
            </dl>
          </Card>
          <Card
            title="Grant a license"
            description="Gives Plus with no payment."
          >
            <form
              method="post"
              action={`${accountPath}/grant`}
              className="grid gap-3"
            >
              <input type="hidden" name="grantId" value={grantId} />
              <ReasonField placeholder="Old subscriber, moved to a lifetime license." />
              <Button type="submit" $layer="brand" $kind="bevel">
                Grant license
              </Button>
            </form>
          </Card>
          <Card
            title="Give a promotion"
            description="For this account only. To end it, open Promotions."
          >
            {canChangeStripe ? (
              <form
                method="post"
                action={`${accountPath}/promotions`}
                className="grid gap-4"
              >
                <PromotionFields changeId={promotionId} />
                <ReasonField placeholder="A discount for a conference speaker." />
                <Button type="submit" $kind="bevel">
                  Give promotion
                </Button>
              </form>
            ) : (
              <StripeKeyMissing />
            )}
          </Card>
          <Card
            title="Link a purchase"
            description="For a purchase with no account, such as one from another email address."
          >
            <form
              method="post"
              action={`${accountPath}/link`}
              className="grid gap-3"
            >
              <InputField>
                <InputLabel htmlFor={referenceId}>
                  Purchase ID or Stripe payment ID
                </InputLabel>
                <Input
                  id={referenceId}
                  name="reference"
                  required
                  placeholder="pi_3Qm…"
                  autoComplete="off"
                  spellCheck={false}
                />
              </InputField>
              <ReasonField placeholder="The buyer paid with a work address." />
              <Button type="submit" $kind="bevel">
                Link purchase
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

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
import { button } from "@ariakit/ui/styles/button";
import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useId } from "react";
import type { Account, AuditEntry, Purchase } from "../data.ts";
import { formatDate } from "./format.ts";
import { Messages } from "./messages.react.tsx";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import { Card, EmptyState, Id, ReasonField } from "./ui.react.tsx";

const methodLabels: Record<string, string> = {
  credential: "Password",
  github: "GitHub",
  google: "Google",
};

const statusBadges = {
  active: { layer: "success", label: "Active" },
  refunded: { layer: undefined, label: "Refunded" },
  dispute_lost: { layer: "danger", label: "Dispute lost" },
  revoked: { layer: undefined, label: "Revoked" },
  upgraded: { layer: undefined, label: "Upgraded to a team" },
} as const satisfies Record<
  Purchase["status"],
  { layer: "success" | "danger" | undefined; label: string }
>;

export const stripeAccountLabels: Record<
  NonNullable<Purchase["stripeAccount"]>,
  string
> = {
  legacy: "Legacy Stripe account",
  "fz-llc": "Ariakit FZ-LLC Stripe account",
};

export const licenseLabels: Record<Purchase["license"], string> = {
  personal: "Personal license",
  team: "Team license",
};

/** The status of a purchase, as a badge. */
export function PurchaseStatus({ status }: { status: Purchase["status"] }) {
  const badge = statusBadges[status];
  return (
    <Badge $layer={badge.layer}>
      <BadgeLabel>{badge.label}</BadgeLabel>
    </Badge>
  );
}

/** What a log entry did, in a few words. */
export function describeEntry(entry: AuditEntry) {
  switch (entry.action) {
    case "grant":
      return "Granted a license";
    case "revoke":
      return "Revoked a license";
    case "link":
      return "Linked a purchase";
    case "unlink":
      return "Unlinked a purchase";
  }
}

interface ChangeFormProps {
  label: string;
  children: ReactNode;
}

/**
 * A button that opens a small form below it. Each change needs a reason, so the
 * form asks for it before anything happens. It works without scripts.
 */
function ChangeForm({ label, children }: ChangeFormProps) {
  return (
    // It can shrink below its form, which then takes the width of the line.
    <details className="group min-w-0">
      <summary
        {...button.jsx({
          $kind: "bevel",
          className: "list-none [&::-webkit-details-marker]:hidden",
        })}
      >
        {label}
        <ChevronDownIcon
          aria-hidden
          className="size-4 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

interface PurchaseItemProps {
  purchase: Purchase;
  accountPath: string;
}

function PurchaseItem({ purchase, accountPath }: PurchaseItemProps) {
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
            {formatDate(purchase.createdAt)} · {licenseLabels[purchase.license]}{" "}
            · <Id>{purchase.id}</Id>
          </p>
        </div>
        <PurchaseStatus status={purchase.status} />
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <ChangeForm label="Unlink">
          <form
            method="post"
            action={`${actionPath}/unlink`}
            className="grid w-80 max-w-full gap-3"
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
          <ChangeForm label="Revoke">
            <form
              method="post"
              action={`${actionPath}/revoke`}
              className="grid w-80 max-w-full gap-3"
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
      </div>
    </li>
  );
}

function History({ entries }: { entries: AuditEntry[] }) {
  if (!entries.length) {
    return <EmptyState>No change from this dashboard yet.</EmptyState>;
  }
  return (
    <ol className="grid gap-4">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="grid gap-0.5 border-l-2 border-(--ak-edge) pl-3"
        >
          <p className="text-sm font-medium">{describeEntry(entry)}</p>
          <p className="ak-ink-80 text-sm">{entry.reason}</p>
          <p className="ak-ink-60 text-xs">
            {entry.staffEmail} · {formatDate(entry.createdAt)}
            {/* An unlinked purchase leaves the list above, but not this. */}
            {entry.purchaseId && (
              <>
                {" · "}
                <Id>{entry.purchaseId}</Id>
              </>
            )}
          </p>
        </li>
      ))}
    </ol>
  );
}

export interface AccountPageProps {
  locals: PageLocals;
  account: Account;
  /** A value that the form puts in each grant, so it counts once. */
  grantId: string;
  done: string | null;
  error: string | null;
}

export function AccountPage({
  locals,
  account,
  grantId,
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
            description="An active personal purchase gives Plus to this account, and an active team purchase gives Plus to each person with a seat in its team. A refund or a lost dispute in Stripe ends it."
          >
            {account.purchases.length ? (
              <ul className="grid divide-y divide-(--ak-edge)">
                {account.purchases.map((purchase) => (
                  <PurchaseItem
                    key={purchase.id}
                    purchase={purchase}
                    accountPath={accountPath}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState>No purchase belongs to this account.</EmptyState>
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

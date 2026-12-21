/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Account, AuditEntry, Purchase } from "../data.ts";
import type { Environment } from "../environments.ts";
import { Messages } from "./messages.tsx";
import type { Tone } from "./ui.tsx";
import {
  Badge,
  Button,
  Card,
  Code,
  Disclosure,
  EmptyState,
  Field,
  ReasonField,
  TextInput,
  formatDate,
} from "./ui.tsx";

const methodLabels: Record<string, string> = {
  credential: "Password",
  github: "GitHub",
  google: "Google",
};

const statusBadges: Record<Purchase["status"], { tone: Tone; label: string }> =
  {
    active: { tone: "success", label: "Active" },
    refunded: { tone: "neutral", label: "Refunded" },
    dispute_lost: { tone: "danger", label: "Dispute lost" },
    revoked: { tone: "neutral", label: "Revoked" },
  };

export const stripeAccountLabels: Record<
  NonNullable<Purchase["stripeAccount"]>,
  string
> = {
  legacy: "Legacy Stripe account",
  "fz-llc": "Ariakit FZ-LLC Stripe account",
};

/** The status of a purchase, as a badge. */
export function PurchaseStatus({ status }: { status: Purchase["status"] }) {
  const badge = statusBadges[status];
  return <Badge tone={badge.tone}>{badge.label}</Badge>;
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

interface PurchaseItemProps {
  purchase: Purchase;
  accountPath: string;
}

function PurchaseItem({ purchase, accountPath }: PurchaseItemProps) {
  const actionPath = `${accountPath}/purchases/${encodeURIComponent(purchase.id)}`;
  const isActiveGrant =
    purchase.status === "active" && purchase.grantReason != null;
  return (
    <li class="grid gap-3 py-4 first:pt-0 last:pb-0">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="grid min-w-0 gap-1">
          {purchase.stripeAccount ? (
            <>
              <p class="font-medium">
                {stripeAccountLabels[purchase.stripeAccount]}
              </p>
              <p class="ak-ink-70 text-sm">
                Payment <Code>{purchase.stripePaymentId}</Code>
                {purchase.stripeCustomerId && (
                  <>
                    {" · "}Customer <Code>{purchase.stripeCustomerId}</Code>
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <p class="font-medium">Granted by hand</p>
              <p class="ak-ink-70 text-sm">{purchase.grantReason}</p>
            </>
          )}
          <p class="ak-ink-50 text-xs">
            {formatDate(purchase.createdAt)} · <Code>{purchase.id}</Code>
          </p>
        </div>
        <PurchaseStatus status={purchase.status} />
      </div>
      <div class="flex flex-wrap items-start gap-2">
        <Disclosure label="Unlink…">
          <form
            method="post"
            action={`${actionPath}/unlink`}
            class="grid w-80 max-w-full gap-3"
          >
            <ReasonField placeholder="The buyer asked to move it to another address." />
            <Button type="submit">Unlink purchase</Button>
          </form>
        </Disclosure>
        {isActiveGrant && (
          <Disclosure label="Revoke…">
            <form
              method="post"
              action={`${actionPath}/revoke`}
              class="grid w-80 max-w-full gap-3"
            >
              <ReasonField placeholder="Granted to the wrong account." />
              <Button type="submit" kind="danger">
                Revoke license
              </Button>
            </form>
          </Disclosure>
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
    <ol class="grid gap-4">
      {entries.map((entry) => (
        <li class="grid gap-0.5 border-l-2 border-(--ak-edge) pl-3">
          <p class="text-sm font-medium">{describeEntry(entry)}</p>
          <p class="ak-ink-70 text-sm">{entry.reason}</p>
          <p class="ak-ink-50 text-xs">
            {entry.staffEmail} · {formatDate(entry.createdAt)}
            {/* An unlinked purchase leaves the list above, but not this. */}
            {entry.purchaseId && (
              <>
                {" · "}
                <Code>{entry.purchaseId}</Code>
              </>
            )}
          </p>
        </li>
      ))}
    </ol>
  );
}

interface AccountPageProps {
  environment: Environment;
  account: Account;
  done?: string;
  error?: string;
}

export function AccountPage({
  environment,
  account,
  done,
  error,
}: AccountPageProps) {
  const base = environment.basePath;
  const accountPath = `${base}/accounts/${encodeURIComponent(account.id)}`;
  return (
    <>
      <div class="grid gap-3">
        <a href={`${base}/`} class="ak-ink-60 hover:ak-ink-100 w-fit text-sm">
          ← Accounts
        </a>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 class="text-2xl font-semibold tracking-tight break-all">
            {account.email}
          </h1>
          <div class="flex flex-wrap gap-2">
            {account.hasPlus ? (
              <Badge tone="success">Plus</Badge>
            ) : (
              <Badge>No Plus</Badge>
            )}
            {!account.emailVerified && (
              <Badge tone="warning">Unconfirmed</Badge>
            )}
          </div>
        </div>
      </div>
      <Messages done={done} error={error} />
      <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div class="grid gap-6">
          <Card
            title="Purchases"
            description="Each active purchase gives Plus. A refund or a lost dispute in Stripe ends it."
          >
            {account.purchases.length ? (
              <ul class="grid divide-y divide-(--ak-edge)">
                {account.purchases.map((purchase) => (
                  <PurchaseItem purchase={purchase} accountPath={accountPath} />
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
        <div class="grid gap-6">
          <Card title="Details">
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt class="ak-ink-60">Account ID</dt>
              <dd>
                <Code>{account.id}</Code>
              </dd>
              <dt class="ak-ink-60">Created</dt>
              <dd>{formatDate(account.createdAt)}</dd>
              <dt class="ak-ink-60">Email</dt>
              <dd>{account.emailVerified ? "Confirmed" : "Not confirmed"}</dd>
              <dt class="ak-ink-60">Sign-in</dt>
              <dd>
                {account.methods.length
                  ? account.methods
                      .map((method) => methodLabels[method] ?? method)
                      .join(", ")
                  : "None"}
              </dd>
              <dt class="ak-ink-60">Sessions</dt>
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
              class="grid gap-3"
            >
              <input type="hidden" name="grantId" value={crypto.randomUUID()} />
              <ReasonField placeholder="Old subscriber, moved to a lifetime license." />
              <Button type="submit" kind="primary">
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
              class="grid gap-3"
            >
              <Field
                id="link-reference"
                label="Purchase ID or Stripe payment ID"
              >
                <TextInput
                  id="link-reference"
                  name="reference"
                  required
                  placeholder="pi_3Qm…"
                  autocomplete="off"
                  spellcheck={false}
                />
              </Field>
              <ReasonField placeholder="The buyer paid with a work address." />
              <Button type="submit">Link purchase</Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}

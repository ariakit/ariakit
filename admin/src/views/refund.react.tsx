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
import { Callout } from "@ariakit/ui/components/callout.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { formatAmount, formatNumber } from "../money.ts";
import type { Payment, Refundable } from "../refunds.ts";
import { formatDate } from "./format.ts";
import { Messages } from "./messages.react.tsx";
import {
  PurchaseStatus,
  StripeKeyMissing,
  licenseLabels,
} from "./records.react.tsx";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import { Card, Id, ReasonField, TextField } from "./ui.react.tsx";

/** What a refund does to the purchase, for the text above the form. */
function getRefundDescription({ purchase, creditTeam }: Refundable) {
  if (creditTeam) {
    return "A refund that leaves nothing more to refund ends this purchase. A smaller one does not.";
  }
  if (purchase.license === "team") {
    return "A refund that leaves nothing more to refund ends this purchase and Plus for each seat of its team. A smaller one does not.";
  }
  return "A refund that leaves nothing more to refund ends this purchase and its Plus. A smaller one does not.";
}

export interface RefundPageProps {
  locals: PageLocals;
  refundable: Refundable;
  /** The amounts from Stripe, or `null` if Stripe gave none. */
  payment: Payment | null;
  /** Whether the environment has a Stripe key. */
  canChange: boolean;
  /** A value that the form puts in the refund, so it happens once. */
  refundId: string;
  /** The error of the last send of the form, from the address. */
  error: string | null;
}

export function RefundPage({
  locals,
  refundable,
  payment,
  canChange,
  refundId,
  error,
}: RefundPageProps) {
  const { purchase, email, creditPurchaseId, creditTeam } = refundable;
  const base = locals.environment.basePath;
  const accountPath = `${base}/accounts/${encodeURIComponent(purchase.userId ?? "")}`;
  const remaining = payment ? payment.amount - payment.refunded : 0;
  return (
    <AdminShell
      locals={locals}
      section="accounts"
      intro={
        <div className="grid gap-3">
          <Link href={accountPath} $size="sm" className="w-fit break-all">
            ← {email}
          </Link>
          <Heading>Refund a payment</Heading>
        </div>
      }
    >
      <Messages done={null} error={error} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card title="Payment">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="ak-ink-70">License</dt>
            <dd className="flex flex-wrap items-center gap-2">
              {licenseLabels[purchase.license]}
              <PurchaseStatus status={purchase.status} />
            </dd>
            <dt className="ak-ink-70">Payment</dt>
            <dd className="break-all">
              <Id>{purchase.stripePaymentId}</Id>
            </dd>
            <dt className="ak-ink-70">Date</dt>
            <dd>{formatDate(purchase.createdAt)}</dd>
            {payment && (
              <>
                <dt className="ak-ink-70">Paid</dt>
                <dd>
                  {formatAmount(payment.amount, payment.currency)}, with tax
                </dd>
                <dt className="ak-ink-70">Refunded</dt>
                <dd>{formatAmount(payment.refunded, payment.currency)}</dd>
                <dt className="ak-ink-70">Remains</dt>
                <dd className="font-medium">
                  {formatAmount(remaining, payment.currency)}
                </dd>
              </>
            )}
          </dl>
          {creditPurchaseId && (
            <p className="ak-ink-70 text-sm">
              This team counted the personal purchase{" "}
              <Id>{creditPurchaseId}</Id> toward its price. When the team ends,
              that personal license is active again, unless it ended in another
              way since or counts toward another active team.
            </p>
          )}
          {creditTeam && (
            <p className="ak-ink-70 text-sm">
              This license counted toward the price of the team{" "}
              <Link href={`${base}/teams/${encodeURIComponent(creditTeam.id)}`}>
                {creditTeam.name}
              </Link>
              , so it gives no Plus by itself. A refund of this payment does not
              change the team.
            </p>
          )}
        </Card>
        <Card title="Refund" description={getRefundDescription(refundable)}>
          {!canChange ? (
            <StripeKeyMissing />
          ) : !payment ? (
            <Callout type="caution">
              <p>
                Stripe gave no amounts for this payment, so it cannot be
                refunded here.
              </p>
            </Callout>
          ) : remaining <= 0 ? (
            <p className="ak-ink-70 text-sm">Nothing remains to refund.</p>
          ) : (
            <form method="post" className="grid gap-4">
              <input type="hidden" name="refundId" value={refundId} />
              <input type="hidden" name="currency" value={payment.currency} />
              <TextField
                label="Amount"
                name="amount"
                inputMode="decimal"
                placeholder={formatNumber(remaining, payment.currency)}
                hint={`With tax, as the buyer paid. Leave it empty to refund all that remains: ${formatAmount(remaining, payment.currency)}.`}
              />
              <ReasonField placeholder="The buyer asked for a refund." />
              <Button type="submit" $layer="danger" $kind="bevel">
                Refund
              </Button>
            </form>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}

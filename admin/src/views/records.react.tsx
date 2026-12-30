/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// The parts that several pages show: purchases, promotions, and log entries.
// Page views import this, and it imports no page view, so no view needs another
// one to load first.
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import type { AuditEntry } from "../change-log.ts";
import type { Purchase } from "../data.ts";
import { formatAmount } from "../money.ts";
import type { ListedPromotion } from "../promotions.ts";
import { formatDate } from "./format.ts";
import { EmptyState, Id, TextField, ChoiceField } from "./ui.react.tsx";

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
  const amount =
    entry.amount != null && entry.currency
      ? formatAmount(entry.amount, entry.currency)
      : "an amount";
  switch (entry.action) {
    case "grant":
      return "Granted a license";
    case "revoke":
      return "Revoked a license";
    case "link":
      return "Linked a purchase";
    case "unlink":
      return "Unlinked a purchase";
    case "refund":
      return `Refunded ${amount} of a payment`;
    case "full_refund":
      return `Refunded ${amount}, all that remained of a payment`;
    case "refund_pending":
      return `Asked Stripe to refund ${amount} of a payment (pending at the time)`;
    case "full_refund_pending":
      return `Asked Stripe to refund ${amount}, all that remained of a payment (pending at the time)`;
    case "price":
      return `Set a price to ${amount}`;
    case "promotion":
      return "Created a promotion";
    case "end_promotion":
      return "Ended a promotion";
    case "owner":
      return "Changed the owner of a team";
  }
}

/** The newest changes, each with its reason. */
export function History({ entries }: { entries: AuditEntry[] }) {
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

/** The name of each license where the word "license" is clear. */
export const licenseNames: Record<Purchase["license"], string> = {
  personal: "Personal",
  team: "Team",
};

export const licenseOptions = [
  { value: "personal", label: licenseNames.personal },
  { value: "team", label: licenseNames.team },
];

/** The note in place of a form that needs Stripe. */
export function StripeKeyMissing() {
  return (
    <p className="ak-ink-70 text-sm">
      This environment has no Stripe key, so the dashboard cannot change Stripe
      here.
    </p>
  );
}

const stateBadges = {
  active: { layer: "success", label: "Active" },
  ended: { layer: undefined, label: "Ended" },
  used: { layer: undefined, label: "Used up" },
} as const;

const promotionLicenseOptions = [
  { value: "", label: "Both licenses" },
  ...licenseOptions,
];

/** What a promotion gives and until when, in a few words. */
export function describePromotion(item: ListedPromotion) {
  const license = item.license ? ` the ${item.license} license` : " Plus";
  const uses =
    item.maxRedemptions == null
      ? `${item.redemptions} used`
      : `${item.redemptions} of ${item.maxRedemptions} used`;
  const ended = item.state === "ended";
  const end = item.expiresAt
    ? ` · ${ended ? "ended" : "ends"} ${formatDate(item.expiresAt)}`
    : "";
  return `${item.percentOff}% off${license} · ${uses}${end}`;
}

export function PromotionState({ item }: { item: ListedPromotion }) {
  const badge = stateBadges[item.state];
  return (
    <Badge $layer={badge.layer}>
      <BadgeLabel>{badge.label}</BadgeLabel>
    </Badge>
  );
}

export interface PromotionFieldsProps {
  changeId: string;
}

/** The fields of a new promotion that each audience shares. */
export function PromotionFields({ changeId }: PromotionFieldsProps) {
  return (
    <>
      <input type="hidden" name="changeId" value={changeId} />
      <ChoiceField
        label="License"
        name="license"
        options={promotionLicenseOptions}
        defaultValue=""
      />
      <TextField
        label="Percent off"
        name="percentOff"
        required
        inputMode="numeric"
        placeholder="20"
      />
      <TextField
        label="Last day"
        name="endsOn"
        type="date"
        hint="It ends after this day, in UTC. Leave it empty to end it by hand."
      />
      <TextField
        label="Uses"
        name="maxRedemptions"
        inputMode="numeric"
        hint="How many checkouts can use it. Leave it empty for no limit."
      />
    </>
  );
}

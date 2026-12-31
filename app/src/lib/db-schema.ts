/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// The tables of the app itself. Better Auth owns the tables in auth-schema.ts,
// so a change of the sign-in library does not touch these.
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth-schema.ts";
import { licenses } from "./license.ts";

function id() {
  return text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
}

// A time in milliseconds, which is the time of the insert unless the writer
// sets another.
function timestamp(name: string) {
  return integer(name, { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull();
}

export { licenses } from "./license.ts";

/**
 * A purchase of Ariakit Plus, or a license that a person got by hand. An active
 * personal row gives Plus to its person, and an active team row gives Plus to
 * each person with a seat in its team.
 */
export const purchase = sqliteTable(
  "purchase",
  {
    id: id(),
    // Empty until someone links the purchase to a person, and again after the
    // person deletes the account. The row stays, because the invoice must.
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    // The live site sells through the legacy account, and the new app through
    // the account of Ariakit FZ-LLC. They share no customers and no payments.
    // Only TypeScript limits this value, as the comment of `status` explains.
    stripeAccount: text("stripe_account", { enum: ["legacy", "fz-llc"] }),
    // The payment intent, because refunds and disputes name it. A purchase with
    // no charge has none, so it uses its checkout session, or else its invoice.
    // A purchase on the live site is often also an invoice, so each writer must
    // follow this order, or the unique index below cannot see a repeat.
    stripePaymentId: text("stripe_payment_id"),
    stripeCustomerId: text("stripe_customer_id"),
    // Why the person got the license with no payment.
    grantReason: text("grant_reason"),
    // Only TypeScript limits this value, as the comment of `status` explains.
    license: text("license", { enum: licenses }).default("personal").notNull(),
    // What the buyer paid for the license, without tax, in the smallest unit of
    // the currency, such as cents. A partial refund does not change it. An
    // upgrade to a team subtracts what is left of it from the team price in the
    // same currency. A grant has neither.
    amount: integer("amount"),
    // In lowercase, as Stripe writes it, such as `usd`.
    currency: text("currency"),
    // A full refund or a lost dispute ends the access. A partial refund does
    // not. Staff can revoke a license that they granted by hand, and an upgrade
    // to a team ends the personal license. Only TypeScript limits this value,
    // because SQLite cannot change a CHECK constraint without a new table, and
    // a new status would need one.
    status: text("status", {
      enum: ["active", "refunded", "dispute_lost", "revoked", "upgraded"],
    })
      .default("active")
      .notNull(),
    // When the person paid or got the license. An import sets the date of the
    // payment.
    createdAt: timestamp("created_at"),
  },
  (table) => [
    // A payment event that comes twice cannot add a second purchase.
    uniqueIndex("purchase_stripeAccount_stripePaymentId_uidx").on(
      table.stripeAccount,
      table.stripePaymentId,
    ),
    index("purchase_userId_idx").on(table.userId),
    // The billing page of an account opens once its customer has a purchase.
    index("purchase_stripeCustomerId_idx").on(table.stripeCustomerId),
    // Each row has a payment in one Stripe account, or a reason for the grant.
    check(
      "purchase_origin_check",
      sql`(${table.stripePaymentId} is null) = (${table.stripeAccount} is null) and (${table.stripePaymentId} is null) <> (${table.grantReason} is null)`,
    ),
  ],
);

/**
 * A change that staff made in the dashboard at admin.ariakit.com. Only the
 * dashboard writes this table, in the same batch as the change.
 */
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: id(),
    // The address that Cloudflare Access confirmed, because the dashboard has
    // no sign-in of its own.
    staffEmail: text("staff_email").notNull(),
    // Only TypeScript limits this value, as the comment of `status` explains.
    action: text("action", {
      enum: [
        "link",
        "unlink",
        "grant",
        "revoke",
        "refund",
        "full_refund",
        "refund_pending",
        "full_refund_pending",
        "price",
        "promotion",
        "end_promotion",
        "owner",
      ],
    }).notNull(),
    // No foreign keys, so the log keeps these ids after a person deletes the
    // account. An id alone names nobody. An owner change names the new owner.
    userId: text("user_id"),
    purchaseId: text("purchase_id"),
    teamId: text("team_id"),
    priceId: text("price_id"),
    promotionId: text("promotion_id"),
    // The money of a refund or a new price, in the smallest unit of the
    // currency, because a later change replaces the amount of a price.
    amount: integer("amount"),
    currency: text("currency"),
    // Free text from staff. It also stays after a person deletes the account,
    // so it must not name the person, such as with an email address.
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at"),
  },
  (table) => [
    index("audit_log_userId_idx").on(table.userId),
    index("audit_log_createdAt_idx").on(table.createdAt),
  ],
);

/**
 * The team of a team license. Only the fulfillment of a paid checkout makes
 * one, in the same batch as its purchase and the first seat.
 */
export const team = sqliteTable(
  "team",
  {
    id: id(),
    name: text("name").notNull(),
    // The person who manages the team, with or without a seat. The deletion
    // check in auth.ts makes the owner of an active team pass it to another
    // person first, or staff does it. Any other deletion sets the owner to
    // null.
    ownerId: text("owner_id").references(() => user.id, {
      onDelete: "set null",
    }),
    purchaseId: text("purchase_id")
      .notNull()
      .references(() => purchase.id),
    // The personal purchase that the buyer had. Its amount counted toward the
    // team, and it ended when the team started. It stays here after the team
    // ends, and a new team of the buyer can have it too. The rule in plus.ts
    // decides toward which team it counts.
    creditPurchaseId: text("credit_purchase_id").references(() => purchase.id),
    createdAt: timestamp("created_at"),
  },
  (table) => [
    // A payment event that comes twice cannot make a second team.
    uniqueIndex("team_purchaseId_uidx").on(table.purchaseId),
    index("team_creditPurchaseId_idx").on(table.creditPurchaseId),
    index("team_ownerId_idx").on(table.ownerId),
  ],
);

/**
 * The Stripe customer of Ariakit FZ-LLC of an account. The checkout creates it
 * before the first payment, so that each payment of the account, and its
 * invoice, has this customer, and the billing page of the account shows them
 * all. A purchase that staff link to another account keeps the customer of its
 * buyer, so that account cannot open the billing page of the buyer.
 */
export const customer = sqliteTable("customer", {
  // The Stripe customer stays after the account goes, because its invoices
  // must.
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  stripeCustomerId: text("stripe_customer_id").notNull().unique(),
  createdAt: timestamp("created_at"),
});

/**
 * A completed checkout whose payment waits for a bank, so it has no purchase
 * yet. The account shows it while it waits, and each visit of the buyer asks
 * Stripe about it. The row goes away when the buyer gets the license. After a
 * payment that failed it stays, because Stripe can send its events late, twice,
 * and in any order, and the buyer must get one email.
 */
export const pendingCheckout = sqliteTable(
  "pending_checkout",
  {
    // The id of the Checkout Session in the account of Ariakit FZ-LLC.
    sessionId: text("session_id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Only TypeScript limits this value and the next one, as the comment of
    // `status` in `purchase` explains.
    license: text("license", { enum: licenses }).notNull(),
    // A visit of the buyer can see that the payment was refused before the
    // webhook does, and then only hides it. The webhook sends the email, and
    // the buyer is notified after that.
    status: text("status", { enum: ["waiting", "refused", "notified"] })
      .default("waiting")
      .notNull(),
    createdAt: timestamp("created_at"),
  },
  (table) => [index("pending_checkout_userId_idx").on(table.userId)],
);

/**
 * A place in a team, which gives Plus while the purchase of the team is active.
 * A team has at most 10 seats and pending invitations together, so a statement
 * that adds either must count them in the same statement.
 */
export const seat = sqliteTable(
  "seat",
  {
    id: id(),
    teamId: text("team_id")
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
    // A deleted account frees its seat.
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at"),
  },
  (table) => [
    uniqueIndex("seat_teamId_userId_uidx").on(table.teamId, table.userId),
    index("seat_userId_idx").on(table.userId),
  ],
);

/**
 * An invitation to a team. It holds a seat until a person with a confirmed
 * address that matches accepts it, the owner cancels it, or it expires.
 */
export const invitation = sqliteTable(
  "invitation",
  {
    id: id(),
    teamId: text("team_id")
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
    // In lowercase, as Better Auth saves the address of an account.
    email: text("email").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: timestamp("created_at"),
    // The person who sent the last email, who can have passed the team to
    // another person since. Empty after a deletion of that account, and for an
    // invitation from before this column.
    invitedBy: text("invited_by").references(() => user.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    uniqueIndex("invitation_teamId_email_uidx").on(table.teamId, table.email),
    index("invitation_email_idx").on(table.email),
    check(
      "invitation_email_check",
      sql`${table.email} = lower(${table.email})`,
    ),
  ],
);

/**
 * The price of a license in a currency. The dashboard creates each price in
 * Stripe and writes it here, and the checkout reads it from here.
 */
export const price = sqliteTable(
  "price",
  {
    id: id(),
    // Only TypeScript limits this value, as the comment of `status` explains.
    license: text("license", { enum: licenses }).notNull(),
    // In lowercase, as Stripe writes it, such as `usd`.
    currency: text("currency").notNull(),
    // A country with its own price in the currency, in uppercase, as Cloudflare
    // and Stripe write it, such as `US`. Empty for the price in all other
    // countries.
    country: text("country"),
    // In the smallest unit of the currency, without tax.
    amount: integer("amount").notNull(),
    stripePriceId: text("stripe_price_id").notNull(),
    // A checkout with an upgrade credit pays a new amount for this product.
    stripeProductId: text("stripe_product_id").notNull(),
    // When staff set the amount.
    updatedAt: timestamp("updated_at").$onUpdate(() => new Date()),
  },
  (table) => [
    // One price for each license, currency, and country. A unique index lets
    // empty values repeat, so the price for all other countries has its own.
    uniqueIndex("price_license_currency_country_uidx").on(
      table.license,
      table.currency,
      table.country,
    ),
    uniqueIndex("price_license_currency_uidx")
      .on(table.license, table.currency)
      .where(sql`${table.country} is null`),
    uniqueIndex("price_stripePriceId_uidx").on(table.stripePriceId),
    check("price_amount_check", sql`${table.amount} > 0`),
    check(
      "price_currency_check",
      sql`length(${table.currency}) = 3 and ${table.currency} = lower(${table.currency})`,
    ),
    // A check passes when its value is null, so an empty country passes.
    check(
      "price_country_check",
      sql`length(${table.country}) = 2 and ${table.country} = upper(${table.country})`,
    ),
  ],
);

/**
 * A percentage off a license. The checkout applies the best promotion that the
 * buyer can use: a public one, one for the account of the buyer, or one whose
 * code is in the link that the buyer opened. Stripe checks the end date and the
 * limit again.
 */
export const promotion = sqliteTable(
  "promotion",
  {
    id: id(),
    // For this account only. A deleted account takes its promotions with it.
    userId: text("user_id").references(() => user.id, {
      onDelete: "cascade",
    }),
    // For a person who opens a link with this code, in uppercase, because
    // Stripe compares codes without case. A code names one promotion, also
    // after the promotion ends.
    code: text("code"),
    // Empty for both licenses. Only TypeScript limits this value, as the
    // comment of `status` explains.
    license: text("license", { enum: licenses }),
    percentOff: integer("percent_off").notNull(),
    // Staff ends a promotion early with an end date in the past.
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
    maxRedemptions: integer("max_redemptions"),
    // The fulfilled checkouts that used the promotion.
    redemptions: integer("redemptions").default(0).notNull(),
    stripePromotionCodeId: text("stripe_promotion_code_id").notNull(),
    createdAt: timestamp("created_at"),
  },
  (table) => [
    uniqueIndex("promotion_stripePromotionCodeId_uidx").on(
      table.stripePromotionCodeId,
    ),
    uniqueIndex("promotion_code_uidx").on(table.code),
    index("promotion_userId_idx").on(table.userId),
    // A promotion is public, for one account, or for a code.
    check(
      "promotion_audience_check",
      sql`${table.userId} is null or ${table.code} is null`,
    ),
    // An empty code or limit passes, as in `price_country_check`.
    check("promotion_code_check", sql`${table.code} = upper(${table.code})`),
    check(
      "promotion_percentOff_check",
      sql`${table.percentOff} between 1 and 100`,
    ),
    check("promotion_maxRedemptions_check", sql`${table.maxRedemptions} > 0`),
  ],
);

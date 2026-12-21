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

/**
 * A purchase of Ariakit Plus, or a license that a person got by hand. Each
 * active row gives Plus to its person.
 */
export const purchase = sqliteTable(
  "purchase",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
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
    // A full refund or a lost dispute ends the access. A partial refund does
    // not. Staff can revoke a license that they granted by hand. Only
    // TypeScript limits this value, because SQLite cannot change a CHECK
    // constraint without a new table, and a new status would need one.
    status: text("status", {
      enum: ["active", "refunded", "dispute_lost", "revoked"],
    })
      .default("active")
      .notNull(),
    // When the person paid or got the license. An import sets the date of the
    // payment.
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    // A payment event that comes twice cannot add a second purchase.
    uniqueIndex("purchase_stripeAccount_stripePaymentId_uidx").on(
      table.stripeAccount,
      table.stripePaymentId,
    ),
    index("purchase_userId_idx").on(table.userId),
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
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    // The address that Cloudflare Access confirmed, because the dashboard has
    // no sign-in of its own.
    staffEmail: text("staff_email").notNull(),
    // Only TypeScript limits this value, as the comment of `status` explains.
    action: text("action", {
      enum: ["link", "unlink", "grant", "revoke"],
    }).notNull(),
    // No foreign keys, so the log keeps these ids after a person deletes the
    // account. An id alone names nobody.
    userId: text("user_id"),
    purchaseId: text("purchase_id"),
    // Free text from staff. It also stays after a person deletes the account,
    // so it must not name the person, such as with an email address.
    reason: text("reason").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    index("audit_log_userId_idx").on(table.userId),
    index("audit_log_createdAt_idx").on(table.createdAt),
  ],
);

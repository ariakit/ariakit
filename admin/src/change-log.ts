/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// What each change of the dashboard shares: its result, its reason, and its
// entry in the log, saved in the same batch.
import { eq, or } from "drizzle-orm";
import type { Database } from "./database.ts";
import { MAX_REASON_LENGTH } from "./rules.ts";
import { auditLog, user } from "./schema.ts";

export type AuditEntry = typeof auditLog.$inferSelect;
export type AuditAction = AuditEntry["action"];

export interface ChangeParams {
  /** The address that Cloudflare Access confirmed. */
  staffEmail: string;
  reason: string;
}

export type ChangeResult = { ok: true } | { ok: false; error: ChangeError };

export type ChangeError =
  | "reason"
  | "account"
  | "purchase"
  | "ambiguous"
  | "linked"
  | "unchanged"
  | "form"
  | "stripe"
  | "stripeKey"
  | "amount"
  | "country"
  | "code"
  | "codeTaken"
  | "percent"
  | "date"
  | "limit"
  | "refund"
  | "refundSaved"
  | "sent"
  | "owner";

export interface LogEntry {
  action: AuditAction;
  staffEmail: string;
  reason: string;
  /** The id of the entry, so a change that runs again logs once. */
  id?: string;
  userId?: string | null;
  purchaseId?: string | null;
  teamId?: string | null;
  priceId?: string | null;
  promotionId?: string | null;
  amount?: number | null;
  currency?: string | null;
}

export interface Query {
  toSQL: () => { sql: string; params: unknown[] };
}

// Drizzle 0.45 cannot batch a raw query with values, so each batch goes to D1
// with the SQL that Drizzle writes for each query.
function prepare(database: Database, query: Query) {
  const { sql: text, params } = query.toSQL();
  return database.$client.prepare(text).bind(...params);
}

/**
 * The insert of a log entry. With `afterChange`, it runs only when the
 * statement before it touched a row. Without it, the entry has a known id, and
 * a second insert of the same id changes nothing.
 */
function prepareEntry(
  database: Database,
  entry: LogEntry,
  afterChange: boolean,
) {
  return database.$client
    .prepare(
      `insert ${afterChange ? "" : "or ignore "}into audit_log
        (id, staff_email, action, user_id, purchase_id, team_id, price_id,
        promotion_id, amount, currency, reason)
      select ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${afterChange ? " where changes() = 1" : ""}`,
    )
    .bind(
      entry.id ?? crypto.randomUUID(),
      entry.staffEmail,
      entry.action,
      entry.userId ?? null,
      entry.purchaseId ?? null,
      entry.teamId ?? null,
      entry.priceId ?? null,
      entry.promotionId ?? null,
      entry.amount ?? null,
      entry.currency ?? null,
      entry.reason,
    );
}

/**
 * Saves a change and its log entry in one batch, which D1 runs as one
 * transaction. The entry is written only when the change touched a row, so a
 * change that lost a race to another one leaves no entry. Returns whether the
 * change touched a row.
 */
export async function saveChange(
  database: Database,
  change: Query,
  entry: LogEntry,
) {
  const [result] = await database.$client.batch([
    prepare(database, change),
    prepareEntry(database, entry, true),
  ]);
  return (result?.meta.changes ?? 0) > 0;
}

/**
 * Saves a log entry and the statements before it in one batch, for a change
 * that already happened elsewhere, such as a refund in Stripe. The entry is
 * written even when the statements touch no row, and once for its id.
 */
export async function saveEntry(
  database: Database,
  statements: readonly Query[],
  entry: LogEntry & { id: string },
) {
  await database.$client.batch([
    ...statements.map((statement) => prepare(database, statement)),
    prepareEntry(database, entry, false),
  ]);
}

/**
 * Returns the reason with `\n` line breaks and without spaces around it, or
 * `null` if it is unusable.
 */
export function cleanReason(reason: unknown) {
  if (typeof reason !== "string") return null;
  // A form sends each line break of a textarea as `\r\n`, but the textarea and
  // its `maxlength` count it as one character, so the limit does too.
  const text = reason.replaceAll("\r\n", "\n").trim();
  if (!text || text.length > MAX_REASON_LENGTH) return null;
  return text;
}

/**
 * Whether a form was sent before. A new price, promotion, or refund logs its
 * entry with the id of its form, so the same form, sent again with any values,
 * changes nothing more.
 */
export async function wasSent(database: Database, formId: string) {
  const found = await database
    .select({ id: auditLog.id })
    .from(auditLog)
    .where(eq(auditLog.id, formId))
    .get();
  return !!found;
}

export async function accountExists(database: Database, userId: string) {
  const found = await database
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, userId))
    .get();
  return !!found;
}

/** The ids that forms bring, so a second send of a form changes nothing. */
export const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;

/** The id of the account with this id or email address, if any. */
export async function findAccountId(database: Database, reference: string) {
  const text = reference.trim();
  if (!text) return null;
  const found = await database
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.id, text), eq(user.email, text.toLowerCase())))
    .limit(1)
    .get();
  return found?.id ?? null;
}

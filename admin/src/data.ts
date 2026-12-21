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
  and,
  count,
  countDistinct,
  desc,
  eq,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";
import type { Database } from "./database.ts";
import { account, auditLog, purchase, session, user } from "./schema.ts";

export type Purchase = typeof purchase.$inferSelect;
export type AuditEntry = typeof auditLog.$inferSelect;
export type AuditAction = AuditEntry["action"];

const PAGE_SIZE = 50;
export const MAX_REASON_LENGTH = 500;

// The same rule as `hasPlus` in app/src/lib/plus.ts. The names have their
// tables, because Drizzle leaves the table out of a query on one table, and
// inside this subquery `id` would be the id of the purchase.
const hasPlus = sql<boolean>`exists (
  select 1 from "purchase"
  where "purchase"."user_id" = "user"."id" and "purchase"."status" = 'active'
)`.mapWith(Boolean);

const userColumns = {
  id: user.id,
  email: user.email,
  emailVerified: user.emailVerified,
  createdAt: user.createdAt,
};

const accountColumns = { ...userColumns, hasPlus };

export type AccountSummary = Awaited<ReturnType<typeof findAccounts>>[number];

// LIKE treats these characters as patterns.
function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** The numbers at the top of the dashboard. */
export async function getOverview(database: Database) {
  const [accounts, withPlus, purchases, unlinked] = await Promise.all([
    database.$count(user),
    database
      .select({ value: countDistinct(purchase.userId) })
      .from(purchase)
      .where(eq(purchase.status, "active"))
      .get(),
    database.$count(purchase),
    database.$count(purchase, isNull(purchase.userId)),
  ]);
  return { accounts, withPlus: withPlus?.value ?? 0, purchases, unlinked };
}

/**
 * Finds accounts by a part of the email address, or by the account id. Without
 * a query, returns the newest accounts.
 */
export function findAccounts(database: Database, query = "") {
  const text = query.trim();
  const pattern = `%${escapeLike(text.toLowerCase())}%`;
  const where = text
    ? or(
        eq(user.id, text),
        sql`lower(${user.email}) like ${pattern} escape '\\'`,
      )
    : undefined;
  return database
    .select(accountColumns)
    .from(user)
    .where(where)
    .orderBy(desc(user.createdAt))
    .limit(PAGE_SIZE);
}

/** An account with its sign-in methods, purchases, and history. */
export async function getAccount(database: Database, id: string) {
  const found = await database
    .select({ ...userColumns, updatedAt: user.updatedAt })
    .from(user)
    .where(eq(user.id, id))
    .get();
  if (!found) return null;
  const [methods, sessions, purchases, history] = await Promise.all([
    database
      .select({ providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, id)),
    database
      .select({ value: count() })
      .from(session)
      .where(
        and(eq(session.userId, id), sql`${session.expiresAt} > ${Date.now()}`),
      )
      .get(),
    database
      .select()
      .from(purchase)
      .where(eq(purchase.userId, id))
      .orderBy(desc(purchase.createdAt)),
    database
      .select()
      .from(auditLog)
      .where(eq(auditLog.userId, id))
      .orderBy(desc(auditLog.createdAt))
      .limit(PAGE_SIZE),
  ]);
  return {
    ...found,
    // The same rule as `hasPlus` above, on the rows that the page lists, so the
    // badge agrees with them when a change lands between the reads.
    hasPlus: purchases.some((row) => row.status === "active"),
    methods: methods.map((method) => method.providerId).toSorted(),
    activeSessions: sessions?.value ?? 0,
    purchases,
    history,
  };
}

export type Account = NonNullable<Awaited<ReturnType<typeof getAccount>>>;

export interface FindPurchasesParams {
  /** A purchase id, a Stripe payment id, or a Stripe customer id. */
  query?: string;
  unlinkedOnly?: boolean;
}

/** Purchases with the email address of their account, newest first. */
export function findPurchases(
  database: Database,
  { query = "", unlinkedOnly = false }: FindPurchasesParams = {},
) {
  const text = query.trim();
  return database
    .select({ purchase, email: user.email })
    .from(purchase)
    .leftJoin(user, eq(purchase.userId, user.id))
    .where(
      and(
        text
          ? or(
              eq(purchase.id, text),
              eq(purchase.stripePaymentId, text),
              eq(purchase.stripeCustomerId, text),
            )
          : undefined,
        unlinkedOnly ? isNull(purchase.userId) : undefined,
      ),
    )
    .orderBy(desc(purchase.createdAt))
    .limit(PAGE_SIZE * 2);
}

const LOG_PAGE_SIZE = PAGE_SIZE * 2;

/** The place of an entry in the log, where an older page starts. */
export interface LogCursor {
  createdAt: Date;
  id: string;
}

// Such as `1766300000000.<id>`. Entries can have the same time, so the id
// orders them too.
function formatLogCursor(entry: AuditEntry) {
  return `${entry.createdAt.getTime()}.${entry.id}`;
}

/** Reads a cursor from an address. Returns `undefined` if it is unusable. */
export function parseLogCursor(value = ""): LogCursor | undefined {
  const dot = value.indexOf(".");
  if (dot < 0) return;
  const time = value.slice(0, dot);
  const id = value.slice(dot + 1);
  // Up to 15 digits, so the time is a valid date.
  if (!/^\d{1,15}$/.test(time)) return;
  if (!id) return;
  return { createdAt: new Date(Number(time)), id };
}

/**
 * A page of changes, newest first, with the address of each account that still
 * exists. `older` is the cursor of the next page, if one exists.
 */
export async function getLog(database: Database, before?: LogCursor) {
  const rows = await database
    .select({ entry: auditLog, email: user.email })
    .from(auditLog)
    .leftJoin(user, eq(auditLog.userId, user.id))
    .where(
      before
        ? or(
            lt(auditLog.createdAt, before.createdAt),
            and(
              eq(auditLog.createdAt, before.createdAt),
              lt(auditLog.id, before.id),
            ),
          )
        : undefined,
    )
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    // One more row than the page shows tells whether an older page exists.
    .limit(LOG_PAGE_SIZE + 1);
  const page = rows.slice(0, LOG_PAGE_SIZE);
  const last = page.at(-1);
  const older =
    rows.length > LOG_PAGE_SIZE && last
      ? formatLogCursor(last.entry)
      : undefined;
  return { rows: page, older };
}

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
  | "unchanged";

interface LogEntry {
  action: AuditAction;
  staffEmail: string;
  reason: string;
  userId?: string | null;
  purchaseId?: string | null;
}

interface Query {
  toSQL: () => { sql: string; params: unknown[] };
}

/**
 * Saves a change and its log entry in one batch, which D1 runs as one
 * transaction. The entry is written only when the change touched a row, so a
 * change that lost a race to another one leaves no entry. Returns whether the
 * change touched a row.
 */
async function saveChange(database: Database, change: Query, entry: LogEntry) {
  // Drizzle 0.45 cannot batch a raw query with values, so the batch goes to D1
  // with the SQL that Drizzle writes for the change.
  const { sql: changeSql, params } = change.toSQL();
  const client = database.$client;
  const [result] = await client.batch([
    client.prepare(changeSql).bind(...params),
    client
      .prepare(
        `insert into audit_log
          (id, staff_email, action, user_id, purchase_id, reason)
        select ?, ?, ?, ?, ?, ? where changes() = 1`,
      )
      .bind(
        crypto.randomUUID(),
        entry.staffEmail,
        entry.action,
        entry.userId ?? null,
        entry.purchaseId ?? null,
        entry.reason,
      ),
  ]);
  return (result?.meta.changes ?? 0) > 0;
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

async function accountExists(database: Database, userId: string) {
  const found = await database
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, userId))
    .get();
  return !!found;
}

export interface GrantLicenseParams extends ChangeParams {
  userId: string;
  /**
   * The id of the new purchase, which the form brings. A second send of the
   * same form then adds no second license.
   */
  grantId: string;
}

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/;

/** Gives Plus to an account with no payment. */
export async function grantLicense(
  database: Database,
  { userId, grantId, staffEmail, reason }: GrantLicenseParams,
): Promise<ChangeResult> {
  const text = cleanReason(reason);
  if (!text) return { ok: false, error: "reason" };
  if (!UUID.test(grantId)) return { ok: false, error: "unchanged" };
  if (!(await accountExists(database, userId))) {
    return { ok: false, error: "account" };
  }
  const changed = await saveChange(
    database,
    database
      .insert(purchase)
      .values({ id: grantId, userId, grantReason: text })
      .onConflictDoNothing(),
    { action: "grant", staffEmail, reason: text, userId, purchaseId: grantId },
  );
  if (changed) return { ok: true };
  // A purchase has this id already. Only the same form sent again counts as
  // done, not a form with another account or another reason.
  const existing = await database
    .select({ userId: purchase.userId, grantReason: purchase.grantReason })
    .from(purchase)
    .where(eq(purchase.id, grantId))
    .get();
  if (existing?.userId !== userId) return { ok: false, error: "unchanged" };
  if (existing.grantReason !== text) return { ok: false, error: "unchanged" };
  return { ok: true };
}

export interface LinkPurchaseParams extends ChangeParams {
  userId: string;
  /** The purchase id or its Stripe payment id. */
  reference: string;
}

/** Links a purchase that has no account to this one. */
export async function linkPurchase(
  database: Database,
  { userId, reference, staffEmail, reason }: LinkPurchaseParams,
): Promise<ChangeResult> {
  const text = cleanReason(reason);
  if (!text) return { ok: false, error: "reason" };
  const id = reference.trim();
  if (!(await accountExists(database, userId))) {
    return { ok: false, error: "account" };
  }
  const found = id
    ? await database
        .select({ id: purchase.id, userId: purchase.userId })
        .from(purchase)
        .where(or(eq(purchase.id, id), eq(purchase.stripePaymentId, id)))
        .limit(2)
    : [];
  const [match] = found;
  if (!match) return { ok: false, error: "purchase" };
  // The same payment id can exist in both Stripe accounts.
  if (found.length > 1) return { ok: false, error: "ambiguous" };
  if (match.userId) return { ok: false, error: "linked" };
  const changed = await saveChange(
    database,
    database
      .update(purchase)
      .set({ userId })
      .where(and(eq(purchase.id, match.id), isNull(purchase.userId))),
    { action: "link", staffEmail, reason: text, userId, purchaseId: match.id },
  );
  // Another change linked it after the check above.
  if (!changed) return { ok: false, error: "linked" };
  return { ok: true };
}

export interface PurchaseChangeParams extends ChangeParams {
  purchaseId: string;
  /** The account that the page showed, which must still own the purchase. */
  userId: string;
}

/** Removes the account from a purchase. The purchase stays. */
export async function unlinkPurchase(
  database: Database,
  { purchaseId, userId, staffEmail, reason }: PurchaseChangeParams,
): Promise<ChangeResult> {
  const text = cleanReason(reason);
  if (!text) return { ok: false, error: "reason" };
  const changed = await saveChange(
    database,
    database
      .update(purchase)
      .set({ userId: null })
      .where(and(eq(purchase.id, purchaseId), eq(purchase.userId, userId))),
    { action: "unlink", staffEmail, reason: text, userId, purchaseId },
  );
  if (!changed) return { ok: false, error: "unchanged" };
  return { ok: true };
}

/**
 * Ends a license that staff granted by hand. A paid purchase ends with a refund
 * in Stripe instead.
 */
export async function revokeGrant(
  database: Database,
  { purchaseId, userId, staffEmail, reason }: PurchaseChangeParams,
): Promise<ChangeResult> {
  const text = cleanReason(reason);
  if (!text) return { ok: false, error: "reason" };
  const changed = await saveChange(
    database,
    database
      .update(purchase)
      .set({ status: "revoked" })
      .where(
        and(
          eq(purchase.id, purchaseId),
          eq(purchase.userId, userId),
          eq(purchase.status, "active"),
          isNotNull(purchase.grantReason),
        ),
      ),
    { action: "revoke", staffEmail, reason: text, userId, purchaseId },
  );
  if (!changed) return { ok: false, error: "unchanged" };
  return { ok: true };
}

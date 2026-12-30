/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import type Stripe from "stripe";
import type { ChangeParams, ChangeResult } from "./change-log.ts";
import {
  UUID,
  accountExists,
  cleanReason,
  saveChange,
  wasSent,
} from "./change-log.ts";
import type { Database } from "./database.ts";
import { logError } from "./log-error.ts";
import { isLicense } from "./prices.ts";
import { getPromotionState } from "./rules.ts";
import { promotion, user } from "./schema.ts";
import type { License } from "./stripe.ts";
import { getProductId } from "./stripe.ts";

export type Promotion = typeof promotion.$inferSelect;

/**
 * A promotion with its state now. The server sets the state, so a view that
 * hydrates later shows the same state as its HTML.
 */
export type ListedPromotion = Promotion & {
  state: ReturnType<typeof getPromotionState>;
};

function withState(item: Promotion): ListedPromotion {
  return { ...item, state: getPromotionState(item) };
}

/**
 * All promotions, newest first, with the email address of their account. The
 * list has no limit: staff create each promotion by hand, and only this page
 * can end one.
 */
export async function listPromotions(database: Database) {
  const rows = await database
    .select({ promotion, email: user.email })
    .from(promotion)
    .leftJoin(user, eq(promotion.userId, user.id))
    .orderBy(desc(promotion.createdAt));
  return rows.map((row) => ({ ...row, promotion: withState(row.promotion) }));
}

/** The promotions for one account, newest first. */
export async function listAccountPromotions(
  database: Database,
  userId: string,
) {
  const rows = await database
    .select()
    .from(promotion)
    .where(eq(promotion.userId, userId))
    .orderBy(desc(promotion.createdAt));
  return rows.map(withState);
}

export interface CreatePromotionParams extends ChangeParams {
  /** A value that the form brings, so a second send creates one promotion. */
  changeId: string;
  /** For this account only. */
  userId?: string;
  /** For the people who open a link with this code. */
  code?: string;
  /** A license, or empty for both. */
  license: string;
  percentOff: string;
  /** The last day of the promotion, as `YYYY-MM-DD` in UTC, or empty. */
  endsOn: string;
  /** How many checkouts can use it, or empty for no limit. */
  maxRedemptions: string;
}

// Letters, digits, dashes, and underscores, which a link keeps as they are.
const CODE = /^[A-Z\d][A-Z\d_-]{2,39}$/;

/** A whole number from 1 to `max`, or `null`. */
function parseWholeNumber(text: string, max: number) {
  const value = Number(text.trim());
  if (!Number.isInteger(value)) return null;
  if (value < 1) return null;
  if (value > max) return null;
  return value;
}

/** The end of a day in UTC, or `null` if the text is not a real date. */
function parseEndDay(text: string) {
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (year == null) return null;
  if (month == null) return null;
  if (day == null) return null;
  const start = new Date(Date.UTC(year, month - 1, day));
  // A date such as February 30 moves to another day.
  if (start.toISOString().slice(0, 10) !== text) return null;
  return new Date(Date.UTC(year, month - 1, day + 1));
}

/**
 * Creates a promotion in Stripe, then keeps it in D1 with its log entry. With
 * neither an account nor a code, it applies to everyone.
 */
export async function createPromotion(
  database: Database,
  stripe: Stripe | null,
  params: CreatePromotionParams,
): Promise<ChangeResult> {
  const { changeId, staffEmail } = params;
  const reason = cleanReason(params.reason);
  if (!reason) return { ok: false, error: "reason" };
  if (!stripe) return { ok: false, error: "stripeKey" };
  if (!UUID.test(changeId)) return { ok: false, error: "form" };
  // Empty for both licenses.
  let license: License | null = null;
  if (params.license) {
    if (!isLicense(params.license)) return { ok: false, error: "form" };
    license = params.license;
  }
  const userId = params.userId || null;
  const code = params.code?.trim().toUpperCase() || null;
  if (code && !CODE.test(code)) return { ok: false, error: "code" };
  // A promotion is for everyone, for one account, or for a code.
  if (code && userId) return { ok: false, error: "form" };
  const percentOff = parseWholeNumber(params.percentOff, 100);
  if (!percentOff) return { ok: false, error: "percent" };
  let expiresAt: Date | null = null;
  if (params.endsOn.trim()) {
    expiresAt = parseEndDay(params.endsOn.trim());
    if (!expiresAt) return { ok: false, error: "date" };
  }
  let maxRedemptions: number | null = null;
  if (params.maxRedemptions.trim()) {
    maxRedemptions = parseWholeNumber(params.maxRedemptions, 1_000_000);
    if (!maxRedemptions) return { ok: false, error: "limit" };
  }
  // A code names one promotion, also after it ends, so an old link never starts
  // to give another discount.
  const taken = code
    ? await database
        .select({ id: promotion.id })
        .from(promotion)
        .where(eq(promotion.code, code))
        .get()
    : undefined;
  // Stripe forgets an idempotency key after a day, so a form sent again stops
  // here, before Stripe. This check comes after the read above, so a send that
  // took the code before that read shows here too.
  if (await wasSent(database, changeId)) return { ok: false, error: "sent" };
  // These can change after a send, so a form sent again answers that it was
  // sent before, and not that its day passed or its account left.
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return { ok: false, error: "date" };
  }
  if (userId && !(await accountExists(database, userId))) {
    return { ok: false, error: "account" };
  }
  if (taken) return { ok: false, error: "codeTaken" };

  let created: Stripe.PromotionCode;
  try {
    const productId = license ? await getProductId(stripe, license) : null;
    const coupon = await stripe.coupons.create(
      {
        percent_off: percentOff,
        // The buyer sees this name at the checkout and on the invoice.
        name: `${percentOff}% off`,
        ...(productId && { applies_to: { products: [productId] } }),
      },
      { idempotencyKey: `${changeId}-coupon` },
    );
    created = await stripe.promotionCodes.create(
      {
        promotion: { type: "coupon", coupon: coupon.id },
        // Without a code, Stripe makes one that only the checkout uses.
        ...(code && { code }),
        ...(expiresAt && {
          expires_at: Math.floor(expiresAt.getTime() / 1000),
        }),
        ...(maxRedemptions && { max_redemptions: maxRedemptions }),
      },
      { idempotencyKey: `${changeId}-code` },
    );
  } catch (error) {
    logError("Stripe refused a promotion:", error);
    return { ok: false, error: "stripe" };
  }

  const changed = await saveChange(
    database,
    database
      .insert(promotion)
      .values({
        id: changeId,
        userId,
        code,
        license,
        percentOff,
        expiresAt,
        maxRedemptions,
        stripePromotionCodeId: created.id,
      })
      .onConflictDoNothing(),
    {
      id: changeId,
      action: "promotion",
      staffEmail,
      reason,
      userId,
      promotionId: changeId,
    },
  );
  if (changed) return { ok: true };
  // The same form sent twice at once: the other send saved this promotion.
  if (await wasSent(database, changeId)) return { ok: false, error: "sent" };
  // Only a taken code is left: another promotion took it first, so this one
  // must not apply.
  await stripe.promotionCodes
    .update(created.id, { active: false })
    .catch((error: unknown) => {
      logError("Stripe kept a promotion code active:", error);
    });
  return { ok: false, error: "codeTaken" };
}

export interface EndPromotionParams extends ChangeParams {
  promotionId: string;
}

/** Ends a promotion now, in Stripe and in D1. */
export async function endPromotion(
  database: Database,
  stripe: Stripe | null,
  { promotionId, staffEmail, reason: text }: EndPromotionParams,
): Promise<ChangeResult> {
  const reason = cleanReason(text);
  if (!reason) return { ok: false, error: "reason" };
  if (!stripe) return { ok: false, error: "stripeKey" };
  const found = await database
    .select()
    .from(promotion)
    .where(eq(promotion.id, promotionId))
    .get();
  if (!found) return { ok: false, error: "unchanged" };
  if (getPromotionState(found) === "ended") {
    return { ok: false, error: "unchanged" };
  }
  try {
    await stripe.promotionCodes.update(found.stripePromotionCodeId, {
      active: false,
    });
  } catch (error) {
    logError("Stripe refused to end a promotion:", error);
    return { ok: false, error: "stripe" };
  }
  const now = new Date();
  const changed = await saveChange(
    database,
    database
      .update(promotion)
      .set({ expiresAt: now })
      .where(
        and(
          eq(promotion.id, promotionId),
          or(isNull(promotion.expiresAt), gt(promotion.expiresAt, now)),
        ),
      ),
    {
      action: "end_promotion",
      staffEmail,
      reason,
      userId: found.userId,
      promotionId,
    },
  );
  if (!changed) return { ok: false, error: "unchanged" };
  return { ok: true };
}

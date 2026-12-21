/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { ChangeParams, ChangeResult } from "./change-log.ts";
import { cleanReason, findAccountId, saveChange } from "./change-log.ts";
import type { Database } from "./database.ts";
import { auditLog, invitation, purchase, seat, team, user } from "./schema.ts";

const owner = alias(user, "owner");
const buyer = alias(user, "buyer");

/** A team with its purchase, owner, seats, invitations, and history. */
export async function getTeam(database: Database, id: string) {
  // Not a batch: Drizzle reads the rows of a batch by column name, and the
  // first query has several columns named `id`.
  const [[found], seats, invitations, history] = await Promise.all([
    database
      .select({
        team,
        purchase,
        ownerEmail: owner.email,
        buyerEmail: buyer.email,
      })
      .from(team)
      .innerJoin(purchase, eq(purchase.id, team.purchaseId))
      .leftJoin(owner, eq(owner.id, team.ownerId))
      .leftJoin(buyer, eq(buyer.id, purchase.userId))
      .where(eq(team.id, id))
      .limit(1),
    database
      .select({ userId: seat.userId, email: user.email, since: seat.createdAt })
      .from(seat)
      .innerJoin(user, eq(user.id, seat.userId))
      .where(eq(seat.teamId, id))
      .orderBy(asc(seat.createdAt)),
    database
      .select()
      .from(invitation)
      .where(eq(invitation.teamId, id))
      .orderBy(asc(invitation.createdAt)),
    database
      .select()
      .from(auditLog)
      .where(eq(auditLog.teamId, id))
      .orderBy(desc(auditLog.createdAt)),
  ]);
  if (!found) return null;
  const now = Date.now();
  return {
    ...found,
    seats,
    invitations: invitations.map((item) => ({
      ...item,
      expired: item.expiresAt.getTime() <= now,
    })),
    history,
  };
}

export type Team = NonNullable<Awaited<ReturnType<typeof getTeam>>>;

/** The teams that an account owns or has a seat in. */
export function listAccountTeams(database: Database, userId: string) {
  const seatTeams = database
    .select({ teamId: seat.teamId })
    .from(seat)
    .where(eq(seat.userId, userId));
  return database
    .select({
      id: team.id,
      name: team.name,
      status: purchase.status,
      isOwner: sql<boolean>`${team.ownerId} = ${userId}`.mapWith(Boolean),
      hasSeat: sql<boolean>`${team.id} in ${seatTeams}`.mapWith(Boolean),
    })
    .from(team)
    .innerJoin(purchase, eq(purchase.id, team.purchaseId))
    .where(or(eq(team.ownerId, userId), inArray(team.id, seatTeams)))
    .orderBy(desc(team.createdAt));
}

export type AccountTeam = Awaited<ReturnType<typeof listAccountTeams>>[number];

export interface ChangeOwnerParams extends ChangeParams {
  teamId: string;
  /** The owner that the page showed, or empty for none. */
  ownerId: string;
  /** The email address or the id of the new owner. */
  newOwner: string;
}

/**
 * Makes another account the owner of a team, such as for an owner who wants to
 * delete the account, or a team that lost its owner. The seats stay.
 */
export async function changeOwner(
  database: Database,
  { teamId, ownerId, newOwner, staffEmail, reason: text }: ChangeOwnerParams,
): Promise<ChangeResult> {
  const reason = cleanReason(text);
  if (!reason) return { ok: false, error: "reason" };
  const newOwnerId = await findAccountId(database, newOwner);
  if (!newOwnerId) return { ok: false, error: "owner" };
  if (newOwnerId === ownerId) return { ok: false, error: "unchanged" };
  const changed = await saveChange(
    database,
    database
      .update(team)
      .set({ ownerId: newOwnerId })
      // The owner that the page showed, so a race leaves one winner. `is`
      // also matches a team with no owner.
      .where(
        and(eq(team.id, teamId), sql`${team.ownerId} is ${ownerId || null}`),
      ),
    { action: "owner", staffEmail, reason, userId: newOwnerId, teamId },
  );
  if (!changed) return { ok: false, error: "unchanged" };
  return { ok: true };
}

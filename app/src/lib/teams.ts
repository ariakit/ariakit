/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { SQL } from "drizzle-orm";
import { and, asc, eq, gt, inArray, ne, not, or, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { z } from "zod";
import { user } from "./auth-schema.ts";
import { invitation, purchase, seat, team } from "./db-schema.ts";
import type { Database } from "./fulfillment.ts";
import { TEAM_SIZE } from "./license.ts";
import { logError } from "./log-error.ts";
import type { Membership, Person, UserInvitation } from "./membership.ts";

type AnyDatabase = BaseSQLiteDatabase<"async", unknown>;

const INVITATION_LIFETIME = 7 * 24 * 60 * 60 * 1000;

const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

const nameSchema = z.string().trim().min(1).max(60);

/** A person who is signed in, as the session has it. */
export interface TeamUser {
  id: string;
  email: string;
  emailVerified: boolean;
}

/** Whether a person owns a team whose purchase is active. */
function ownsActiveTeam(teamId: string, ownerId: string) {
  return sql`exists (
    select 1 from ${team}
    join ${purchase} on ${purchase.id} = ${team.purchaseId}
    where ${team.id} = ${teamId} and ${team.ownerId} = ${ownerId}
    and ${purchase.status} = 'active'
  )`;
}

function hasSeat(teamId: string | SQL, userId: string) {
  return sql`exists (
    select 1 from ${seat}
    where ${seat.teamId} = ${teamId} and ${seat.userId} = ${userId}
  )`;
}

interface HasRoomParams {
  teamId: string;
  /** The address that needs the place, which its own invitation holds. */
  email: string;
  now: number;
}

/**
 * Whether a team has a place for an address. Each statement that adds a seat or
 * an invitation has this condition in itself, because two requests that count
 * first and write later could both take the last place.
 */
function hasRoom({ teamId, email, now }: HasRoomParams) {
  return sql`(
    (select count(*) from ${seat} where ${seat.teamId} = ${teamId})
    + (
      select count(*) from ${invitation}
      where ${invitation.teamId} = ${teamId}
      and ${invitation.email} <> ${email}
      and ${invitation.expiresAt} > ${now}
    )
  ) < ${TEAM_SIZE}`;
}

interface OwnerParams {
  teamId: string;
  /** The person who sends the request. Only the owner can change a team. */
  ownerId: string;
}

/**
 * The active teams of a person, with a seat or as the owner. Only the owner
 * sees the people of a team, because they have the addresses of other people.
 */
export async function getTeams(
  database: Database,
  userId: string,
  now = Date.now(),
) {
  const ownedIds = database
    .select({ id: team.id })
    .from(team)
    .innerJoin(purchase, eq(purchase.id, team.purchaseId))
    .where(and(eq(team.ownerId, userId), eq(purchase.status, "active")));
  // One batch, so that a person who accepts at the same time is in one of the
  // two lists, and so that many teams need no more queries than one.
  const [teams, seats, invitations] = await database.batch([
    database
      .select({
        id: team.id,
        name: team.name,
        owner: sql<boolean>`${team.ownerId} = ${userId}`.mapWith(Boolean),
        seat: sql<boolean>`${hasSeat(sql`${team.id}`, userId)}`.mapWith(
          Boolean,
        ),
        since: purchase.createdAt,
      })
      .from(team)
      .innerJoin(purchase, eq(purchase.id, team.purchaseId))
      .where(
        and(
          eq(purchase.status, "active"),
          // Each side reads an index, so this reads the teams of the person and
          // not all of them.
          sql`(${team.ownerId} = ${userId} or ${team.id} in (
            select ${seat.teamId} from ${seat} where ${seat.userId} = ${userId}
          ))`,
        ),
      )
      .orderBy(asc(team.createdAt)),
    database
      .select({ teamId: seat.teamId, id: seat.userId, email: user.email })
      .from(seat)
      .innerJoin(user, eq(user.id, seat.userId))
      .where(and(inArray(seat.teamId, ownedIds), ne(seat.userId, userId)))
      .orderBy(asc(seat.createdAt)),
    database
      .select({
        teamId: invitation.teamId,
        id: invitation.id,
        email: invitation.email,
        expiresAt: invitation.expiresAt,
      })
      .from(invitation)
      .where(inArray(invitation.teamId, ownedIds))
      .orderBy(asc(invitation.createdAt)),
  ]);
  return teams.map(({ since, ...item }): Membership => {
    const membership: Membership = { ...item, license: "team" };
    if (!item.owner) return membership;
    const people: Person[] = [];
    for (const { teamId, id, email, expiresAt } of invitations) {
      if (teamId !== item.id) continue;
      const expired = expiresAt.getTime() <= now;
      people.push({ id, email, status: expired ? "expired" : "invited" });
    }
    for (const { teamId, id, email } of seats) {
      if (teamId !== item.id) continue;
      people.push({ id, email, status: "member" });
    }
    return { ...membership, since: since.getTime(), people };
  });
}

/**
 * A short name of an invitation, which its email and the account page both
 * show. Two teams can have the same name, and the email leaves the name out.
 */
function getInvitationReference(invitationId: string) {
  return invitationId.slice(0, 6).toUpperCase();
}

export interface SentInvitation {
  email: string;
  reference: string;
}

export interface InviteParams extends OwnerParams {
  email: string;
}

export type InviteResult =
  | { ok: true; invitation: SentInvitation }
  | { ok: false; error: "email" | "team" | "member" | "full" };

/**
 * Invites an address to a team, which holds a place for 7 days. A second
 * invitation of the same address starts its 7 days again, so the owner can send
 * the email once more, also when the team is full.
 */
export async function inviteToTeam(
  database: AnyDatabase,
  { teamId, ownerId, email: text }: InviteParams,
  now = Date.now(),
): Promise<InviteResult> {
  const parsed = emailSchema.safeParse(text);
  if (!parsed.success) return { ok: false, error: "email" };
  const email = parsed.data;
  const isMember = sql`exists (
    select 1 from ${seat} join ${user} on ${user.id} = ${seat.userId}
    where ${seat.teamId} = ${teamId} and ${user.email} = ${email}
  )`;
  const expiresAt = new Date(now + INVITATION_LIFETIME);
  const [saved] = await database
    .insert(invitation)
    .select(
      sql`select ${crypto.randomUUID()}, ${teamId}, ${email},
          ${expiresAt.getTime()}, ${now}, ${ownerId}
          where ${ownsActiveTeam(teamId, ownerId)}
          and not ${isMember}
          and ${hasRoom({ teamId, email, now })}`,
    )
    .onConflictDoUpdate({
      target: [invitation.teamId, invitation.email],
      // The new owner of a team can send an invitation of the old one again.
      set: { expiresAt, invitedBy: ownerId },
    })
    .returning({ id: invitation.id });
  if (saved) {
    const reference = getInvitationReference(saved.id);
    return { ok: true, invitation: { email, reference } };
  }
  // Only for the text of the error. The statement above already decided. The
  // template around `isMember` keeps the names of its tables, which Drizzle
  // drops from the columns of a query on one table.
  const found = await database
    .select({ member: sql<boolean>`${isMember}`.mapWith(Boolean) })
    .from(team)
    .where(and(eq(team.id, teamId), ownsActiveTeam(teamId, ownerId)))
    .get();
  if (!found) return { ok: false, error: "team" };
  return { ok: false, error: found.member ? "member" : "full" };
}

export interface CancelInvitationParams extends OwnerParams {
  invitationId: string;
}

/**
 * Cancels an invitation, which frees its place at once. Returns whether the
 * invitation was still there.
 */
export async function cancelInvitation(
  database: AnyDatabase,
  { teamId, ownerId, invitationId }: CancelInvitationParams,
) {
  const canceled = await database
    .delete(invitation)
    .where(
      and(
        eq(invitation.id, invitationId),
        eq(invitation.teamId, teamId),
        ownsActiveTeam(teamId, ownerId),
      ),
    )
    .returning({ id: invitation.id });
  return canceled.length > 0;
}

/**
 * The invitations that a person can accept. An address that nobody confirmed
 * gets none, because anyone can sign up with the address of another person.
 */
export async function getUserInvitations(
  database: AnyDatabase,
  { email, emailVerified }: TeamUser,
  now = new Date(),
): Promise<UserInvitation[]> {
  if (!emailVerified) return [];
  const invitations = await database
    .select({ id: invitation.id, team: team.name, invitedBy: user.email })
    .from(invitation)
    .innerJoin(team, eq(team.id, invitation.teamId))
    .innerJoin(purchase, eq(purchase.id, team.purchaseId))
    .leftJoin(user, eq(user.id, invitation.invitedBy))
    .where(
      and(
        eq(invitation.email, email),
        gt(invitation.expiresAt, now),
        eq(purchase.status, "active"),
      ),
    )
    .orderBy(asc(invitation.createdAt));
  return invitations.map((item) => ({
    ...item,
    reference: getInvitationReference(item.id),
  }));
}

/**
 * Gives a person the seat that an invitation to their confirmed address holds.
 * Returns whether the person has a seat in the team now.
 */
export async function acceptInvitation(
  database: Database,
  { id: userId, email, emailVerified }: TeamUser,
  invitationId: string,
  now = Date.now(),
) {
  if (!emailVerified) return false;
  const found = await database
    .select({ teamId: invitation.teamId })
    .from(invitation)
    .where(and(eq(invitation.id, invitationId), eq(invitation.email, email)))
    .get();
  if (!found) return false;
  const { teamId } = found;
  // The owner can cancel the invitation after the read above.
  const isPending = sql`exists (
    select 1 from ${invitation}
    join ${team} on ${team.id} = ${invitation.teamId}
    join ${purchase} on ${purchase.id} = ${team.purchaseId}
    where ${invitation.id} = ${invitationId}
    and ${invitation.expiresAt} > ${now}
    and ${purchase.status} = 'active'
  )`;
  const [, , [saved]] = await database.batch([
    database
      .insert(seat)
      .select(
        sql`select ${crypto.randomUUID()}, ${teamId}, ${userId}, ${now}
            where ${isPending} and ${hasRoom({ teamId, email, now })}`,
      )
      .onConflictDoNothing(),
    database
      .delete(invitation)
      .where(and(eq(invitation.id, invitationId), hasSeat(teamId, userId))),
    database
      .select({ id: seat.id })
      .from(seat)
      .where(and(eq(seat.teamId, teamId), eq(seat.userId, userId))),
  ]);
  return !!saved;
}

/** Declines an invitation to the confirmed address of a person. */
export async function declineInvitation(
  database: AnyDatabase,
  { email, emailVerified }: TeamUser,
  invitationId: string,
) {
  if (!emailVerified) return;
  await database
    .delete(invitation)
    .where(and(eq(invitation.id, invitationId), eq(invitation.email, email)));
}

export interface RemoveSeatParams {
  teamId: string;
  /** The person who loses the seat. */
  userId: string;
  /** The person who sends the request: the same one, or the owner. */
  actorId: string;
}

/**
 * Frees a seat at once, and returns whether the person had one. A person can
 * always leave a team, and the owner of an active team can remove anyone. After
 * a refund the seats stay, because the team comes back when the refund fails.
 * An owner who frees their own seat still manages the team.
 */
export async function removeSeat(
  database: AnyDatabase,
  { teamId, userId, actorId }: RemoveSeatParams,
) {
  const removed = await database
    .delete(seat)
    .where(
      and(
        eq(seat.teamId, teamId),
        eq(seat.userId, userId),
        or(eq(seat.userId, actorId), ownsActiveTeam(teamId, actorId)),
      ),
    )
    .returning({ id: seat.id });
  return removed.length > 0;
}

/**
 * Gives the owner of a team a seat in it, such as after they freed their own.
 * Returns whether the owner has a seat now, and `false` for anyone else.
 */
export async function takeOwnerSeat(
  database: Database,
  { teamId, owner }: { teamId: string; owner: TeamUser },
  now = Date.now(),
) {
  const { id: ownerId, email } = owner;
  const [, , [saved]] = await database.batch([
    database
      .insert(seat)
      .select(
        sql`select ${crypto.randomUUID()}, ${teamId}, ${ownerId}, ${now}
            where ${ownsActiveTeam(teamId, ownerId)}
            and ${hasRoom({ teamId, email, now })}`,
      )
      .onConflictDoNothing(),
    // An invitation to the same address would hold a second place.
    database
      .delete(invitation)
      .where(
        and(
          eq(invitation.teamId, teamId),
          eq(invitation.email, email),
          hasSeat(teamId, ownerId),
        ),
      ),
    database
      .select({ id: seat.id })
      .from(seat)
      .where(
        and(
          eq(seat.teamId, teamId),
          eq(seat.userId, ownerId),
          ownsActiveTeam(teamId, ownerId),
        ),
      ),
  ]);
  return !!saved;
}

export interface PassTeamParams extends OwnerParams {
  newOwnerId: string;
}

/**
 * Makes a person with a seat the owner of a team. The old owner keeps the seat.
 * Returns whether the team changed.
 */
export async function passTeam(
  database: AnyDatabase,
  { teamId, ownerId, newOwnerId }: PassTeamParams,
) {
  const changed = await database
    .update(team)
    .set({ ownerId: newOwnerId })
    .where(
      and(
        eq(team.id, teamId),
        ownsActiveTeam(teamId, ownerId),
        hasSeat(teamId, newOwnerId),
      ),
    )
    .returning({ id: team.id });
  return changed.length > 0;
}

export interface RenameTeamParams extends OwnerParams {
  name: string;
}

/** Renames a team. Returns whether the name is valid and the team changed. */
export async function renameTeam(
  database: AnyDatabase,
  { teamId, ownerId, name }: RenameTeamParams,
) {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return false;
  const changed = await database
    .update(team)
    .set({ name: parsed.data })
    .where(and(eq(team.id, teamId), ownsActiveTeam(teamId, ownerId)))
    .returning({ id: team.id });
  return changed.length > 0;
}

const id = z.string().min(1).max(100);
const text = z.string().max(1000);

/** The body of a request that changes a team or answers an invitation. */
export const teamActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("invite"), teamId: id, email: text }),
  z.object({ action: z.literal("cancel"), teamId: id, invitationId: id }),
  z.object({ action: z.literal("remove"), teamId: id, userId: id }),
  z.object({ action: z.literal("takeSeat"), teamId: id }),
  z.object({ action: z.literal("pass"), teamId: id, userId: id }),
  z.object({ action: z.literal("rename"), teamId: id, name: text }),
  z.object({ action: z.literal("accept"), invitationId: id }),
  z.object({ action: z.literal("decline"), invitationId: id }),
]);

export type TeamAction = z.infer<typeof teamActionSchema>;

/** Why an action did not work. The pages have a text for each. */
export type TeamError =
  /** The person does not manage this team, or the team ended. */
  | "team"
  | "email"
  | "member"
  | "full"
  /** The invitation is there, but its email was not sent. */
  | "send"
  /** The new owner has no seat in the team. */
  | "owner"
  | "name"
  /** The person answered the invitation, or the owner canceled it before. */
  | "answered"
  /** The invitation of the person expired, or the owner canceled it. */
  | "invitation";

export interface RunTeamActionParams {
  database: Database;
  /** The person who sends the request. */
  user: TeamUser;
  action: TeamAction;
  /** Sends the email of an invitation. */
  sendInvitation: (invitation: SentInvitation) => Promise<void>;
}

/** Runs an action, and returns why it did not work, or `null` when it did. */
export async function runTeamAction({
  database,
  user,
  action,
  sendInvitation,
}: RunTeamActionParams): Promise<TeamError | null> {
  // The page of a former owner, or of a team that ended, can still be open.
  const getReason = async (
    teamId: string,
    error: TeamError | null,
    condition?: SQL,
  ) => {
    const owned = await database
      .select({ id: team.id })
      .from(team)
      .where(
        and(eq(team.id, teamId), ownsActiveTeam(teamId, user.id), condition),
      )
      .get();
    return owned ? error : "team";
  };
  switch (action.action) {
    case "invite": {
      const { teamId, email } = action;
      const params = { teamId, ownerId: user.id, email };
      const result = await inviteToTeam(database, params);
      if (!result.ok) return result.error;
      try {
        await sendInvitation(result.invitation);
        return null;
      } catch (error) {
        // The invitation stays, because it also shows in the account of the
        // person, and the owner can send the email again.
        logError("The email of an invitation was not sent:", error);
        return "send";
      }
    }
    case "cancel": {
      const { teamId, invitationId } = action;
      const params = { teamId, ownerId: user.id, invitationId };
      const canceled = await cancelInvitation(database, params);
      return canceled ? null : getReason(teamId, "answered");
    }
    case "remove": {
      const { teamId, userId } = action;
      const params = { teamId, userId, actorId: user.id };
      if (await removeSeat(database, params)) return null;
      if (userId === user.id) return null;
      // The person can have left before, which the owner wants too. The team
      // can also come back to this owner after the statement above, so this
      // checks the seat again.
      return getReason(teamId, null, not(hasSeat(teamId, userId)));
    }
    case "takeSeat": {
      const { teamId } = action;
      const taken = await takeOwnerSeat(database, { teamId, owner: user });
      return taken ? null : getReason(teamId, "full");
    }
    case "pass": {
      const { teamId, userId } = action;
      const params = { teamId, ownerId: user.id, newOwnerId: userId };
      const passed = await passTeam(database, params);
      return passed ? null : getReason(teamId, "owner");
    }
    case "rename": {
      const { teamId, name } = action;
      const params = { teamId, ownerId: user.id, name };
      const renamed = await renameTeam(database, params);
      return renamed ? null : getReason(teamId, "name");
    }
    case "accept": {
      const { invitationId } = action;
      const accepted = await acceptInvitation(database, user, invitationId);
      return accepted ? null : "invitation";
    }
    case "decline":
      await declineInvitation(database, user, action.invitationId);
      return null;
  }
}

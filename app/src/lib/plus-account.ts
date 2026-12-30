/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, eq, sql } from "drizzle-orm";
import { account } from "./auth-schema.ts";
import { getBillingCustomerId, hasPersonalLicense } from "./checkout.ts";
import { pendingCheckout, purchase, seat, team } from "./db-schema.ts";
import type { Database } from "./fulfillment.ts";
import { getLogins } from "./logins.ts";
import type {
  Membership,
  Person,
  PlusAccount,
  SignInMethods,
} from "./membership.ts";
import type { TeamUser } from "./teams.ts";
import { getOwnedTeam, getUserInvitations } from "./teams.ts";

async function getSignInMethods(
  database: Database,
  userId: string,
): Promise<SignInMethods> {
  const rows = await database
    .select({ id: account.providerId })
    .from(account)
    .where(eq(account.userId, userId));
  const ids = new Set(rows.map(({ id }) => id));
  return {
    providers: (["github", "google"] as const).filter((id) => ids.has(id)),
    password: ids.has("credential"),
  };
}

/** The seats and invitations of a team, without the owner. */
async function getPeople(database: Database, teamId: string, ownerId: string) {
  const found = await getOwnedTeam(database, { teamId, ownerId });
  // The team ended, or another person got it, during this request.
  if (!found) return [];
  const people = found.invitations.map(({ id, email, expired }): Person => ({
    id,
    email,
    status: expired ? "expired" : "invited",
  }));
  for (const { userId, email } of found.seats) {
    if (userId === ownerId) continue;
    people.push({ id: userId, email, status: "member" });
  }
  return people;
}

/** The active teams of a person, with a seat or as the owner. */
async function getTeams(database: Database, userId: string) {
  const teams = await database
    .select({
      id: team.id,
      name: team.name,
      owner: sql<boolean>`${team.ownerId} = ${userId}`.mapWith(Boolean),
      seat: sql<boolean>`exists (
        select 1 from ${seat}
        where ${seat.teamId} = ${team.id} and ${seat.userId} = ${userId}
      )`.mapWith(Boolean),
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
    .orderBy(team.createdAt);
  return Promise.all(
    teams.map(async (item): Promise<Membership> => {
      const membership: Membership = { ...item, license: "team" };
      if (!item.owner) return membership;
      const people = await getPeople(database, item.id, userId);
      return { ...membership, people };
    }),
  );
}

/** The payments of a person that wait for a bank. */
async function getPendingMemberships(
  database: Database,
  userId: string,
): Promise<Membership[]> {
  const rows = await database
    .select({ id: pendingCheckout.sessionId, license: pendingCheckout.license })
    .from(pendingCheckout)
    .where(eq(pendingCheckout.userId, userId))
    .orderBy(pendingCheckout.createdAt);
  return rows.map((row) => ({ ...row, pending: true }));
}

/** What the account page shows about a person. */
export async function getPlusAccount(
  database: Database,
  person: TeamUser,
): Promise<PlusAccount> {
  const userId = person.id;
  const [hasPersonal, teams, pending, invitations, logins, methods, customer] =
    await Promise.all([
      hasPersonalLicense(database, userId),
      getTeams(database, userId),
      getPendingMemberships(database, userId),
      getUserInvitations(database, person),
      getLogins(database, userId),
      getSignInMethods(database, userId),
      getBillingCustomerId(database, userId),
    ]);
  const personal: Membership[] = hasPersonal
    ? [{ id: "personal", license: "personal" }]
    : [];
  // The page shows the first one, unless its address names another one.
  const ownTeams = teams.filter(({ owner }) => owner);
  const otherTeams = teams.filter(({ owner }) => !owner);
  return {
    memberships: [...ownTeams, ...personal, ...otherTeams, ...pending],
    invitations,
    logins,
    methods,
    billing: !!customer,
  };
}

/** The membership that a purchase gave, by its id in `PlusAccount`. */
export async function getMembershipId(database: Database, purchaseId: string) {
  const found = await database
    .select({ id: team.id })
    .from(team)
    .where(eq(team.purchaseId, purchaseId))
    .get();
  return found?.id ?? "personal";
}

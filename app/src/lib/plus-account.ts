/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, eq } from "drizzle-orm";
import { account } from "./auth-schema.ts";
import { getBillingCustomerId, hasPersonalLicense } from "./checkout.ts";
import { pendingCheckout, team } from "./db-schema.ts";
import type { Database } from "./fulfillment.ts";
import { getLogins } from "./logins.ts";
import type { Membership, PlusAccount, SignInMethods } from "./membership.ts";
import type { TeamUser } from "./teams.ts";
import { getTeams, getUserInvitations } from "./teams.ts";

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

/** The payments of a person that wait for a bank. */
async function getPendingMemberships(
  database: Database,
  userId: string,
): Promise<Membership[]> {
  const rows = await database
    .select({ id: pendingCheckout.sessionId, license: pendingCheckout.license })
    .from(pendingCheckout)
    .where(
      and(
        eq(pendingCheckout.userId, userId),
        eq(pendingCheckout.status, "waiting"),
      ),
    )
    .orderBy(pendingCheckout.createdAt);
  return rows.map((row) => ({ ...row, pending: true }));
}

/** What the account page shows about a person. */
export async function getPlusAccount(
  database: Database,
  person: TeamUser,
): Promise<PlusAccount> {
  const userId = person.id;
  // Before the queries, so that a change after them is always newer.
  const readAt = Date.now();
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
    readAt,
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

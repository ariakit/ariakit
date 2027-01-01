/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { DatabaseSync } from "node:sqlite";
import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { account, session, user } from "./auth-schema.ts";
import type { QueryHook } from "./database.test-helper.ts";
import { createDatabase } from "./database.test-helper.ts";
import {
  customer,
  invitation,
  pendingCheckout,
  purchase,
  seat,
  team,
} from "./db-schema.ts";
import { getOwned, givesPlus } from "./membership.ts";
import { getMembershipId, getPlusAccount } from "./plus-account.ts";
import { hasPlus } from "./plus.ts";

function person(id: string) {
  return { id, email: `${id}@example.com`, emailVerified: true };
}

const empty = {
  memberships: [],
  invitations: [],
  logins: [],
  methods: { providers: [], password: false },
  billing: false,
  readAt: expect.any(Number),
};

const LATER = new Date(Date.now() + 60_000);

async function createPeople(client: DatabaseSync, onQuery?: QueryHook) {
  const database = createDatabase(client, onQuery);
  const people = ["ada", "bob", "cid"].map((id) => ({
    ...person(id),
    name: "",
  }));
  await database.insert(user).values(people);
  return database;
}

test("the account shows its licenses, its active teams, and its billing", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createPeople(client);
  expect(await getPlusAccount(database, person("ada"))).toEqual(empty);
  const createdAt = new Date("2026-01-02");
  await database.insert(purchase).values([
    { id: "mine", userId: "ada", grantReason: "A gift", createdAt },
    {
      id: "active",
      createdAt,
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_1",
      stripeCustomerId: "cus_ada",
      license: "team",
    },
    {
      id: "ended",
      userId: "bob",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_2",
      license: "team",
      status: "refunded",
    },
  ]);
  await database.insert(team).values([
    { id: "a", name: "Ada's team", ownerId: "ada", purchaseId: "active" },
    { id: "b", name: "Bob's team", ownerId: "bob", purchaseId: "ended" },
  ]);
  await database.insert(seat).values([
    { teamId: "a", userId: "bob" },
    { teamId: "b", userId: "ada" },
  ]);
  await database.insert(invitation).values([
    { id: "new", teamId: "a", email: "cid@example.com", expiresAt: LATER },
    {
      id: "old",
      teamId: "a",
      email: "dee@example.com",
      expiresAt: new Date(0),
    },
  ]);
  // The customer of Ada paid for the team, so its billing page has an invoice.
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });

  const adaTeam = { id: "a", license: "team", name: "Ada's team" };
  const since = createdAt.getTime();
  expect(await getPlusAccount(database, person("ada"))).toEqual({
    ...empty,
    memberships: [
      {
        ...adaTeam,
        owner: true,
        seat: false,
        since,
        people: [
          { id: "new", email: "cid@example.com", status: "invited" },
          { id: "old", email: "dee@example.com", status: "expired" },
          { id: "bob", email: "bob@example.com", status: "member" },
        ],
      },
      { id: "personal", license: "personal", since },
    ],
    billing: true,
  });
  // Only the owner sees the addresses of the team.
  expect(await getPlusAccount(database, person("bob"))).toEqual({
    ...empty,
    memberships: [{ ...adaTeam, owner: false, seat: true }],
  });
  expect(await getMembershipId(database, "active")).toBe("a");
  expect(await getMembershipId(database, "mine")).toBe("personal");

  // Staff link the purchase of Ada to Bob. Bob gets the team, and the billing
  // page of Ada stays with Ada.
  await database
    .update(purchase)
    .set({ userId: "bob" })
    .where(eq(purchase.id, "active"));
  await database.update(team).set({ ownerId: "bob" }).where(eq(team.id, "a"));
  expect(await getPlusAccount(database, person("bob"))).toMatchObject({
    billing: false,
  });
  expect(await getPlusAccount(database, person("ada"))).toMatchObject({
    billing: true,
  });
});

test("many teams need no more queries than none", async () => {
  using client = new DatabaseSync(":memory:");
  let count = 0;
  const database = await createPeople(client, async (time) => {
    if (time === "before") count++;
  });
  const read = async () => {
    count = 0;
    const { memberships } = await getPlusAccount(database, person("ada"));
    return { count, memberships };
  };
  const before = await read();
  const ids = ["a", "b", "c"];
  await database.insert(purchase).values(
    ids.map((id) => ({
      id,
      userId: "ada",
      grantReason: "A gift",
      license: "team" as const,
    })),
  );
  await database
    .insert(team)
    .values(
      ids.map((id) => ({ id, name: id, ownerId: "ada", purchaseId: id })),
    );
  await database.insert(seat).values([
    { teamId: "a", userId: "ada" },
    { teamId: "a", userId: "bob" },
    { teamId: "c", userId: "cid" },
  ]);
  await database.insert(invitation).values([
    { teamId: "c", email: "bob@example.com", expiresAt: LATER },
    { teamId: "b", email: "cid@example.com", expiresAt: LATER },
  ]);
  const after = await read();
  expect(after.count).toBe(before.count);
  const people = after.memberships.map(({ id, people = [] }) => [
    id,
    ...people.map(({ email, status }) => `${email} ${status}`),
  ]);
  expect(people).toEqual([
    ["a", "bob@example.com member"],
    ["b", "cid@example.com invited"],
    ["c", "bob@example.com invited", "cid@example.com member"],
  ]);
});

test("an account opens no billing page before a payment", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createPeople(client);
  // A checkout made the customer, and the buyer left.
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  expect(await getPlusAccount(database, person("ada"))).toEqual(empty);
});

test("the account shows the ways to sign in and the machines", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createPeople(client);
  const now = new Date();
  await database.insert(account).values(
    ["google", "credential", "github"].map((providerId) => ({
      id: providerId,
      accountId: `${providerId} ada`,
      providerId,
      userId: "ada",
      updatedAt: now,
    })),
  );
  const fields = { userId: "ada", expiresAt: LATER, updatedAt: now };
  await database.insert(session).values([
    { ...fields, id: "browser", token: "1" },
    {
      ...fields,
      id: "mac",
      token: "2",
      program: "cli",
      userAgent: "ariakit/3.0.0 (macOS)",
    },
  ]);
  expect(await getPlusAccount(database, person("ada"))).toMatchObject({
    methods: { providers: ["github", "google"], password: true },
    logins: [{ id: "mac", system: "macOS" }],
  });
  expect(await getPlusAccount(database, person("bob"))).toEqual(empty);
});

test("the account shows a payment that waits for a bank", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createPeople(client);
  await database.insert(pendingCheckout).values([
    { sessionId: "cs_1", userId: "ada", license: "team" },
    // These failed.
    { sessionId: "cs_2", userId: "ada", license: "team", status: "refused" },
    { sessionId: "cs_3", userId: "ada", license: "team", status: "notified" },
  ]);
  expect(await getPlusAccount(database, person("ada"))).toEqual({
    ...empty,
    memberships: [{ id: "cs_1", license: "team", pending: true }],
  });
});

test("the page and the server agree about who has Plus", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createPeople(client);
  await database.insert(purchase).values([
    { id: "team", userId: "ada", grantReason: "A gift", license: "team" },
    { id: "mine", userId: "cid", grantReason: "A gift" },
  ]);
  await database
    .insert(team)
    .values({ id: "a", name: "A", ownerId: "ada", purchaseId: "team" });
  const check = async () => {
    const people = ["ada", "bob", "cid"].map(async (id) => {
      const { memberships } = await getPlusAccount(database, person(id));
      const value = memberships.some(givesPlus);
      expect(value, id).toBe(await hasPlus(database, id));
      return value;
    });
    return Promise.all(people);
  };
  // Ada gave the own seat away, and the payment of Bob waits for a bank.
  await database
    .insert(pendingCheckout)
    .values({ sessionId: "cs_1", userId: "bob", license: "personal" });
  expect(await check()).toEqual([false, false, true]);
  await database.insert(seat).values([
    { teamId: "a", userId: "ada" },
    { teamId: "a", userId: "bob" },
  ]);
  expect(await check()).toEqual([true, true, true]);
});

test("a personal license adds nothing to one, or to a team of the person", () => {
  const seat = { id: "a", license: "team", owner: false, seat: true } as const;
  const own = { id: "b", license: "team", owner: true, seat: false } as const;
  const personal = { id: "personal", license: "personal" } as const;
  const waiting = { id: "cs_1", license: "team", pending: true } as const;
  expect(getOwned([])).toBe(null);
  // Another person can take the seat away.
  expect(getOwned([seat])).toBe(null);
  expect(getOwned([seat, personal])).toBe(personal);
  expect(getOwned([personal, own])).toBe(own);
  // Nobody pays twice for a team that waits for a bank.
  expect(getOwned([personal, seat, waiting])).toBe(waiting);
  expect(getOwned([own, waiting])).toBe(own);
});

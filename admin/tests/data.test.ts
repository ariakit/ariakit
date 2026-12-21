/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { env } from "cloudflare:workers";
import { expect, test } from "vitest";
import {
  findAccounts,
  getAccount,
  getOverview,
  grantLicense,
  linkPurchase,
  revokeGrant,
  unlinkPurchase,
} from "../src/data.ts";
import { seat, team, user } from "../src/schema.ts";
import {
  addPurchase,
  createTestDatabase,
  readLog,
  readPurchases,
  staffEmail,
} from "./helpers.ts";

const reason = "The buyer emailed support.";

test("a grant gives Plus once, and logs who did it and why", async () => {
  const database = await createTestDatabase();
  const grantId = crypto.randomUUID();
  const grant = (userId: string, text = reason) =>
    grantLicense(database, { userId, grantId, staffEmail, reason: text });
  expect(await grant("ada", " ")).toEqual({ ok: false, error: "reason" });
  expect(await grant("nobody")).toEqual({ ok: false, error: "account" });
  expect(await readPurchases(database)).toEqual([]);

  expect(await grant("ada")).toEqual({ ok: true });
  // A second send of the same form adds nothing.
  expect(await grant("ada")).toEqual({ ok: true });
  // The same id with another reason or account saved nothing of them.
  expect(await grant("ada", "Another reason.")).toEqual({
    ok: false,
    error: "unchanged",
  });
  expect(await grant("grace")).toEqual({ ok: false, error: "unchanged" });
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({
      id: grantId,
      userId: "ada",
      grantReason: reason,
      status: "active",
    }),
  ]);
  expect(await readLog(database)).toEqual([
    expect.objectContaining({
      action: "grant",
      staffEmail,
      userId: "ada",
      purchaseId: grantId,
      reason,
    }),
  ]);
  const [ada] = await findAccounts(database, "ADA@");
  expect(ada).toMatchObject({ id: "ada", hasPlus: true });
});

test("a change that touches no row writes no log entry", async () => {
  const database = await createTestDatabase();
  await addPurchase(database, {
    id: "paid",
    stripeAccount: "legacy",
    stripePaymentId: "pi_1",
  });
  const link = (userId: string, reference: string) =>
    linkPurchase(database, { userId, reference, staffEmail, reason });

  expect(await link("ada", "pi_unknown")).toEqual({
    ok: false,
    error: "purchase",
  });
  expect(await link("ada", "pi_1")).toEqual({ ok: true });
  // Another account cannot take it until someone unlinks it.
  expect(await link("grace", "paid")).toEqual({ ok: false, error: "linked" });
  const unlink = (userId: string) =>
    unlinkPurchase(database, {
      purchaseId: "paid",
      userId,
      staffEmail,
      reason,
    });
  expect(await unlink("grace")).toEqual({ ok: false, error: "unchanged" });
  expect(await unlink("ada")).toEqual({ ok: true });
  expect(await link("grace", "pi_1")).toEqual({ ok: true });

  // Only a grant can be revoked. A paid purchase ends with a refund.
  const revoke = (purchaseId: string) =>
    revokeGrant(database, { purchaseId, userId: "grace", staffEmail, reason });
  expect(await revoke("paid")).toEqual({ ok: false, error: "unchanged" });

  const log = await readLog(database);
  expect(log.map(({ action, userId }) => [action, userId])).toEqual([
    ["link", "ada"],
    ["unlink", "ada"],
    ["link", "grace"],
  ]);
});

test("a revoked grant ends Plus, and the same payment in two accounts needs the purchase ID", async () => {
  const database = await createTestDatabase();
  await grantLicense(database, {
    userId: "ada",
    grantId: crypto.randomUUID(),
    staffEmail,
    reason,
  });
  const [grant] = await readPurchases(database);
  const purchaseId = grant?.id ?? "";
  expect(await getAccount(database, "ada")).toMatchObject({
    hasPlus: true,
    purchases: [{ status: "active" }],
  });
  expect(
    await revokeGrant(database, {
      purchaseId,
      userId: "ada",
      staffEmail,
      reason,
    }),
  ).toEqual({
    ok: true,
  });
  expect(await getAccount(database, "ada")).toMatchObject({
    hasPlus: false,
    purchases: [{ status: "revoked" }],
  });

  await addPurchase(database, {
    id: "a",
    stripeAccount: "legacy",
    stripePaymentId: "pi_2",
  });
  await addPurchase(database, {
    id: "b",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_2",
  });
  const link = (reference: string) =>
    linkPurchase(database, { userId: "grace", reference, staffEmail, reason });
  expect(await link("pi_2")).toEqual({ ok: false, error: "ambiguous" });
  expect(await link("b")).toEqual({ ok: true });
});

test("a seat in a team with an active purchase gives Plus", async () => {
  const database = await createTestDatabase();
  await addPurchase(database, {
    id: "order",
    userId: "ada",
    grantReason: "A gift",
    license: "team",
  });
  await database.insert(team).values({
    id: "team",
    name: "A team",
    ownerId: "ada",
    purchaseId: "order",
  });
  await database
    .insert(user)
    .values({ id: "linus", name: "", email: "linus@example.com" });
  await database.insert(seat).values([
    { teamId: "team", userId: "grace" },
    { teamId: "team", userId: "linus" },
  ]);

  // Ada bought the team, but has no seat in it.
  expect(await getOverview(database)).toMatchObject({ withPlus: 2 });
  const accounts = await findAccounts(database);
  expect(accounts).toHaveLength(3);
  expect(accounts).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "ada", hasPlus: false }),
      expect.objectContaining({ id: "grace", hasPlus: true }),
      expect.objectContaining({ id: "linus", hasPlus: true }),
    ]),
  );
  expect(await getAccount(database, "ada")).toMatchObject({ hasPlus: false });
  expect(await getAccount(database, "grace")).toMatchObject({
    hasPlus: true,
    purchases: [],
  });

  // Grace also has a license of her own, and an unlinked purchase has no
  // person, so neither changes the count.
  await addPurchase(database, { userId: "grace", grantReason: "A gift" });
  await addPurchase(database, {
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
  });

  expect(await getOverview(database)).toMatchObject({ withPlus: 2 });
});

// A database that runs `write` once, right after its first read, so a test can
// change the rows between two reads. A batch reads with none of the methods
// that this watches, so a write lands only after a batch or between two reads
// outside of one.
function writeAfterFirstRead(d1: D1Database, write: () => Promise<unknown>) {
  let pending: (() => Promise<unknown>) | undefined = write;
  const watch = (statement: D1PreparedStatement): D1PreparedStatement =>
    new Proxy(statement, {
      get(target, key) {
        const value: unknown = Reflect.get(target, key);
        if (typeof value !== "function") return value;
        if (key === "bind") {
          return (...values: unknown[]) =>
            watch(Reflect.apply(value, target, values));
        }
        if (key !== "raw" && key !== "all" && key !== "first") {
          return value.bind(target);
        }
        return async (...args: unknown[]) => {
          const result: unknown = await Reflect.apply(value, target, args);
          const next = pending;
          pending = undefined;
          await next?.();
          return result;
        };
      },
    });
  return new Proxy(d1, {
    get(target, key) {
      const value: unknown = Reflect.get(target, key);
      if (typeof value !== "function") return value;
      if (key !== "prepare") return value.bind(target);
      return (query: string) => watch(Reflect.apply(value, target, [query]));
    },
  });
}

test("the Plus badge and the purchases of an account describe one moment", async () => {
  let revoked = false;
  // Another member of staff revokes the grant while the page loads.
  const database = await createTestDatabase(
    writeAfterFirstRead(env.DB, async () => {
      await env.DB.prepare("UPDATE purchase SET status = 'revoked'").run();
      revoked = true;
    }),
  );
  await addPurchase(database, { userId: "ada", grantReason: reason });

  const account = await getAccount(database, "ada");
  expect(account).not.toBeNull();
  expect(revoked).toBe(true);
  const active = account?.purchases.some((row) => row.status === "active");
  expect(account?.hasPlus).toBe(active);
});

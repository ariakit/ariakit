/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { team, user } from "../src/schema.ts";
import { changeOwner, getTeam, listAccountTeams } from "../src/teams.ts";
import { addTeam, createTestDatabase, readLog, staffEmail } from "./helpers.ts";

test("staff passes a team to another account by its address", async () => {
  const database = await createTestDatabase();
  await addTeam(database);
  await database
    .insert(user)
    .values({ id: "alan", name: "", email: "alan@example.com" });
  const params = {
    teamId: "team",
    ownerId: "ada",
    newOwner: " Grace@Example.com ",
    staffEmail,
    reason: "Ada leaves the company.",
  };
  expect(await changeOwner(database, params)).toEqual({ ok: true });
  // The page showed Ada, who no longer owns it.
  expect(await changeOwner(database, { ...params, newOwner: "alan" })).toEqual({
    ok: false,
    error: "unchanged",
  });
  expect(await changeOwner(database, { ...params, ownerId: "grace" })).toEqual({
    ok: false,
    error: "unchanged",
  });
  expect(
    await changeOwner(database, { ...params, newOwner: "nobody@example.com" }),
  ).toEqual({ ok: false, error: "owner" });

  const found = await getTeam(database, "team");
  expect(found).toMatchObject({
    team: { ownerId: "grace" },
    ownerEmail: "grace@example.com",
    buyerEmail: "ada@example.com",
    seats: [{ userId: "grace", email: "grace@example.com" }],
    invitations: [],
    history: [{ action: "owner", userId: "grace", teamId: "team" }],
  });
  expect(await readLog(database)).toHaveLength(1);
  expect(await listAccountTeams(database, "grace")).toEqual([
    expect.objectContaining({ id: "team", isOwner: true, hasSeat: true }),
  ]);
  expect(await listAccountTeams(database, "ada")).toEqual([]);
});

test("staff gives an owner to a team that has none", async () => {
  const database = await createTestDatabase();
  await addTeam(database);
  await database.update(team).set({ ownerId: null });
  expect(
    await changeOwner(database, {
      teamId: "team",
      ownerId: "",
      newOwner: "grace",
      staffEmail,
      reason: "The owner deleted the account.",
    }),
  ).toEqual({ ok: true });
  expect(await listAccountTeams(database, "grace")).toEqual([
    expect.objectContaining({ isOwner: true, hasSeat: true, status: "active" }),
  ]);
  expect(await getTeam(database, "missing")).toBeNull();
});

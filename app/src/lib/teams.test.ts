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
import { expect, test, vi } from "vitest";
import { user } from "./auth-schema.ts";
import type { QueryHook } from "./database.test-helper.ts";
import { createDatabase } from "./database.test-helper.ts";
import { invitation, purchase, seat, team } from "./db-schema.ts";
import { TEAM_SIZE } from "./license.ts";
import { hasPlus } from "./plus.ts";
import type { TeamAction } from "./teams.ts";
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  getTeams,
  getUserInvitations,
  inviteToTeam,
  passTeam,
  removeSeat,
  renameTeam,
  runTeamAction,
  takeOwnerSeat,
  teamActionSchema,
} from "./teams.ts";

const DAY = 24 * 60 * 60 * 1000;

const owner = { teamId: "team", ownerId: "ada" };

function person(id: string, emailVerified = true) {
  return { id, email: `${id}@example.com`, emailVerified };
}

/** Ada owns a team and has its first seat, as after a payment. */
async function createTeam(client: DatabaseSync, onQuery?: QueryHook) {
  const database = createDatabase(client, onQuery);
  await addPeople(database, ["ada", "bob", "cid"]);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
    license: "team",
  });
  await database.insert(team).values({
    id: "team",
    name: "ada's team",
    ownerId: "ada",
    purchaseId: "order",
  });
  await database.insert(seat).values({ teamId: "team", userId: "ada" });
  return database;
}

type TestDatabase = ReturnType<typeof createDatabase>;

async function addPeople(database: TestDatabase, ids: string[]) {
  await database
    .insert(user)
    .values(ids.map((id) => ({ ...person(id), name: "" })));
}

/** Gives seats to new people, until the team has this many. */
async function fillSeats(database: TestDatabase, count: number) {
  const current = await database.$count(seat);
  const ids = Array.from(
    { length: count - current },
    (_, index) => `member${index}`,
  );
  await addPeople(database, ids);
  await database
    .insert(seat)
    .values(ids.map((userId) => ({ teamId: "team", userId })));
}

/** What the owner of an active team sees about it. */
async function getOwnedTeam(
  database: TestDatabase,
  { teamId, ownerId }: typeof owner,
  now?: number,
) {
  const teams = await getTeams(database, ownerId, now);
  return teams.find(({ id, owner }) => owner && id === teamId) ?? null;
}

async function endTeam(database: TestDatabase) {
  await database
    .update(purchase)
    .set({ status: "refunded" })
    .where(eq(purchase.id, "order"));
}

/** Invites a person and returns the id of the invitation. */
async function invite(database: TestDatabase, id: string, now?: number) {
  const { email } = person(id);
  const result = await inviteToTeam(database, { ...owner, email }, now);
  expect(result).toMatchObject({ ok: true, invitation: { email } });
  const row = await database
    .select({ id: invitation.id })
    .from(invitation)
    .where(eq(invitation.email, email))
    .get();
  return row?.id ?? "";
}

test("a person with the invited address joins the team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const result = await inviteToTeam(database, {
    ...owner,
    email: " Bob@Example.com ",
  });
  expect(result).toMatchObject({
    ok: true,
    invitation: { email: "bob@example.com" },
  });
  expect(await getUserInvitations(database, person("cid"))).toEqual([]);
  // Anyone can sign up with the address of Bob.
  const stranger = person("bob", false);
  expect(await getUserInvitations(database, stranger)).toEqual([]);

  const invitations = await getUserInvitations(database, person("bob"));
  const id = invitations[0]?.id ?? "";
  expect(invitations).toEqual([
    {
      id,
      reference: id.slice(0, 6).toUpperCase(),
      team: "ada's team",
      invitedBy: "ada@example.com",
    },
  ]);
  expect(await acceptInvitation(database, person("cid"), id)).toBe(false);
  expect(await acceptInvitation(database, stranger, id)).toBe(false);
  expect(await hasPlus(database, "bob")).toBe(false);

  expect(await acceptInvitation(database, person("bob"), id)).toBe(true);
  expect(await hasPlus(database, "bob")).toBe(true);
  expect(await hasPlus(database, "cid")).toBe(false);
  expect(await getOwnedTeam(database, owner)).toEqual({
    id: "team",
    since: expect.any(Number),
    name: "ada's team",
    license: "team",
    owner: true,
    seat: true,
    people: [{ id: "bob", email: "bob@example.com", status: "member" }],
  });
  expect(
    await inviteToTeam(database, { ...owner, email: "bob@example.com" }),
  ).toEqual({ ok: false, error: "member" });
});

test("the email and the account name an invitation the same way", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  // Another owner has a team with the same name.
  await database.insert(purchase).values({
    id: "other",
    userId: "cid",
    grantReason: "A gift",
    license: "team",
  });
  await database.insert(team).values({
    id: "other",
    name: "ada's team",
    ownerId: "cid",
    purchaseId: "other",
  });
  const sendInvitation = async (teamId: string, ownerId: string) => {
    const { email } = person("bob");
    const result = await inviteToTeam(database, { teamId, ownerId, email });
    return result.ok ? result.invitation.reference : null;
  };
  const references = [
    await sendInvitation("team", "ada"),
    await sendInvitation("other", "cid"),
  ];
  expect(new Set(references).size).toBe(2);
  const invitations = await getUserInvitations(database, person("bob"));
  expect(invitations.map(({ reference }) => reference)).toEqual(references);
  // The second email of an invitation has the same reference.
  expect(await sendInvitation("team", "ada")).toBe(references[0]);
});

test("only the owner of an active team sees it and changes it", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  await database.insert(seat).values({ teamId: "team", userId: "bob" });
  const invitationId = await invite(database, "cid");
  const before = await getOwnedTeam(database, owner);

  // Each of these must change nothing.
  const expectRefusals = async (actor: { teamId: string; ownerId: string }) => {
    expect(await getOwnedTeam(database, actor)).toBe(null);
    expect(
      await inviteToTeam(database, { ...actor, email: "dan@example.com" }),
    ).toEqual({ ok: false, error: "team" });
    await cancelInvitation(database, { ...actor, invitationId });
    expect(await renameTeam(database, { ...actor, name: "Mine" })).toBe(false);
    expect(await passTeam(database, { ...actor, newOwnerId: "bob" })).toBe(
      false,
    );
  };
  await expectRefusals({ teamId: "team", ownerId: "bob" });
  await expectRefusals({ teamId: "another", ownerId: "ada" });
  const taken = { teamId: "team", owner: person("cid") };
  expect(await takeOwnerSeat(database, taken)).toBe(false);
  const remove = (userId: string, actorId: string) =>
    removeSeat(database, { teamId: "team", userId, actorId });
  expect(await remove("ada", "bob")).toBe(false);
  expect(await getOwnedTeam(database, owner)).toEqual(before);

  await endTeam(database);
  await expectRefusals(owner);
  expect(await getUserInvitations(database, person("cid"))).toEqual([]);
  expect(await acceptInvitation(database, person("cid"), invitationId)).toBe(
    false,
  );
  // The team comes back with these when the refund fails.
  expect(await remove("bob", "ada")).toBe(false);
  expect(await database.$count(seat)).toBe(2);
  expect(await database.$count(invitation)).toBe(1);
  expect(await remove("bob", "bob")).toBe(true);
});

test("an invitation needs an email address", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const long = `${"a".repeat(250)}@example.com`;
  for (const email of ["", "bob", "bob@", "a@b.co, c@d.co", long]) {
    expect(await inviteToTeam(database, { ...owner, email })).toEqual({
      ok: false,
      error: "email",
    });
  }
  expect(await database.$count(invitation)).toBe(0);
});

test("invitations at the same time stop at the size of the team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const results = await Promise.all(
    Array.from({ length: 2 * TEAM_SIZE }, (_, index) =>
      inviteToTeam(database, { ...owner, email: `new${index}@example.com` }),
    ),
  );
  const refused = results.filter((result) => !result.ok);
  expect(refused).toHaveLength(TEAM_SIZE + 1);
  expect(refused).toContainEqual({ ok: false, error: "full" });
  // Ada has the other place.
  expect(await database.$count(invitation)).toBe(TEAM_SIZE - 1);
});

test("an invitation holds a place for 7 days", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  await fillSeats(database, TEAM_SIZE - 1);
  const start = Date.now();
  const id = await invite(database, "bob", start);
  const late = start + 7 * DAY;
  const cid = { ...owner, email: "cid@example.com" };
  const full = { ok: false, error: "full" };
  expect(await inviteToTeam(database, cid, late - 1)).toEqual(full);

  // The owner can send the same invitation again, also in a full team.
  await invite(database, "bob", start + DAY);
  expect(await database.$count(invitation)).toBe(1);
  expect(await inviteToTeam(database, cid, late)).toEqual(full);

  const end = late + DAY;
  const invited = expect.objectContaining({ id, status: "invited" });
  const expired = expect.objectContaining({ id, status: "expired" });
  const before = await getOwnedTeam(database, owner, end - 1);
  expect(before?.people).toContainEqual(invited);
  const after = await getOwnedTeam(database, owner, end);
  expect(after?.people).toContainEqual(expired);
  const bob = person("bob");
  expect(await getUserInvitations(database, bob, new Date(end))).toEqual([]);
  expect(await acceptInvitation(database, bob, id, end)).toBe(false);

  // The place is free, and the expired invitation cannot take it back.
  await invite(database, "cid", end);
  expect(
    await inviteToTeam(database, { ...owner, email: bob.email }, end),
  ).toEqual(full);
});

test("a full team refuses an invitation that lost its place", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const id = await invite(database, "bob");
  // No action of the site makes this state, but staff can in the database.
  await fillSeats(database, TEAM_SIZE);
  expect(await acceptInvitation(database, person("bob"), id)).toBe(false);
  expect(await database.$count(seat)).toBe(TEAM_SIZE);
  expect(await database.$count(invitation)).toBe(1);
});

test("an invitation that the owner cancels during the answer gives no seat", async () => {
  using client = new DatabaseSync(":memory:");
  let cancel: (() => Promise<unknown>) | null = null;
  const database = await createTeam(client, async (time, sql) => {
    if (time !== "before") return;
    if (!sql.startsWith('insert into "seat"')) return;
    const run = cancel;
    cancel = null;
    await run?.();
  });
  const invitationId = await invite(database, "bob");
  cancel = () => cancelInvitation(database, { ...owner, invitationId });
  expect(await acceptInvitation(database, person("bob"), invitationId)).toBe(
    false,
  );
  expect(cancel).toBe(null);
  expect(await hasPlus(database, "bob")).toBe(false);
});

test("nobody can accept an invitation between the lists of a team", async () => {
  using client = new DatabaseSync(":memory:");
  let accept: (() => Promise<unknown>) | null = null;
  const database = await createTeam(client, async (time, sql) => {
    // If each list had its own query, the seats would be read by now.
    if (time !== "before") return;
    if (!/^select .* from "invitation"/.test(sql)) return;
    const run = accept;
    accept = null;
    await run?.();
  });
  const id = await invite(database, "bob");
  accept = () => acceptInvitation(database, person("bob"), id);
  const found = await getOwnedTeam(database, owner);
  // One batch leaves no moment between the lists for the acceptance.
  expect(accept).not.toBe(null);
  expect(found?.people?.map(({ email }) => email)).toEqual(["bob@example.com"]);
});

test("a person accepts an invitation twice and gets one seat", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const id = await invite(database, "bob");
  const accept = () => acceptInvitation(database, person("bob"), id);
  expect(await Promise.all([accept(), accept()])).toEqual([true, true]);
  expect(await database.$count(seat, eq(seat.userId, "bob"))).toBe(1);
});

test("only the invited person declines an invitation", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const id = await invite(database, "bob");
  await declineInvitation(database, person("cid"), id);
  await declineInvitation(database, person("bob", false), id);
  expect(await database.$count(invitation)).toBe(1);
  await declineInvitation(database, person("bob"), id);
  expect(await database.$count(invitation)).toBe(0);
});

test("a person leaves a team, and the owner removes a person", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  await database.insert(seat).values([
    { teamId: "team", userId: "bob" },
    { teamId: "team", userId: "cid" },
  ]);
  const remove = (userId: string, actorId: string) =>
    removeSeat(database, { teamId: "team", userId, actorId });
  await remove("cid", "bob");
  expect(await hasPlus(database, "cid")).toBe(true);
  await remove("cid", "ada");
  expect(await hasPlus(database, "cid")).toBe(false);
  await remove("bob", "bob");
  expect(await hasPlus(database, "bob")).toBe(false);
  expect(await hasPlus(database, "ada")).toBe(true);
});

test("the owner frees their seat and takes a free one again", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  await removeSeat(database, { teamId: "team", userId: "ada", actorId: "ada" });
  expect(await hasPlus(database, "ada")).toBe(false);
  await fillSeats(database, TEAM_SIZE - 1);
  await invite(database, "bob");
  const params = { teamId: "team", owner: person("ada") };
  expect(await takeOwnerSeat(database, params)).toBe(false);

  await cancelInvitation(database, {
    ...owner,
    invitationId: (await database.select().from(invitation).get())?.id ?? "",
  });
  // An invitation to the owner holds the place that the owner takes.
  await invite(database, "ada");
  expect(await takeOwnerSeat(database, params)).toBe(true);
  expect(await takeOwnerSeat(database, params)).toBe(true);
  expect(await database.$count(seat)).toBe(TEAM_SIZE);
  expect(await database.$count(invitation)).toBe(0);
});

test("the owner passes the team to a person with a seat", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  await database.insert(seat).values({ teamId: "team", userId: "bob" });
  expect(await passTeam(database, { ...owner, newOwnerId: "cid" })).toBe(false);
  expect(await passTeam(database, { ...owner, newOwnerId: "bob" })).toBe(true);
  expect(await getOwnedTeam(database, owner)).toBe(null);
  expect(
    await getOwnedTeam(database, { teamId: "team", ownerId: "bob" }),
  ).toMatchObject({ seat: true, people: [{ id: "ada" }] });
});

test("the owner renames the team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const rename = (name: string) => renameTeam(database, { ...owner, name });
  expect(await rename("  ")).toBe(false);
  expect(await rename("a".repeat(61))).toBe(false);
  expect(await rename(" Design systems ")).toBe(true);
  expect(await getOwnedTeam(database, owner)).toMatchObject({
    name: "Design systems",
  });
});

test("an action of a request has the rights of the person who sends it", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const sent: string[] = [];
  const run = (id: string, action: TeamAction) =>
    runTeamAction({
      database,
      user: person(id),
      action: teamActionSchema.parse(action),
      sendInvitation: async ({ email }) => void sent.push(email),
    });
  const teamId = "team";
  const invite: TeamAction = {
    action: "invite",
    teamId,
    email: "bob@example.com",
  };
  const getInvitationId = async () =>
    (await database.select().from(invitation).get())?.id ?? "";

  expect(await run("bob", invite)).toBe("team");
  expect(await run("ada", { ...invite, email: "bob" })).toBe("email");
  expect(sent).toEqual([]);
  expect(await run("ada", invite)).toBe(null);
  expect(sent).toEqual(["bob@example.com"]);

  let invitationId = await getInvitationId();
  expect(await run("bob", { action: "cancel", teamId, invitationId })).toBe(
    "team",
  );
  expect(await run("cid", { action: "accept", invitationId })).toBe(
    "invitation",
  );
  await run("bob", { action: "decline", invitationId });
  expect(await database.$count(invitation)).toBe(0);
  await run("ada", invite);
  invitationId = await getInvitationId();
  const cancel: TeamAction = { action: "cancel", teamId, invitationId };
  expect(await run("ada", cancel)).toBe(null);
  expect(await run("ada", cancel)).toBe("answered");
  await run("ada", invite);
  invitationId = await getInvitationId();
  expect(await run("bob", { action: "accept", invitationId })).toBe(null);
  expect(await run("ada", invite)).toBe("member");
  // Ada still sees the invitation on an old page. Bob keeps the seat.
  expect(await run("ada", { action: "cancel", teamId, invitationId })).toBe(
    "answered",
  );
  expect(await hasPlus(database, "bob")).toBe(true);

  expect(await run("bob", { action: "rename", teamId, name: "B" })).toBe(
    "team",
  );
  expect(await run("ada", { action: "rename", teamId, name: " " })).toBe(
    "name",
  );
  expect(await run("ada", { action: "rename", teamId, name: "A" })).toBe(null);
  const removeAda: TeamAction = { action: "remove", teamId, userId: "ada" };
  expect(await run("bob", removeAda)).toBe("team");
  expect(await hasPlus(database, "ada")).toBe(true);
  expect(await run("ada", removeAda)).toBe(null);
  expect(await hasPlus(database, "ada")).toBe(false);
  // A second tab can send it again, and a person can leave before that.
  expect(await run("ada", removeAda)).toBe(null);
  expect(await run("ada", { ...removeAda, userId: "cid" })).toBe(null);
  expect(await run("ada", { action: "takeSeat", teamId })).toBe(null);
  expect(await hasPlus(database, "ada")).toBe(true);

  expect(await run("ada", { action: "pass", teamId, userId: "cid" })).toBe(
    "owner",
  );
  expect(await run("bob", { action: "pass", teamId, userId: "bob" })).toBe(
    "team",
  );
  expect(await run("cid", { action: "takeSeat", teamId })).toBe("team");
  // Bob has a seat, but only the owner takes one here.
  expect(await run("bob", { action: "takeSeat", teamId })).toBe("team");
  expect(await run("ada", { action: "pass", teamId, userId: "bob" })).toBe(
    null,
  );
  expect(await getOwnedTeam(database, { teamId, ownerId: "bob" })).toEqual({
    id: "team",
    since: expect.any(Number),
    name: "A",
    license: "team",
    owner: true,
    seat: true,
    people: [{ id: "ada", email: "ada@example.com", status: "member" }],
  });
});

test("a removal that changed nothing does not succeed when the team comes back", async () => {
  using client = new DatabaseSync(":memory:");
  let passBack: (() => Promise<unknown>) | null = null;
  const database = await createTeam(client, async (time, sql) => {
    if (time !== "after") return;
    if (!sql.startsWith('delete from "seat"')) return;
    const run = passBack;
    passBack = null;
    await run?.();
  });
  await database.insert(seat).values({ teamId: "team", userId: "bob" });
  await passTeam(database, { ...owner, newOwnerId: "bob" });
  passBack = () =>
    passTeam(database, { teamId: "team", ownerId: "bob", newOwnerId: "ada" });
  const error = await runTeamAction({
    database,
    user: person("ada"),
    action: { action: "remove", teamId: "team", userId: "bob" },
    sendInvitation: async () => {},
  });
  expect(passBack).toBe(null);
  expect(await getOwnedTeam(database, owner)).not.toBe(null);
  expect(await hasPlus(database, "bob")).toBe(true);
  expect(error).toBe("team");
});

test("an invitation stays when its email does not go out", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const error = await runTeamAction({
    database,
    user: person("ada"),
    action: { action: "invite", teamId: "team", email: "bob@example.com" },
    sendInvitation: async ({ email }) => {
      throw new Error(`No answer about ${email}`);
    },
  });
  expect(error).toBe("send");
  expect(await getUserInvitations(database, person("bob"))).toHaveLength(1);
  expect(log.mock.calls).toEqual([
    [
      "The email of an invitation was not sent: No answer about (email address)",
    ],
  ]);
  log.mockRestore();
});

test("an invitation stays when the person who sent it deletes the account", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createTeam(client);
  await inviteToTeam(database, { ...owner, email: "bob@example.com" });
  const getSender = async () => {
    const [found] = await getUserInvitations(database, person("bob"));
    return found?.invitedBy;
  };
  expect(await getSender()).toBe("ada@example.com");
  await database.delete(user).where(eq(user.id, "ada"));
  expect(await getSender()).toBe(null);
});

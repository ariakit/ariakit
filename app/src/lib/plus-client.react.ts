/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { TEAM_SIZE } from "./license.ts";
import type { PlusAccount } from "./membership.ts";
import type { TeamAction, TeamError } from "./teams.ts";

// The answer can also get lost after the change.
export const UNKNOWN_ERROR_TEXT =
  "We do not know if this worked. Reload the page to check.";

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object";
}

// A connection can stop without an error, and a person must hear about it.
const TIMEOUT = 30 * 1000;

/** `fetch` that fails when the answer takes too long. */
export function fetchInTime(url: string, init: RequestInit = {}) {
  const signals = [AbortSignal.timeout(TIMEOUT), init.signal ?? []].flat();
  return fetch(url, { ...init, signal: AbortSignal.any(signals) });
}

async function post(url: string, body: unknown) {
  const response = await fetchInTime(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const answer: unknown = await response.json().catch(() => null);
  return { ok: response.ok, answer: isObject(answer) ? answer : {} };
}

function isPlusAccount(value: unknown): value is PlusAccount {
  return isObject(value) && "memberships" in value && "invitations" in value;
}

/**
 * Reads what the account has now. Returns `null` when the server did not tell,
 * and `"signedOut"` when the person is signed out, or is another one now.
 */
export async function readAccount(
  userId: string,
  signal?: AbortSignal,
): Promise<PlusAccount | "signedOut" | null> {
  try {
    const response = await fetchInTime("/api/plus/account", { signal });
    if (response.status === 401) return "signedOut";
    const answer: unknown = await response.json();
    if (!response.ok || !isObject(answer)) return null;
    if (answer.userId !== userId) return "signedOut";
    return isPlusAccount(answer.account) ? answer.account : null;
  } catch {
    return null;
  }
}

const teamErrorText: Record<TeamError, string> = {
  team: "You do not manage this team anymore, or the team ended.",
  email: "Enter an email address, such as grace@example.com.",
  member: "This person already has a seat.",
  full: `All ${TEAM_SIZE} seats are taken. Remove a person or cancel an invitation first.`,
  send: "The invitation is saved, but we could not send the email. Send it again from the list.",
  owner: "This person does not have a seat anymore.",
  name: "Enter a name of up to 60 characters.",
  answered: "This invitation is not open anymore.",
  invitation: "This invitation does not work anymore. Ask for a new one.",
};

function isTeamError(value: unknown): value is TeamError {
  return typeof value === "string" && Object.hasOwn(teamErrorText, value);
}

/** Sends an action of a team, and returns the text of what went wrong. */
export async function sendTeamAction(action: TeamAction) {
  try {
    const { ok, answer } = await post("/api/plus/team", action);
    if (ok) return null;
    if (isTeamError(answer.error)) return teamErrorText[answer.error];
  } catch {
    // The text below is for this too.
  }
  return UNKNOWN_ERROR_TEXT;
}

/** Signs out a machine, and returns the text of what went wrong. */
export async function endLogin(id: string) {
  try {
    const { ok } = await post("/api/plus/logins", { action: "end", id });
    return ok ? null : UNKNOWN_ERROR_TEXT;
  } catch {
    return UNKNOWN_ERROR_TEXT;
  }
}

export interface CompletedCheckout {
  result: "paid" | "processing";
  membershipId: string;
  account: PlusAccount;
}

/** Gives the license of a payment. Returns `null` when nobody knows yet. */
export async function completeCheckout(
  sessionId: string,
): Promise<CompletedCheckout | null> {
  try {
    const { ok, answer } = await post("/api/plus/complete", { sessionId });
    const { status, membershipId, account } = answer;
    if (!ok || !isPlusAccount(account)) return null;
    if (status !== "paid" && status !== "processing") return null;
    if (typeof membershipId !== "string") return null;
    return { result: status, membershipId, account };
  } catch {
    return null;
  }
}

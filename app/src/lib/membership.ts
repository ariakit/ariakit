/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { License } from "./license.ts";
import { licenses, TEAM_SIZE } from "./license.ts";
import type { Login } from "./logins.ts";

/** A person with a seat in a team, or with an invitation to it. */
export interface Person {
  /** The id of the account, or of the invitation. */
  id: string;
  email: string;
  status: "member" | "invited" | "expired";
}

/** A license of a person, or a seat in the team of another person. */
export interface Membership {
  /** The id of the team, or `personal`. */
  id: string;
  license: License;
  /** The name of the team. */
  name?: string;
  /** Whether the person manages the team. */
  owner?: boolean;
  /** Whether the person has a seat. The owner can give it away. */
  seat?: boolean;
  /** The other people. Only the owner sees them. */
  people?: Person[];
  /**
   * When the person paid or got the license, in milliseconds. A seat in the
   * team of another person has none.
   */
  since?: number;
  /** The payment waits for a bank, so the license did not start yet. */
  pending?: boolean;
}

/** What a person sees about an invitation to a team. */
export interface UserInvitation {
  id: string;
  /** Tells two invitations apart. The email has it too. */
  reference: string;
  team: string;
  /**
   * The address of the person who sent it, who can have passed the team to
   * another person since. Empty when that account is gone.
   */
  invitedBy: string | null;
}

/** The ways that an account can sign in, besides an emailed code. */
export interface SignInMethods {
  providers: ("github" | "google")[];
  password: boolean;
}

/** What the account page shows. */
export interface PlusAccount {
  /** The active licenses and teams, and the payments that wait for a bank. */
  memberships: Membership[];
  invitations: UserInvitation[];
  /** The machines where a program uses the account. */
  logins: Login[];
  methods: SignInMethods;
  /** Whether Stripe has invoices for the account. */
  billing: boolean;
  /** When the server read all this, so that a late answer replaces nothing. */
  readAt: number;
}

/**
 * Whether a license gives Ariakit Plus to the person now, as `plusUserIds`
 * decides. The owner of a team can be without a seat.
 */
export function givesPlus({ license, seat, pending }: Membership) {
  if (pending) return false;
  return license === "personal" || !!seat;
}

/** The seats that are taken. An invitation holds one until it expires. */
export function countSeats({ license, seat, people = [] }: Membership) {
  if (license === "personal") return 1;
  const held = people.filter((person) => person.status !== "expired");
  return held.length + (seat ? 1 : 0);
}

export function isTeamFull(team: Membership) {
  return countSeats(team) >= TEAM_SIZE;
}

/**
 * What a person has already, when a personal license would add nothing to it: a
 * personal license, or a team that the person owns. A seat in the team of
 * another person can end at any time, so it does not count. One that waits for
 * a bank counts, so that nobody pays for it twice, and comes last.
 */
export function getOwned(memberships: Membership[]): Membership | null {
  const isOwnTeam = ({ license, owner, pending }: Membership) =>
    license === "team" && (owner || pending);
  return (
    memberships.find(isOwnTeam) ??
    memberships.find(({ license }) => license === "personal") ??
    null
  );
}

/** The licenses that a person can still buy. A team is always one of them. */
export function getBuyable(memberships: Membership[]) {
  const owned = getOwned(memberships);
  return licenses.filter((license) => license === "team" || !owned);
}

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Client } from "ariakit/protocol";
import type { License } from "./license.ts";
import type { PlusAccount } from "./membership.ts";
import type { Offer } from "./offer.ts";
import type { Place, PlaceParams } from "./plus-place.ts";

export interface SignInError {
  /** The field that the error is about, or the form. */
  field: "email" | "password" | "code" | "form";
  text: string;
}

/** The sign-in that a person started. */
export interface SignInState {
  /** The address that the person entered, or nothing. */
  email: string;
  /** When the last email with a code went out, in milliseconds. */
  sentAt: number | null;
  error: SignInError | null;
}

/** The answer of a person to a program that asks for a sign-in. */
export type DeviceAnswer = "approved" | "denied";

/** What the page of a program shows. */
export type DeviceState =
  /** The person opened the page without the code in the link. */
  | { type: "form" }
  | {
      type: "question";
      code: string;
      client?: Client;
      system?: string;
      /** The name of the country. */
      country?: string;
      answer: DeviceAnswer | null;
    }
  /** The code was used, is too old, or has a mistake. */
  | { type: "gone" }
  /** The code is open in another account, which can have answered it. */
  | { type: "taken" | "answered" }
  | { type: "error"; text: string };

/** What a page shows once, such as after the return from a bank. */
export interface Flash {
  /** How a payment ended. */
  result?: "paid" | "processing";
  /** What the payment gave. */
  membershipId?: string;
  /** The account that paid, which can be another one than the current one. */
  buyerId?: string;
  /** The person tried to buy this license, and has it already. */
  duplicate?: License;
  problem?: PageProblem;
}

export type PageProblem =
  /** The buyer came back from a bank and did not pay. */
  | "open"
  /** Stripe does not know the payment. */
  | "payment"
  /** The buyer can have paid, and the server could not save it yet. */
  | "unconfirmed"
  /** The invitation ended before the person accepted it. */
  | "invitation"
  /** The page of Stripe with the invoices did not open. */
  | "billing"
  /** The person took longer to sign in than the code works. */
  | "expired";

/** What the server read for a page. The browser gets it with the page. */
export interface ServedPage {
  origin: string;
  /** The page of the site that led here, when this is a new document. */
  sitePath: string | null;
  /** In milliseconds, so that the server and the browser show the same time. */
  now: number;
  place: Place;
  params: PlaceParams;
  user: { id: string; email: string } | null;
  signIn: SignInState;
  /** Only for a person who is signed in. */
  account: PlusAccount | null;
  /** A license without a price is not on sale here. */
  offers: Offer[];
  /** Why the code in the address takes nothing off. */
  codeProblem: "ended" | "unknown" | null;
  flash: Flash;
  device: DeviceState | null;
  /** The server could not read the page. */
  failed: boolean;
}

/** The value of `action` in a form of the sign-in that sends an email. */
export const SEND_CODE_ACTION = "send-code";

/** The time at which the first promotion of a page ends, in milliseconds. */
export function getPromotionEnd(offers: Offer[]) {
  const times = offers.flatMap(({ promotion }) => promotion?.endsAt ?? []);
  return times.length ? Math.min(...times) : null;
}

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useSyncExternalStore } from "react";

/** What the corner of the top bar shows on the pages of a person. */
export interface CornerState {
  /** The address of the person who is signed in. */
  email: string | null;
  /** Leads to the account, on a page that is not the account itself. */
  accountHref: string | null;
  /** Leads to the sign-in with another account, while a buyer can change it. */
  changeHref: string | null;
  /** Leads to the sign-in, on a page where a visitor does not see it yet. */
  signInHref: string | null;
}

interface Corner extends CornerState {
  /** Signs the person out, and returns the text of an error. */
  signOut: () => Promise<string | null>;
}

// The top bar and the page are two islands, which share only their modules. The
// page knows first when something changes, such as after a payment.
let corner: Corner | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The page tells the corner about each change, and `null` when it is gone. */
export function setCorner(next: Corner | null) {
  corner = next;
  for (const listener of listeners) {
    listener();
  }
}

/** Returns what the page said last, or `null` before its script runs. */
export function useCorner() {
  return useSyncExternalStore(
    subscribe,
    () => corner,
    () => null,
  );
}

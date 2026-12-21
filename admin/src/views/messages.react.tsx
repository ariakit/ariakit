/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";
import { CircleCheckIcon } from "lucide-react";
import type { ChangeError } from "../data.ts";
import { MAX_REASON_LENGTH } from "../data.ts";

// A change redirects to its page with one of these codes, so a reload does not
// send the form again. The page can open again after later changes, so each
// message tells what the change did, and the badges tell the current state.
export const doneMessages = {
  grant: "A license was granted.",
  link: "The purchase was linked to this account.",
  unlink: "The purchase was unlinked. It was not deleted.",
  revoke: "The license was revoked.",
} as const;

export type DoneCode = keyof typeof doneMessages;

export const errorMessages: Record<ChangeError, string> = {
  reason: `Write a reason of up to ${MAX_REASON_LENGTH} characters.`,
  account: "This account does not exist anymore.",
  purchase: "No purchase has this ID.",
  ambiguous: "Two purchases have this payment ID. Use the purchase ID instead.",
  linked: "This purchase already belongs to an account. Unlink it there first.",
  unchanged: "Nothing changed. Reload the page to see the current state.",
};

/** The result of the last change in a few words, for the title of the page. */
export function getResultTitle(done: string | null, error: string | null) {
  if (isErrorCode(error)) return "Nothing was saved";
  if (isDoneCode(done)) return doneMessages[done];
  return null;
}

export function isDoneCode(code: string | null): code is DoneCode {
  return !!code && Object.hasOwn(doneMessages, code);
}

export function isErrorCode(code: string | null): code is ChangeError {
  return !!code && Object.hasOwn(errorMessages, code);
}

export interface MessagesProps {
  done: string | null;
  error: string | null;
}

/**
 * The result of the last change, from the address of the page. The page opens
 * after the form with the notice already in it, so its title also names the
 * result: screen readers say the title, but not always a status that was there
 * from the start.
 */
export function Messages({ done, error }: MessagesProps) {
  if (isErrorCode(error)) {
    return (
      <Callout type="caution" role="alert">
        <CalloutTitle>Nothing was saved</CalloutTitle>
        <p>{errorMessages[error]}</p>
      </Callout>
    );
  }
  if (isDoneCode(done)) {
    return (
      <Callout $layer="success" icon={<CircleCheckIcon />} role="status">
        <p>{doneMessages[done]}</p>
      </Callout>
    );
  }
  return null;
}

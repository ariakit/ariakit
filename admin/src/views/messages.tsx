/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ChangeError } from "../data.ts";
import { MAX_REASON_LENGTH } from "../data.ts";
import { Notice } from "./ui.tsx";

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

export function isDoneCode(code: string | undefined): code is DoneCode {
  return !!code && Object.hasOwn(doneMessages, code);
}

export function isErrorCode(code: string | undefined): code is ChangeError {
  return !!code && Object.hasOwn(errorMessages, code);
}

interface MessagesProps {
  done?: string;
  error?: string;
}

/** The result of the last change, from the address of the page. */
export function Messages({ done, error }: MessagesProps) {
  if (isErrorCode(error)) {
    return (
      <Notice tone="danger" title="Nothing was saved">
        {errorMessages[error]}
      </Notice>
    );
  }
  if (isDoneCode(done)) {
    return <Notice tone="success">{doneMessages[done]}</Notice>;
  }
  return null;
}

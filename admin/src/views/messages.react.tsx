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
import { IconCircleCheck } from "@tabler/icons-react";
import type { ChangeError } from "../change-log.ts";
import { MAX_REASON_LENGTH } from "../rules.ts";

// A change redirects to its page with one of these codes, so a reload does not
// send the form again. The page can open again after later changes, so each
// message tells what the change did, and the badges tell the current state.
export const doneMessages = {
  grant: "A license was granted.",
  link: "The purchase was linked to this account.",
  unlink: "The purchase was unlinked. It was not deleted.",
  revoke: "The license was revoked.",
  refund: "Part of the payment was refunded. The purchase keeps its status.",
  full_refund: "The payment was refunded in full, so its purchase ended.",
  refund_pending:
    "Stripe has not sent the refund yet. The purchase keeps its status.",
  full_refund_pending:
    "Stripe has not sent the refund yet. It was all that remained, but the purchase keeps its status until Stripe sends it.",
  price: "The price was saved.",
  promotion: "The promotion was created.",
  end_promotion: "The promotion was ended.",
  owner: "The team has a new owner.",
} as const;

export type DoneCode = keyof typeof doneMessages;

export const errorMessages: Record<ChangeError, string> = {
  reason: `Write a reason of up to ${MAX_REASON_LENGTH} characters.`,
  account: "This account does not exist anymore.",
  purchase: "No purchase has this ID.",
  ambiguous: "Two purchases have this payment ID. Use the purchase ID instead.",
  linked: "This purchase already belongs to an account. Unlink it there first.",
  unchanged: "Nothing changed. Reload the page to see the current state.",
  form: "The form sent a value that it does not offer. Reload the page and try again.",
  stripe:
    "Stripe refused the change or did not answer. Stripe can make a change that it did not answer, so check the current values before you try again.",
  stripeKey:
    "This environment has no Stripe key, so the dashboard cannot change Stripe.",
  amount: "Write an amount such as 297 or 148.50.",
  country: "Write a country as two letters, such as US, or leave it empty.",
  code: "Write a code of 3 to 40 letters, digits, dashes, or underscores.",
  codeTaken:
    "Another promotion has this code. A code names one promotion, also after it ends.",
  percent: "Write a whole percentage from 1 to 100.",
  date: "Choose a last day that has not passed.",
  limit: "Write the number of uses as a whole number, or leave it empty.",
  refund: "This purchase cannot be refunded here.",
  sent: "This form was sent before, and its change is in the log. The forms on this page make new changes.",
  refundSaved:
    "Stripe made the refund, but the dashboard did not save it. Before you refund again, check the payment in Stripe's dashboard, which shows what Stripe refunded.",
  owner: "No account has this email address or ID.",
};

/**
 * The title of an error. After a refund that Stripe made, "Nothing was saved"
 * would suggest a second refund.
 */
function getErrorTitle(error: ChangeError) {
  if (error === "refundSaved") return "The refund is not in the log";
  if (error === "sent") return "This form was sent before";
  return "Nothing was saved";
}

/** The result of the last change in a few words, for the title of the page. */
export function getResultTitle(done: string | null, error: string | null) {
  if (isErrorCode(error)) return getErrorTitle(error);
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
        <CalloutTitle>{getErrorTitle(error)}</CalloutTitle>
        <p>{errorMessages[error]}</p>
      </Callout>
    );
  }
  if (isDoneCode(done)) {
    return (
      <Callout
        $layer="success"
        icon={<IconCircleCheck aria-hidden />}
        role="status"
      >
        <p>{doneMessages[done]}</p>
      </Callout>
    );
  }
  return null;
}

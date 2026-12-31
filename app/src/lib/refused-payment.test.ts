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
import { getRefusalMessage } from "./refused-payment.ts";
import { createFakeStripe } from "./stripe.test-helper.ts";

test("the email of a payment that failed keeps the code of the buyer", async () => {
  const { stripe } = createFakeStripe(() => ({
    id: "cs_1",
    object: "checkout.session",
    metadata: { user_id: "ada", license: "team", code: "SALE" },
  }));
  const session = await stripe.checkout.sessions.retrieve("cs_1");
  const message = getRefusalMessage(
    { email: "ada@example.com", license: "team", session },
    "https://example.com",
  );
  const url = "https://example.com/plus/checkout/team/payment/?code=SALE";
  expect(message).toEqual({
    to: "ada@example.com",
    subject: "Your Ariakit Plus payment did not go through",
    text: `We did not receive the payment for Ariakit Plus Team, so your license did not start.\n\nYou can try again:\n\n${url}`,
    html: expect.stringContaining(`href="${url}"`),
  });
});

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
import { getStripe } from "../src/stripe.ts";

const env = {
  STRIPE_SECRET_KEY: "rk_live_fake",
  PREVIEW_STRIPE_SECRET_KEY: "rk_test_fake",
};

test("a development build never changes the live Stripe account", () => {
  expect(getStripe("production", env, true)).toBeNull();
  expect(getStripe("preview", env, true)).not.toBeNull();
  expect(getStripe("production", env, false)).not.toBeNull();
  expect(getStripe("preview", {}, false)).toBeNull();
});

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// oxlint-disable-next-line no-named-as-default
import Stripe from "stripe";
import type { EnvironmentId } from "./environments.ts";
import type { licenses } from "./schema.ts";

export type License = (typeof licenses)[number];

export interface StripeEnv {
  STRIPE_SECRET_KEY?: string;
  PREVIEW_STRIPE_SECRET_KEY?: string;
}

/**
 * A Stripe client that sends its requests with `fetch`, which the Workers
 * runtime has. The tests pass their own `fetch`.
 */
export function createStripe(key: string, fetchFunction?: typeof fetch) {
  return new Stripe(key, {
    httpClient: Stripe.createFetchHttpClient(fetchFunction),
    maxNetworkRetries: 2,
  });
}

/**
 * The Stripe account of Ariakit FZ-LLC in the mode of an environment, or `null`
 * when the Worker has no key for it.
 */
export function getStripe(
  id: EnvironmentId,
  env: StripeEnv,
  // The production pages of a local server use a local copy of the database,
  // so they must not change the live Stripe account.
  development = import.meta.env.DEV,
) {
  if (development && id === "production") return null;
  const key =
    id === "preview" ? env.PREVIEW_STRIPE_SECRET_KEY : env.STRIPE_SECRET_KEY;
  return key ? createStripe(key) : null;
}

// Each license has one product with a fixed id, so the dashboard finds it with
// no setting, and each price and promotion of the license points to it.
const products = {
  personal: { id: "ariakit-plus", name: "Ariakit Plus" },
  team: { id: "ariakit-plus-team", name: "Ariakit Plus for Teams" },
} satisfies Record<License, { id: string; name: string }>;

function hasCode(error: unknown, code: string) {
  return error instanceof Stripe.errors.StripeError && error.code === code;
}

/** The id of the product of a license, which this creates the first time. */
export async function getProductId(stripe: Stripe, license: License) {
  const { id, name } = products[license];
  try {
    await stripe.products.retrieve(id);
    return id;
  } catch (error) {
    if (!hasCode(error, "resource_missing")) throw error;
  }
  try {
    await stripe.products.create({ id, name });
  } catch (error) {
    // Another change created it after the check above.
    if (!hasCode(error, "resource_already_exists")) throw error;
  }
  return id;
}

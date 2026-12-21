/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIContext } from "astro";
import { env } from "cloudflare:workers";
import type Stripe from "stripe";
import type { ChangeResult } from "./change-log.ts";
import type { Database } from "./database.ts";
import { getDatabase } from "./database.ts";
import { getStripe } from "./stripe.ts";
import type { DoneCode } from "./views/messages.react.tsx";

/** The parts of the context of an endpoint that a change reads. */
export interface ChangeContext extends Pick<
  APIContext,
  "params" | "request" | "redirect"
> {
  locals: Pick<App.Locals, "environment" | "staffEmail">;
}

// The previews of pull requests run code that nobody has reviewed yet, and they
// can read and change the preview database. So a change there saves this label
// in place of the address of the staff person.
export const PREVIEW_STAFF = "Staff";

export interface ChangeInput {
  database: Database;
  /** The Stripe account of the environment, if the Worker has its key. */
  stripe: Stripe | null;
  staffEmail: string;
  /** The parameters of the address of the form, such as the account id. */
  params: Partial<Record<string, string>>;
  read: (name: string) => string;
}

/** The page of an account, after the start of the environment. */
export function getAccountPage(userId: string) {
  return `/accounts/${encodeURIComponent(userId)}`;
}

/** The page of a team, after the start of the environment. */
export function getTeamPage(teamId: string) {
  return `/teams/${encodeURIComponent(teamId)}`;
}

export interface HandleChangeParams<T extends ChangeResult> {
  run: (input: ChangeInput) => Promise<T>;
  /** The message after the change, or a function that picks it. */
  done: DoneCode | ((result: Extract<T, { ok: true }>) => DoneCode);
  /** The page to show next, after the start of the environment. */
  page: string | ((result: T) => string);
}

/**
 * Runs a change from a form, then shows `page` again with the result in the
 * address, so a reload does not send the form twice.
 */
export async function handleChange<T extends ChangeResult>(
  context: ChangeContext,
  { run, done, page }: HandleChangeParams<T>,
) {
  const { environment, staffEmail } = context.locals;
  // A body that is not a form has no reason, so the change stops there.
  const form = await context.request.formData().catch(() => new FormData());
  const read = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const result = await run({
    database: getDatabase(environment.id, env),
    stripe: getStripe(environment.id, env),
    staffEmail: environment.id === "preview" ? PREVIEW_STAFF : staffEmail,
    params: context.params,
    read,
  });
  const query = new URLSearchParams();
  if (!result.ok) {
    query.set("error", result.error);
  } else if (typeof done === "function") {
    // TypeScript does not narrow a generic union by `ok`, and the branch above
    // took every result whose `ok` is false.
    query.set("done", done(result as Extract<T, { ok: true }>));
  } else {
    query.set("done", done);
  }
  const next = typeof page === "function" ? page(result) : page;
  return context.redirect(`${environment.basePath}${next}?${query}`, 303);
}

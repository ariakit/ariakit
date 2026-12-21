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
import type { ChangeResult } from "./data.ts";
import type { Database } from "./database.ts";
import { getDatabase } from "./environments.ts";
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
  staffEmail: string;
  /** The account in the address of the form. */
  userId: string;
  /** The purchase in the address of the form, if any. */
  purchaseId: string;
  read: (name: string) => string;
}

/**
 * Runs a change from a form, then shows the account again with the result in
 * the address, so a reload does not send the form twice.
 */
export async function handleChange(
  context: ChangeContext,
  run: (input: ChangeInput) => Promise<ChangeResult>,
  done: DoneCode,
) {
  const { environment, staffEmail } = context.locals;
  const userId = context.params.id ?? "";
  // A body that is not a form has no reason, so the change stops there.
  const form = await context.request.formData().catch(() => new FormData());
  const read = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const result = await run({
    database: getDatabase(environment.id, env),
    staffEmail: environment.id === "preview" ? PREVIEW_STAFF : staffEmail,
    userId,
    purchaseId: context.params.purchaseId ?? "",
    read,
  });
  const query = result.ok ? `done=${done}` : `error=${result.error}`;
  const path = `${environment.basePath}/accounts/${encodeURIComponent(userId)}`;
  return context.redirect(`${path}?${query}`, 303);
}

/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { env } from "cloudflare:workers";
import { expect, test } from "vitest";
import type { ChangeResult } from "../src/change-log.ts";
import type { ChangeContext } from "../src/changes.ts";
import { PREVIEW_STAFF, getAccountPage, handleChange } from "../src/changes.ts";
import type { ChangeInput } from "../src/changes.ts";
import { grantLicense } from "../src/data.ts";
import { environments } from "../src/environments.ts";
import { MAX_REASON_LENGTH } from "../src/rules.ts";
import {
  createTestDatabase,
  readLog,
  readPurchases,
  staffEmail,
} from "./helpers.ts";

function getContext(
  id: string,
  fields: Record<string, string>,
  environment = environments.preview,
): ChangeContext {
  return {
    locals: { staffEmail, environment },
    params: { id },
    request: new Request(
      `https://admin.ariakit.com${environment.basePath}/accounts/${id}/grant`,
      {
        method: "POST",
        body: new URLSearchParams(fields),
      },
    ),
    redirect: (path, status) =>
      new Response(null, { status, headers: { location: path } }),
  };
}

// The run of the grant form, as its endpoint has it.
const grant: (input: ChangeInput) => Promise<ChangeResult> = ({
  database,
  staffEmail,
  params,
  read,
}) =>
  grantLicense(database, {
    userId: params.id ?? "",
    grantId: read("grantId"),
    staffEmail,
    reason: read("reason"),
  });

test("a change saves to its environment and shows the account again", async () => {
  const production = await createTestDatabase();
  const preview = await createTestDatabase(env.PREVIEW_DB);
  const fields = { reason: "Old subscriber.", grantId: crypto.randomUUID() };

  const response = await handleChange(getContext("ada", fields), {
    run: grant,
    done: "grant",
    page: getAccountPage("ada"),
  });
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(
    "/preview/accounts/ada?done=grant",
  );
  expect(await readPurchases(preview)).toEqual([
    expect.objectContaining({ userId: "ada", grantReason: "Old subscriber." }),
  ]);
  expect(await readPurchases(production)).toEqual([]);
  // Previews of pull requests can read the preview database.
  expect(await readLog(preview)).toEqual([
    expect.objectContaining({ action: "grant", staffEmail: PREVIEW_STAFF }),
  ]);
  // Production keeps the address that Access confirmed.
  const productionFields = {
    reason: "Old subscriber.",
    grantId: crypto.randomUUID(),
  };
  await handleChange(
    getContext("ada", productionFields, environments.production),
    {
      run: grant,
      done: "grant",
      page: getAccountPage("ada"),
    },
  );
  expect(await readLog(production)).toEqual([
    expect.objectContaining({ action: "grant", staffEmail }),
  ]);

  const empty = await handleChange(getContext("ada", { reason: "" }), {
    run: grant,
    done: "grant",
    page: getAccountPage("ada"),
  });
  expect(empty.headers.get("location")).toBe(
    "/preview/accounts/ada?error=reason",
  );
});

test("a line break in a reason counts as one character", async () => {
  const preview = await createTestDatabase(env.PREVIEW_DB);
  // A form sends each line break of a textarea as CRLF, while the textarea and
  // its maxlength count one character, so this reason fills the limit.
  const fields = {
    reason: `${"a".repeat(MAX_REASON_LENGTH - 2)}\r\nb`,
    grantId: crypto.randomUUID(),
  };
  const response = await handleChange(getContext("ada", fields), {
    run: grant,
    done: "grant",
    page: getAccountPage("ada"),
  });
  expect(response.headers.get("location")).toBe(
    "/preview/accounts/ada?done=grant",
  );
  expect(await readPurchases(preview)).toEqual([
    expect.objectContaining({
      grantReason: `${"a".repeat(MAX_REASON_LENGTH - 2)}\nb`,
    }),
  ]);

  const tooLong = await handleChange(
    getContext("ada", {
      reason: "a".repeat(MAX_REASON_LENGTH + 1),
      grantId: crypto.randomUUID(),
    }),
    { run: grant, done: "grant", page: getAccountPage("ada") },
  );
  expect(tooLong.headers.get("location")).toBe(
    "/preview/accounts/ada?error=reason",
  );
});

test("a change can name its result from what it did, and return to any page", async () => {
  const run = async () => ({ ok: true as const, full: true });
  const response = await handleChange(
    getContext("ada", {}, environments.production),
    {
      run,
      done: (result) => (result.full ? "full_refund" : "refund"),
      page: "/teams/team",
    },
  );
  expect(response.headers.get("location")).toBe("/teams/team?done=full_refund");
});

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
import type { ChangeContext } from "../src/changes.ts";
import { handleChange } from "../src/changes.ts";
import { grantLicense } from "../src/data.ts";
import { environments } from "../src/environments.ts";
import { createTestDatabase, readPurchases, staffEmail } from "./helpers.ts";

function getContext(id: string, fields: Record<string, string>): ChangeContext {
  const environment = environments.preview;
  return {
    locals: { staffEmail, environment },
    params: { id },
    request: new Request(
      `https://admin.ariakit.com/preview/accounts/${id}/grant`,
      {
        method: "POST",
        body: new URLSearchParams(fields),
      },
    ),
    redirect: (path, status) =>
      new Response(null, { status, headers: { location: path } }),
  };
}

const grant: Parameters<typeof handleChange>[1] = ({
  database,
  staffEmail,
  userId,
  read,
}) =>
  grantLicense(database, {
    userId,
    grantId: read("grantId"),
    staffEmail,
    reason: read("reason"),
  });

test("a change saves to its environment and shows the account again", async () => {
  const production = await createTestDatabase();
  const preview = await createTestDatabase(env.PREVIEW_DB);
  const fields = { reason: "Old subscriber.", grantId: crypto.randomUUID() };

  const response = await handleChange(
    getContext("ada", fields),
    grant,
    "grant",
  );
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(
    "/preview/accounts/ada?done=grant",
  );
  expect(await readPurchases(preview)).toEqual([
    expect.objectContaining({ userId: "ada", grantReason: "Old subscriber." }),
  ]);
  expect(await readPurchases(production)).toEqual([]);

  const empty = await handleChange(
    getContext("ada", { reason: "" }),
    grant,
    "grant",
  );
  expect(empty.headers.get("location")).toBe(
    "/preview/accounts/ada?error=reason",
  );
});

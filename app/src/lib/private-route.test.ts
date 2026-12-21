/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { DatabaseSync } from "node:sqlite";
import type { APIContext } from "astro";
import { expect, test, vi } from "vitest";
import { createDatabase } from "./database.test-helper.ts";
import { privateRoute } from "./private-route.ts";
import { getUserInvitations } from "./teams.ts";

test("a failed query does not log the email address of a person", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  client.exec("drop table invitation");
  const user = { id: "ada", email: "ada@example.com", emailVerified: true };
  const route = privateRoute(async () =>
    Response.json(await getUserInvitations(database, user)),
  );
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const url = new URL("https://next.ariakit.com/api/plus/account");
  const context: Pick<APIContext, "request" | "url"> = {
    request: new Request(url),
    url,
  };
  // The wrapper reads only these two.
  const response = await route(context as APIContext);
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ error: "server" });
  expect(log.mock.calls).toEqual([
    ["GET /api/plus/account: no such table: invitation"],
  ]);
  log.mockRestore();
});

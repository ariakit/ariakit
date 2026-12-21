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
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { app } from "../src/index.tsx";
import { user } from "../src/schema.ts";
import {
  addPurchase,
  createTestDatabase,
  readPurchases,
  staffEmail,
} from "./helpers.ts";

const origin = "https://admin.ariakit.com";

// Tests build in development mode, where this address stands for the header of
// Cloudflare Access. tests/access.test.ts checks the header itself.
function request(path: string, init: RequestInit = {}) {
  return app.request(`${origin}${path}`, init, {
    ...env,
    DEV_STAFF_EMAIL: staffEmail,
  });
}

function post(path: string, fields: Record<string, string>, from = origin) {
  return request(path, {
    method: "POST",
    headers: {
      origin: from,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(fields).toString(),
  });
}

test("a request that Access did not sign gets no page", async () => {
  // The bindings of the Worker, which have no address for a local server.
  const response = await app.request(`${origin}/`, {}, env);
  expect(response.status).toBe(403);
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("each environment shows its own database", async () => {
  await createTestDatabase();
  const preview = await createTestDatabase(env.PREVIEW_DB);
  await preview
    .insert(user)
    .values({ id: "tester", name: "", email: "tester@example.com" });

  const production = await request("/");
  expect(production.status).toBe(200);
  expect(production.headers.get("cache-control")).toBe("no-store");
  const productionPage = await production.text();
  expect(productionPage).toContain("ada@example.com");
  expect(productionPage).not.toContain("tester@example.com");

  const previewPage = await (await request("/preview/")).text();
  expect(previewPage).toContain("tester@example.com");
  expect(previewPage).toContain("This database holds test people only.");
});

test("a change comes only from a form of the dashboard", async () => {
  const database = await createTestDatabase();
  const fields = { reason: "Old subscriber.", grantId: crypto.randomUUID() };

  const foreign = await post(
    "/accounts/ada/grant",
    fields,
    "https://example.com",
  );
  expect(foreign.status).toBe(403);
  expect(await readPurchases(database)).toEqual([]);

  const response = await post("/accounts/ada/grant", fields);
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe("/accounts/ada?done=grant");
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ userId: "ada", grantReason: "Old subscriber." }),
  ]);

  const empty = await post("/preview/accounts/ada/grant", { reason: "" });
  expect(empty.headers.get("location")).toBe(
    "/preview/accounts/ada?error=reason",
  );
});

test("a payment ID in both Stripe accounts shows each account", async () => {
  const database = await createTestDatabase();
  await addPurchase(database, {
    stripeAccount: "legacy",
    stripePaymentId: "pi_shared",
  });
  await addPurchase(database, {
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_shared",
  });
  const response = await request("/purchases?q=pi_shared&unlinked=1");
  const page = await response.text();
  expect(page).toContain("Legacy Stripe account");
  expect(page).toContain("Ariakit FZ-LLC Stripe account");
});

test("the history names the purchase that left the account", async () => {
  const database = await createTestDatabase();
  await addPurchase(database, {
    id: "moved-purchase",
    userId: "ada",
    stripeAccount: "legacy",
    stripePaymentId: "pi_moved",
  });
  const unlink = await post("/accounts/ada/purchases/moved-purchase/unlink", {
    reason: "Wrong account.",
  });
  expect(unlink.headers.get("location")).toBe("/accounts/ada?done=unlink");
  const account = await (await request("/accounts/ada")).text();
  expect(account).toContain("moved-purchase");
  const log = await (await request("/log")).text();
  expect(log).toContain("moved-purchase");
});

test("an old grant notice does not say that the account has Plus", async () => {
  await createTestDatabase();
  const grantId = crypto.randomUUID();
  await post("/accounts/ada/grant", { reason: "Old subscriber.", grantId });
  const revoke = await post(`/accounts/ada/purchases/${grantId}/revoke`, {
    reason: "Granted to the wrong account.",
  });
  expect(revoke.headers.get("location")).toBe("/accounts/ada?done=revoke");
  const page = await (await request("/accounts/ada?done=grant")).text();
  expect(page).toContain("No Plus");
  expect(page).not.toContain("has Plus");
});

test("the log links to older changes", async () => {
  const database = await createTestDatabase(env.PREVIEW_DB);
  // One change more than a page shows, all at the same time. The ids go down as
  // the rows go in, so only the order by id puts entry-101 first.
  await database.run(sql`
    with recursive n(i) as (select 101 union all select i - 1 from n where i > 1)
    insert into audit_log (id, staff_email, action, reason, created_at)
    select printf('entry-%03d', i), ${staffEmail}, 'grant',
      printf('Change %03d.', i), 1000
    from n
  `);
  const first = await (await request("/preview/log")).text();
  expect(first).toContain("Change 002.");
  expect(first).not.toContain("Change 001.");
  const older = first.match(/href="(\/preview\/log\?before=[^"]+)"/)?.[1];
  expect(older).toBeDefined();
  const second = await (await request(older ?? "")).text();
  expect(second).toContain("Change 001.");
  expect(second).not.toContain("Change 002.");
  expect(second).not.toContain("before=");

  // With exactly one page of changes, no link leads to an empty page.
  await database.run(sql`delete from audit_log where id = 'entry-001'`);
  const only = await (await request("/preview/log")).text();
  expect(only).not.toContain("before=");
});

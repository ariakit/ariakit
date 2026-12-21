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
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import {
  findPurchases,
  getAccount,
  getLog,
  grantLicense,
  parseLogCursor,
  revokeGrant,
  unlinkPurchase,
} from "../src/data.ts";
import type { Environment } from "../src/environments.ts";
import { environments } from "../src/environments.ts";
import { purchase } from "../src/schema.ts";
import { AccountPage } from "../src/views/account.react.tsx";
import { LogPage } from "../src/views/log.react.tsx";
import { PurchasesPage } from "../src/views/purchases.react.tsx";
import type { PageLocals } from "../src/views/shell.react.tsx";
import { addPurchase, createTestDatabase, staffEmail } from "./helpers.ts";

// The pages render on the server only, so their HTML is all that staff get.
function getLocals(environment: Environment, path: string): PageLocals {
  return { staffEmail, environment, path };
}

async function renderAccount(
  database: Awaited<ReturnType<typeof createTestDatabase>>,
  done: string | null = null,
) {
  const account = await getAccount(database, "ada");
  if (!account) throw new Error("No account");
  return renderToStaticMarkup(
    <AccountPage
      locals={getLocals(environments.production, "/accounts/ada")}
      account={account}
      grantId={crypto.randomUUID()}
      done={done}
      error={null}
    />,
  );
}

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
  const rows = await findPurchases(database, {
    query: "pi_shared",
    unlinkedOnly: true,
  });
  const page = renderToStaticMarkup(
    <PurchasesPage
      locals={getLocals(environments.production, "/purchases")}
      query="pi_shared"
      unlinkedOnly
      rows={rows}
    />,
  );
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
  const result = await unlinkPurchase(database, {
    userId: "ada",
    purchaseId: "moved-purchase",
    staffEmail,
    reason: "Wrong account.",
  });
  expect(result).toEqual({ ok: true });
  // The purchase left the list of the account, so only the history has it.
  expect(await renderAccount(database)).toContain("moved-purchase");
  const { rows } = await getLog(database);
  const log = renderToStaticMarkup(
    <LogPage locals={getLocals(environments.production, "/log")} rows={rows} />,
  );
  expect(log).toContain("moved-purchase");
});

test("an old grant notice does not say that the account has Plus", async () => {
  const database = await createTestDatabase();
  const grantId = crypto.randomUUID();
  const change = { userId: "ada", staffEmail, reason: "Old subscriber." };
  await grantLicense(database, { ...change, grantId });
  const revoked = await revokeGrant(database, {
    ...change,
    purchaseId: grantId,
    reason: "Granted to the wrong account.",
  });
  expect(revoked).toEqual({ ok: true });
  const page = await renderAccount(database, "grant");
  expect(page).toContain("A license was granted.");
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
  const locals = getLocals(environments.preview, "/preview/log");
  const renderLog = async (before?: string) => {
    const { rows, older } = await getLog(database, parseLogCursor(before));
    return renderToStaticMarkup(
      <LogPage locals={locals} rows={rows} older={older} />,
    );
  };
  const first = await renderLog();
  expect(first).toContain("Change 002.");
  expect(first).not.toContain("Change 001.");
  const href = first.match(/href="\/preview\/log\?before=([^"]+)"/)?.[1];
  expect(href).toBeDefined();
  const second = await renderLog(decodeURIComponent(href ?? ""));
  expect(second).toContain("Change 001.");
  expect(second).not.toContain("Change 002.");
  expect(second).not.toContain("before=");

  // With exactly one page of changes, no link leads to an empty page.
  await database.run(sql`delete from audit_log where id = 'entry-001'`);
  expect(await renderLog()).not.toContain("before=");
});

test("a team purchase says that it gives Plus to seats, and that unlinking moves only the payment", async () => {
  const database = await createTestDatabase();
  await addPurchase(database, {
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_team",
    license: "team",
  });
  const page = await renderAccount(database);
  expect(page).toContain("Team license");
  // Ada bought the team, but has no seat in it.
  expect(page).toContain("No Plus");
  expect(page).toContain("gives Plus to each person with a seat in its team");
  expect(page).toContain("This changes only who paid.");

  await database.update(purchase).set({ license: "personal" });
  const personal = await renderAccount(database);
  expect(personal).toContain("Personal license");
  expect(personal).not.toContain("This changes only who paid.");
});

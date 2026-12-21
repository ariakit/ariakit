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
import { getEndPurchaseQueries } from "../../app/src/lib/plus.ts";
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
import { listPrices } from "../src/prices.ts";
import { listPromotions } from "../src/promotions.ts";
import { getRefundable } from "../src/refunds.ts";
import { purchase } from "../src/schema.ts";
import {
  auditLog,
  invitation,
  price,
  promotion,
  team as teamTable,
} from "../src/schema.ts";
import { getTeam } from "../src/teams.ts";
import { AccountPage } from "../src/views/account.react.tsx";
import { LogPage } from "../src/views/log.react.tsx";
import { PricesPage } from "../src/views/prices.react.tsx";
import { PromotionsPage } from "../src/views/promotions.react.tsx";
import { PurchasesPage } from "../src/views/purchases.react.tsx";
import { RefundPage } from "../src/views/refund.react.tsx";
import type { PageLocals } from "../src/views/shell.react.tsx";
import { TeamPage } from "../src/views/team.react.tsx";
import {
  addPurchase,
  addTeam,
  createTestDatabase,
  staffEmail,
} from "./helpers.ts";

// The server renders each page view, so its HTML is what staff see first.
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
      promotionId={crypto.randomUUID()}
      canChangeStripe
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

test("an account links each team purchase to its team, and each payment it can refund to its refund page", async () => {
  const database = await createTestDatabase();
  await addTeam(database);
  await addPurchase(database, {
    id: "legacy",
    userId: "ada",
    stripeAccount: "legacy",
    stripePaymentId: "pi_legacy",
    amount: 9_900,
    currency: "usd",
  });
  const page = await renderAccount(database);
  expect(page).toContain('href="/teams/team"');
  expect(page).toContain("Ada&#x27;s Team");
  expect(page).toContain("Owner · Active");
  expect(page).toContain('href="/accounts/ada/purchases/order/refund"');
  // The dashboard has no key of the legacy account.
  expect(page).not.toContain("/purchases/legacy/refund");
  expect(page).toContain("$99.00 without tax");
});

test("the prices page lists each price with its currency", async () => {
  const database = await createTestDatabase();
  await database.insert(price).values([
    {
      license: "personal",
      currency: "inr",
      amount: 970_000,
      stripePriceId: "price_inr",
      stripeProductId: "ariakit-plus",
    },
    {
      license: "team",
      currency: "usd",
      country: "US",
      amount: 87_900,
      stripePriceId: "price_us",
      stripeProductId: "ariakit-plus-team",
    },
  ]);
  const render = (canChange: boolean) =>
    listPrices(database).then((prices) =>
      renderToStaticMarkup(
        <PricesPage
          locals={getLocals(environments.preview, "/preview/prices")}
          prices={prices}
          changeId={crypto.randomUUID()}
          canChange={canChange}
          done="price"
          error={null}
        />,
      ),
    );
  const page = await render(true);
  expect(page).toContain("₹9,700.00");
  expect(page).toContain(">Others<");
  expect(page).toContain("$879.00");
  expect(page).toContain(">US<");
  expect(page).toContain('action="/preview/prices/set"');
  expect(page).toContain("The price was saved.");
  const withoutKey = await render(false);
  expect(withoutKey).not.toContain('action="/preview/prices/set"');
  expect(withoutKey).toContain("This environment has no Stripe key");
});

test("the promotions page tells who can use each promotion, and ends only the ones that still apply", async () => {
  const database = await createTestDatabase();
  await database.insert(promotion).values([
    {
      id: "sale",
      percentOff: 20,
      stripePromotionCodeId: "promo_sale",
      maxRedemptions: 10,
      redemptions: 3,
    },
    {
      id: "ada-only",
      userId: "ada",
      license: "team",
      percentOff: 30,
      stripePromotionCodeId: "promo_ada",
      expiresAt: new Date(Date.now() - 1000),
    },
    {
      id: "link",
      code: "LAUNCH",
      percentOff: 15,
      stripePromotionCodeId: "promo_link",
    },
  ]);
  const page = renderToStaticMarkup(
    <PromotionsPage
      locals={getLocals(environments.production, "/promotions")}
      rows={await listPromotions(database)}
      changeId={crypto.randomUUID()}
      canChange
      done={null}
      error={null}
    />,
  );
  expect(page).toContain("For everyone");
  expect(page).toContain("20% off Plus · 3 of 10 used");
  expect(page).toContain('href="/accounts/ada"');
  expect(page).toContain("30% off the team license");
  expect(page).toContain("LAUNCH");
  expect(page).toContain('action="/promotions/sale/end"');
  expect(page).toContain('action="/promotions/link/end"');
  expect(page).not.toContain('action="/promotions/ada-only/end"');
});

test("a team page shows its owner, its seats, and the form that passes it on", async () => {
  const database = await createTestDatabase();
  await addTeam(database);
  const team = await getTeam(database, "team");
  if (!team) throw new Error("No team");
  const page = renderToStaticMarkup(
    <TeamPage
      locals={getLocals(environments.production, "/teams/team")}
      team={team}
      done="owner"
      error={null}
    />,
  );
  expect(page).toContain("1 of 10 places");
  expect(page).toContain('href="/accounts/grace"');
  expect(page).toContain('href="/accounts/ada"');
  expect(page).toContain('action="/teams/team/owner"');
  expect(page).toContain('name="ownerId" value="ada"');
  expect(page).toContain("The team has a new owner.");
});

test("a refund page shows what remains, and has no form when nothing does", async () => {
  const database = await createTestDatabase();
  await addTeam(database);
  const refundable = await getRefundable(database, {
    userId: "ada",
    purchaseId: "order",
  });
  if (!refundable) throw new Error("No purchase");
  const render = (refunded: number) =>
    renderToStaticMarkup(
      <RefundPage
        locals={getLocals(environments.production, "/accounts/ada")}
        refundable={refundable}
        payment={{ amount: 94_932, refunded, currency: "eur" }}
        canChange
        refundId={crypto.randomUUID()}
        error={null}
      />,
    );
  const page = render(12_840);
  expect(page).toContain("€949.32, with tax");
  expect(page).toContain("all that remains: €820.92");
  // The parser takes the placeholder as it is, with no currency sign.
  expect(page).toContain('placeholder="820.92"');
  expect(page).toContain("Plus for each seat of its team");
  expect(page).toContain('name="amount"');
  expect(render(94_932)).not.toContain('name="amount"');
  expect(render(94_932)).toContain("Nothing remains to refund.");
});

test("the log names the money and the team of each change", async () => {
  const database = await createTestDatabase();
  await database.insert(auditLog).values([
    {
      staffEmail,
      action: "price",
      priceId: "price-row",
      amount: 29_700,
      currency: "usd",
      reason: "New prices.",
      createdAt: new Date(1000),
    },
    {
      staffEmail,
      action: "owner",
      userId: "grace",
      teamId: "team",
      reason: "Ada left.",
      createdAt: new Date(2000),
    },
    {
      staffEmail,
      action: "full_refund",
      userId: "gone",
      purchaseId: "order",
      teamId: "team",
      amount: 94_932,
      currency: "eur",
      reason: "The buyer asked for it.",
      createdAt: new Date(3000),
    },
    {
      staffEmail,
      action: "refund_pending",
      userId: "gone",
      purchaseId: "order",
      amount: 1000,
      currency: "usd",
      reason: "The buyer asked for it.",
      createdAt: new Date(4000),
    },
    {
      staffEmail,
      action: "full_refund_pending",
      userId: "gone",
      purchaseId: "order",
      amount: 93_932,
      currency: "eur",
      reason: "The buyer asked for it.",
      createdAt: new Date(5000),
    },
  ]);
  const { rows } = await getLog(database);
  const page = renderToStaticMarkup(
    <LogPage locals={getLocals(environments.production, "/log")} rows={rows} />,
  );
  expect(page).toContain("Set a price to $297.00");
  // A price belongs to no account.
  expect(page).toContain(">None<");
  expect(page).toContain('href="/teams/team"');
  expect(page).toContain("Refunded €949.32, all that remained of a payment");
  // A pending refund names its state when staff made it.
  expect(page).toContain(
    "Asked Stripe to refund $10.00 of a payment (pending at the time)",
  );
  expect(page).toContain(
    "Asked Stripe to refund €939.32, all that remained of a payment (pending at the time)",
  );
  // A refund of a team payment shows its purchase next to its team.
  expect(page).toMatch(/<code[^>]*>order<\/code><a[^>]*href="\/teams\/team"/);
  expect(page).toContain("Deleted account");
});

test("a refund page of a license that counted toward a team names the team", async () => {
  const database = await createTestDatabase();
  await addTeam(database);
  await addPurchase(database, {
    id: "personal",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_personal",
    status: "upgraded",
  });
  await database.update(teamTable).set({ creditPurchaseId: "personal" });
  const refundable = await getRefundable(database, {
    userId: "ada",
    purchaseId: "personal",
  });
  if (!refundable) throw new Error("No purchase");
  const page = renderToStaticMarkup(
    <RefundPage
      locals={getLocals(environments.production, "/accounts/ada")}
      refundable={refundable}
      payment={{ amount: 32_076, refunded: 0, currency: "usd" }}
      canChange
      refundId={crypto.randomUUID()}
      error={null}
    />,
  );
  expect(page).toContain('href="/teams/team"');
  expect(page).toContain("A refund of this payment does not change the team.");
  expect(page).not.toContain("ends this purchase and its Plus");

  // A refund of the team makes the personal license active again, so a refund
  // of it now ends its Plus.
  for (const query of getEndPurchaseQueries(database, {
    purchaseId: "order",
    status: "refunded",
  })) {
    await query;
  }
  const restored = await getRefundable(database, {
    userId: "ada",
    purchaseId: "personal",
  });
  if (!restored) throw new Error("No purchase");
  expect(restored.purchase.status).toBe("active");
  const restoredPage = renderToStaticMarkup(
    <RefundPage
      locals={getLocals(environments.production, "/accounts/ada")}
      refundable={restored}
      payment={{ amount: 32_076, refunded: 0, currency: "usd" }}
      canChange
      refundId={crypto.randomUUID()}
      error={null}
    />,
  );
  expect(restoredPage).not.toContain('href="/teams/team"');
  expect(restoredPage).toContain("ends this purchase and its Plus");
});

test("an expired invitation holds no place in a team", async () => {
  const database = await createTestDatabase();
  await addTeam(database);
  await database.insert(invitation).values([
    {
      teamId: "team",
      email: "old@example.com",
      expiresAt: new Date(Date.now() - 1000),
    },
    {
      teamId: "team",
      email: "new@example.com",
      expiresAt: new Date(Date.now() + 60_000),
    },
  ]);
  const team = await getTeam(database, "team");
  if (!team) throw new Error("No team");
  const page = renderToStaticMarkup(
    <TeamPage
      locals={getLocals(environments.production, "/teams/team")}
      team={team}
      done={null}
      error={null}
    />,
  );
  // Grace's seat and the open invitation.
  expect(page).toContain("2 of 10 places");
  expect(page).toContain("Expired");
});

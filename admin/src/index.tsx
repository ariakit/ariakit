/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Context } from "hono";
import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import type { Child } from "hono/jsx";
import { getStaffEmail } from "./access.ts";
import type { ChangeResult } from "./data.ts";
import {
  findAccounts,
  findPurchases,
  getAccount,
  getLog,
  getOverview,
  grantLicense,
  linkPurchase,
  parseLogCursor,
  revokeGrant,
  unlinkPurchase,
} from "./data.ts";
import type { Database } from "./database.ts";
import type { Environment, EnvironmentId } from "./environments.ts";
import { environments, getDatabase } from "./environments.ts";
import { AccountPage } from "./views/account.tsx";
import { AccountsPage } from "./views/accounts.tsx";
import type { Section } from "./views/layout.tsx";
import { Layout } from "./views/layout.tsx";
import type { DoneCode } from "./views/messages.tsx";
import { LogPage, PurchasesPage } from "./views/purchases.tsx";
import { EmptyState } from "./views/ui.tsx";

interface AppEnv {
  Bindings: Env;
  Variables: { staffEmail: string };
}

type AppContext = Context<AppEnv>;

export const app = new Hono<AppEnv>({ strict: false });

app.use(async (c, next) => {
  await next();
  // The pages show personal data, which no cache may keep, and no other site
  // may frame or learn the address of.
  c.header("cache-control", "no-store");
  c.header("referrer-policy", "no-referrer");
  c.header("x-content-type-options", "nosniff");
  c.header(
    "content-security-policy",
    // After the Access session ends, Access answers a form with a redirect to
    // its sign-in page, which goes on to GitHub, the only way to sign in.
    // Browsers check each of these redirects against `form-action`.
    `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://${c.env.ACCESS_TEAM_DOMAIN} https://github.com; frame-ancestors 'none'; base-uri 'none'`,
  );
});

app.use(async (c, next) => {
  const staffEmail = await getStaffEmail(c.req.raw, c.env);
  if (!staffEmail) {
    return c.text("Open this page through admin.ariakit.com.", 403);
  }
  c.set("staffEmail", staffEmail);
  return next();
});

// A form on another site cannot send a change in the name of staff.
app.use(csrf());

app.onError((error, c) => {
  // Such as the 403 of `csrf()`.
  if (error instanceof HTTPException) return error.getResponse();
  // The message of a failed query has its values, such as email addresses, so
  // only a local server logs it.
  const detail = import.meta.env.DEV ? { detail: String(error.stack) } : {};
  console.error(
    JSON.stringify({ message: "Request failed", name: error.name, ...detail }),
  );
  return c.text("Something went wrong. Nothing was saved.", 500);
});

interface PageParams {
  title: string;
  section: Section;
  status?: 200 | 404;
}

function renderPage(
  c: AppContext,
  environment: Environment,
  { title, section, status = 200 }: PageParams,
  content: Child,
) {
  return c.html(
    <Layout
      title={title}
      section={section}
      environment={environment}
      path={c.req.path}
      staffEmail={c.get("staffEmail")}
    >
      {content}
    </Layout>,
    status,
  );
}

async function readForm(c: AppContext) {
  const body = await c.req.parseBody();
  const read = (name: string) => {
    const value = body[name];
    return typeof value === "string" ? value : "";
  };
  return read;
}

interface ChangeInput {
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
function handleChange(
  id: EnvironmentId,
  run: (input: ChangeInput) => Promise<ChangeResult>,
  done: DoneCode,
) {
  return async (c: AppContext) => {
    const userId = c.req.param("id") ?? "";
    const read = await readForm(c);
    const result = await run({
      database: getDatabase(id, c.env),
      staffEmail: c.get("staffEmail"),
      userId,
      purchaseId: c.req.param("purchaseId") ?? "",
      read,
    });
    const query = result.ok ? `done=${done}` : `error=${result.error}`;
    const path = `${environments[id].basePath}/accounts/${encodeURIComponent(userId)}`;
    return c.redirect(`${path}?${query}`, 303);
  };
}

function createRoutes(id: EnvironmentId) {
  const routes = new Hono<AppEnv>({ strict: false });
  const current = environments[id];

  routes.get("/", async (c) => {
    const database = getDatabase(id, c.env);
    const query = c.req.query("q") ?? "";
    const [overview, accounts] = await Promise.all([
      getOverview(database),
      findAccounts(database, query),
    ]);
    return renderPage(
      c,
      current,
      { title: "Accounts", section: "accounts" },
      <AccountsPage
        environment={current}
        query={query}
        accounts={accounts}
        overview={overview}
      />,
    );
  });

  routes.get("/accounts/:id", async (c) => {
    const database = getDatabase(id, c.env);
    const account = await getAccount(database, c.req.param("id"));
    if (!account) {
      return renderPage(
        c,
        current,
        { title: "No account", section: "accounts", status: 404 },
        <EmptyState>No account in {current.label} has this ID.</EmptyState>,
      );
    }
    return renderPage(
      c,
      current,
      { title: account.email, section: "accounts" },
      <AccountPage
        environment={current}
        account={account}
        done={c.req.query("done")}
        error={c.req.query("error")}
      />,
    );
  });

  routes.post(
    "/accounts/:id/grant",
    handleChange(
      id,
      ({ database, staffEmail, userId, read }) =>
        grantLicense(database, {
          userId,
          grantId: read("grantId"),
          staffEmail,
          reason: read("reason"),
        }),
      "grant",
    ),
  );

  routes.post(
    "/accounts/:id/link",
    handleChange(
      id,
      ({ database, staffEmail, userId, read }) =>
        linkPurchase(database, {
          userId,
          reference: read("reference"),
          staffEmail,
          reason: read("reason"),
        }),
      "link",
    ),
  );

  routes.post(
    "/accounts/:id/purchases/:purchaseId/unlink",
    handleChange(
      id,
      ({ database, staffEmail, userId, purchaseId, read }) =>
        unlinkPurchase(database, {
          userId,
          purchaseId,
          staffEmail,
          reason: read("reason"),
        }),
      "unlink",
    ),
  );

  routes.post(
    "/accounts/:id/purchases/:purchaseId/revoke",
    handleChange(
      id,
      ({ database, staffEmail, userId, purchaseId, read }) =>
        revokeGrant(database, {
          userId,
          purchaseId,
          staffEmail,
          reason: read("reason"),
        }),
      "revoke",
    ),
  );

  routes.get("/purchases", async (c) => {
    const database = getDatabase(id, c.env);
    const query = c.req.query("q") ?? "";
    const unlinkedOnly = c.req.query("unlinked") === "1";
    const rows = await findPurchases(database, { query, unlinkedOnly });
    return renderPage(
      c,
      current,
      { title: "Purchases", section: "purchases" },
      <PurchasesPage
        environment={current}
        query={query}
        unlinkedOnly={unlinkedOnly}
        rows={rows}
      />,
    );
  });

  routes.get("/log", async (c) => {
    const database = getDatabase(id, c.env);
    const before = parseLogCursor(c.req.query("before"));
    const { rows, older } = await getLog(database, before);
    return renderPage(
      c,
      current,
      { title: "Log", section: "log" },
      <LogPage environment={current} rows={rows} older={older} />,
    );
  });

  return routes;
}

app.route("/preview", createRoutes("preview"));
app.route("/", createRoutes("production"));

export default app;

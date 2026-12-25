/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Client } from "ariakit/protocol";
import { CLIENT_HEADER, CLIENT_ID, clientSchema } from "ariakit/protocol";
import type {
  BetterAuthOptions,
  BetterAuthPlugin,
  DBAdapter,
} from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import type { DeviceAuthorizationGrant } from "better-auth/plugins/device-authorization";
import { deviceAuthorization } from "better-auth/plugins/device-authorization";
import { and, eq, inArray, isNotNull, lt, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { deviceCode, session } from "./auth-schema.ts";
import { getCountry } from "./offer.ts";
import { DEVICE_PATH } from "./paths.ts";
import { getProgramSystem } from "./program.ts";

const HOUR = 60 * 60 * 1000;

const APPROVE_PATH = "/device/approve";

/** Which program asks for a sign-in, for the page that allows it. */
export interface ProgramPlace {
  client?: Client;
  system?: string;
  country?: string;
}

/** All sessions of a person end in these routes, or can end next to them. */
function endsPrograms({ path }: { path?: string }) {
  if (path === "/revoke-sessions") return true;
  if (path === "/revoke-other-sessions") return true;
  return path === APPROVE_PATH;
}

type CreateAdapter = (options: BetterAuthOptions) => DBAdapter;

/**
 * Hides the sessions of programs from the sign-in library when it looks for one
 * session. It does that with the token of each request, so no route of the
 * website accepts the token of a program. A list of sessions still has them, so
 * that "Sign out on all devices" ends them too.
 */
export function hidePrograms(createAdapter: CreateAdapter): CreateAdapter {
  return (options) => {
    const adapter = createAdapter(options);
    return {
      ...adapter,
      findOne(query) {
        if (query.model !== "session") return adapter.findOne(query);
        const where = [...query.where, { field: "program", value: null }];
        return adapter.findOne({ ...query, where });
      },
    };
  };
}

/**
 * Lets a program such as `ariakit login` get a session. The program shows a
 * code, a signed-in person allows it on the page `/device/`, and the program
 * then gets the token of a new session of that person.
 */
export function programSignIn(database: BaseSQLiteDatabase<"async", unknown>) {
  // The site calls this for each request, so this belongs to one request.
  let claimId: string | undefined;

  const programs = {
    id: "programs",
    schema: {
      session: {
        fields: { program: { type: "string", required: false, input: false } },
      },
    },
    init: () => ({
      options: {
        databaseHooks: {
          session: {
            create: {
              async before(data, context) {
                if (context?.path !== "/device/token") return;
                return { data: { ...data, program: CLIENT_ID } };
              },
            },
          },
        },
      },
    }),
    hooks: {
      before: [
        {
          matcher: ({ path }) => path === "/device/code",
          handler: createAuthMiddleware(async ({ headers, request }) => {
            // The library reads a form again after this, so the program could
            // set the fields below. This is the check of the library.
            const contentType = headers?.get("content-type")?.toLowerCase();
            if (contentType?.includes("application/x-www-form-urlencoded")) {
              throw new APIError("UNSUPPORTED_MEDIA_TYPE", {
                error: "invalid_request",
                error_description: "Send the fields as JSON",
              });
            }
            const client = clientSchema.safeParse(headers?.get(CLIENT_HEADER));
            const place: ProgramPlace = {
              client: client.data,
              system: getProgramSystem(headers?.get("user-agent")),
              country: (request && getCountry(request)) ?? undefined,
            };
            // The library has no field for this, and nothing here uses scopes.
            const scope = JSON.stringify(place);
            return { context: { body: { user_id: "", scope } } };
          }),
        },
      ],
      after: [
        {
          matcher: endsPrograms,
          // A code that the person allowed before, or allows while the sessions
          // end, would give a program a new session. A program that is already
          // past the check of its claim has its session, so the codes go first.
          handler: createAuthMiddleware(async ({ context, path }) => {
            // The one that the route read before it changed something.
            const current = context.session;
            if (!current) return;
            const { token, userId } = current.session;
            const isApproval = path === APPROVE_PATH;
            if (isApproval) {
              if (await context.internalAdapter.findSession(token)) return;
            }
            await database
              .delete(deviceCode)
              .where(eq(deviceCode.userId, userId));
            await database
              .delete(session)
              .where(
                and(eq(session.userId, userId), isNotNull(session.program)),
              );
            if (!isApproval) return;
            throw new APIError("UNAUTHORIZED", {
              error: "unauthorized",
              error_description: "The person signed out",
            });
          }),
        },
        {
          matcher: ({ path }) => path === "/device/token",
          handler: createAuthMiddleware(async ({ context }) => {
            if (!claimId) return;
            const claims = await database
              .delete(deviceCode)
              .where(eq(deviceCode.id, claimId))
              .returning({ id: deviceCode.id });
            if (claims.length) return;
            if (!context.newSession) return;
            const { token } = context.newSession.session;
            await context.internalAdapter.deleteSession(token);
            throw new APIError("BAD_REQUEST", {
              error: "invalid_grant",
              error_description: "The person signed out on all devices",
            });
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;

  const grant = {
    requestSchemaFields: {},
    deviceCodeSchemaFields: {},
    authorizeRequest: () => undefined,
    getVerificationContext: () => undefined,
    // The library calls this after it read the code of a program. Then it
    // deletes an allowed code, and creates the session. All sessions of the
    // person can end between the two, such as with a new password, and the new
    // one would stay. Whatever ends the sessions also deletes the codes, so
    // this adds a row that nobody can use, and the hook above checks that it is
    // still there.
    async assertSessionRedemption({ ctx, deviceCode: code }) {
      if (code.status !== "approved") return;
      claimId = crypto.randomUUID();
      await ctx.context.adapter.create({
        model: "deviceCode",
        data: {
          ...code,
          id: claimId,
          deviceCode: claimId,
          userCode: claimId,
          status: "claimed",
        },
        forceAllowId: true,
      });
    },
  } satisfies DeviceAuthorizationGrant;

  const deviceCodes = {
    ...deviceAuthorization({
      verificationUri: DEVICE_PATH,
      validateClient: (id) => id === CLIENT_ID,
      // The library deletes a code only when its program asks for it again.
      // There is no index for the time, and anyone can ask for many codes, so
      // this looks only at the oldest ones.
      async onDeviceAuthRequest() {
        const oldest = database
          .select({ id: deviceCode.id })
          .from(deviceCode)
          .orderBy(sql`rowid`)
          .limit(10);
        const hourAgo = new Date(Date.now() - HOUR);
        await database
          .delete(deviceCode)
          .where(
            and(
              inArray(deviceCode.id, oldest),
              lt(deviceCode.expiresAt, hourAgo),
            ),
          );
      },
      grant,
    }),
    // The library lets only five people in 30 minutes open the page. People in
    // one office have the same address, and 20 of them can sign in at the same
    // time. A window starts again with each request, so the count of the
    // waiting programs does not go back to zero before they all stop. Each one
    // asks 360 times in the 30 minutes of its code.
    rateLimit: [
      {
        pathMatcher: (path) => path === "/device/token",
        window: 10,
        max: 10_000,
      },
      {
        pathMatcher: (path) => path === "/device/code" || path === "/device",
        window: 60,
        max: 100,
      },
    ],
  } satisfies BetterAuthPlugin;

  return [programs, deviceCodes] as const;
}

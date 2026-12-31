/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { BetterAuthPlugin } from "better-auth";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
  isAPIError,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { captcha } from "better-auth/plugins/captcha";
import { emailOTP } from "better-auth/plugins/email-otp";
import { haveIBeenPwned } from "better-auth/plugins/haveibeenpwned";
import { and, eq, notExists } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { EmailContent } from "#app/components/auth-emails.react.tsx";
import { createCodeEmail } from "#app/components/auth-emails.react.tsx";
import { ACCOUNT_CHANGED } from "./auth-errors.ts";
import * as authSchema from "./auth-schema.ts";
import { botCheckedPaths } from "./bot-check.ts";
import { cliSignIn, hideCliSessions } from "./cli-sign-in.ts";
import { purchase, team } from "./db-schema.ts";
import { logError } from "./log-error.ts";

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

export interface EmailMessage extends EmailContent {
  to: string;
}

/** The keys of the app at GitHub or Google that signs people in. */
export interface ProviderKeys {
  clientId: string;
  clientSecret: string;
}

export interface CreateAuthParams {
  /**
   * The origin that the person sees, such as `https://next.ariakit.com`.
   */
  baseURL: string;
  secret: string;
  /**
   * The secret key of the bot check, Cloudflare Turnstile.
   */
  turnstileSecretKey: string;
  github: ProviderKeys;
  google: ProviderKeys;
  database: BaseSQLiteDatabase<"async", unknown>;
  sendEmail: (message: EmailMessage) => Promise<void>;
  /**
   * Keeps work such as an email going after the response.
   */
  waitUntil: (promise: Promise<unknown>) => void;
}

const invalidSignIn = {
  message: "Invalid email or password",
  code: "INVALID_EMAIL_OR_PASSWORD",
};

// Answers that would tell a visitor whether an address has an account, and the
// answer that replaces each of them.
const replacedAnswers = [
  {
    // For a new password, the library counts the tries only for an address with
    // an account.
    pattern: /"(OTP_EXPIRED|TOO_MANY_ATTEMPTS)"/,
    status: 400,
    body: { message: "Invalid OTP", code: "INVALID_OTP" },
  },
  {
    // An account from before the emailed codes can have a password that a
    // stranger chose. This answer would tell the stranger about the account.
    pattern: /"EMAIL_NOT_VERIFIED"/,
    status: 401,
    body: invalidSignIn,
  },
];

const sameAnswers: BetterAuthPlugin = {
  id: "same-answers",
  async onResponse(response) {
    if (response.ok) return;
    const location = response.headers.get("location");
    if (location) {
      // After GitHub or Google, the library describes the error only when the
      // address has no account. The visitor can add more of these parameters.
      const sameLocation = location.replace(/&error_description=[^&#]*/g, "");
      response.headers.set("location", sameLocation);
      return;
    }
    const text = await response.clone().text();
    const answer = replacedAnswers.find(({ pattern }) => pattern.test(text));
    if (!answer) return;
    const { body, status } = answer;
    return { response: Response.json(body, { status }) };
  },
};

// Nothing here uses the name and the picture that GitHub and Google send.
const mapProfileToUser = () => ({ name: "", image: undefined });

/**
 * Configures the sign-in. Create one instance for each request, because on
 * Workers an instance cannot use the connections of another request.
 */
export function createAuth({
  baseURL,
  secret,
  turnstileSecretKey,
  github,
  google,
  database,
  sendEmail,
  waitUntil,
}: CreateAuthParams) {
  // The hash of the password that this request checked or saved.
  let currentHash = "";
  return betterAuth({
    baseURL,
    secret,
    telemetry: { enabled: false },
    // Lower levels report each failed sign-in.
    logger: {
      level: "error",
      log: (_level, message, error) => logError(message, error),
    },
    // Otherwise, the library logs an unexpected error itself, with all values.
    onAPIError: {
      throw: true,
      // Where a person returns after a problem at GitHub or Google.
      errorURL: `${baseURL}/sign-in/`,
    },
    database: hideCliSessions(
      drizzleAdapter(database, { provider: "sqlite", schema: authSchema }),
    ),
    disabledPaths: [
      // The first sign-in with an emailed code creates the account. Anyone could
      // sign up here with the address of another person.
      "/sign-up/email",
      // A code signs in or comes with a new password. Before the first sign-in
      // of an address, the library removes each password that it had. One that
      // only confirms the address would keep the password of a stranger.
      "/email-otp/verify-email",
      "/email-otp/check-verification-otp",
      "/forget-password/email-otp",
      // The pages do not use this route, and it can keep old sessions.
      "/change-password",
      // Nor these, which add and remove ways to sign in, and read the tokens of
      // GitHub and Google.
      "/link-social",
      "/unlink-account",
      "/get-access-token",
      "/refresh-token",
      "/account-info",
      // The account page has its own list of programs. These send or take the
      // token of each session, and no page must get the token of a program.
      "/list-sessions",
      "/revoke-session",
    ],
    hooks: {
      before: createAuthMiddleware(async (context) => {
        if (context.path === "/email-otp/send-verification-otp") {
          // The other types are for paths that are off, or have their own path.
          if (context.body?.type === "sign-in") return;
          throw new APIError("NOT_FOUND");
        }
        if (context.path !== "/delete-user") return;
        const { password, userId } = context.body ?? {};
        const session = await getSessionFromCtx(context);
        // Another person can have signed in since the page asked this one.
        if (session && userId !== session.user.id) {
          throw new APIError("CONFLICT", {
            message: "Another account is signed in",
            code: ACCOUNT_CHANGED,
          });
        }
        if (password) {
          if (session) return;
          throw new APIError("UNAUTHORIZED");
        }
        // The library deletes an account without a password when the session is
        // less than one day old. That is only right for a person who has no
        // password.
        const { internalAdapter } = context.context;
        const account =
          session &&
          (await internalAdapter.findCredentialAccount(session.user.id));
        // Without a session, nobody knows whether there is a password.
        if (session && !account) return;
        throw new APIError("BAD_REQUEST", {
          message: "Password required",
          code: "PASSWORD_REQUIRED",
        });
      }),
      after: createAuthMiddleware(async (context) => {
        const { internalAdapter, returned } = context.context;
        const isReset = context.path === "/email-otp/reset-password";
        if (!isReset && context.path !== "/sign-in/email") return;
        // The code shows that the person owns the address, so the new password
        // also signs in. A separate sign-in would need another bot check.
        if (isReset && !isAPIError(returned)) {
          const found = await internalAdapter.findUserByEmail(
            context.body.email,
          );
          if (!found) return;
          const { user } = found;
          const session = await internalAdapter.createSession(user.id);
          await setSessionCookie(context, { session, user });
        }
        // Another reset can replace the password during this request. The newer
        // password ends all sessions (0001_sign_in.sql), and this ends a
        // session that this request creates after that.
        const { newSession } = context.context;
        if (!newSession) return;
        const { session, user } = newSession;
        const account = await internalAdapter.findCredentialAccount(user.id);
        if (account?.password === currentHash) return;
        await internalAdapter.deleteSession(session.token);
        throw new APIError("UNAUTHORIZED", invalidSignIn);
      }),
    },
    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      password: {
        async hash(password) {
          currentHash = await hashPassword(password);
          return currentHash;
        },
        async verify(data) {
          const valid = await verifyPassword(data);
          if (valid) {
            currentHash = data.hash;
          }
          return valid;
        },
      },
    },
    socialProviders: {
      // The app asks only for the email address. GitHub shows the name and the
      // picture to every app.
      github: {
        ...github,
        mapProfileToUser,
        disableDefaultScope: true,
        scope: ["user:email"],
      },
      google: {
        ...google,
        mapProfileToUser,
        disableDefaultScope: true,
        scope: ["openid", "email"],
        prompt: "select_account",
        // The pages do not use this other way to sign in.
        disableIdTokenSignIn: true,
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        // Only this keeps the manager of an active team. The database sets the
        // owner to null instead of refusing, because Better Auth deletes the
        // ways to sign in before the user. An ended team gives Plus to nobody,
        // so it does not stop the deletion.
        async beforeDelete({ id }) {
          const { user } = authSchema;
          const owned = database
            .select({ id: team.id })
            .from(team)
            .innerJoin(purchase, eq(purchase.id, team.purchaseId))
            .where(and(eq(team.ownerId, id), eq(purchase.status, "active")));
          // This also deletes the account, and the library then finds nothing
          // more to delete. Another person can pass a team to this one at the
          // same time, so a check before the deletion could miss that team.
          await database
            .delete(user)
            .where(and(eq(user.id, id), notExists(owned)));
          const kept = await database
            .select({ id: user.id })
            .from(user)
            .where(eq(user.id, id))
            .get();
          if (!kept) return;
          throw new APIError("BAD_REQUEST", {
            message: "Pass each active team to another person first",
            code: "TEAM_OWNER",
          });
        },
      },
      // Anyone can add the address of another person at GitHub. An account with
      // it would open later for both of them. The library gives the same answer
      // when the address already has an account here.
      validateUserInfo({ user, source }) {
        if (source.method !== "oauth") return;
        if (user.emailVerified) return;
        return { error: "account_not_linked" };
      },
    },
    // GitHub or Google opens an existing account only when the address is
    // confirmed on both sides, which is the rule of the library.
    account: { updateAccountOnSignIn: false },
    databaseHooks: {
      account: {
        create: {
          // The app never calls GitHub or Google later.
          async before(account) {
            return {
              data: {
                ...account,
                accessToken: null,
                refreshToken: null,
                idToken: null,
                accessTokenExpiresAt: null,
                refreshTokenExpiresAt: null,
              },
            };
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
    },
    advanced: {
      // The check would query the tables again for each instance.
      database: { validateSchema: false },
      // A visitor can fake the default header, X-Forwarded-For. Cloudflare
      // replaces this one.
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      backgroundTasks: { handler: waitUntil },
    },
    plugins: [
      captcha({
        provider: "cloudflare-turnstile",
        secretKey: turnstileSecretKey,
        endpoints: botCheckedPaths,
      }),
      emailOTP({
        expiresIn: 10 * MINUTE,
        allowedAttempts: 3,
        // A hash of six digits is easy to reverse.
        storeOTP: "encrypted",
        // With two emails open, both show the code that works.
        resendStrategy: "reuse",
        async sendVerificationOTP({ email, otp, type }) {
          const purpose = type === "sign-in" ? "sign-in" : "password";
          const content = createCodeEmail({ email, code: otp, purpose });
          await sendEmail({ to: email, ...content });
        },
      }),
      ...cliSignIn(database),
      sameAnswers,
      haveIBeenPwned(),
    ],
  });
}

/**
 * Answers one request, and logs each failure of the server. The library logs
 * nothing for some of them, such as when the service of leaked passwords is
 * down and nobody can sign up.
 */
export async function handleAuthRequest(
  auth: ReturnType<typeof createAuth>,
  request: Request,
) {
  try {
    const response = await auth.handler(request);
    if (response.status >= 500) {
      logError(`The sign-in failed: ${await response.clone().text()}`);
    }
    return response;
  } catch (error) {
    logError("The sign-in failed:", error);
    if (request.url.includes("/callback/")) {
      // The person comes from GitHub or Google, so this must show a page.
      const location = "/sign-in/?error=internal_server_error";
      return new Response(null, { status: 302, headers: { location } });
    }
    return new Response(null, { status: 500 });
  }
}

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
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { emailOTP } from "better-auth/plugins/email-otp";
import { haveIBeenPwned } from "better-auth/plugins/haveibeenpwned";
import { DrizzleQueryError } from "drizzle-orm";
import type { EmailContent } from "#app/components/auth-emails.react.tsx";
import { createCodeEmail } from "#app/components/auth-emails.react.tsx";
import * as authSchema from "./auth-schema.ts";

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

export interface EmailMessage extends EmailContent {
  to: string;
}

export interface CreateAuthParams {
  /**
   * The origin that the person sees, such as `https://next.ariakit.com`.
   */
  baseURL: string;
  secret: string;
  database: Parameters<typeof drizzleAdapter>[0];
  sendEmail: (message: EmailMessage) => Promise<void>;
  /**
   * Keeps work such as an email going after the response.
   */
  waitUntil: (promise: Promise<unknown>) => void;
}

/**
 * Logs an error without personal data. The message of a failed query has the
 * values of the query, such as a password hash, so the log gets the message of
 * the database instead.
 */
function logAuthError(message: string, error?: unknown) {
  const reason = error instanceof DrizzleQueryError ? error.cause : error;
  const text =
    reason instanceof Error ? `${message} ${reason.message}` : message;
  console.error(text.replace(/\S+@\S+/g, "(email address)"));
}

const invalidSignIn = {
  message: "Invalid email or password",
  code: "INVALID_EMAIL_OR_PASSWORD",
};

// Answers that would tell a visitor whether an address has an account, and the
// answer that replaces each of them.
const replacedAnswers = [
  {
    // The library counts the tries only for an address with an account.
    pattern: /"(OTP_EXPIRED|TOO_MANY_ATTEMPTS)"/,
    status: 400,
    body: { message: "Invalid OTP", code: "INVALID_OTP" },
  },
  {
    // After a sign-up with the address of another person, this answer to the
    // same password would mean that the address had no account before.
    pattern: /"EMAIL_NOT_VERIFIED"/,
    status: 401,
    body: invalidSignIn,
  },
];

const sameAnswers: BetterAuthPlugin = {
  id: "same-answers",
  async onResponse(response) {
    if (response.ok) return;
    const text = await response.clone().text();
    const answer = replacedAnswers.find(({ pattern }) => pattern.test(text));
    if (!answer) return;
    const { body, status } = answer;
    return { response: Response.json(body, { status }) };
  },
};

/**
 * Configures the sign-in. Create one instance for each request, because on
 * Workers an instance cannot use the connections of another request.
 */
export function createAuth({
  baseURL,
  secret,
  database,
  sendEmail,
  waitUntil,
}: CreateAuthParams) {
  return betterAuth({
    baseURL,
    secret,
    telemetry: { enabled: false },
    // Lower levels report each failed sign-in.
    logger: {
      level: "error",
      log: (_level, message, error) => logAuthError(message, error),
    },
    // Otherwise, the library logs an unexpected error itself, with all values.
    onAPIError: { throw: true },
    database: drizzleAdapter(database, {
      provider: "sqlite",
      schema: authSchema,
    }),
    // A code always comes with a password, which replaces the old one. Anyone
    // can sign up with the address of another person, so a code that only
    // confirms the address would keep the password of the stranger.
    disabledPaths: [
      "/sign-in/email-otp",
      "/email-otp/verify-email",
      "/email-otp/send-verification-otp",
      "/email-otp/check-verification-otp",
      "/forget-password/email-otp",
      // The pages do not use this route, and it can keep old sessions.
      "/change-password",
    ],
    hooks: {
      // The library also deletes an account without the password when the
      // session is less than one day old.
      before: createAuthMiddleware(async (context) => {
        if (context.path !== "/delete-user") return;
        if (context.body?.password) return;
        const code = "INVALID_PASSWORD";
        throw new APIError("BAD_REQUEST", {
          message: "Invalid password",
          code,
        });
      }),
      // While a reset runs, a sign-in with the old password could still get a
      // session that the reset does not end. So a reset ends all sessions again
      // after it saves the password, and a sign-in checks the password again
      // after it creates the session.
      after: createAuthMiddleware(async (context) => {
        const { body, path } = context;
        const { internalAdapter, newSession, password } = context.context;
        if (isAPIError(context.context.returned)) return;
        if (path === "/email-otp/reset-password") {
          const email = body.email.toLowerCase();
          const found = await internalAdapter.findUserByEmail(email);
          if (!found) return;
          await internalAdapter.deleteUserSessions(found.user.id);
        }
        if (path === "/sign-in/email" && newSession) {
          const { session, user } = newSession;
          const account = await internalAdapter.findCredentialAccount(user.id);
          const hash = account?.password;
          if (
            hash &&
            (await password.verify({ hash, password: body.password }))
          ) {
            return;
          }
          await internalAdapter.deleteSession(session.token);
          throw new APIError("UNAUTHORIZED", invalidSignIn);
        }
      }),
    },
    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
    },
    user: {
      deleteUser: { enabled: true },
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
      emailOTP({
        expiresIn: 10 * MINUTE,
        allowedAttempts: 3,
        // A hash of six digits is easy to reverse.
        storeOTP: "encrypted",
        // With two emails open, both show the code that works.
        resendStrategy: "reuse",
        async sendVerificationOTP({ email, otp }) {
          await sendEmail({ to: email, ...createCodeEmail(email, otp) });
        },
      }),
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
      logAuthError(`The sign-in failed: ${await response.clone().text()}`);
    }
    return response;
  } catch (error) {
    logAuthError("The sign-in failed:", error);
    return new Response(null, { status: 500 });
  }
}

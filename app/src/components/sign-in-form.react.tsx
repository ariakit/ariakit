/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  AuthEmailField,
  AuthField,
  AuthForm,
  AuthSubmit,
} from "#app/components/auth-form.react.tsx";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import {
  authClient,
  getAuthErrorText,
  openAccount,
  PASSWORD_SAVED_HASH,
} from "#app/lib/auth-client.react.ts";

export function SignInForm() {
  const form = ak.useFormStore({ defaultValues: { email: "", password: "" } });

  ak.useFormSubmit(form, async ({ values }) => {
    const { email, password } = form.names;
    const { error } = await authClient.signIn.email(values);
    if (error) {
      const field = error.code === "INVALID_EMAIL" ? email : password;
      form.setError(field, getAuthErrorText(error));
      return;
    }
    openAccount();
  });

  return (
    <div className="grid gap-6">
      {globalThis.location?.hash === PASSWORD_SAVED_HASH && (
        <p>Your password is saved. Sign in with it.</p>
      )}
      <AuthForm store={form}>
        <AuthEmailField name={form.names.email} />
        <AuthField
          name={form.names.password}
          label="Password"
          type="password"
          autoComplete="current-password"
        />
        <AuthSubmit>Sign in</AuthSubmit>
        <BotCheck />
      </AuthForm>
      <div className="grid gap-2 text-sm">
        <p>
          <Link href="/reset-password/">Forgot password?</Link>
        </p>
        <p>
          New here? <Link href="/sign-up/">Create an account</Link>
        </p>
      </div>
    </div>
  );
}

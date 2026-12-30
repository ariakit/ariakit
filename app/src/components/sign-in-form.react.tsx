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
import { ProviderSignIn } from "#app/components/provider-sign-in.react.tsx";
import {
  authClient,
  getAuthErrorText,
  getAuthPath,
  getProviderErrorText,
  openAccount,
} from "#app/lib/auth-client.react.ts";

export function SignInForm() {
  const search = new URLSearchParams(globalThis.location?.search);
  const providerError = search.get("error");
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
      {providerError && (
        <p role="alert">{getProviderErrorText(providerError)}</p>
      )}
      <ProviderSignIn />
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
          <Link href={getAuthPath("/reset-password/")}>Forgot password?</Link>
        </p>
        <p>
          New here?{" "}
          <Link href={getAuthPath("/sign-up/")}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}

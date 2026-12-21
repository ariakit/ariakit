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
import { useState } from "react";
import type { SentEmail } from "#app/components/auth-form.react.tsx";
import {
  AuthEmailField,
  AuthField,
  AuthForm,
  AuthSubmit,
  ConfirmEmailForm,
} from "#app/components/auth-form.react.tsx";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import { ProviderSignIn } from "#app/components/provider-sign-in.react.tsx";
import type { Credentials } from "#app/lib/auth-client.react.ts";
import {
  authClient,
  getAuthErrorText,
  getAuthPath,
  isPasswordError,
  isServerError,
  sendCode,
} from "#app/lib/auth-client.react.ts";

export function SignUpForm() {
  const form = ak.useFormStore({ defaultValues: { email: "", password: "" } });
  const [unconfirmed, setUnconfirmed] = useState<
    (Credentials & SentEmail) | null
  >(null);

  ak.useFormSubmit(form, async ({ values }) => {
    const { email, password } = form.names;
    // The library needs a name, but nothing here uses one.
    const { error } = await authClient.signUp.email({ ...values, name: "" });
    if (error) {
      const field = isPasswordError(error) ? password : email;
      form.setError(field, getAuthErrorText(error));
      return;
    }
    const sent = await sendCode(values.email);
    // After a server error, the email can still arrive, and the person needs
    // the field for its code.
    if (sent.error && !isServerError(sent.error)) {
      form.setError(email, getAuthErrorText(sent.error));
      return;
    }
    setUnconfirmed({ ...values, uncertain: !!sent.error });
  });

  if (unconfirmed) {
    return (
      <ConfirmEmailForm {...unconfirmed} onBack={() => setUnconfirmed(null)} />
    );
  }

  return (
    <div className="grid gap-6">
      <ProviderSignIn />
      <AuthForm store={form}>
        <AuthEmailField name={form.names.email} />
        <AuthField
          name={form.names.password}
          label="Password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          description="At least 8 characters."
        />
        <AuthSubmit>Create account</AuthSubmit>
        <BotCheck />
      </AuthForm>
      <p className="text-sm">
        Already have an account?{" "}
        <Link href={getAuthPath("/sign-in/")}>Sign in</Link>
      </p>
    </div>
  );
}

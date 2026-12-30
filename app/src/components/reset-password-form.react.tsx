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
import type {
  SentEmail,
  SentEmailActionsProps,
} from "#app/components/auth-form.react.tsx";
import {
  AuthCodeField,
  AuthEmailField,
  AuthField,
  AuthForm,
  AuthSubmit,
  SAVE_ERROR_TEXT,
  SentEmailActions,
} from "#app/components/auth-form.react.tsx";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import {
  getAuthErrorText,
  getAuthPath,
  isPasswordError,
  isServerError,
  openAccount,
  savePassword,
  sendCode,
} from "#app/lib/auth-client.react.ts";

export function ResetPasswordForm() {
  const form = ak.useFormStore({ defaultValues: { email: "" } });
  const [sent, setSent] = useState<SentEmail | null>(null);

  ak.useFormSubmit(form, async ({ values }) => {
    const { error } = await sendCode(values.email);
    // After a server error, the email can still arrive, and the person needs
    // the field for its code.
    if (error && !isServerError(error)) {
      form.setError(form.names.email, getAuthErrorText(error));
      return;
    }
    setSent({ ...values, uncertain: !!error });
  });

  if (sent) {
    return <NewPasswordForm {...sent} onBack={() => setSent(null)} />;
  }

  return (
    <div className="grid gap-6">
      <AuthForm store={form}>
        <AuthEmailField name={form.names.email} />
        <AuthSubmit>Send the code</AuthSubmit>
        <BotCheck />
      </AuthForm>
      <p className="text-sm">
        <Link href={getAuthPath("/sign-in/")}>Back to sign in</Link>
      </p>
    </div>
  );
}

function NewPasswordForm(props: SentEmailActionsProps) {
  const { email } = props;
  const form = ak.useFormStore({ defaultValues: { code: "", password: "" } });

  ak.useFormSubmit(form, async ({ values }) => {
    const { error } = await savePassword({ email, ...values });
    if (error) {
      const field = isPasswordError(error) ? "password" : "code";
      const text = getAuthErrorText(error, SAVE_ERROR_TEXT);
      form.setError(form.names[field], text);
      return;
    }
    openAccount();
  });

  return (
    <div className="grid gap-6">
      <p>
        Enter the code from our email to <strong>{email}</strong>. An address
        without an account gets no email. The new password signs you out on all
        your other devices.
      </p>
      <AuthForm store={form}>
        {/* Password managers save the new password for this address. */}
        <input
          type="email"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        <AuthCodeField name={form.names.code} />
        <AuthField
          name={form.names.password}
          label="New password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          description="At least 8 characters."
        />
        <AuthSubmit>Change password</AuthSubmit>
      </AuthForm>
      <SentEmailActions {...props} />
    </div>
  );
}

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
import {
  AuthCodeField,
  AuthEmailField,
  AuthField,
  AuthForm,
  AuthSubmit,
  SAVE_ERROR_TEXT,
  SentEmailActions,
  useSavePassword,
} from "#app/components/auth-form.react.tsx";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import {
  getAuthErrorText,
  isPasswordError,
  sendCode,
} from "#app/lib/auth-client.react.ts";

export function ResetPasswordForm() {
  const form = ak.useFormStore({ defaultValues: { email: "" } });
  const [sentEmail, setSentEmail] = useState("");

  ak.useFormSubmit(form, async ({ values }) => {
    const { error } = await sendCode(values.email);
    if (error) {
      form.setError(form.names.email, getAuthErrorText(error));
      return;
    }
    setSentEmail(values.email);
  });

  if (sentEmail) {
    return (
      <NewPasswordForm email={sentEmail} onBack={() => setSentEmail("")} />
    );
  }

  return (
    <div className="grid gap-6">
      <AuthForm store={form}>
        <AuthEmailField name={form.names.email} />
        <AuthSubmit>Send the code</AuthSubmit>
        <BotCheck />
      </AuthForm>
      <p className="text-sm">
        <Link href="/sign-in/">Back to sign in</Link>
      </p>
    </div>
  );
}

interface NewPasswordFormProps {
  email: string;
  onBack: () => void;
}

function NewPasswordForm({ email, onBack }: NewPasswordFormProps) {
  const form = ak.useFormStore({ defaultValues: { code: "", password: "" } });
  const { ref, saved, save } = useSavePassword();

  ak.useFormSubmit(form, async ({ values }) => {
    const error = await save({ email, ...values });
    if (error) {
      const field = isPasswordError(error) ? "password" : "code";
      const text = getAuthErrorText(error, SAVE_ERROR_TEXT);
      form.setError(form.names[field], text);
    }
  });

  return (
    <div ref={ref} className="grid gap-6">
      <p>
        If <strong>{email}</strong> has an account, we sent it a code. The new
        password signs you out on all your other devices.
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
        <BotCheck />
      </AuthForm>
      <SentEmailActions email={email} saved={saved} onBack={onBack} />
    </div>
  );
}

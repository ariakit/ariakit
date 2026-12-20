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
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type { InputProps } from "@ariakit/ui/components/input.ariakit.react";
import {
  Input,
  InputDescription,
  InputError,
  InputField,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { Eye, EyeOff } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import type { AuthError, Credentials } from "#app/lib/auth-client.react.ts";
import {
  getAuthErrorText,
  openAccount,
  savePassword,
  sendCode,
} from "#app/lib/auth-client.react.ts";

const RESEND_SECONDS = 30;

export interface AuthFormProps extends ak.FormProps {}

/**
 * A form of the account pages. It shows errors after the first submit, so a
 * person can go past an empty field to a link.
 */
export function AuthForm(props: AuthFormProps) {
  return (
    <ak.Form
      // A browser extension can send the form before its script runs. Then the
      // password must not go into the address.
      method="post"
      resetOnSubmit={false}
      validateOnBlur={false}
      className="grid gap-5"
      {...props}
    />
  );
}

export interface AuthFieldProps extends Omit<InputProps, "name" | "render"> {
  name: ak.FormInputProps["name"];
  label: ReactNode;
  description?: ReactNode;
}

/**
 * A labelled field with its error. A password field also gets a button that
 * shows the password.
 */
export function AuthField({
  name,
  label,
  description,
  type,
  ...props
}: AuthFieldProps) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const input = (
    <ak.FormInput
      name={name}
      required
      render={<Input type={password && visible ? "text" : type} {...props} />}
    />
  );
  return (
    <InputField>
      <ak.FormLabel name={name} render={<InputLabel />}>
        {label}
      </ak.FormLabel>
      {password ? (
        <InputGroup>
          {input}
          <InputSlot $size="2xl">
            <Button
              type="button"
              aria-label="Show password"
              aria-pressed={visible}
              $size="sm"
              onClick={() => setVisible((value) => !value)}
            >
              <ButtonSlot>{visible ? <EyeOff /> : <Eye />}</ButtonSlot>
            </Button>
          </InputSlot>
        </InputGroup>
      ) : (
        input
      )}
      <ak.FormError name={name} render={<InputError />} />
      {description && (
        <ak.FormDescription name={name} render={<InputDescription />}>
          {description}
        </ak.FormDescription>
      )}
    </InputField>
  );
}

export interface AuthEmailFieldProps {
  name: ak.FormInputProps["name"];
}

/**
 * The email field. It gets the focus when a person comes back from the step
 * after the form, because the button that had the focus is gone.
 */
export function AuthEmailField({ name }: AuthEmailFieldProps) {
  const form = ak.useFormContext();
  const returned = ak.useStoreState(form, (state) => !!state?.submitSucceed);
  return (
    <AuthField
      name={name}
      label="Email"
      type="email"
      autoComplete="username"
      autoFocus={returned}
    />
  );
}

export interface AuthSubmitProps extends ak.FormSubmitProps {}

export function AuthSubmit(props: AuthSubmitProps) {
  return (
    <ak.FormSubmit
      render={<Button $layer="brand" $kind="bevel" />}
      className="w-full justify-center"
      {...props}
    />
  );
}

export interface AuthActionProps {
  className?: string;
  children: ReactNode;
  action: () => Promise<{ error: AuthError | null }>;
  /** The text for an action that cannot work twice. */
  serverErrorText?: string;
  onSuccess?: () => void;
}

/** A button that sends one request, and shows its error. */
export function AuthAction({
  action,
  serverErrorText,
  onSuccess,
  ...props
}: AuthActionProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="grid gap-2">
      <Button
        $kind="bevel"
        disabled={pending}
        accessibleWhenDisabled
        onClick={async () => {
          setPending(true);
          setError("");
          const result = await action();
          // Also after a success, because Back can show this page again.
          setPending(false);
          if (result.error) {
            setError(getAuthErrorText(result.error, serverErrorText));
          } else {
            onSuccess?.();
          }
        }}
        {...props}
      />
      <p role="alert" className="text-sm empty:hidden">
        {error}
      </p>
    </div>
  );
}

export interface AuthCodeFieldProps {
  name: ak.FormInputProps["name"];
}

export function AuthCodeField({ name }: AuthCodeFieldProps) {
  return (
    <AuthField
      name={name}
      label="Code"
      description="The 6 digits from the email. They work for 10 minutes."
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus
      className="tabular-nums"
    />
  );
}

// The code works once, so it is used up when only the answer is lost.
export const SAVE_ERROR_TEXT =
  "We do not know if your password is saved. Try again, or try to sign in with it.";

const SEND_ERROR_TEXT =
  "We do not know if the email was sent. If it does not arrive, send another one.";

export interface SentEmail {
  email: string;
  /** Whether the server failed or did not answer. It can still arrive. */
  uncertain: boolean;
}

export interface SentEmailActionsProps extends SentEmail {
  /** Goes back to the form that asked for the email address. */
  onBack: () => void;
}

/**
 * The actions for a person who does not find the email. Another email is
 * possible only after some time, since the first one needs time to arrive. An
 * uncertain one may never arrive, so there is no wait after it.
 */
export function SentEmailActions({
  email,
  uncertain,
  onBack,
}: SentEmailActionsProps) {
  const [seconds, setSeconds] = useState(uncertain ? 0 : RESEND_SECONDS);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(uncertain ? SEND_ERROR_TEXT : "");
  const waiting = seconds > 0;

  useEffect(() => {
    if (!waiting) return;
    const interval = setInterval(() => {
      setSeconds((value) => value - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [waiting]);

  const onSend = async () => {
    setSending(true);
    setStatus("");
    const { error } = await sendCode(email);
    setSending(false);
    if (error) {
      setStatus(getAuthErrorText(error, SEND_ERROR_TEXT));
      return;
    }
    setSeconds(RESEND_SECONDS);
    // This must not tell whether the address has an account.
    setStatus("Check your inbox again.");
  };

  return (
    <div className="grid gap-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <Button
          $lightnessPush
          disabled={waiting || sending}
          accessibleWhenDisabled
          onClick={onSend}
        >
          Send another email
          {/* Hidden, because a screen reader would read each new number. */}
          {waiting && (
            <span aria-hidden className="tabular-nums">
              ({seconds} s)
            </span>
          )}
        </Button>
        <Button $lightnessPush onClick={onBack}>
          Use another address
        </Button>
      </div>
      <BotCheck />
      <p role="status" className="empty:hidden">
        {status}
      </p>
    </div>
  );
}

export interface ConfirmEmailFormProps
  extends Credentials, SentEmailActionsProps {}

/**
 * Asks for the code that confirms an email address. The code also signs the
 * person in.
 */
export function ConfirmEmailForm({
  email,
  password,
  uncertain,
  onBack,
}: ConfirmEmailFormProps) {
  const form = ak.useFormStore({ defaultValues: { code: "" } });

  ak.useFormSubmit(form, async ({ values }) => {
    const { code } = values;
    const { error } = await savePassword({ email, code, password });
    if (error) {
      form.setError(form.names.code, getAuthErrorText(error, SAVE_ERROR_TEXT));
      return;
    }
    openAccount();
  });

  return (
    <div className="grid gap-6">
      <p>
        To confirm your address, enter the code from our email to{" "}
        <strong>{email}</strong>.
      </p>
      <AuthForm store={form}>
        <AuthCodeField name={form.names.code} />
        <AuthSubmit>Continue</AuthSubmit>
      </AuthForm>
      <SentEmailActions email={email} uncertain={uncertain} onBack={onBack} />
    </div>
  );
}

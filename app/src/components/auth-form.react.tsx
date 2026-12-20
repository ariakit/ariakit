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
import { useEffect, useRef, useState } from "react";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import type {
  Credentials,
  SavePasswordParams,
} from "#app/lib/auth-client.react.ts";
import {
  authClient,
  getAuthErrorText,
  openAccount,
  PASSWORD_SAVED_HASH,
  savePassword,
  sendCode,
  SIGN_IN_PATH,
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

/**
 * Saves the password, then opens the account with it. The sign-in can wait for
 * the bot check, so the form must tell when the password is `saved`. The form
 * gets the ref, which is empty after the person leaves. Then the page that they
 * chose must stay open.
 */
export function useSavePassword() {
  const ref = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(false);

  const save = async (params: SavePasswordParams) => {
    const { email, password } = params;
    const { error } = await savePassword(params);
    if (error) return error;
    if (!ref.current) return null;
    setSaved(true);
    const signIn = await authClient.signIn.email({ email, password });
    if (!ref.current) return null;
    if (signIn.error) {
      // The code is used up, so the person cannot try this step again.
      window.location.replace(SIGN_IN_PATH + PASSWORD_SAVED_HASH);
    } else {
      openAccount();
    }
    return null;
  };

  return { ref, saved, save };
}

export interface SentEmailActionsProps {
  email: string;
  /** Whether the code did its work, so nobody needs another one. */
  saved: boolean;
  /** Goes back to the form that asked for the email address. */
  onBack: () => void;
}

/**
 * The actions for a person who does not find the email. Another email is
 * possible only after some time, since the first one needs time to arrive.
 */
export function SentEmailActions({
  email,
  saved,
  onBack,
}: SentEmailActionsProps) {
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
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
      setStatus(getAuthErrorText(error));
      return;
    }
    setSeconds(RESEND_SECONDS);
    // This must not tell whether the address has an account.
    setStatus("Check your inbox again.");
  };

  return (
    <div className="grid gap-3 text-sm">
      {!saved && (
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
      )}
      <p role="status" className="empty:hidden">
        {saved ? "Your password is saved." : status}
      </p>
    </div>
  );
}

export interface ConfirmEmailFormProps extends Credentials {
  /** Goes back to the form that asked for the email address. */
  onBack: () => void;
}

/**
 * Asks for the code that confirms an email address. The code also signs the
 * person in.
 */
export function ConfirmEmailForm({
  email,
  password,
  onBack,
}: ConfirmEmailFormProps) {
  const form = ak.useFormStore({ defaultValues: { code: "" } });
  const { ref, saved, save } = useSavePassword();

  ak.useFormSubmit(form, async ({ values }) => {
    const { code } = values;
    const error = await save({ email, code, password });
    if (error) {
      form.setError(form.names.code, getAuthErrorText(error, SAVE_ERROR_TEXT));
    }
  });

  return (
    <div ref={ref} className="grid gap-6">
      <p>
        We sent an email to <strong>{email}</strong>. Enter the code from it to
        confirm your address.
      </p>
      <AuthForm store={form}>
        <AuthCodeField name={form.names.code} />
        <AuthSubmit>Continue</AuthSubmit>
        <BotCheck />
      </AuthForm>
      <SentEmailActions email={email} saved={saved} onBack={onBack} />
    </div>
  );
}

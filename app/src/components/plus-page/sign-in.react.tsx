/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Button,
  ButtonContent,
  ButtonDescription,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { InputError } from "@ariakit/ui/components/input.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconArrowRight, IconPencil } from "@tabler/icons-react";
import type { SubmitEvent } from "react";
import { useId, useState } from "react";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import { Icon } from "#app/icons/icon.react.tsx";
import { getAuthErrorText } from "#app/lib/auth-errors.ts";
import { SEND_CODE_ACTION } from "#app/lib/plus-page.ts";
import type { SignInStep } from "#app/lib/plus-place.ts";
import {
  CODE_LENGTH,
  CodeInput,
  Field,
  FormError,
  ResendButton,
  SentTo,
  Spinner,
  useErrorFocus,
  useResendSeconds,
} from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import {
  PageLink,
  PersonAvatar,
  StepBody,
  StepHeading,
  useFirstFocus,
  useIsReady,
} from "./parts.react.tsx";

const providers = [
  { id: "github", name: "GitHub" },
  { id: "google", name: "Google" },
] as const;

/**
 * The buttons that sign a person in with another account. The first use also
 * creates the account here.
 */
function Providers() {
  const { busy, setBusy, getSignInHref } = useFlow();
  return (
    <form
      method="post"
      action={getSignInHref("email")}
      // GitHub and Google have their own pages, and the client router cannot
      // follow a form to another site.
      data-astro-reload=""
      className="grid grid-cols-2 gap-3"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        const { submitter } = event.nativeEvent;
        const found = providers.find(
          ({ id }) => submitter?.getAttribute("value") === id,
        );
        if (busy || !found) {
          event.preventDefault();
          return;
        }
        setBusy(found.id);
      }}
    >
      {providers.map(({ id, name }) => (
        <Button
          key={id}
          type="submit"
          name="provider"
          value={id}
          $border
          $borderType="inset"
          $edgeWeight={16}
          $lighten={2}
          aria-label={`Continue with ${name}`}
          disabled={!!busy}
          // The browser reads the form after this state changes, and a button
          // with a real `disabled` attribute is not a part of it.
          accessibleWhenDisabled
          className="justify-center"
        >
          <ButtonSlot>
            {busy === id ? <Spinner /> : <Icon name={id} />}
          </ButtonSlot>
          <ButtonLabel>{name}</ButtonLabel>
        </Button>
      ))}
    </form>
  );
}

function Or() {
  return (
    <Text $size="xs" $ink={60} render={<div />} className="flex items-center">
      <Separator $line="solid" $edgeWeight={12} $my={0} className="flex-1" />
      <span className="px-3">or</span>
      <Separator $line="solid" $edgeWeight={12} $my={0} className="flex-1" />
    </Text>
  );
}

interface SubmitProps {
  children: string;
}

function Submit({ children }: SubmitProps) {
  const { busy } = useFlow();
  const sending = busy === "form";
  return (
    <Button
      type="submit"
      $layer="brand"
      disabled={sending}
      accessibleWhenDisabled
      className="w-full justify-center"
    >
      {sending && (
        <ButtonSlot>
          <Spinner />
        </ButtonSlot>
      )}
      <ButtonLabel>{children}</ButtonLabel>
    </Button>
  );
}

interface EmailTextProps {
  label?: string;
}

/** The address of the sign-in, with a link to correct it. */
function EmailText({ label }: EmailTextProps) {
  const { page, getSignInHref } = useFlow();
  return (
    <SentTo email={page.signIn.email} label={label}>
      <Button
        $size="sm"
        aria-label="Use another address"
        title="Use another address"
        render={<PageLink href={getSignInHref("email")} />}
      >
        <ButtonSlot>
          <IconPencil aria-hidden />
        </ButtonSlot>
      </Button>
    </SentTo>
  );
}

function EmailFields() {
  const { page, busy, signInError, clearSignInError } = useFlow();
  const [email, setEmail] = useState(page.signIn.email);
  const ref = useFirstFocus<HTMLInputElement>({ skipTouch: true });
  return (
    <>
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        value={email}
        readOnly={!!busy}
        ref={ref}
        error={signInError?.field === "email" ? signInError.text : null}
        onChange={(event) => {
          setEmail(event.currentTarget.value);
          clearSignInError();
        }}
      />
      <Submit>Continue</Submit>
    </>
  );
}

interface CodeFieldsProps {
  /** Sends the form with the whole code. */
  onComplete: (code: string) => void;
}

function CodeFields({ onComplete }: CodeFieldsProps) {
  const { page, busy, signInError, clearSignInError, getSignInHref } =
    useFlow();
  const { sentAt } = page.signIn;
  const [firstSentAt] = useState(sentAt);
  const seconds = useResendSeconds(sentAt, page.now);
  const [code, setCode] = useState("");
  const [lastError, setLastError] = useState(signInError);
  if (signInError !== lastError) {
    setLastError(signInError);
    // The whole code went out already, so the person types it again.
    if (signInError && code.length === CODE_LENGTH) setCode("");
  }
  const errorId = useId();
  const error = signInError?.field === "code" ? signInError.text : null;
  return (
    <>
      <div className="grid gap-2">
        <CodeInput
          // A new error starts the shake again.
          key={error ? page.now : undefined}
          value={code}
          busy={busy === "form"}
          invalid={!!error}
          describedBy={error ? errorId : undefined}
          onChange={(value) => {
            setCode(value);
            clearSignInError();
            if (value.length < CODE_LENGTH) return;
            onComplete(value);
          }}
        />
        {error && <InputError id={errorId}>{error}</InputError>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <ResendButton
          type="submit"
          name="action"
          value={SEND_CODE_ACTION}
          seconds={seconds}
          disabled={!!busy}
        />
        <span role="status" className="sr-only">
          {sentAt !== firstSentAt && "Check your inbox again."}
        </span>
        <Text $size="sm">
          <Link render={<PageLink href={getSignInHref("password")} />}>
            Use your password instead
          </Link>
        </Text>
      </div>
    </>
  );
}

function PasswordFields() {
  const { page, busy, signInError, clearSignInError } = useFlow();
  const [password, setPassword] = useState("");
  const ref = useFirstFocus<HTMLInputElement>();
  return (
    <>
      {/* So that the browser saves the password with its address. */}
      <input
        type="email"
        autoComplete="username"
        value={page.signIn.email}
        readOnly
        hidden
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        ref={ref}
        value={password}
        readOnly={!!busy}
        error={signInError?.field === "password" ? signInError.text : null}
        onChange={(event) => {
          setPassword(event.currentTarget.value);
          clearSignInError();
        }}
      />
      <Submit>Sign in</Submit>
      {/*
       * This sends an email, so it is not a link to the step with the code.
       */}
      <Button
        type="submit"
        name="action"
        value={SEND_CODE_ACTION}
        $size="sm"
        $lightnessPush
        disabled={!!busy}
        accessibleWhenDisabled
        className="justify-self-start"
      >
        Email me a code instead
      </Button>
    </>
  );
}

interface SignInFormProps {
  step: SignInStep;
}

/** The form of a step. The server takes it, and opens the next one. */
function SignInForm({ step }: SignInFormProps) {
  const { signInError, submitSignIn, busy } = useFlow();
  const [localError, setLocalError] = useState<string | null>(null);
  const formRef = useErrorFocus(signInError);

  const send = (form: HTMLFormElement, data: FormData) => {
    setLocalError(null);
    const isOther = data.has("action");
    const read = (name: string) => {
      const value = data.get(name);
      return typeof value === "string" ? value : "";
    };
    if (step === "email" && !/.@./.test(read("email"))) {
      setLocalError(getAuthErrorText({ status: 400, code: "INVALID_EMAIL" }));
      return;
    }
    if (step === "password" && !isOther && !read("password")) {
      setLocalError("Enter your password.");
      return;
    }
    if (step === "code" && !isOther && read("code").length < CODE_LENGTH) {
      setLocalError("Enter the 6 digits from the email.");
      return;
    }
    submitSignIn(form, data);
  };

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      className="grid gap-5"
      onChange={() => setLocalError(null)}
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        // The bot check needs a moment before the client router can send it.
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget;
        send(form, new FormData(form, event.nativeEvent.submitter));
      }}
    >
      <FormError>
        {localError ?? (signInError?.field === "form" && signInError.text)}
      </FormError>
      {step === "code" ? (
        <CodeFields
          onComplete={(code) => {
            const form = formRef.current;
            if (!form) return;
            const data = new FormData(form);
            // The field has the last digit only after the next render.
            data.set("code", code);
            send(form, data);
          }}
        />
      ) : step === "password" ? (
        <PasswordFields />
      ) : (
        <EmailFields />
      )}
      <BotCheck />
    </form>
  );
}

/** The way back to the account that the buyer had before. */
function PreviousAccount() {
  const { previousUser, license, getLicenseHref } = useFlow();
  if (!previousUser) return null;
  return (
    <Button
      $border
      $borderType="inset"
      $edgeWeight={16}
      $lighten={2}
      render={<PageLink href={getLicenseHref(license, false)} />}
    >
      <ButtonSlot $kind="box" $rowSpan={2} $size="md">
        <PersonAvatar email={previousUser.email} />
      </ButtonSlot>
      <ButtonContent>
        <ButtonDescription>Continue as</ButtonDescription>
        <ButtonLabel>{previousUser.email}</ButtonLabel>
      </ButtonContent>
      <ButtonSlot $rowSpan={2}>
        <IconArrowRight aria-hidden />
      </ButtonSlot>
    </Button>
  );
}

const stepTitles: Record<SignInStep, string> = {
  email: "Sign in or create an account",
  code: "Check your email",
  password: "Enter your password",
};

export interface SignInStepProps {
  step: SignInStep;
  /** The page has no other title. */
  isTitle?: boolean;
}

/** The sign-in: GitHub, Google, or an address and then its code or password. */
export function SignInStep({ step, isTitle }: SignInStepProps) {
  const isReady = useIsReady();
  const title = stepTitles[step];
  const heading = <StepHeading isTitle={isTitle}>{title}</StepHeading>;
  if (step === "email") {
    return (
      <StepBody inert={!isReady} className="max-w-[22rem] gap-6">
        {heading}
        <PreviousAccount />
        <Providers />
        <Or />
        <SignInForm step={step} />
      </StepBody>
    );
  }
  return (
    <StepBody inert={!isReady} className="max-w-[22rem] gap-7">
      <div className="grid gap-1.5">
        {heading}
        <EmailText label={step === "password" ? "Sign in as" : undefined} />
      </div>
      <SignInForm step={step} />
    </StepBody>
  );
}

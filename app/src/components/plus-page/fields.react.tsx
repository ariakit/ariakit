/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Input,
  InputDescription,
  InputError,
  InputField,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconEye, IconEyeOff, IconLoader2 } from "@tabler/icons-react";
import { cx } from "clava";
import type { ComponentProps, ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { useFirstFocus } from "./parts.react.tsx";

/** The digits of an emailed code. */
export const CODE_LENGTH = 6;

/** The time that an email needs to arrive. */
const RESEND_SECONDS = 30;

export function Spinner() {
  return <IconLoader2 aria-hidden className="animate-spin" />;
}

export interface FormErrorProps {
  children?: ReactNode;
}

/** An error that is not about one field. */
export function FormError({ children }: FormErrorProps) {
  if (!children) return null;
  return (
    <InputError role="alert" $layer="danger" $mix={12} $p={3}>
      {children}
    </InputError>
  );
}

/**
 * Returns a ref for a form, whose field with an error takes the focus when the
 * error is new. A screen reader then reads both.
 */
export function useErrorFocus(error: unknown) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!error) return;
    const field = ref.current?.querySelector<HTMLElement>("[aria-invalid]");
    field?.focus({ preventScroll: true });
  }, [error]);
  return ref;
}

export interface FieldProps extends Omit<ComponentProps<typeof Input>, "size"> {
  label: string;
  description?: string;
  error?: string | null;
}

/**
 * A labelled field with its error. A password field also gets a button that
 * shows the password.
 */
export function Field({
  label,
  description,
  error,
  type,
  ...props
}: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const input = (
    <Input
      id={id}
      type={password && visible ? "text" : type}
      aria-invalid={error ? true : undefined}
      aria-describedby={
        error ? `${id}-error` : description ? `${id}-description` : undefined
      }
      required
      {...props}
    />
  );
  return (
    <InputField>
      <InputLabel htmlFor={id}>{label}</InputLabel>
      {password ? (
        <InputGroup>
          {input}
          <InputSlot $size="2xl">
            <Button
              type="button"
              aria-label="Show password"
              aria-pressed={visible}
              $size="sm"
              onClick={() => setVisible(!visible)}
            >
              <ButtonSlot>
                {visible ? <IconEyeOff aria-hidden /> : <IconEye aria-hidden />}
              </ButtonSlot>
            </Button>
          </InputSlot>
        </InputGroup>
      ) : (
        input
      )}
      {error && <InputError id={`${id}-error`}>{error}</InputError>}
      {description && !error && (
        <InputDescription id={`${id}-description`}>
          {description}
        </InputDescription>
      )}
    </InputField>
  );
}

export interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  /** The code has letters too, such as the one of a program. */
  letters?: boolean;
  invalid?: boolean;
  busy?: boolean;
  describedBy?: string;
  /** The name in the form. */
  name?: string;
}

/**
 * One box for each sign, drawn below one real input, so that paste, autofill
 * from an email, and screen readers work as in any other field.
 */
export function CodeInput({
  value,
  onChange,
  length = CODE_LENGTH,
  letters,
  invalid,
  busy,
  describedBy,
  name = "code",
}: CodeInputProps) {
  const [focused, setFocused] = useState(false);
  const ref = useFirstFocus<HTMLInputElement>();
  const active = Math.min(value.length, length - 1);
  const half = length / 2;
  const renderSign = (index: number) => {
    const sign = value[index];
    const current = focused && index === active && !busy;
    return (
      <span
        key={index}
        data-code-box
        data-invalid={invalid || undefined}
        data-current={current || undefined}
        data-filled={!!sign || undefined}
        className={cx(
          "grid aspect-4/5 min-w-0 flex-1 place-items-center rounded-lg text-2xl font-medium tabular-nums",
          busy && "motion-safe:animate-pulse",
        )}
        style={busy ? { animationDelay: `${index * 90}ms` } : undefined}
      >
        {sign ? (
          <span className="motion-safe:animate-[plus-page-pop_180ms_ease-out]">
            {sign}
          </span>
        ) : (
          current && (
            <span className="h-[1.1em] w-0.5 animate-[plus-page-caret_1.1s_steps(1)_infinite] bg-current" />
          )
        )}
      </span>
    );
  };
  // A code in two halves is easier to compare.
  const renderHalf = (start: number) => (
    <span className="flex min-w-0 flex-1 gap-2 max-sm:gap-1.5">
      {Array.from({ length: half }, (_, index) => renderSign(start + index))}
    </span>
  );
  return (
    <div
      className={cx(
        "relative flex w-full items-center gap-3 max-sm:gap-2",
        invalid && "motion-safe:animate-[plus-page-shake_360ms_ease-in-out]",
      )}
    >
      <span aria-hidden className="contents">
        {renderHalf(0)}
        <span className="h-0.5 w-2.5 flex-none rounded-full bg-current/30" />
        {renderHalf(half)}
      </span>
      <input
        ref={ref}
        aria-label="Code"
        name={name}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        inputMode={letters ? "text" : "numeric"}
        autoComplete={letters ? "off" : "one-time-code"}
        autoCapitalize={letters ? "characters" : undefined}
        spellCheck={false}
        value={value}
        readOnly={busy}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(event) => {
          const next = event.target.value
            .replace(letters ? /[^a-z0-9]/gi : /\D/g, "")
            .toUpperCase()
            .slice(0, length);
          // One more sign after a whole code is no new code.
          if (next === value) return;
          onChange(next);
        }}
        className="absolute inset-0 size-full cursor-text rounded-lg bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
    </div>
  );
}

/**
 * The seconds until another email can go out. The first one needs time to
 * arrive.
 */
export function useResendSeconds(sentAt: number | null, now: number) {
  const getSeconds = (time: number) => {
    if (sentAt == null) return 0;
    return Math.max(0, Math.ceil((sentAt - time) / 1000) + RESEND_SECONDS);
  };
  const [seconds, setSeconds] = useState(() => getSeconds(now));
  const [lastSentAt, setLastSentAt] = useState(sentAt);
  if (sentAt !== lastSentAt) {
    setLastSentAt(sentAt);
    setSeconds(getSeconds(now));
  }
  const waiting = seconds > 0;
  useEffect(() => {
    if (!waiting) return;
    const interval = setInterval(() => setSeconds((value) => value - 1), 1000);
    return () => clearInterval(interval);
  }, [waiting]);
  return seconds;
}

export interface ResendButtonProps extends Pick<
  ButtonProps,
  "type" | "name" | "value" | "disabled" | "onClick"
> {
  seconds: number;
}

/** Sends the email with the code again. */
export function ResendButton({
  seconds,
  disabled,
  ...props
}: ResendButtonProps) {
  return (
    <Button
      type="button"
      $size="sm"
      $lightnessPush
      disabled={seconds > 0 || disabled}
      accessibleWhenDisabled
      className="tabular-nums"
      {...props}
    >
      <ButtonLabel>
        Send again
        {/* A screen reader would read each new number. */}
        {seconds > 0 && (
          <span aria-hidden> in 0:{String(seconds).padStart(2, "0")}</span>
        )}
      </ButtonLabel>
    </Button>
  );
}

export interface SentToProps {
  email: string;
  /** What the address is for. */
  label?: string;
  /** What is after the address. */
  children?: ReactNode;
}

/** Where the code went. */
export function SentTo({
  email,
  label = "We sent a 6-digit code to",
  children,
}: SentToProps) {
  return (
    <div className="grid gap-1">
      <Text $ink={70} render={<p />}>
        {label}
      </Text>
      <p className="flex min-w-0 items-center gap-1.5 font-medium">
        <span className="truncate">{email}</span>
        {children}
      </p>
    </div>
  );
}

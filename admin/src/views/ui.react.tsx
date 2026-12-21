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
  Disclosure,
  DisclosureGroup,
} from "@ariakit/ui/components/disclosure.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  HeadingDescription,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputDescription,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  RadioField,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import type { ReactNode } from "react";
import { useId } from "react";
import { MAX_REASON_LENGTH } from "../rules.ts";

export interface CardProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

/** A section of a page, with a heading of the next level. */
export function Card({ title, description, actions, children }: CardProps) {
  return (
    <Frame
      render={<section />}
      $layer
      $rounded="xl"
      $p={4}
      $border
      // One column that can shrink below its content, so a narrow screen fits
      // the search forms and scrolls the tables inside their frames.
      className="grid grid-cols-1 content-start gap-4"
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-0.5">
            {/* The page heading is the only first level one. */}
            <HeadingLevel level={2}>
              <ak.Heading className="text-base font-semibold">
                {title}
              </ak.Heading>
            </HeadingLevel>
            {description && (
              <HeadingDescription className="text-sm">
                {description}
              </HeadingDescription>
            )}
          </div>
          {actions}
        </div>
      )}
      {children}
    </Frame>
  );
}

export interface StatProps {
  label: string;
  value: number;
  href?: string;
}

/** A number at the top of a page. With an address, its label is a link. */
export function Stat({ label, value, href }: StatProps) {
  return (
    <Frame $layer $rounded="xl" $p={4} $border className="grid gap-1">
      {href ? (
        <Link href={href} $size="sm" className="w-fit">
          {label}
        </Link>
      ) : (
        <span className="ak-ink-70 text-sm">{label}</span>
      )}
      <span className="text-2xl font-semibold tabular-nums">
        {value.toLocaleString("en-US")}
      </span>
    </Frame>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="ak-ink-70 py-6 text-center text-sm">{children}</p>;
}

/**
 * An id, a payment, or a customer of Stripe, in a font that keeps each sign.
 */
export function Id({ children }: { children: ReactNode }) {
  return <code className="font-mono text-[0.9em]">{children}</code>;
}

export interface ReasonFieldProps {
  placeholder: string;
}

/** The reason that each change needs. It goes to the log. */
export function ReasonField({ placeholder }: ReasonFieldProps) {
  // A page has a form for each change, and each one has a reason field.
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <InputField>
      <InputLabel htmlFor={id}>Reason</InputLabel>
      <Input
        id={id}
        render={<textarea rows={3} maxLength={MAX_REASON_LENGTH} />}
        name="reason"
        required
        aria-describedby={hintId}
        placeholder={placeholder}
      />
      <InputDescription id={hintId}>
        Saved in the log. Do not write the email address of the person: the log
        keeps it after the account is deleted.
      </InputDescription>
    </InputField>
  );
}

export interface ChangeFormProps {
  label: string;
  children: ReactNode;
}

/**
 * A change that opens its form below its label, so it asks for a reason before
 * anything happens. Put one or more in a `ChangeForms` group.
 */
export function ChangeForm({ label, children }: ChangeFormProps) {
  return <Disclosure button={label}>{children}</Disclosure>;
}

/** A frame with dividers between the change forms of one item. */
export function ChangeForms({ children }: { children: ReactNode }) {
  return (
    <DisclosureGroup $border $rounded="lg" $p={2}>
      {children}
    </DisclosureGroup>
  );
}

export interface ChoiceFieldProps {
  label: string;
  name: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  defaultValue: string;
}

/** A choice of one option, with radios, so it works without scripts. */
export function ChoiceField({
  label,
  name,
  options,
  defaultValue,
}: ChoiceFieldProps) {
  return (
    <RadioGroup label={label} defaultValue={defaultValue}>
      <RadioList>
        {options.map((option) => (
          <RadioField key={option.value} name={name} value={option.value}>
            {option.label}
          </RadioField>
        ))}
      </RadioList>
    </RadioGroup>
  );
}

export interface TextFieldProps {
  label: string;
  name: string;
  /** A short hint below the field. */
  hint?: ReactNode;
  required?: boolean;
  placeholder?: string;
  type?: string;
  inputMode?: "decimal" | "numeric" | "text" | "email";
  maxLength?: number;
}

/** A field of one line, with its label and an optional hint. */
export function TextField({ label, hint, ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <InputField>
      <InputLabel htmlFor={id}>{label}</InputLabel>
      <Input
        id={id}
        autoComplete="off"
        spellCheck={false}
        aria-describedby={hint ? hintId : undefined}
        {...props}
      />
      {hint && <InputDescription id={hintId}>{hint}</InputDescription>}
    </InputField>
  );
}

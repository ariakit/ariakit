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
import type { ReactNode } from "react";
import { useId } from "react";
import { MAX_REASON_LENGTH } from "../data.ts";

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

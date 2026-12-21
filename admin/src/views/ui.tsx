/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Child, JSX, PropsWithChildren } from "hono/jsx";
import { MAX_REASON_LENGTH } from "../data.ts";

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** A date and time in UTC, so staff in different places read the same value. */
export function formatDate(date: Date) {
  const iso = date.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

export function formatDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

const focusRing =
  "focus-visible:ak-outline focus-visible:ak-outline-primary focus-visible:outline-2 focus-visible:outline-offset-2";

export type Tone = "neutral" | "success" | "warning" | "danger";

const buttonKinds = {
  neutral: "ak-layer ak-layer-6 hover:ak-state-6 active:ak-state-darken-6",
  primary:
    "ak-layer ak-layer-primary ak-layer-contrast hover:ak-state-6 active:ak-state-darken-6",
  danger:
    "ak-layer ak-layer-danger ak-layer-contrast hover:ak-state-6 active:ak-state-darken-6",
};

export type ButtonKind = keyof typeof buttonKinds;

export function buttonClass(kind: ButtonKind = "neutral", extra?: string) {
  return cx(
    "ak-frame ak-frame-field/field inline-flex h-9 items-center justify-center gap-2 px-3 text-sm font-medium whitespace-nowrap select-none",
    buttonKinds[kind],
    focusRing,
    extra,
  );
}

type ButtonProps = JSX.IntrinsicElements["button"] & { kind?: ButtonKind };

export function Button({ kind, class: className, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      class={buttonClass(kind, className as string | undefined)}
      {...props}
    />
  );
}

const fieldClass = cx(
  "ak-layer ak-layer-lighten-6 ak-frame ak-frame-field/field ak-frame-border ak-edge-contrast w-full text-sm placeholder:ak-ink-50",
  focusRing,
);

export function TextInput(props: JSX.IntrinsicElements["input"]) {
  return <input type="text" class={cx(fieldClass, "h-9 px-3")} {...props} />;
}

export function TextArea(props: JSX.IntrinsicElements["textarea"]) {
  return <textarea rows={2} class={cx(fieldClass, "px-3 py-2")} {...props} />;
}

interface FieldProps {
  /** The id of the control, which the label and the hint point to. */
  id: string;
  label: string;
  hint?: Child;
}

/**
 * A label, a control, and a hint. The control must have the `id`, and
 * `aria-describedby` set to `getHintId(id)` when there is a hint, so screen
 * readers say the hint after the name instead of as a part of it.
 */
export function Field({
  id,
  label,
  hint,
  children,
}: PropsWithChildren<FieldProps>) {
  return (
    <div class="grid gap-1.5">
      <label for={id} class="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && (
        <p id={getHintId(id)} class="ak-ink-60 text-xs">
          {hint}
        </p>
      )}
    </div>
  );
}

export function getHintId(id: string) {
  return `${id}-hint`;
}

/** The reason that each change needs. It goes to the log. */
export function ReasonField({ placeholder }: { placeholder: string }) {
  // A page has a form for each change, and each one has a reason field.
  const id = `reason-${crypto.randomUUID()}`;
  return (
    <Field
      id={id}
      label="Reason"
      hint="Saved in the log with your name. Do not write the email address of the person: the log keeps it after the account is deleted."
    >
      <TextArea
        id={id}
        name="reason"
        required
        maxlength={MAX_REASON_LENGTH}
        aria-describedby={getHintId(id)}
        placeholder={placeholder}
      />
    </Field>
  );
}

const badgeTones: Record<Tone, string> = {
  neutral: "ak-layer ak-layer-4",
  success: "ak-layer ak-layer-success ak-layer-mix-15",
  warning: "ak-layer ak-layer-warning ak-layer-mix-20",
  danger: "ak-layer ak-layer-danger ak-layer-mix-15",
};

const badgeTexts: Record<Tone, string> = {
  neutral: "ak-ink-80",
  success: "ak-text ak-text-success ak-text-25",
  warning: "ak-text ak-text-warning ak-text-25",
  danger: "ak-text ak-text-danger ak-text-25",
};

export function Badge({
  tone = "neutral",
  children,
}: PropsWithChildren<{ tone?: Tone }>) {
  return (
    <span
      class={cx(
        badgeTones[tone],
        "ak-frame ak-frame-badge/badge inline-flex items-center px-2 text-xs leading-5 font-medium whitespace-nowrap",
      )}
    >
      <span class={badgeTexts[tone]}>{children}</span>
    </span>
  );
}

interface CardProps {
  title?: string;
  description?: Child;
  actions?: Child;
}

/** A raised surface for one section of a page. */
export function Card({
  title,
  description,
  actions,
  children,
}: PropsWithChildren<CardProps>) {
  return (
    <section class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-card/card ak-frame-bordering grid content-start gap-4">
      {(title || actions) && (
        <header class="flex flex-wrap items-start justify-between gap-3">
          <div class="grid gap-0.5">
            {title && <h2 class="text-base font-semibold">{title}</h2>}
            {description && <p class="ak-ink-60 text-sm">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

/** A table that scrolls on its own on narrow screens. */
export function Table({ children }: PropsWithChildren) {
  return (
    <div class="-mx-5 overflow-x-auto">
      <table class="w-full min-w-max border-collapse text-left text-sm [&_tbody_tr:last-child>td]:border-b-0">
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  class: className,
}: PropsWithChildren<{ class?: string }>) {
  return (
    <th
      scope="col"
      class={cx(
        "ak-ink-60 border-b border-(--ak-edge) px-5 pb-2 text-xs font-medium tracking-wide uppercase",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  class: className,
}: PropsWithChildren<{ class?: string }>) {
  return (
    <td
      class={cx(
        "border-b border-(--ak-edge) px-5 py-2.5 align-middle",
        className,
      )}
    >
      {children}
    </td>
  );
}

export function EmptyState({ children }: PropsWithChildren) {
  return (
    <p class="ak-layer ak-layer-darken-2 ak-frame ak-frame-field/4 ak-ink-60 text-center text-sm">
      {children}
    </p>
  );
}

/** An id, such as a Stripe payment id, in a font that tells 0 from O. */
export function Code({ children }: PropsWithChildren) {
  return <code class="font-mono text-[0.8125rem] break-all">{children}</code>;
}

interface NoticeProps {
  tone: "success" | "danger" | "warning";
  title?: string;
}

// Full class names, because Tailwind finds only the names that it can read in
// the source.
const noticeTones = {
  success: {
    box: "ak-layer-success ak-layer-mix-12 ak-edge-success",
    title: "ak-text ak-text-success ak-text-25",
  },
  danger: {
    box: "ak-layer-danger ak-layer-mix-12 ak-edge-danger",
    title: "ak-text ak-text-danger ak-text-25",
  },
  warning: {
    box: "ak-layer-warning ak-layer-mix-20 ak-edge-warning",
    title: "ak-text ak-text-warning ak-text-25",
  },
};

/** A message after a change. Errors are alerts, so screen readers say them. */
export function Notice({
  tone,
  title,
  children,
}: PropsWithChildren<NoticeProps>) {
  const classes = noticeTones[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      class={cx(
        "ak-layer ak-frame ak-frame-card/4 ak-frame-border ak-edge-30 grid gap-1 text-sm",
        classes.box,
      )}
    >
      {title && <p class={cx(classes.title, "font-semibold")}>{title}</p>}
      <div>{children}</div>
    </div>
  );
}

interface DisclosureProps {
  label: string;
  kind?: ButtonKind;
}

/**
 * A button that opens a small form below it. Each change needs a reason, so the
 * form asks for it before anything happens. It works without scripts.
 */
export function Disclosure({
  label,
  kind = "neutral",
  children,
}: PropsWithChildren<DisclosureProps>) {
  return (
    <details class="group">
      <summary
        class={buttonClass(
          kind,
          "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
        )}
      >
        {label}
        <span
          aria-hidden="true"
          class="ak-ink-60 transition-transform group-open:rotate-180"
        >
          ▾
        </span>
      </summary>
      <div class="pt-3">{children}</div>
    </details>
  );
}

interface StatProps {
  label: string;
  value: number;
  href?: string;
}

export function Stat({ label, value, href }: StatProps) {
  const content = (
    <>
      <span class="ak-ink-60 text-xs font-medium tracking-wide uppercase">
        {label}
      </span>
      <span class="text-2xl font-semibold tabular-nums">
        {value.toLocaleString("en-US")}
      </span>
    </>
  );
  const frame =
    "ak-layer ak-layer-lighten-6 ak-frame ak-frame-card/4 ak-frame-bordering grid gap-1";
  if (!href) return <div class={frame}>{content}</div>;
  return (
    <a href={href} class={cx(frame, "hover:ak-state-4", focusRing)}>
      {content}
    </a>
  );
}

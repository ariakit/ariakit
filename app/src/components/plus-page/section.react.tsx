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
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogDismiss,
  DialogHeader,
  DialogHeaderContent,
  DialogHeading,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { OptionLabel } from "@ariakit/ui/components/option.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { cx } from "clava";
import { Check, Ellipsis } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import { FormError } from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { Box, Card, Knot, span } from "./shell.react.tsx";

export interface SectionProps {
  /** The name of the box, for the scroll. */
  step: string;
  title: string;
  /** The name of the step on a path. */
  label?: string;
  icon: ReactNode;
  /** Takes the place of the title. */
  header?: ReactNode;
  /** What is at the end of the title. */
  end?: ReactNode;
  /** On a path, the person did this step. */
  done?: boolean;
  /** On a path, the person does this step now. */
  current?: boolean;
  children?: ReactNode;
}

/** A part of the home, or a step at the end of a path. */
export function Section({
  step,
  title,
  label = title,
  icon,
  header,
  end,
  done,
  current,
  children,
}: SectionProps) {
  const { mode } = useFlow();
  const content = (
    <div className="@container/section grid grid-cols-1 gap-5">
      <div className="flex min-h-9 items-center justify-between gap-4">
        {header ?? (
          <Heading $level={3} className="truncate">
            {title}
          </Heading>
        )}
        {end}
      </div>
      {children}
    </div>
  );
  if (mode === "home") {
    return (
      <Card step={step} label={title}>
        {content}
      </Card>
    );
  }
  return (
    <Box
      step={step}
      label={title}
      contentId={step}
      width={span(32)}
      padded
      current={current}
      later={!done && !current}
      knot={
        <Knot
          label={label}
          current={current}
          later={!done && !current}
          id={`${done}`}
        >
          {done ? <Check /> : icon}
        </Knot>
      }
    >
      {content}
    </Box>
  );
}

export interface RowProps {
  icon: ReactNode;
  title: ReactNode;
  /** A state, at the end of the row. On a phone, it is below the title. */
  detail?: ReactNode;
  /** The actions. */
  children?: ReactNode;
}

/** A person or a machine. */
export function Row({ icon, title, detail, children }: RowProps) {
  return (
    <li className="flex min-h-11 items-center gap-3 @max-[28rem]/section:min-h-14">
      {icon}
      <div className="flex min-w-0 flex-1 items-center gap-3 @max-[28rem]/section:flex-col @max-[28rem]/section:items-start @max-[28rem]/section:gap-0">
        <span className="min-w-0 max-w-full truncate font-medium @min-[28rem]/section:flex-1">
          {title}
        </span>
        {detail && (
          <Text $size="sm" $ink={60}>
            {detail}
          </Text>
        )}
      </div>
      {children && (
        <div className="flex flex-none items-center gap-1">{children}</div>
      )}
    </li>
  );
}

/** The list of the rows. */
export function Rows({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cx("grid grid-cols-1", className)} {...props} />;
}

export interface RowMenuProps {
  label: string;
  children: ReactNode;
}

/** The actions of a row that people need only sometimes. */
export function RowMenu({ label, children }: RowMenuProps) {
  return (
    <ak.MenuProvider placement="bottom-end">
      <Button $size="sm" aria-label={label} render={<ak.MenuButton />}>
        <ButtonSlot>
          <Ellipsis />
        </ButtonSlot>
      </Button>
      <ak.Menu
        portal
        unmountOnHide
        gutter={6}
        {...popover.jsx({ $p: 1, className: "min-w-40 text-sm" })}
      >
        {children}
      </ak.Menu>
    </ak.MenuProvider>
  );
}

export interface RowMenuItemProps extends ak.MenuItemProps {
  danger?: boolean;
}

export function RowMenuItem({ danger, children, ...props }: RowMenuItemProps) {
  return (
    <ak.MenuItem
      {...option.jsx({
        className: "w-full cursor-default",
      })}
      {...props}
    >
      <OptionLabel $text={danger ? "danger" : undefined}>
        {children}
      </OptionLabel>
    </ak.MenuItem>
  );
}

/** Runs an action, and returns the text of an error. */
export type ConfirmAction = () => Promise<string | null> | null;

export interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  /** What the button does. */
  confirm: string;
  /** Whether the action takes something away. */
  danger?: boolean;
  /** Comes before the buttons. */
  children?: ReactNode;
  /** The dialog stays with the text of an error. */
  onConfirm: ConfirmAction;
}

/** Asks before an action that nobody can undo. */
export function Confirm({ open, onClose, ...props }: ConfirmProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      unmountOnHide
      className="flex flex-col gap-5"
    >
      {/*
       * A component of its own, so an error is gone when the dialog closes.
       */}
      <ConfirmContent onClose={onClose} {...props} />
    </Dialog>
  );
}

function ConfirmContent({
  onClose,
  title,
  description,
  confirm,
  danger,
  children,
  onConfirm,
}: Omit<ConfirmProps, "open">) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      method="post"
      className="contents"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        setPending(true);
        setError(null);
        const text = await onConfirm();
        setPending(false);
        if (text) {
          setError(text);
          return;
        }
        onClose();
      }}
    >
      <DialogHeader>
        <DialogHeaderContent>
          <DialogHeading>{title}</DialogHeading>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeaderContent>
        <DialogClose />
      </DialogHeader>
      {children}
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <DialogDismiss type="button">Cancel</DialogDismiss>
        <Button
          type="submit"
          $layer={danger ? "danger" : "brand"}
          disabled={pending}
          accessibleWhenDisabled
        >
          <ButtonLabel>{confirm}</ButtonLabel>
        </Button>
      </div>
    </form>
  );
}

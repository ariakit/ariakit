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
import { OptionLabel } from "@ariakit/ui/components/option.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import { popover } from "@ariakit/ui/styles/popover";
import { IconDots } from "@tabler/icons-react";
import { cx } from "clava";
import type { ReactNode } from "react";
import { useState } from "react";
import { FormError } from "./fields.react.tsx";
import { Box, padClass, StepHeading, useIsReady } from "./parts.react.tsx";

export interface PartProps {
  /** The name of the part, for the scroll and the focus. */
  name: string;
  title: string;
  /** A fact at the end of the title. */
  detail?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A part of the account, in a box that shares its lines with the others. */
export function Part({ name, title, detail, className, children }: PartProps) {
  const isReady = useIsReady();
  return (
    <Box
      data-part={name}
      role="region"
      aria-label={title}
      inert={!isReady}
      className={cx("scroll-mt-24 gap-6", padClass, className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <StepHeading>{title}</StepHeading>
        {detail && <Text $ink={70}>{detail}</Text>}
      </div>
      {children}
    </Box>
  );
}

export interface RowMenuProps {
  label: string;
  /** The button is beside others, so it has their size and their surface. */
  large?: boolean;
  children: ReactNode;
}

/** The actions that people need only sometimes. */
export function RowMenu({ label, large, children }: RowMenuProps) {
  return (
    <ak.MenuProvider placement="bottom-end">
      <Button
        {...(large ? { $lightnessPush: true } : { $size: "sm" })}
        aria-label={label}
        title={label}
        render={<ak.MenuButton />}
      >
        <ButtonSlot>
          <IconDots aria-hidden />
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

export interface MenuActionProps extends ak.MenuItemProps {
  danger?: boolean;
}

export function MenuAction({ danger, children, ...props }: MenuActionProps) {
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

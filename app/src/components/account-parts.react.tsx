/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogDisclosure,
  DialogDismiss,
  DialogHeader,
  DialogHeaderContent,
  DialogHeading,
  DialogProvider,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import type { Action } from "#app/components/action-button.react.tsx";
import { useAction } from "#app/components/action-button.react.tsx";
import { authClient } from "#app/lib/auth-client.react.ts";
import { SIGN_IN_PATH, withNext } from "#app/lib/paths.ts";
import type { Notice } from "#app/lib/plus-client.react.ts";

type Session = typeof authClient.$Infer.Session;

export interface SignedInProps {
  /** The page to return to after the sign-in. */
  next?: string;
  children: (user: Session["user"]) => ReactNode;
}

/**
 * Shows its children to a person who is signed in. Anyone else goes to the
 * sign-in page. The page itself is the same file for everyone, so all personal
 * data comes from the server through this component.
 */
export function SignedIn({ next, children }: SignedInProps) {
  const { data, error, isPending, refetch } = authClient.useSession();
  const signedOut = !data && !isPending && !error;

  // This also runs after a sign-out, here or in another tab.
  useEffect(() => {
    if (!signedOut) return;
    window.location.replace(withNext(SIGN_IN_PATH, next ?? null));
  }, [signedOut, next]);

  if (data) return children(data.user);
  if (error) {
    return (
      <LoadError onRetry={() => refetch()}>
        We could not load your account.
      </LoadError>
    );
  }
  return <p role="status">Loading your account…</p>;
}

export interface LoadErrorProps {
  children: ReactNode;
  onRetry: () => void;
}

export function LoadError({ children, onRetry }: LoadErrorProps) {
  return (
    <div className="grid justify-items-start gap-4">
      <p role="alert">{children}</p>
      <Button $kind="bevel" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export interface AccountSectionProps {
  title: string;
  children: ReactNode;
}

export function AccountSection({ title, children }: AccountSectionProps) {
  return (
    <section className="grid justify-items-start gap-4">
      <Heading $level={3}>{title}</Heading>
      {children}
    </section>
  );
}

export interface StatusNoticeProps {
  notice: Notice | null;
}

/**
 * The result of the last action. It takes the focus when the control that had
 * it is gone, such as the button of an invitation that the person accepted.
 */
export function StatusNotice({ notice }: StatusNoticeProps) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!notice) return;
    if (document.activeElement !== document.body) return;
    ref.current?.focus();
  }, [notice]);

  return (
    <p
      ref={ref}
      role="status"
      tabIndex={-1}
      className="outline-none empty:hidden"
    >
      {notice?.text}
    </p>
  );
}

export interface ConfirmActionProps {
  /** The button that opens the dialog. */
  children: ReactNode;
  title: string;
  description: string;
  /** The text of the button that runs the action. */
  confirm: string;
  /** Whether the action takes something away. */
  danger?: boolean;
  action: Action;
}

/** A button for an action that the person confirms in a dialog. */
export function ConfirmAction({ children, ...props }: ConfirmActionProps) {
  return (
    <DialogProvider>
      <DialogDisclosure $kind="bevel">{children}</DialogDisclosure>
      <Dialog unmountOnHide className="flex flex-col gap-4">
        <ConfirmActionContent {...props} />
      </Dialog>
    </DialogProvider>
  );
}

// A separate component, so an error is gone when the dialog closes.
function ConfirmActionContent({
  title,
  description,
  confirm,
  danger,
  action,
}: Omit<ConfirmActionProps, "children">) {
  const { pending, error, run } = useAction(action);
  return (
    <>
      <DialogHeader>
        <DialogHeaderContent>
          <DialogHeading>{title}</DialogHeading>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeaderContent>
        <DialogClose />
      </DialogHeader>
      <p role="alert" className="text-sm empty:hidden">
        {error}
      </p>
      <div className="flex justify-end gap-2">
        <DialogDismiss>Cancel</DialogDismiss>
        <Button
          $kind="bevel"
          $layer={danger ? "danger" : "brand"}
          disabled={pending}
          accessibleWhenDisabled
          onClick={run}
        >
          {confirm}
        </Button>
      </div>
    </>
  );
}

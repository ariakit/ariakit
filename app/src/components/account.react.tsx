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
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  AuthField,
  AuthForm,
  AuthSubmit,
} from "#app/components/auth-form.react.tsx";
import type { AuthError } from "#app/lib/auth-client.react.ts";
import {
  authClient,
  getAuthErrorText,
  SIGN_IN_PATH,
} from "#app/lib/auth-client.react.ts";

// Each action ends the session, so a second try can fail.
const ACTION_ERROR_TEXT =
  "We do not know if this worked. Reload the page to check.";

/**
 * The account of the person who is signed in. Anyone else goes to the sign-in
 * page. The page itself is the same file for everyone, so all personal data
 * comes from the server through this component.
 */
export function Account() {
  const { data, error, isPending, refetch } = authClient.useSession();
  const [deleted, setDeleted] = useState(false);
  const signedOut = !data && !isPending && !error && !deleted;

  // This also runs after a sign-out, here or in another tab.
  useEffect(() => {
    if (!signedOut) return;
    window.location.replace(SIGN_IN_PATH);
  }, [signedOut]);

  if (deleted) {
    return <AccountDeleted />;
  }
  if (data) {
    return (
      <AccountDetails
        email={data.user.email}
        onDelete={() => setDeleted(true)}
      />
    );
  }
  if (error) {
    return (
      <div className="grid justify-items-start gap-4">
        <p role="alert">We could not load your account.</p>
        <Button onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }
  return <p role="status">Loading your account…</p>;
}

function AccountDeleted() {
  const ref = useRef<HTMLParagraphElement>(null);

  // The dialog that had the focus is gone.
  useEffect(() => ref.current?.focus(), []);

  return (
    <p ref={ref} tabIndex={-1} className="outline-none">
      Your account is deleted.
    </p>
  );
}

interface AccountDetailsProps {
  email: string;
  onDelete: () => void;
}

function AccountDetails({ email, onDelete }: AccountDetailsProps) {
  return (
    <HeadingLevel level={2}>
      <div className="grid gap-10">
        <AccountSection title="Sign-in">
          <p>
            You are signed in as <strong>{email}</strong>.
          </p>
          <div className="flex flex-wrap gap-2">
            <AccountAction action={() => authClient.signOut()}>
              Sign out
            </AccountAction>
            <AccountAction action={() => authClient.revokeSessions()}>
              Sign out on all devices
            </AccountAction>
          </div>
          <p>
            <Link href="/reset-password/">Change your password</Link>
          </p>
        </AccountSection>
        <AccountSection title="Ariakit Plus">
          <p>
            Purchases from ariakit.com do not show here yet. To use them, sign
            in on <Link href="https://ariakit.com/plus">ariakit.com</Link>.
          </p>
        </AccountSection>
        <AccountSection title="Delete account">
          <p>
            This deletes your account on this site. Purchases on ariakit.com
            stay as they are.
          </p>
          <DeleteAccount onDelete={onDelete} />
        </AccountSection>
      </div>
    </HeadingLevel>
  );
}

interface AccountSectionProps {
  title: string;
  children: ReactNode;
}

function AccountSection({ title, children }: AccountSectionProps) {
  return (
    <section className="grid justify-items-start gap-4">
      <Heading $level={3}>{title}</Heading>
      {children}
    </section>
  );
}

interface AccountActionProps {
  action: () => Promise<{ error: AuthError | null }>;
  children: ReactNode;
}

function AccountAction({ action, children }: AccountActionProps) {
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
          const result = await action();
          if (!result.error) {
            // The session is over, so the page must not wait for another answer
            // before it hides the account.
            window.location.replace(SIGN_IN_PATH);
            return;
          }
          setPending(false);
          setError(getAuthErrorText(result.error, ACTION_ERROR_TEXT));
        }}
      >
        {children}
      </Button>
      <p role="alert" className="text-sm empty:hidden">
        {error}
      </p>
    </div>
  );
}

interface DeleteAccountProps {
  onDelete: () => void;
}

function DeleteAccount({ onDelete }: DeleteAccountProps) {
  return (
    <DialogProvider>
      <DialogDisclosure $kind="bevel">Delete account…</DialogDisclosure>
      <Dialog unmountOnHide className="flex flex-col gap-4">
        <DialogHeader>
          <DialogHeaderContent>
            <DialogHeading>Delete your account?</DialogHeading>
            <DialogDescription>You cannot undo this.</DialogDescription>
          </DialogHeaderContent>
          <DialogClose />
        </DialogHeader>
        <DeleteAccountForm onDelete={onDelete} />
      </Dialog>
    </DialogProvider>
  );
}

// A separate component, so the password is gone when the dialog closes.
function DeleteAccountForm({ onDelete }: DeleteAccountProps) {
  const form = ak.useFormStore({ defaultValues: { password: "" } });

  ak.useFormSubmit(form, async ({ values }) => {
    const { error } = await authClient.deleteUser(values);
    if (error) {
      const text = getAuthErrorText(error, ACTION_ERROR_TEXT);
      form.setError(form.names.password, text);
      return;
    }
    onDelete();
  });

  return (
    <AuthForm store={form}>
      <AuthField
        name={form.names.password}
        label="Password"
        type="password"
        autoComplete="current-password"
        autoFocus
      />
      <div className="flex justify-end gap-2">
        <DialogDismiss>Cancel</DialogDismiss>
        <AuthSubmit
          render={<Button $layer="danger" $kind="bevel" />}
          className=""
        >
          Delete account
        </AuthSubmit>
      </div>
    </AuthForm>
  );
}

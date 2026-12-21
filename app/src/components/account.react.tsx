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
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";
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
import { InputError } from "@ariakit/ui/components/input.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  AuthAction,
  AuthField,
  AuthForm,
  AuthSubmit,
} from "#app/components/auth-form.react.tsx";
import {
  ACCOUNT_PATH,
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
      <div className="grid gap-10">
        {data.session.impersonatedBy && <SupportView email={data.user.email} />}
        <AccountDetails
          email={data.user.email}
          onDelete={() => setDeleted(true)}
        />
      </div>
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

interface SupportViewProps {
  email: string;
}

// Staff opened the site as this person from the dashboard. Everything on the
// page works as it does for the person, also the deletion of the account.
function SupportView({ email }: SupportViewProps) {
  return (
    <Callout type="warning">
      <CalloutTitle>Support view</CalloutTitle>
      <p>
        You see the site as <strong>{email}</strong>. What you change here
        changes the account of this person. This view ends after one hour, and
        then you sign in again with your own account.
      </p>
      <div className="flex">
        <AuthAction
          action={() => authClient.admin.stopImpersonating()}
          // Also when the own session of the staff person ended meanwhile.
          serverErrorText="We could not return to your account. Sign out, then sign in with your own account."
          // The own account of the staff person.
          onSuccess={() => window.location.replace(ACCOUNT_PATH)}
        >
          Stop
        </AuthAction>
      </div>
    </Callout>
  );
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

// The session is over, so the page must not wait for another answer before it
// hides the account.
function leave() {
  window.location.replace(SIGN_IN_PATH);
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
            <AuthAction
              action={() => authClient.signOut()}
              serverErrorText={ACTION_ERROR_TEXT}
              onSuccess={leave}
            >
              Sign out
            </AuthAction>
            <AuthAction
              action={() => authClient.revokeSessions()}
              serverErrorText={ACTION_ERROR_TEXT}
              onSuccess={leave}
            >
              Sign out on all devices
            </AuthAction>
          </div>
          <p>
            <Link href="/reset-password/">Change or add a password</Link>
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

// A separate component, so the password is gone when the dialog closes, and the
// next one asks again whether the account has a password.
function DeleteAccountForm({ onDelete }: DeleteAccountProps) {
  const [hasPassword, setHasPassword] = useState<boolean>();
  const form = ak.useFormStore({ defaultValues: { password: "" } });

  useEffect(() => {
    void authClient.listAccounts().then(({ data }) => {
      const isPassword = data?.some((item) => item.providerId === "credential");
      // After an error, the server still checks whether there is a password.
      setHasPassword(isPassword ?? true);
    });
  }, []);

  ak.useFormSubmit(form, async ({ values }) => {
    const { error } = await authClient.deleteUser(hasPassword ? values : {});
    if (error) {
      const text = getAuthErrorText(error, ACTION_ERROR_TEXT);
      form.setError(form.names.password, text);
      return;
    }
    onDelete();
  });

  // A password field that goes away would take the focus with it.
  if (hasPassword == null) {
    return <p role="status">Loading…</p>;
  }

  return (
    <AuthForm store={form}>
      {hasPassword ? (
        <AuthField
          name={form.names.password}
          label="Password"
          type="password"
          autoComplete="current-password"
          autoFocus
        />
      ) : (
        <ak.FormError name={form.names.password} render={<InputError />} />
      )}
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

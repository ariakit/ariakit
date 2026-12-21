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
  authClient,
  getAuthErrorText,
  SIGN_IN_PATH,
} from "#app/lib/auth-client.react.ts";
import type { PlusAccount } from "#app/lib/checkout.ts";
import { getOwn } from "#app/lib/object.ts";
import { CHECKOUT_PATH } from "#app/lib/paths.ts";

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
      // Another account, such as after a sign-in in another tab, reads its own
      // licenses.
      <AccountDetails
        key={data.user.id}
        email={data.user.email}
        onDelete={() => setDeleted(true)}
      />
    );
  }
  if (error) {
    return (
      <div className="grid justify-items-start gap-4">
        <p role="alert">We could not load your account.</p>
        <Button $kind="bevel" onClick={() => refetch()}>
          Try again
        </Button>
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
          <PlusDetails />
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

// The return page of the checkout sends the buyer here with one of these.
const checkoutText: Record<string, string> = {
  complete: "Thank you. Your purchase is complete.",
  processing:
    "Your payment is on its way. The license shows here when Stripe confirms it.",
  pending: "We are confirming your payment. Reload this page in a minute.",
};

const billingText: Record<string, string> = {
  unavailable: "We could not open the billing page. Try again later.",
};

type PlusState =
  | { type: "loading" }
  | { type: "error" }
  | { type: "ready"; account: PlusAccount };

function isPlusAccount(value: unknown): value is PlusAccount {
  if (!value || typeof value !== "object") return false;
  return "personal" in value && "teams" in value && "billing" in value;
}

/** The licenses and teams of the person, read fresh on each visit. */
function PlusDetails() {
  const [search] = useState(
    () => new URLSearchParams(globalThis.location?.search),
  );
  // Each try is a new component, which starts in its loading state.
  const [attempt, setAttempt] = useState(0);
  const checkout = getOwn(checkoutText, search.get("checkout"));
  const billing = getOwn(billingText, search.get("billing"));
  return (
    <>
      {checkout && <p role="status">{checkout}</p>}
      {billing && <p role="alert">{billing}</p>}
      <PlusAttempt
        key={attempt}
        onRetry={() => setAttempt((value) => value + 1)}
      />
    </>
  );
}

function PlusAttempt({ onRetry }: { onRetry: () => void }) {
  const [state, setState] = useState<PlusState>({ type: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/plus/account", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        setState(
          isPlusAccount(body)
            ? { type: "ready", account: body }
            : { type: "error" },
        );
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState({ type: "error" });
      });
    return () => controller.abort();
  }, []);

  if (state.type === "loading") {
    return <p role="status">Loading your licenses…</p>;
  }
  if (state.type === "error") {
    return (
      <>
        <p role="alert">We could not load your licenses.</p>
        <Button $kind="bevel" onClick={onRetry}>
          Try again
        </Button>
      </>
    );
  }
  return <PlusLicenses account={state.account} />;
}

function PlusLicenses({ account }: { account: PlusAccount }) {
  const { personal, teams, billing } = account;
  return (
    <>
      {personal && <p>You have Ariakit Plus with a personal license.</p>}
      {teams.map((team) => (
        <p key={team.id}>
          {team.seat
            ? `You have Ariakit Plus through the team “${team.name}”.`
            : `You manage the team “${team.name}”.`}
          {team.seat && team.owner && " You manage it."}
        </p>
      ))}
      {!personal && !teams.length && <p>You do not have Ariakit Plus yet.</p>}
      <div className="flex flex-wrap gap-2">
        {!personal && (
          <Button $kind="bevel" render={<a href={CHECKOUT_PATH} />}>
            Buy Ariakit Plus
          </Button>
        )}
        <Button
          $kind="bevel"
          render={<a href={`${CHECKOUT_PATH}?license=team`} />}
        >
          Buy a team license
        </Button>
        {/* Stripe's page is on another site, and the client router of the
            site sends a form with fetch, which cannot follow a redirect to
            another site. So this form loads a new page. */}
        {billing && (
          <form method="post" action="/api/plus/billing" data-astro-reload="">
            <Button type="submit" $kind="bevel">
              Invoices and billing
            </Button>
          </form>
        )}
      </div>
    </>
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

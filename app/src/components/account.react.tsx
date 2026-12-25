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
import { HeadingLevel } from "@ariakit/ui/components/heading.ariakit.react";
import { InputError } from "@ariakit/ui/components/input.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { useEffect, useRef, useState } from "react";
import {
  AccountSection,
  ConfirmAction,
  LoadError,
  SignedIn,
  StatusNotice,
} from "#app/components/account-parts.react.tsx";
import { ActionButton } from "#app/components/action-button.react.tsx";
import {
  AuthAction,
  AuthField,
  AuthForm,
  AuthSubmit,
} from "#app/components/auth-form.react.tsx";
import { Logins } from "#app/components/logins.react.tsx";
import {
  authClient,
  getAuthErrorText,
  SIGN_IN_PATH,
} from "#app/lib/auth-client.react.ts";
import type { PlusAccount } from "#app/lib/checkout.ts";
import { getOwn } from "#app/lib/object.ts";
import { CHECKOUT_PATH, TEAM_PATH } from "#app/lib/paths.ts";
import { useAnswer, useTeamAction } from "#app/lib/plus-client.react.ts";
import type { UserInvitation } from "#app/lib/teams.ts";

// Each action ends the session, so a second try can fail.
const ACTION_ERROR_TEXT =
  "We do not know if this worked. Reload the page to check.";

/** The account of the person who is signed in. */
export function Account() {
  const [deleted, setDeleted] = useState(false);
  if (deleted) {
    return <AccountDeleted />;
  }
  return (
    <SignedIn>
      {({ id, email }) => (
        // Another account, such as after a sign-in in another tab, reads its
        // own licenses.
        <AccountDetails
          key={id}
          userId={id}
          email={email}
          onDelete={() => setDeleted(true)}
        />
      )}
    </SignedIn>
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
  userId: string;
  email: string;
  onDelete: () => void;
}

function AccountDetails({ userId, email, onDelete }: AccountDetailsProps) {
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
        <Logins />
        <AccountSection title="Ariakit Plus">
          <PlusDetails userId={userId} />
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

const teamText: Record<string, string> = {
  passed: "The team has a new owner.",
};

function isPlusAccount(value: unknown): value is PlusAccount {
  if (!value || typeof value !== "object") return false;
  return "personal" in value && "teams" in value && "invitations" in value;
}

/** The licenses and teams of the person. */
function PlusDetails({ userId }: { userId: string }) {
  const [search] = useState(
    () => new URLSearchParams(globalThis.location?.search),
  );
  const { state, reload, retry } = useAnswer(
    "/api/plus/account",
    isPlusAccount,
  );
  const checkout = getOwn(checkoutText, search.get("checkout"));
  const billing = getOwn(billingText, search.get("billing"));
  const team = getOwn(teamText, search.get("team"));
  return (
    <>
      {checkout && <p role="status">{checkout}</p>}
      {billing && <p role="alert">{billing}</p>}
      {team && <p role="status">{team}</p>}
      {state.type === "loading" && <p role="status">Loading your licenses…</p>}
      {state.type === "error" && (
        <LoadError onRetry={retry}>We could not load your licenses.</LoadError>
      )}
      {state.type === "ready" && (
        <PlusLicenses userId={userId} account={state.data} onChange={reload} />
      )}
    </>
  );
}

interface PlusLicensesProps {
  userId: string;
  account: PlusAccount;
  /** Reads the licenses again. */
  onChange: () => Promise<void>;
}

function PlusLicenses({ userId, account, onChange }: PlusLicensesProps) {
  const { personal, teams, invitations, billing } = account;
  const { notice, run } = useTeamAction(onChange);
  return (
    <>
      <StatusNotice notice={notice} />
      {invitations.map((invitation) => (
        <Invitation key={invitation.id} invitation={invitation} run={run} />
      ))}
      {personal && <p>You have Ariakit Plus with a personal license.</p>}
      {teams.map((team) => (
        <div key={team.id} className="grid justify-items-start gap-4">
          <p>
            {team.seat
              ? `You have Ariakit Plus through the team “${team.name}”.`
              : `You manage the team “${team.name}”.`}
          </p>
          {team.owner ? (
            <p>
              <Link
                href={`${TEAM_PATH}?${new URLSearchParams({ id: team.id })}`}
              >
                Manage the team “{team.name}”
              </Link>
            </p>
          ) : (
            <ConfirmAction
              title={`Leave the team “${team.name}”?`}
              description="You lose Ariakit Plus from this team at once. To come back, you need a new invitation."
              confirm="Leave"
              danger
              action={() =>
                run(
                  { action: "remove", teamId: team.id, userId },
                  `You left the team “${team.name}”.`,
                )
              }
            >
              Leave the team…<span className="sr-only"> (“{team.name}”)</span>
            </ConfirmAction>
          )}
        </div>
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

interface InvitationProps {
  invitation: UserInvitation;
  run: ReturnType<typeof useTeamAction>["run"];
}

function Invitation({ invitation, run }: InvitationProps) {
  const { id: invitationId, team, reference } = invitation;
  // The email has no name of the team, so the reference shows which invitation
  // it is for, also when the other invitations are gone.
  const name = `“${team}” (reference ${reference})`;
  return (
    <div className="grid gap-4">
      <p>You have an invitation to the team {name}.</p>
      <div className="flex flex-wrap gap-2">
        <ActionButton
          $layer="brand"
          action={() =>
            run(
              { action: "accept", invitationId },
              `You joined the team “${team}”.`,
            )
          }
        >
          Accept<span className="sr-only"> the invitation to {name}</span>
        </ActionButton>
        <ActionButton
          action={() =>
            run(
              { action: "decline", invitationId },
              `You declined the invitation to the team “${team}”.`,
            )
          }
        >
          Decline<span className="sr-only"> the invitation to {name}</span>
        </ActionButton>
      </div>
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

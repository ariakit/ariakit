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
import { HeadingLevel } from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  AccountSection,
  ConfirmAction,
  LoadError,
  SignedIn,
  StatusNotice,
} from "#app/components/account-parts.react.tsx";
import { ActionButton } from "#app/components/action-button.react.tsx";
import {
  AuthField,
  AuthForm,
  AuthSubmit,
} from "#app/components/auth-form.react.tsx";
import { TEAM_SIZE } from "#app/lib/license.ts";
import { ACCOUNT_PATH, TEAM_PATH } from "#app/lib/paths.ts";
import {
  sendTeamAction,
  useAnswer,
  useTeamAction,
} from "#app/lib/plus-client.react.ts";
import type { TeamDetails } from "#app/lib/teams.ts";

/** The page where the owner of a team manages its seats. */
export function Team() {
  const [query] = useState(() => {
    const id = new URLSearchParams(globalThis.location?.search).get("id");
    return new URLSearchParams({ id: id ?? "" });
  });
  return (
    <SignedIn next={`${TEAM_PATH}?${query}`}>
      {({ id }) => (
        // Another account, such as after a sign-in in another tab, can have
        // other teams.
        <TeamAnswer key={id} userId={id} url={`/api/plus/team?${query}`} />
      )}
    </SignedIn>
  );
}

function isTeamDetails(value: unknown): value is TeamDetails {
  if (!value || typeof value !== "object") return false;
  return "seats" in value && "invitations" in value;
}

interface TeamAnswerProps {
  userId: string;
  url: string;
}

function TeamAnswer({ userId, url }: TeamAnswerProps) {
  const { state, reload, retry } = useAnswer(url, isTeamDetails);
  if (state.type === "loading") {
    return <p role="status">Loading the team…</p>;
  }
  if (state.type === "error") {
    if (state.status !== 404) {
      return <LoadError onRetry={retry}>We could not load the team.</LoadError>;
    }
    return (
      <div className="grid gap-4">
        <p role="alert">You do not manage this team, or the team ended.</p>
        <AccountLink />
      </div>
    );
  }
  return <TeamManager team={state.data} userId={userId} onChange={reload} />;
}

function AccountLink() {
  return (
    <p>
      <Link href={ACCOUNT_PATH}>Your account</Link>
    </p>
  );
}

interface TeamManagerProps {
  team: TeamDetails;
  userId: string;
  /** Reads the team again. */
  onChange: () => Promise<void>;
}

function TeamManager({ team, userId, onChange }: TeamManagerProps) {
  const { notice, run } = useTeamAction(onChange);
  const { id: teamId, seats, invitations } = team;
  const hasSeat = seats.some((seat) => seat.userId === userId);
  const places =
    seats.length + invitations.filter(({ expired }) => !expired).length;

  return (
    <HeadingLevel level={2}>
      <div className="grid gap-10">
        <div className="grid gap-4">
          <p>
            You manage the team <strong>{team.name}</strong>.
          </p>
          <AccountLink />
        </div>
        <AccountSection title="People">
          <p>
            {places} of {TEAM_SIZE} places are taken. An invitation holds a
            place for 7 days.
          </p>
          <StatusNotice notice={notice} />
          <ul className="grid w-full gap-6">
            {seats.map((seat) =>
              seat.userId === userId ? (
                <TeamRow key={seat.userId} email={seat.email} status="You">
                  <ActionButton
                    action={() =>
                      run(
                        { action: "remove", teamId, userId },
                        "Your seat is free. You still manage the team.",
                      )
                    }
                  >
                    Free your seat
                  </ActionButton>
                </TeamRow>
              ) : (
                <TeamRow key={seat.userId} email={seat.email}>
                  <ConfirmAction
                    title={`Make ${seat.email} the owner?`}
                    description={
                      hasSeat
                        ? "They manage the team from now on. You keep your seat."
                        : "They manage the team from now on. You do not have a seat, so you lose access to the team."
                    }
                    confirm="Make owner"
                    action={async () => {
                      const failure = await sendTeamAction({
                        action: "pass",
                        teamId,
                        userId: seat.userId,
                      });
                      if (!failure) {
                        window.location.assign(`${ACCOUNT_PATH}?team=passed`);
                        return null;
                      }
                      // Another tab passed the team before.
                      if (failure.error === "team") {
                        await onChange();
                      }
                      return failure.text;
                    }}
                  >
                    Make owner…
                    <span className="sr-only"> ({seat.email})</span>
                  </ConfirmAction>
                  <ConfirmAction
                    title={`Remove ${seat.email}?`}
                    description="They lose Ariakit Plus from this team at once."
                    confirm="Remove"
                    danger
                    action={() =>
                      run(
                        { action: "remove", teamId, userId: seat.userId },
                        `${seat.email} does not have a seat anymore.`,
                      )
                    }
                  >
                    Remove…
                    <span className="sr-only"> ({seat.email})</span>
                  </ConfirmAction>
                </TeamRow>
              ),
            )}
            {invitations.map(({ id, email, expired }) => (
              <TeamRow
                key={id}
                email={email}
                status={expired ? "Invitation expired" : "Invited"}
              >
                <ActionButton
                  action={() =>
                    run(
                      { action: "invite", teamId, email },
                      `We sent the invitation to ${email} again.`,
                    )
                  }
                >
                  Send again<span className="sr-only"> ({email})</span>
                </ActionButton>
                <ActionButton
                  action={() =>
                    run(
                      { action: "cancel", teamId, invitationId: id },
                      `The invitation of ${email} is canceled.`,
                    )
                  }
                >
                  Cancel invitation
                  <span className="sr-only"> ({email})</span>
                </ActionButton>
              </TeamRow>
            ))}
          </ul>
          {!hasSeat && (
            <>
              <p>You do not have a seat in this team.</p>
              <ActionButton
                action={() =>
                  run({ action: "takeSeat", teamId }, "You have a seat now.")
                }
              >
                Take a seat
              </ActionButton>
            </>
          )}
        </AccountSection>
        <AccountSection title="Invite a person">
          <p>
            They get an email, and accept with an account that has the same
            address.
          </p>
          <InviteForm teamId={teamId} onChange={onChange} />
        </AccountSection>
        <AccountSection title="Team name">
          <NameForm teamId={teamId} name={team.name} onChange={onChange} />
        </AccountSection>
      </div>
    </HeadingLevel>
  );
}

interface TeamRowProps {
  email: string;
  status?: string;
  children: ReactNode;
}

function TeamRow({ email, status, children }: TeamRowProps) {
  return (
    <li className="grid gap-2">
      <div>
        <strong className="wrap-anywhere">{email}</strong>
        {status && ` (${status})`}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </li>
  );
}

interface TeamFormProps {
  teamId: string;
  onChange: () => Promise<void>;
}

function InviteForm({ teamId, onChange }: TeamFormProps) {
  const { notice, run } = useTeamAction(onChange);
  const form = ak.useFormStore({ defaultValues: { email: "" } });

  ak.useFormSubmit(form, async ({ values }) => {
    const { email } = values;
    const error = await run(
      { action: "invite", teamId, email },
      `We sent the invitation to ${email}.`,
    );
    if (!error) return;
    form.setError(form.names.email, error);
  });

  return (
    // An empty field is ready for the next person.
    <AuthForm store={form} resetOnSubmit className="grid w-full gap-5">
      <AuthField
        name={form.names.email}
        label="Email"
        type="email"
        autoComplete="off"
      />
      <AuthSubmit>Send invitation</AuthSubmit>
      <StatusNotice notice={notice} />
    </AuthForm>
  );
}

interface NameFormProps extends TeamFormProps {
  name: string;
}

function NameForm({ teamId, name, onChange }: NameFormProps) {
  const { notice, run } = useTeamAction(onChange);
  const form = ak.useFormStore({ defaultValues: { name } });

  ak.useFormSubmit(form, async ({ values }) => {
    const error = await run(
      { action: "rename", teamId, name: values.name },
      "The name is saved.",
    );
    if (!error) return;
    form.setError(form.names.name, error);
  });

  return (
    <AuthForm store={form} className="grid w-full gap-5">
      <AuthField
        name={form.names.name}
        label="Name"
        description="The people in the team and the people you invite see it."
        maxLength={60}
        autoComplete="off"
      />
      <AuthSubmit
        render={<Button $kind="bevel" />}
        className="justify-self-start"
      >
        Save the name
      </AuthSubmit>
      <StatusNotice notice={notice} />
    </AuthForm>
  );
}

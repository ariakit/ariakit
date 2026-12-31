/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputError,
  InputField,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { Check, Pencil, UsersRound } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { TEAM_SIZE } from "#app/lib/license.ts";
import type { Membership, Person } from "#app/lib/membership.ts";
import { countSeats, isTeamFull } from "#app/lib/membership.ts";
import type { TeamAction } from "#app/lib/teams.ts";
import { FormError, useErrorFocus } from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { PageLink, PersonAvatar } from "./parts.react.tsx";
import {
  Confirm,
  Row,
  RowMenu,
  RowMenuItem,
  Rows,
  Section,
} from "./section.react.tsx";

interface TeamProps {
  team: Membership;
  /** On a path, the person does this step now. */
  current?: boolean;
}

/** The name, which becomes a field in the same place. */
function TeamName({ team }: TeamProps) {
  const { runAction } = useFlow();
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const formRef = useErrorFocus(error);
  const id = useId();
  const close = () => {
    setEditing(false);
    setError(null);
    // The button comes back with the next render.
    requestAnimationFrame(() => buttonRef.current?.focus());
  };
  if (!editing) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        <Heading $level={3} className="truncate">
          {team.name}
        </Heading>
        <Button
          ref={buttonRef}
          $size="sm"
          aria-label="Rename the team"
          title="Rename the team"
          onClick={() => setEditing(true)}
        >
          <ButtonSlot>
            <Pencil />
          </ButtonSlot>
        </Button>
      </div>
    );
  }
  return (
    <form
      ref={formRef}
      method="post"
      className="w-full"
      onSubmit={async (event) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get("name");
        if (pending || typeof name !== "string") return;
        setPending(true);
        setError(null);
        const text = await runAction({
          action: "rename",
          teamId: team.id,
          name,
        });
        setPending(false);
        if (text) {
          setError(text);
          return;
        }
        close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        close();
      }}
    >
      <InputField>
        <InputLabel htmlFor={id} className="sr-only">
          Name of the team
        </InputLabel>
        <InputGroup>
          <Input
            id={id}
            name="name"
            defaultValue={team.name}
            maxLength={60}
            autoComplete="off"
            required
            autoFocus
            readOnly={pending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onFocus={(event) => event.currentTarget.select()}
          />
          <InputSlot $kind="box" $size="2xl">
            <Button type="submit" $layer="brand" $size="sm">
              Save
            </Button>
          </InputSlot>
        </InputGroup>
        {error && <InputError id={`${id}-error`}>{error}</InputError>}
      </InputField>
    </form>
  );
}

interface InviteFormProps extends TeamProps {
  error: string | null;
  setError: (error: string | null) => void;
}

function InviteForm({ team, error, setError }: InviteFormProps) {
  const { runAction, getLicenseHref } = useFlow();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [invited, setInvited] = useState<string | null>(null);
  const formRef = useErrorFocus(error);
  const id = useId();
  const full = (
    <div className="grid gap-5">
      {/* The invitation for the last seat is there, but not its email. */}
      <FormError>{error}</FormError>
      <Text $ink={70} render={<p />}>
        All {TEAM_SIZE} seats are taken. Remove a person, or{" "}
        <Link render={<PageLink href={getLicenseHref("team")} />}>
          buy another team
        </Link>
        .
      </Text>
    </div>
  );
  const form = (
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        setPending(true);
        setError(null);
        setInvited(null);
        const text = await runAction({
          action: "invite",
          teamId: team.id,
          email,
        });
        setPending(false);
        if (text) {
          setError(text);
          return;
        }
        // The empty field is ready for the next person.
        setInvited(email);
        setEmail("");
      }}
    >
      <InputField>
        <InputLabel htmlFor={id} className="sr-only">
          Email of the person to invite
        </InputLabel>
        <InputGroup>
          <Input
            id={id}
            type="email"
            autoComplete="off"
            placeholder="name@company.com"
            value={email}
            readOnly={pending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(event) => {
              setEmail(event.currentTarget.value);
              setError(null);
            }}
          />
          <InputSlot $kind="box" $size="2xl">
            <Button
              type="submit"
              $layer="brand"
              $size="sm"
              disabled={pending}
              accessibleWhenDisabled
            >
              Invite
            </Button>
          </InputSlot>
        </InputGroup>
        {error && <InputError id={`${id}-error`}>{error}</InputError>}
      </InputField>
    </form>
  );
  return (
    <div>
      {isTeamFull(team) ? full : form}
      {/* Everybody else sees the new row. It stays when the form goes away with
          the last seat. */}
      <span role="status" className="sr-only">
        {invited && `We sent the invitation to ${invited}.`}
      </span>
    </div>
  );
}

/** Shows for a moment that an email is on its way. */
function useSent() {
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => setSent(false), 2500);
    return () => clearTimeout(timer);
  }, [sent]);
  return [sent, () => setSent(true)] as const;
}

const personStatus = {
  member: null,
  invited: "Invited",
  expired: "Invitation expired",
};

/** Runs an action, and shows its error above the people. */
type Act = (action: TeamAction) => Promise<string | null>;

interface PersonRowProps extends TeamProps {
  person: Person;
  act: Act;
}

const sentText = (
  <SlotFrame $p="none" role="status" render={<span />}>
    <SlotFrameSlot aria-hidden>
      <Check />
    </SlotFrameSlot>
    <SlotFrameText>Sent</SlotFrameText>
  </SlotFrame>
);

function PersonRow({ team, person, act }: PersonRowProps) {
  const { runAction } = useFlow();
  const [asking, setAsking] = useState<"pass" | "remove" | null>(null);
  const [sent, setSent] = useSent();
  const { id, email, status } = person;
  const teamId = team.id;
  const sendAgain = async () => {
    if (await act({ action: "invite", teamId, email })) return;
    setSent();
  };
  return (
    <Row
      icon={<PersonAvatar email={email} kind={status} $size={8} />}
      title={email}
      detail={sent ? sentText : personStatus[status]}
    >
      {status === "expired" && (
        <Button $size="sm" $lightnessPush onClick={sendAgain}>
          Send again<span className="sr-only"> to {email}</span>
        </Button>
      )}
      <RowMenu label={`Actions for ${email}`}>
        {status === "member" ? (
          <>
            <RowMenuItem onClick={() => setAsking("pass")}>
              Make owner…
            </RowMenuItem>
            <RowMenuItem danger onClick={() => setAsking("remove")}>
              Remove…
            </RowMenuItem>
          </>
        ) : (
          <>
            <RowMenuItem onClick={sendAgain}>Send again</RowMenuItem>
            <RowMenuItem
              danger
              onClick={() =>
                act({ action: "cancel", teamId, invitationId: id })
              }
            >
              Cancel the invitation
            </RowMenuItem>
          </>
        )}
      </RowMenu>
      <Confirm
        open={asking === "remove"}
        onClose={() => setAsking(null)}
        title={`Remove ${email}?`}
        description="They lose Ariakit Plus from this team at once."
        confirm="Remove"
        danger
        onConfirm={() => runAction({ action: "remove", teamId, userId: id })}
      />
      <Confirm
        open={asking === "pass"}
        onClose={() => setAsking(null)}
        title={`Make ${email} the owner?`}
        description={
          team.seat
            ? "They manage the team from now on. You keep your seat."
            : "They manage the team from now on. You do not have a seat, so you lose access to the team."
        }
        confirm="Make owner"
        onConfirm={() => runAction({ action: "pass", teamId, userId: id })}
      />
    </Row>
  );
}

interface OwnerRowProps extends TeamProps {
  act: Act;
}

function OwnerRow({ team, act }: OwnerRowProps) {
  const { user } = useFlow();
  if (!user) return null;
  const teamId = team.id;
  return (
    <Row
      icon={
        <PersonAvatar
          email={user.email}
          kind={team.seat ? "you" : "expired"}
          $size={8}
        />
      }
      title={user.email}
      detail={team.seat ? "You" : "You, without a seat"}
    >
      {team.seat ? (
        <RowMenu label="Actions for your seat">
          <RowMenuItem
            onClick={() => act({ action: "remove", teamId, userId: user.id })}
          >
            Free your seat
          </RowMenuItem>
        </RowMenu>
      ) : (
        <Button
          $size="sm"
          $lightnessPush
          disabled={isTeamFull(team)}
          onClick={() => act({ action: "takeSeat", teamId })}
        >
          Take a seat
        </Button>
      )}
    </Row>
  );
}

const order: Person["status"][] = ["invited", "expired", "member"];

function OwnedTeam({ team, current }: TeamProps) {
  const { mode, runAction } = useFlow();
  const [error, setError] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const act: Act = async (action) => {
    setError(null);
    setInviteError(null);
    const text = await runAction(action);
    setError(text);
    return text;
  };
  const people = [...(team.people ?? [])].sort(
    (a, b) => order.indexOf(a.status) - order.indexOf(b.status),
  );
  return (
    <Section
      step="team"
      title="Team"
      icon={<UsersRound />}
      header={<TeamName team={team} />}
      done={people.length > 0}
      current={current}
      end={
        // On a path, the license above has the number.
        mode === "home" && (
          <Text $size="sm" $ink={70} className="flex-none tabular-nums">
            {countSeats(team)} of {TEAM_SIZE} seats
          </Text>
        )
      }
    >
      <InviteForm team={team} error={inviteError} setError={setInviteError} />
      <FormError>{error}</FormError>
      <Rows aria-label="People" className="-my-1.5">
        <OwnerRow team={team} act={act} />
        {people.map((person) => (
          <PersonRow key={person.id} team={team} person={person} act={act} />
        ))}
      </Rows>
    </Section>
  );
}

/** A team of another person, where this one has a seat. */
function JoinedTeam({ team }: TeamProps) {
  const { user, runAction } = useFlow();
  const [asking, setAsking] = useState(false);
  if (!user) return null;
  return (
    <Section
      step="team"
      title={team.name ?? "Team"}
      icon={<UsersRound />}
      end={
        <Button $size="sm" $lightnessPush onClick={() => setAsking(true)}>
          Leave the team…
        </Button>
      }
    >
      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title={`Leave ${team.name}?`}
        description="You lose Ariakit Plus from this team at once. To come back, you need a new invitation."
        confirm="Leave"
        danger
        onConfirm={() =>
          runAction({ action: "remove", teamId: team.id, userId: user.id })
        }
      />
    </Section>
  );
}

export function TeamSection({ team, current }: TeamProps) {
  if (team.owner) return <OwnedTeam team={team} current={current} />;
  return <JoinedTeam team={team} />;
}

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
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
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
  Table,
  TableCell,
  TableCellContent,
  TableCellFrame,
  TableCellSlot,
  TableCellText,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconPencil } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { TEAM_SIZE } from "#app/lib/license.ts";
import type { Membership, Person } from "#app/lib/membership.ts";
import { countSeats, isTeamFull } from "#app/lib/membership.ts";
import type { TeamAction } from "#app/lib/teams.ts";
import { FormError, useErrorFocus } from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import type { PersonAvatarProps } from "./parts.react.tsx";
import { PageLink, PersonAvatar, Title, useIsReady } from "./parts.react.tsx";
import { Confirm, MenuAction, Part, RowMenu } from "./section.react.tsx";

interface TeamProps {
  team: Membership;
}

interface RenameFormProps extends TeamProps {
  onClose: () => void;
}

function RenameForm({ team, onClose }: RenameFormProps) {
  const { runAction } = useFlow();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useErrorFocus(error);
  const id = useId();
  return (
    <form
      ref={formRef}
      method="post"
      className="w-80 max-w-full"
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
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        onClose();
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

interface TeamTitleProps extends TeamProps {
  /** The line below the name. */
  lead: string;
}

/** The name of a team as the title of the page. Its owner can change it. */
export function TeamTitle({ team, lead }: TeamTitleProps) {
  const isReady = useIsReady();
  const [editing, setEditing] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const button = (
    <Button
      ref={buttonRef}
      $lightnessPush
      inert={!isReady}
      onClick={() => setEditing(true)}
    >
      <ButtonSlot>
        <IconPencil aria-hidden />
      </ButtonSlot>
      <ButtonLabel>
        Rename<span className="sr-only"> the team</span>
      </ButtonLabel>
    </Button>
  );
  const form = (
    <RenameForm
      team={team}
      onClose={() => {
        setEditing(false);
        // The button comes back with the next render.
        requestAnimationFrame(() => buttonRef.current?.focus());
      }}
    />
  );
  return (
    <Title lead={lead} end={team.owner && (editing ? form : button)}>
      {team.name}
    </Title>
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
  member: "Member",
  invited: "Invited",
  expired: "Invitation expired",
};

interface SeatRowProps {
  email: string;
  kind: PersonAvatarProps["kind"];
  /** What the person is in the team, or what became of the last action. */
  state: ReactNode;
  /** The actions. */
  children: ReactNode;
}

/** A person in the table. */
function SeatRow({ email, kind, state, children }: SeatRowProps) {
  return (
    <TableRow>
      <TableCell header="row" $truncate>
        <TableCellFrame>
          <TableCellSlot $kind="box" $size="md" $rowSpan={2}>
            <PersonAvatar email={email} kind={kind} $size={8} />
          </TableCellSlot>
          {/* One line of text beside a slot as tall as two. */}
          <TableCellContent className="row-span-2 justify-center">
            <TableCellText $weight="medium" $truncate title={email}>
              {email}
            </TableCellText>
            <TableCellText
              $weight="normal"
              $size="sm"
              $ink={70}
              className="sm:hidden"
            >
              {state}
            </TableCellText>
          </TableCellContent>
        </TableCellFrame>
      </TableCell>
      <TableCell className="max-sm:hidden">
        <Text $ink={70} className="whitespace-nowrap">
          {state}
        </Text>
      </TableCell>
      <TableCell $fit>
        <div className="flex items-center justify-end gap-1">{children}</div>
      </TableCell>
    </TableRow>
  );
}

/** Runs an action, and shows its error above the people. */
type Act = (action: TeamAction) => Promise<string | null>;

interface PersonRowProps extends TeamProps {
  person: Person;
  act: Act;
}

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
    <SeatRow
      email={email}
      kind={status}
      state={sent ? "Sent" : personStatus[status]}
    >
      {/* The state is on the page twice, for a phone and for a wide screen. */}
      <span role="status" className="sr-only">
        {sent && `We sent the invitation to ${email}.`}
      </span>
      {status === "expired" && (
        // A phone has it in the menu.
        <Button
          $size="sm"
          $lightnessPush
          onClick={sendAgain}
          className="max-sm:hidden"
        >
          Send again<span className="sr-only"> to {email}</span>
        </Button>
      )}
      <RowMenu label={`Actions for ${email}`}>
        {status === "member" ? (
          <>
            <MenuAction onClick={() => setAsking("pass")}>
              Make owner…
            </MenuAction>
            <MenuAction danger onClick={() => setAsking("remove")}>
              Remove…
            </MenuAction>
          </>
        ) : (
          <>
            <MenuAction onClick={sendAgain}>Send again</MenuAction>
            <MenuAction
              danger
              onClick={() =>
                act({ action: "cancel", teamId, invitationId: id })
              }
            >
              Cancel the invitation
            </MenuAction>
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
    </SeatRow>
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
    <SeatRow
      email={user.email}
      kind={team.seat ? "you" : "expired"}
      state={team.seat ? "Owner" : "Owner, without a seat"}
    >
      {team.seat ? (
        <RowMenu label="Actions for your seat">
          <MenuAction
            onClick={() => act({ action: "remove", teamId, userId: user.id })}
          >
            Free your seat
          </MenuAction>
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
    </SeatRow>
  );
}

const order: Person["status"][] = ["invited", "expired", "member"];

/** The people of a team, for its owner. */
export function PeoplePart({ team }: TeamProps) {
  const { runAction } = useFlow();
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
    <Part
      name="team"
      title="People"
      detail={
        <span className="tabular-nums">
          {countSeats(team)} of {TEAM_SIZE} seats
        </span>
      }
    >
      <InviteForm team={team} error={inviteError} setError={setInviteError} />
      <FormError>{error}</FormError>
      <Table aria-label="People" $borderInline={false}>
        <TableRowGroup group="head">
          <TableRow>
            <TableCell $grow>Person</TableCell>
            <TableCell className="max-sm:hidden">State</TableCell>
            <TableCell $fit>
              <span className="sr-only">Actions</span>
            </TableCell>
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          <OwnerRow team={team} act={act} />
          {people.map((person) => (
            <PersonRow key={person.id} team={team} person={person} act={act} />
          ))}
        </TableRowGroup>
      </Table>
    </Part>
  );
}

/** Gives up the seat in the team of another person. */
export function LeaveButton({ team }: TeamProps) {
  const { user, runAction } = useFlow();
  const [asking, setAsking] = useState(false);
  if (!user) return null;
  return (
    <>
      <Button
        $lightnessPush
        onClick={() => setAsking(true)}
        className="justify-center"
      >
        Leave the team…
      </Button>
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
    </>
  );
}

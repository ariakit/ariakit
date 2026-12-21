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
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import type { Team } from "../teams.ts";
import { formatDate } from "./format.ts";
import { Messages } from "./messages.react.tsx";
import { History, PurchaseStatus } from "./records.react.tsx";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import { Card, EmptyState, Id, ReasonField, TextField } from "./ui.react.tsx";

// The seats and pending invitations of a team, together.
const MAX_SEATS = 10;

export interface TeamPageProps {
  locals: PageLocals;
  team: Team;
  done: string | null;
  error: string | null;
}

export function TeamPage({ locals, team: found, done, error }: TeamPageProps) {
  const { team, purchase, seats, invitations } = found;
  // An expired invitation no longer holds a place.
  const openInvitations = invitations.filter((item) => !item.expired);
  const base = locals.environment.basePath;
  const accountHref = (id: string) =>
    `${base}/accounts/${encodeURIComponent(id)}`;
  return (
    <AdminShell
      locals={locals}
      section="accounts"
      intro={
        <div className="grid gap-3">
          <Link href={`${base}/`} $size="sm" className="w-fit">
            ← Accounts
          </Link>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Heading className="break-all">{team.name}</Heading>
            <PurchaseStatus status={purchase.status} />
          </div>
        </div>
      }
    >
      <Messages done={done} error={error} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid gap-6">
          <Card
            title="Seats"
            description={`${seats.length + openInvitations.length} of ${MAX_SEATS} places, with the open invitations. Each seat has Plus while the purchase of the team is active.`}
          >
            {seats.length ? (
              <ul className="grid divide-y divide-(--ak-edge) text-sm">
                {seats.map((item) => (
                  <li
                    key={item.userId}
                    className="flex flex-wrap justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <Link href={accountHref(item.userId)} className="break-all">
                      {item.email}
                    </Link>
                    <span className="ak-ink-60">
                      Since {formatDate(item.since)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState>No seat is taken.</EmptyState>
            )}
          </Card>
          <Card title="Invitations">
            {invitations.length ? (
              <ul className="grid divide-y divide-(--ak-edge) text-sm">
                {invitations.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <span className="break-all">{item.email}</span>
                    <span className="ak-ink-60">
                      {item.expired
                        ? "Expired"
                        : `Until ${formatDate(item.expiresAt)}`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState>No invitation is open.</EmptyState>
            )}
          </Card>
          <Card
            title="History"
            description="The changes to this team from this dashboard."
          >
            <History entries={found.history} />
          </Card>
        </div>
        <div className="grid gap-6">
          <Card title="Details">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt className="ak-ink-70">Team ID</dt>
              <dd className="break-all">
                <Id>{team.id}</Id>
              </dd>
              <dt className="ak-ink-70">Owner</dt>
              <dd className="break-all">
                {team.ownerId && found.ownerEmail ? (
                  <Link href={accountHref(team.ownerId)}>
                    {found.ownerEmail}
                  </Link>
                ) : (
                  "None"
                )}
              </dd>
              <dt className="ak-ink-70">Paid by</dt>
              <dd className="break-all">
                {purchase.userId && found.buyerEmail ? (
                  <Link href={accountHref(purchase.userId)}>
                    {found.buyerEmail}
                  </Link>
                ) : (
                  "No account"
                )}
              </dd>
              <dt className="ak-ink-70">Purchase</dt>
              <dd className="break-all">
                <Id>{purchase.id}</Id>
              </dd>
              {team.creditPurchaseId && (
                <>
                  <dt className="ak-ink-70">Credit from</dt>
                  <dd className="break-all">
                    <Id>{team.creditPurchaseId}</Id>
                  </dd>
                </>
              )}
              <dt className="ak-ink-70">Created</dt>
              <dd>{formatDate(team.createdAt)}</dd>
            </dl>
          </Card>
          <Card
            title="Pass the team on"
            description="The new owner manages the team, with or without a seat. The seats stay."
          >
            <form
              method="post"
              action={`${base}/teams/${encodeURIComponent(team.id)}/owner`}
              className="grid gap-3"
            >
              <input type="hidden" name="ownerId" value={team.ownerId ?? ""} />
              <TextField
                label="New owner"
                name="newOwner"
                required
                placeholder="Email address or account ID"
              />
              <ReasonField placeholder="The owner leaves the company." />
              <Button type="submit" $kind="bevel">
                Change owner
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}

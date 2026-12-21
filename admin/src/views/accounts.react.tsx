/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Input } from "@ariakit/ui/components/input.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Table,
  TableCell,
  TableCellSlot,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import type { AccountSummary } from "../data.ts";
import { formatDay } from "./format.ts";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import { Card, EmptyState, Stat } from "./ui.react.tsx";

export interface AccountsPageProps {
  locals: PageLocals;
  query: string;
  accounts: AccountSummary[];
  overview: {
    accounts: number;
    withPlus: number;
    purchases: number;
    unlinked: number;
  };
}

export function AccountsPage({
  locals,
  query,
  accounts,
  overview,
}: AccountsPageProps) {
  const base = locals.environment.basePath;
  return (
    <AdminShell
      locals={locals}
      section="accounts"
      intro={
        <div className="grid gap-1">
          <Heading>Accounts</Heading>
          <HeadingDescription>
            Everyone who signed up on the site.
          </HeadingDescription>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Accounts" value={overview.accounts} />
        <Stat label="With Plus" value={overview.withPlus} />
        <Stat
          label="Purchases"
          value={overview.purchases}
          href={`${base}/purchases`}
        />
        <Stat
          label="Not linked"
          value={overview.unlinked}
          href={`${base}/purchases?unlinked=1`}
        />
      </div>
      <Card
        title={query ? `Results for “${query}”` : "Newest accounts"}
        description={
          query
            ? undefined
            : "Search by a part of the email address, or by the account ID."
        }
      >
        <form
          method="get"
          action={`${base}/`}
          role="search"
          className="flex gap-2"
        >
          <Input
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Email address or account ID"
            placeholder="ada@example.com"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1"
          />
          <Button type="submit" $layer="brand" $kind="bevel">
            Search
          </Button>
        </form>
        {accounts.length ? (
          <Table $borderBlock container={{ $cover: true }}>
            <TableRowGroup group="head">
              <TableRow>
                <TableCell header>Email</TableCell>
                <TableCell header>Plus</TableCell>
                <TableCell header numeric>
                  Created
                </TableCell>
              </TableRow>
            </TableRowGroup>
            <TableRowGroup>
              {accounts.map((account) => (
                <TableRow key={account.id}>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`${base}/accounts/${encodeURIComponent(account.id)}`}
                        $weight="medium"
                      >
                        {account.email}
                      </Link>
                      {!account.emailVerified && (
                        <Badge $layer="warning">
                          <BadgeLabel>Unconfirmed</BadgeLabel>
                        </Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    {account.hasPlus ? (
                      <TableCellSlot $kind="box">
                        <Badge $layer="success">
                          <BadgeLabel>Plus</BadgeLabel>
                        </Badge>
                      </TableCellSlot>
                    ) : (
                      <span className="ak-ink-50">—</span>
                    )}
                  </TableCell>
                  <TableCell $ink={70} numeric className="whitespace-nowrap">
                    {formatDay(account.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableRowGroup>
          </Table>
        ) : (
          <EmptyState>
            {query
              ? "No account matches this search."
              : "No account exists yet."}
          </EmptyState>
        )}
      </Card>
    </AdminShell>
  );
}

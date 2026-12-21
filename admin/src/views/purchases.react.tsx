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
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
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
import type { Purchase } from "../data.ts";
import { formatDay } from "./format.ts";
import {
  licenseLabels,
  PurchaseStatus,
  stripeAccountLabels,
} from "./records.react.tsx";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import { Card, EmptyState, Id } from "./ui.react.tsx";

export interface PurchasesPageProps {
  locals: PageLocals;
  query: string;
  unlinkedOnly: boolean;
  rows: Array<{ purchase: Purchase; email: string | null }>;
}

export function PurchasesPage({
  locals,
  query,
  unlinkedOnly,
  rows,
}: PurchasesPageProps) {
  const base = locals.environment.basePath;
  const filters = [
    { label: "All", href: `${base}/purchases`, current: !unlinkedOnly },
    {
      label: "Not linked",
      href: `${base}/purchases?unlinked=1`,
      current: unlinkedOnly,
    },
  ];
  return (
    <AdminShell
      locals={locals}
      section="purchases"
      intro={
        <div className="grid gap-1">
          <Heading>Purchases</Heading>
          <HeadingDescription>
            To link a purchase, open the account and paste the purchase ID
            there.
          </HeadingDescription>
        </div>
      }
    >
      <Card
        title={
          query
            ? `Results for “${query}”`
            : unlinkedOnly
              ? "Newest purchases with no account"
              : "Newest purchases"
        }
        actions={
          <nav aria-label="Filter">
            <ButtonGroup $kind="segmented">
              {filters.map((filter) => (
                <Button
                  key={filter.label}
                  $kind="segmented"
                  aria-current={filter.current ? "page" : undefined}
                  render={<a href={filter.href} />}
                >
                  {filter.label}
                </Button>
              ))}
            </ButtonGroup>
          </nav>
        }
      >
        <form
          method="get"
          action={`${base}/purchases`}
          role="search"
          className="flex gap-2"
        >
          {unlinkedOnly && <input type="hidden" name="unlinked" value="1" />}
          <Input
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Purchase ID, Stripe payment ID, or Stripe customer ID"
            placeholder="pi_…, cus_…, or a purchase ID"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1"
          />
          <Button type="submit" $layer="brand" $kind="bevel">
            Search
          </Button>
        </form>
        {rows.length ? (
          <Table $borderBlock container={{ $cover: true }}>
            <TableRowGroup group="head">
              <TableRow>
                <TableCell header>Purchase</TableCell>
                <TableCell header>Account</TableCell>
                <TableCell header>Status</TableCell>
                <TableCell header numeric>
                  Date
                </TableCell>
              </TableRow>
            </TableRowGroup>
            <TableRowGroup>
              {rows.map(({ purchase, email }) => (
                <TableRow key={purchase.id}>
                  <TableCell>
                    <span className="grid gap-0.5">
                      {purchase.stripePaymentId ? (
                        <Id>{purchase.stripePaymentId}</Id>
                      ) : (
                        <span className="font-medium">Granted by hand</span>
                      )}
                      <span className="ak-ink-60 text-xs">
                        {/* The same payment ID can exist in both accounts. */}
                        {purchase.stripeAccount &&
                          `${stripeAccountLabels[purchase.stripeAccount]} · `}
                        {`${licenseLabels[purchase.license]} · `}
                        <Id>{purchase.id}</Id>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    {purchase.userId && email ? (
                      <Link
                        href={`${base}/accounts/${encodeURIComponent(purchase.userId)}`}
                        $weight="medium"
                      >
                        {email}
                      </Link>
                    ) : (
                      <TableCellSlot $kind="box">
                        <Badge $layer="warning">
                          <BadgeLabel>Not linked</BadgeLabel>
                        </Badge>
                      </TableCellSlot>
                    )}
                  </TableCell>
                  <TableCell>
                    <TableCellSlot $kind="box">
                      <PurchaseStatus status={purchase.status} />
                    </TableCellSlot>
                  </TableCell>
                  <TableCell $ink={70} numeric className="whitespace-nowrap">
                    {formatDay(purchase.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableRowGroup>
          </Table>
        ) : (
          <EmptyState>
            {query
              ? "No purchase matches this search."
              : "No purchase here yet."}
          </EmptyState>
        )}
      </Card>
    </AdminShell>
  );
}

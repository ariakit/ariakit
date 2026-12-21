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
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import type { AuditEntry } from "../data.ts";
import { describeEntry } from "./account.react.tsx";
import { formatDate } from "./format.ts";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import { Card, EmptyState, Id } from "./ui.react.tsx";

export interface LogPageProps {
  locals: PageLocals;
  rows: Array<{ entry: AuditEntry; email: string | null }>;
  /** The cursor of the next page, if older changes exist. */
  older?: string;
}

export function LogPage({ locals, rows, older }: LogPageProps) {
  const base = locals.environment.basePath;
  return (
    <AdminShell
      locals={locals}
      section="log"
      intro={
        <div className="grid gap-1">
          <Heading>Log</Heading>
          <HeadingDescription>
            Every change from this dashboard, newest first.
          </HeadingDescription>
        </div>
      }
    >
      <Card>
        {rows.length ? (
          <Table $borderBlock container={{ $cover: true }}>
            <TableRowGroup group="head">
              <TableRow>
                <TableCell header>Change</TableCell>
                <TableCell header>Account</TableCell>
                <TableCell header>Reason</TableCell>
                <TableCell header>Staff</TableCell>
                <TableCell header numeric>
                  Date
                </TableCell>
              </TableRow>
            </TableRowGroup>
            <TableRowGroup>
              {rows.map(({ entry, email }) => (
                <TableRow key={entry.id}>
                  <TableCell>
                    <span className="grid gap-0.5">
                      <span className="font-medium">
                        {describeEntry(entry)}
                      </span>
                      {entry.purchaseId && (
                        <span className="ak-ink-60 text-xs">
                          <Id>{entry.purchaseId}</Id>
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell>
                    {entry.userId && email ? (
                      <Link
                        href={`${base}/accounts/${encodeURIComponent(entry.userId)}`}
                      >
                        {email}
                      </Link>
                    ) : (
                      <span className="ak-ink-60">Deleted account</span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-80 whitespace-normal">
                    {entry.reason}
                  </TableCell>
                  <TableCell $ink={70}>{entry.staffEmail}</TableCell>
                  <TableCell $ink={70} numeric className="whitespace-nowrap">
                    {formatDate(entry.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableRowGroup>
          </Table>
        ) : (
          <EmptyState>No change from this dashboard yet.</EmptyState>
        )}
        {older && (
          <Link
            href={`${base}/log?before=${encodeURIComponent(older)}`}
            $size="sm"
            $weight="medium"
            className="w-fit"
          >
            Older changes →
          </Link>
        )}
      </Card>
    </AdminShell>
  );
}

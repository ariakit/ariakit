/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import { Card, EmptyState } from "./ui.react.tsx";

const kinds = {
  account: { title: "No account", text: "No account in {env} has this ID." },
  team: { title: "No team", text: "No team in {env} has this ID." },
  purchase: {
    title: "No purchase to refund",
    text: "This account has no purchase with this ID in {env} that can be refunded here.",
  },
};

export interface MissingPageProps {
  locals: PageLocals;
  kind: keyof typeof kinds;
}

/** The page for an address whose account, team, or purchase is not there. */
export function MissingPage({ locals, kind }: MissingPageProps) {
  const { environment } = locals;
  const { title, text } = kinds[kind];
  return (
    <AdminShell
      locals={locals}
      section="accounts"
      intro={
        <div className="grid gap-3">
          <Link href={`${environment.basePath}/`} $size="sm" className="w-fit">
            ← Accounts
          </Link>
          <Heading>{title}</Heading>
        </div>
      }
    >
      <Card>
        <EmptyState>{text.replace("{env}", environment.label)}</EmptyState>
      </Card>
    </AdminShell>
  );
}

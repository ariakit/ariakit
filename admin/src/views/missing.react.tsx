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

export function MissingAccountPage({ locals }: { locals: PageLocals }) {
  const { environment } = locals;
  return (
    <AdminShell
      locals={locals}
      section="accounts"
      intro={
        <div className="grid gap-3">
          <Link href={`${environment.basePath}/`} $size="sm" className="w-fit">
            ← Accounts
          </Link>
          <Heading>No account</Heading>
        </div>
      }
    >
      <Card>
        <EmptyState>No account in {environment.label} has this ID.</EmptyState>
      </Card>
    </AdminShell>
  );
}

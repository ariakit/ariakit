/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { AuditEntry, Purchase } from "../data.ts";
import type { Environment } from "../environments.ts";
import {
  PurchaseStatus,
  describeEntry,
  stripeAccountLabels,
} from "./account.tsx";
import {
  Badge,
  Button,
  Card,
  Code,
  EmptyState,
  Table,
  Td,
  TextInput,
  Th,
  cx,
  formatDate,
  formatDay,
} from "./ui.tsx";

function accountPath(environment: Environment, userId: string) {
  return `${environment.basePath}/accounts/${encodeURIComponent(userId)}`;
}

interface PurchasesPageProps {
  environment: Environment;
  query: string;
  unlinkedOnly: boolean;
  rows: Array<{ purchase: Purchase; email: string | null }>;
}

export function PurchasesPage({
  environment,
  query,
  unlinkedOnly,
  rows,
}: PurchasesPageProps) {
  const base = environment.basePath;
  const filters = [
    { label: "All", href: `${base}/purchases`, current: !unlinkedOnly },
    {
      label: "Not linked",
      href: `${base}/purchases?unlinked=1`,
      current: unlinkedOnly,
    },
  ];
  return (
    <>
      <div class="grid gap-1">
        <h1 class="text-2xl font-semibold tracking-tight">Purchases</h1>
        <p class="ak-ink-60 text-sm">
          To link a purchase, open the account and paste the purchase ID there.
        </p>
      </div>
      <Card
        title={
          query
            ? `Results for “${query}”`
            : unlinkedOnly
              ? "Newest purchases with no account"
              : "Newest purchases"
        }
        actions={
          <nav
            aria-label="Filter"
            class="ak-layer ak-layer-darken-3 ak-frame ak-frame-field/1 flex gap-1 text-sm"
          >
            {filters.map((filter) => (
              <a
                href={filter.href}
                aria-current={filter.current ? "page" : undefined}
                class={cx(
                  "ak-frame ak-frame-field/0 px-2.5 py-1 font-medium",
                  filter.current
                    ? "ak-layer ak-layer-lighten-8 ak-frame-bordering"
                    : "ak-ink-70 hover:ak-ink-100",
                )}
              >
                {filter.label}
              </a>
            ))}
          </nav>
        }
      >
        <form
          method="get"
          action={`${base}/purchases`}
          role="search"
          class="flex gap-2"
        >
          {unlinkedOnly && <input type="hidden" name="unlinked" value="1" />}
          <label class="sr-only" for="purchase-search">
            Purchase ID, Stripe payment ID, or Stripe customer ID
          </label>
          <TextInput
            id="purchase-search"
            type="search"
            name="q"
            value={query}
            placeholder="pi_…, cus_…, or a purchase ID"
            autocomplete="off"
            spellcheck={false}
          />
          <Button type="submit" kind="primary">
            Search
          </Button>
        </form>
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Purchase</Th>
                <Th>Account</Th>
                <Th>Status</Th>
                <Th class="text-right">Date</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ purchase, email }) => (
                <tr>
                  <Td>
                    <div class="grid gap-0.5">
                      {purchase.stripePaymentId ? (
                        <Code>{purchase.stripePaymentId}</Code>
                      ) : (
                        <span class="font-medium">Granted by hand</span>
                      )}
                      <span class="ak-ink-50 text-xs">
                        {/* The same payment ID can exist in both accounts. */}
                        {purchase.stripeAccount &&
                          `${stripeAccountLabels[purchase.stripeAccount]} · `}
                        <Code>{purchase.id}</Code>
                      </span>
                    </div>
                  </Td>
                  <Td>
                    {purchase.userId && email ? (
                      <a
                        href={accountPath(environment, purchase.userId)}
                        class="font-medium hover:underline"
                      >
                        {email}
                      </a>
                    ) : (
                      <Badge tone="warning">Not linked</Badge>
                    )}
                  </Td>
                  <Td>
                    <PurchaseStatus status={purchase.status} />
                  </Td>
                  <Td class="ak-ink-70 text-right">
                    {formatDay(purchase.createdAt)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState>
            {query
              ? "No purchase matches this search."
              : "No purchase here yet."}
          </EmptyState>
        )}
      </Card>
    </>
  );
}

interface LogPageProps {
  environment: Environment;
  rows: Array<{ entry: AuditEntry; email: string | null }>;
  /** The cursor of the next page, if older changes exist. */
  older?: string;
}

export function LogPage({ environment, rows, older }: LogPageProps) {
  return (
    <>
      <div class="grid gap-1">
        <h1 class="text-2xl font-semibold tracking-tight">Log</h1>
        <p class="ak-ink-60 text-sm">
          Every change from this dashboard, newest first.
        </p>
      </div>
      <Card>
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Change</Th>
                <Th>Account</Th>
                <Th>Reason</Th>
                <Th>Staff</Th>
                <Th class="text-right">Date</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ entry, email }) => (
                <tr>
                  <Td>
                    <div class="grid gap-0.5">
                      <span class="font-medium">{describeEntry(entry)}</span>
                      {entry.purchaseId && (
                        <span class="ak-ink-50 text-xs">
                          <Code>{entry.purchaseId}</Code>
                        </span>
                      )}
                    </div>
                  </Td>
                  <Td>
                    {entry.userId && email ? (
                      <a
                        href={accountPath(environment, entry.userId)}
                        class="hover:underline"
                      >
                        {email}
                      </a>
                    ) : (
                      <span class="ak-ink-50">Deleted account</span>
                    )}
                  </Td>
                  <Td class="max-w-80 whitespace-normal">{entry.reason}</Td>
                  <Td class="ak-ink-70">{entry.staffEmail}</Td>
                  <Td class="ak-ink-70 text-right">
                    {formatDate(entry.createdAt)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState>No change from this dashboard yet.</EmptyState>
        )}
        {older && (
          <a
            href={`${environment.basePath}/log?before=${encodeURIComponent(older)}`}
            class="ak-ink-70 hover:ak-ink-100 w-fit text-sm font-medium"
          >
            Older changes →
          </a>
        )}
      </Card>
    </>
  );
}

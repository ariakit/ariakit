/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { AccountSummary } from "../data.ts";
import type { Environment } from "../environments.ts";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Stat,
  Table,
  Td,
  TextInput,
  Th,
  formatDay,
} from "./ui.tsx";

interface AccountsPageProps {
  environment: Environment;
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
  environment,
  query,
  accounts,
  overview,
}: AccountsPageProps) {
  const base = environment.basePath;
  return (
    <>
      <div class="grid gap-1">
        <h1 class="text-2xl font-semibold tracking-tight">Accounts</h1>
        <p class="ak-ink-60 text-sm">Everyone who signed up on the site.</p>
      </div>
      <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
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
        <form method="get" action={`${base}/`} role="search" class="flex gap-2">
          <label class="sr-only" for="account-search">
            Email address or account ID
          </label>
          <TextInput
            id="account-search"
            type="search"
            name="q"
            value={query}
            placeholder="ada@example.com"
            autocomplete="off"
            spellcheck={false}
          />
          <Button type="submit" kind="primary">
            Search
          </Button>
        </form>
        {accounts.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Email</Th>
                <Th>Plus</Th>
                <Th class="text-right">Created</Th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr class="ak-layer ak-layer-transparent hover:ak-state-2">
                  <Td>
                    <a
                      href={`${base}/accounts/${encodeURIComponent(account.id)}`}
                      class="font-medium hover:underline"
                    >
                      {account.email}
                    </a>
                    {!account.emailVerified && (
                      <span class="ml-2">
                        <Badge tone="warning">Unconfirmed</Badge>
                      </span>
                    )}
                  </Td>
                  <Td>
                    {account.hasPlus ? (
                      <Badge tone="success">Plus</Badge>
                    ) : (
                      <span class="ak-ink-40">—</span>
                    )}
                  </Td>
                  <Td class="ak-ink-70 text-right">
                    {formatDay(account.createdAt)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState>
            {query
              ? "No account matches this search."
              : "No account exists yet."}
          </EmptyState>
        )}
      </Card>
    </>
  );
}

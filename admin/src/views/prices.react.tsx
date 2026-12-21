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
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { currencies, formatAmount } from "../money.ts";
import type { Price } from "../prices.ts";
import { formatDate } from "./format.ts";
import { Messages } from "./messages.react.tsx";
import {
  StripeKeyMissing,
  licenseNames,
  licenseOptions,
} from "./records.react.tsx";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import {
  Card,
  ChoiceField,
  EmptyState,
  Id,
  ReasonField,
  TextField,
} from "./ui.react.tsx";

const currencyOptions = currencies.map((currency) => ({
  value: currency,
  label: currency.toUpperCase(),
}));

export interface PricesPageProps {
  locals: PageLocals;
  prices: Price[];
  /** A value that the form puts in each change, so it counts once. */
  changeId: string;
  /** Whether the environment has a Stripe key. */
  canChange: boolean;
  done: string | null;
  error: string | null;
}

export function PricesPage({
  locals,
  prices,
  changeId,
  canChange,
  done,
  error,
}: PricesPageProps) {
  const base = locals.environment.basePath;
  return (
    <AdminShell
      locals={locals}
      section="prices"
      intro={
        <div className="grid gap-1">
          <Heading>Prices</Heading>
          <HeadingDescription>
            What each license costs, without tax, in the Stripe account of
            Ariakit FZ-LLC. A price for a country replaces the price of its
            currency there.
          </HeadingDescription>
        </div>
      }
    >
      <Messages done={done} error={error} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card title="Current prices">
          {prices.length ? (
            <Table $borderBlock container={{ $cover: true }}>
              <TableRowGroup group="head">
                <TableRow>
                  <TableCell header>License</TableCell>
                  <TableCell header>Country</TableCell>
                  <TableCell header numeric>
                    Amount
                  </TableCell>
                  <TableCell header>Stripe price</TableCell>
                  <TableCell header numeric>
                    Set
                  </TableCell>
                </TableRow>
              </TableRowGroup>
              <TableRowGroup>
                {prices.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{licenseNames[item.license]}</TableCell>
                    <TableCell>{item.country ?? "Others"}</TableCell>
                    <TableCell numeric className="font-medium">
                      {formatAmount(item.amount, item.currency)}
                    </TableCell>
                    <TableCell $ink={70}>
                      <Id>{item.stripePriceId}</Id>
                    </TableCell>
                    <TableCell $ink={70} numeric className="whitespace-nowrap">
                      {formatDate(item.updatedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableRowGroup>
            </Table>
          ) : (
            <EmptyState>No price yet. The checkout needs one.</EmptyState>
          )}
        </Card>
        <Card
          title="Set a price"
          description="A new amount is a new price in Stripe, and the old one stops selling."
        >
          {canChange ? (
            <form
              method="post"
              action={`${base}/prices/set`}
              className="grid gap-4"
            >
              <input type="hidden" name="changeId" value={changeId} />
              <ChoiceField
                label="License"
                name="license"
                options={licenseOptions}
                defaultValue="personal"
              />
              <ChoiceField
                label="Currency"
                name="currency"
                options={currencyOptions}
                defaultValue="usd"
              />
              <TextField
                label="Country"
                name="country"
                maxLength={2}
                placeholder="US"
                hint="Two letters, for a price in one country only. Leave it empty for all other countries."
              />
              <TextField
                label="Amount"
                name="amount"
                required
                inputMode="decimal"
                placeholder="297"
                hint="Without tax. Stripe Tax adds it at the checkout."
              />
              <ReasonField placeholder="The new price for this year." />
              <Button type="submit" $layer="brand" $kind="bevel">
                Set price
              </Button>
            </form>
          ) : (
            <StripeKeyMissing />
          )}
        </Card>
      </div>
    </AdminShell>
  );
}

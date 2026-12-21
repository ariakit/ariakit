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
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import type { ListedPromotion } from "../promotions.ts";
import { formatDay } from "./format.ts";
import { Messages } from "./messages.react.tsx";
import {
  PromotionFields,
  PromotionState,
  StripeKeyMissing,
  describePromotion,
} from "./records.react.tsx";
import type { PageLocals } from "./shell.react.tsx";
import { AdminShell } from "./shell.react.tsx";
import {
  Card,
  ChangeForm,
  ChangeForms,
  EmptyState,
  Id,
  ReasonField,
  TextField,
} from "./ui.react.tsx";

export interface PromotionsPageProps {
  locals: PageLocals;
  rows: Array<{ promotion: ListedPromotion; email: string | null }>;
  changeId: string;
  canChange: boolean;
  done: string | null;
  error: string | null;
}

export function PromotionsPage({
  locals,
  rows,
  changeId,
  canChange,
  done,
  error,
}: PromotionsPageProps) {
  const base = locals.environment.basePath;
  return (
    <AdminShell
      locals={locals}
      section="promotions"
      intro={
        <div className="grid gap-1">
          <Heading>Promotions</Heading>
          <HeadingDescription>
            A discount that the checkout applies by itself: the best one that
            the buyer can use. To give one to a single account, open the
            account.
          </HeadingDescription>
        </div>
      }
    >
      <Messages done={done} error={error} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card title="Newest promotions">
          {rows.length ? (
            <ul className="grid divide-y divide-(--ak-edge)">
              {rows.map(({ promotion, email }) => (
                <li
                  key={promotion.id}
                  className="grid grid-cols-1 gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="grid min-w-0 gap-1">
                      <p className="font-medium">
                        {describePromotion(promotion)}
                      </p>
                      <p className="ak-ink-70 text-sm">
                        {promotion.userId ? (
                          email ? (
                            <>
                              For{" "}
                              <Link
                                href={`${base}/accounts/${encodeURIComponent(promotion.userId)}`}
                              >
                                {email}
                              </Link>
                            </>
                          ) : (
                            "For a deleted account"
                          )
                        ) : promotion.code ? (
                          <>
                            For links with the code <Id>{promotion.code}</Id>
                          </>
                        ) : (
                          "For everyone"
                        )}
                      </p>
                      <p className="ak-ink-60 text-xs">
                        Created {formatDay(promotion.createdAt)} ·{" "}
                        <Id>{promotion.stripePromotionCodeId}</Id>
                      </p>
                    </div>
                    <PromotionState item={promotion} />
                  </div>
                  {promotion.state !== "ended" && canChange && (
                    <ChangeForms>
                      <ChangeForm label="End promotion">
                        <form
                          method="post"
                          action={`${base}/promotions/${encodeURIComponent(promotion.id)}/end`}
                          className="grid max-w-96 gap-3"
                        >
                          <ReasonField placeholder="The sale is over." />
                          <Button
                            type="submit"
                            $layer="danger"
                            $kind="bevel"
                            className="justify-self-start"
                          >
                            End promotion
                          </Button>
                        </form>
                      </ChangeForm>
                    </ChangeForms>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>No promotion yet.</EmptyState>
          )}
        </Card>
        <Card
          title="Create a promotion"
          description="Without a code, it applies to everyone, such as a sale."
        >
          {canChange ? (
            <form
              method="post"
              action={`${base}/promotions/create`}
              className="grid gap-4"
            >
              <TextField
                label="Code"
                name="code"
                maxLength={40}
                placeholder="LAUNCH"
                hint="With a code, it applies only to people who open a link with it."
              />
              <PromotionFields changeId={changeId} />
              <ReasonField placeholder="Sale for the launch of the new site." />
              <Button type="submit" $layer="brand" $kind="bevel">
                Create promotion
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

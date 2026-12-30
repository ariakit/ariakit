/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ServedPage } from "#app/lib/plus-page.ts";
import { FlowProvider } from "./flow.react.tsx";
import { Page } from "./page.react.tsx";

export interface PlusPageProps {
  /** What the server read for the address. */
  served: ServedPage;
}

/**
 * The checkout, the account, the sign-in, and the page where a person allows a
 * program. The client router keeps this component from one address to the next
 * one, and gives it what the server read for each.
 */
export function PlusPage({ served }: PlusPageProps) {
  return (
    <FlowProvider served={served}>
      <Page />
    </FlowProvider>
  );
}

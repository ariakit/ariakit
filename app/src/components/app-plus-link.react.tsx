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
import { Crosshair } from "#app/components/crosshair.react.tsx";
import {
  ACCOUNT_PATH,
  newDocumentProps,
  SIGN_IN_PATH,
} from "#app/lib/paths.ts";

export interface AppPlusLinkProps {
  /** Leads to the sign-in, on the page about Ariakit Plus itself. */
  signIn?: boolean;
}

/**
 * The link to Ariakit Plus in the top corner of the page. It is the same for
 * everyone, since the pages are static files that do not know who is signed in.
 * Its page shows what Ariakit Plus is to a visitor, and the account to a person
 * who is signed in.
 */
export function AppPlusLink({ signIn }: AppPlusLinkProps) {
  const href = signIn ? SIGN_IN_PATH : ACCOUNT_PATH;
  return (
    <Button
      data-app-plus-link
      $p={1.25}
      $rounded="none"
      $forceRounded
      // The brand color marks it on hover. See app-shell.css.
      $hoverOffset={false}
      render={<a href={href} {...newDocumentProps} />}
    >
      {signIn ? "Sign in" : "Plus"}
      <Crosshair />
    </Button>
  );
}

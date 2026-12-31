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
import { ACCOUNT_PATH, newDocumentProps } from "#app/lib/paths.ts";

export interface AppPlusLinkProps {
  /**
   * Leads to a sign-in in place of Ariakit Plus, such as on the page about
   * Ariakit Plus itself.
   */
  signInHref?: string | null;
  /**
   * Opens the address as a new document. Only a page with the scripts of the
   * sign-in can go there without it.
   * @default true
   */
  reload?: boolean;
}

/**
 * The link to Ariakit Plus in the top corner of the page. It is the same for
 * everyone, since the pages are static files that do not know who is signed in.
 * Its page shows what Ariakit Plus is to a visitor, and the account to a person
 * who is signed in.
 */
export function AppPlusLink({ signInHref, reload = true }: AppPlusLinkProps) {
  const linkProps = reload
    ? newDocumentProps
    : { "data-astro-prefetch": "false" };
  return (
    <Button
      data-app-plus-link
      $p={1.25}
      $rounded="none"
      $forceRounded
      // The brand color marks it on hover. See app-shell.css.
      $hoverOffset={false}
      render={<a href={signInHref ?? ACCOUNT_PATH} {...linkProps} />}
    >
      {signInHref ? "Sign in" : "Plus"}
      <Crosshair />
    </Button>
  );
}

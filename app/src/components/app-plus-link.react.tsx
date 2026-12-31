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
import { CHECKOUT_PATH, newDocumentProps } from "#app/lib/paths.ts";

/**
 * The link to Ariakit Plus in the top corner of the page. It is the same for
 * everyone, since the pages are static files that do not know who is signed in.
 * The checkout shows the prices to a visitor, and leads a person who is signed
 * in to the account.
 */
export function AppPlusLink() {
  return (
    <Button
      data-app-plus-link
      $p={1.25}
      $rounded="none"
      $forceRounded
      // The brand color marks it on hover. See app-shell.css.
      $hoverOffset={false}
      render={<a href={CHECKOUT_PATH} {...newDocumentProps} />}
    >
      Plus
      <Crosshair />
    </Button>
  );
}
